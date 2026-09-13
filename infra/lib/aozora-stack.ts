import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import { CorsHttpMethod, HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpUserPoolAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import {
  Distribution,
  HeadersFrameOption,
  HeadersReferrerPolicy,
  ResponseHeadersPolicy,
  ViewerProtocolPolicy,
} from 'aws-cdk-lib/aws-cloudfront';
import { S3BucketOrigin } from 'aws-cdk-lib/aws-cloudfront-origins';
import { AccountRecovery, Mfa, UserPool, UserPoolClient } from 'aws-cdk-lib/aws-cognito';
import {
  AttributeType,
  BillingMode,
  Table,
  TableClass,
  TableEncryption,
} from 'aws-cdk-lib/aws-dynamodb';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Architecture, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { BlockPublicAccess, Bucket, BucketEncryption, HttpMethods } from 'aws-cdk-lib/aws-s3';
import { BucketDeployment } from 'aws-cdk-lib/aws-s3-deployment';
import type { Construct } from 'constructs';
import { frontendSources } from './frontend-csp.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class AozoraStack extends Stack {
  public readonly table: Table;
  public readonly userPool: UserPool;
  public readonly userPoolClient: UserPoolClient;
  public readonly httpApi: HttpApi;
  public readonly frontendBucket: Bucket;
  public readonly distribution: Distribution;
  public readonly receiptsBucket: Bucket;

  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    // =========================================================================
    // 1. DynamoDB: JournalEntries テーブル
    //    無料枠（実質0円）厳守のための固定設定:
    //    - DynamoDB Standard
    //    - プロビジョニング済み 1 RCU / 1 WCU（オートスケーリング無効）
    //    - GSI / LSI なし
    //    - AWS所有キー暗号化（KMSキー不使用）
    //    - 削除保護（Deletion Protection）有効
    // =========================================================================
    this.table = new Table(this, 'JournalEntriesTable', {
      tableName: 'JournalEntries',
      partitionKey: {
        name: 'userId',
        type: AttributeType.STRING,
      },
      sortKey: {
        name: 'sk',
        type: AttributeType.STRING,
      },
      tableClass: TableClass.STANDARD,
      billingMode: BillingMode.PROVISIONED,
      readCapacity: 1,
      writeCapacity: 1,
      encryption: TableEncryption.AWS_MANAGED,
      deletionProtection: true,
      removalPolicy: RemovalPolicy.RETAIN,
      pointInTimeRecoverySpecification: {
        pointInTimeRecoveryEnabled: false,
      },
    });

    // =========================================================================
    // 2. Cognito: ユーザー認証（1ユーザー運用・セルフサインアップ無効）
    // =========================================================================
    this.userPool = new UserPool(this, 'UserPool', {
      userPoolName: 'aozora-user-pool',
      selfSignUpEnabled: false, // セルフサインアップ無効（管理者コマンドで手動作成）
      signInAliases: {
        email: true,
        username: false,
      },
      autoVerify: {
        email: true,
      },
      accountRecovery: AccountRecovery.EMAIL_ONLY,
      mfa: Mfa.REQUIRED,
      mfaSecondFactor: { sms: false, otp: true },
      passwordPolicy: {
        minLength: 12,
        requireDigits: true,
        requireLowercase: true,
        requireUppercase: true,
        requireSymbols: true,
      },
      removalPolicy: RemovalPolicy.RETAIN,
    });

    this.userPoolClient = new UserPoolClient(this, 'UserPoolClient', {
      userPool: this.userPool,
      userPoolClientName: 'aozora-web-client',
      generateSecret: false, // SPAフロントエンド用のためシークレット不要
      enableTokenRevocation: true,
      preventUserExistenceErrors: true,
      idTokenValidity: Duration.minutes(5),
      accessTokenValidity: Duration.minutes(5),
      refreshTokenValidity: Duration.days(1),
      authFlows: {
        userSrp: true,
      },
    });

    // =========================================================================
    // 3. S3 & CloudFront: フロントエンド静的ホスティング（Next.js export）
    //    - ブロックパブリックアクセス有効化
    //    - CloudFront OAC (Origin Access Control) 経由でのみ読み取り可能
    // =========================================================================
    this.frontendBucket = new Bucket(this, 'FrontendBucket', {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    // 静的配信にもCSPと基本的なブラウザ防御ヘッダーを常時付与する。
    const securityHeadersPolicy = new ResponseHeadersPolicy(this, 'SecurityHeadersPolicy', {
      securityHeadersBehavior: {
        contentSecurityPolicy: {
          // ハッシュと接続先はHTML側で指定し、CORSとの循環依存を避ける。
          contentSecurityPolicy: [
            "base-uri 'none'",
            "object-src 'none'",
            "frame-ancestors 'none'",
            "form-action 'self'",
            'upgrade-insecure-requests',
          ].join('; '),
          override: true,
        },
        contentTypeOptions: { override: true },
        frameOptions: { frameOption: HeadersFrameOption.DENY, override: true },
        referrerPolicy: {
          referrerPolicy: HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN,
          override: true,
        },
        strictTransportSecurity: {
          accessControlMaxAge: Duration.days(365),
          includeSubdomains: true,
          preload: false,
          override: true,
        },
      },
      customHeadersBehavior: {
        customHeaders: [
          {
            header: 'Permissions-Policy',
            value: 'camera=(self), microphone=(), geolocation=()',
            override: true,
          },
        ],
      },
    });

    this.distribution = new Distribution(this, 'FrontendDistribution', {
      defaultBehavior: {
        origin: S3BucketOrigin.withOriginAccessControl(this.frontendBucket),
        viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        responseHeadersPolicy: securityHeadersPolicy,
      },
      defaultRootObject: 'index.html',
      errorResponses: [
        {
          httpStatus: 403,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: Duration.minutes(5),
        },
        {
          httpStatus: 404,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: Duration.minutes(5),
        },
      ],
    });

    // =========================================================================
    // 4. S3: 領収書保管用非公開バケット（自動削除ルールは追加しない）
    // =========================================================================
    this.receiptsBucket = new Bucket(this, 'ReceiptsBucket', {
      cors: [
        {
          allowedMethods: [HttpMethods.PUT],
          allowedOrigins: [
            'http://localhost:3000',
            `https://${this.distribution.distributionDomainName}`,
          ],
          allowedHeaders: ['Content-Type', 'If-None-Match'],
        },
      ],
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    // =========================================================================
    // 5. IAM: Lambda 関数用最小権限実行ロール（AdministratorAccess等の流用禁止）
    // =========================================================================
    const apiLambdaRole = new iam.Role(this, 'ApiLambdaExecutionRole', {
      roleName: 'aozora-api-lambda-execution-role',
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      description: 'Minimum privilege execution role for Aozora API Lambda',
    });

    // ログ出力最小権限
    apiLambdaRole.addToPolicy(
      new iam.PolicyStatement({
        sid: 'AllowCloudWatchLogs',
        effect: iam.Effect.ALLOW,
        actions: ['logs:CreateLogGroup', 'logs:CreateLogStream', 'logs:PutLogEvents'],
        resources: [`arn:aws:logs:${this.region}:${this.account}:log-group:/aws/lambda/*`],
      }),
    );

    // DynamoDB最小権限: JournalEntries テーブルへの個別アクションのみ
    apiLambdaRole.addToPolicy(
      new iam.PolicyStatement({
        sid: 'AllowDynamoDbJournalEntriesTableOnly',
        effect: iam.Effect.ALLOW,
        actions: [
          'dynamodb:GetItem',
          'dynamodb:PutItem',
          'dynamodb:Query',
          'dynamodb:UpdateItem',
          'dynamodb:DeleteItem',
        ],
        resources: [this.table.tableArn],
      }),
    );

    // 領収書S3バケット最小権限: 対象バケット限定
    apiLambdaRole.addToPolicy(
      new iam.PolicyStatement({
        sid: 'AllowReceiptsBucketAccessOnly',
        effect: iam.Effect.ALLOW,
        actions: ['s3:PutObject', 's3:GetObject'],
        resources: [`${this.receiptsBucket.bucketArn}/receipts/*`],
      }),
    );

    // =========================================================================
    // 6. Lambda: API バックエンドハンドラ（ARM64 Graviton）
    // =========================================================================
    const apiFunction = new NodejsFunction(this, 'ApiFunction', {
      functionName: 'aozora-api-handler',
      runtime: Runtime.NODEJS_22_X,
      architecture: Architecture.ARM_64, // コスト効率向上
      entry: path.join(__dirname, '../../apps/api/src/index.ts'),
      handler: 'handler',
      role: apiLambdaRole,
      timeout: Duration.seconds(15),
      memorySize: 256,
      environment: {
        TABLE_NAME: this.table.tableName,
        RECEIPTS_BUCKET: this.receiptsBucket.bucketName,
      },
      bundling: {
        minify: true,
        sourceMap: true,
        target: 'es2022',
      },
    });

    // =========================================================================
    // 7. API Gateway: HTTP API + Cognito JWT Authorizer（全ルート保護）
    // =========================================================================
    const authorizer = new HttpUserPoolAuthorizer('CognitoJwtAuthorizer', this.userPool, {
      userPoolClients: [this.userPoolClient],
      identitySource: ['$request.header.Authorization'],
    });

    this.httpApi = new HttpApi(this, 'HttpApi', {
      apiName: 'aozora-http-api',
      corsPreflight: {
        allowOrigins: [
          'http://localhost:3000',
          `https://${this.distribution.distributionDomainName}`,
        ],
        allowMethods: [
          CorsHttpMethod.GET,
          CorsHttpMethod.POST,
          CorsHttpMethod.PUT,
          CorsHttpMethod.DELETE,
          CorsHttpMethod.OPTIONS,
        ],
        allowHeaders: ['Content-Type', 'Authorization'],
        maxAge: Duration.days(1),
      },
    });

    const lambdaIntegration = new HttpLambdaIntegration('ApiLambdaIntegration', apiFunction);

    this.httpApi.addRoutes({
      path: '/receipts/view-url',
      methods: [HttpMethod.POST],
      integration: lambdaIntegration,
      authorizer,
    });

    this.httpApi.addRoutes({
      path: '/receipts/upload-url',
      methods: [HttpMethod.POST],
      integration: lambdaIntegration,
      authorizer,
    });

    // 全ルートに Cognito JWT Authorizer を必須適用（未認証ルートは作成しない）
    this.httpApi.addRoutes({
      path: '/entries',
      methods: [HttpMethod.GET, HttpMethod.POST],
      integration: lambdaIntegration,
      authorizer,
    });

    this.httpApi.addRoutes({
      path: '/entries/{id}',
      methods: [HttpMethod.PUT, HttpMethod.DELETE],
      integration: lambdaIntegration,
      authorizer,
    });

    this.httpApi.addRoutes({
      path: '/reports/summary',
      methods: [HttpMethod.GET],
      integration: lambdaIntegration,
      authorizer,
    });

    this.httpApi.addRoutes({
      path: '/export/csv',
      methods: [HttpMethod.GET],
      integration: lambdaIntegration,
      authorizer,
    });

    // 具体的な接続先をHTMLに埋め込む。配信・CORSの参照関係は変えない。
    new BucketDeployment(this, 'DeployFrontend', {
      sources: frontendSources(path.join(__dirname, '../../apps/web/out'), [
        this.httpApi.apiEndpoint,
        `https://cognito-idp.${this.region}.${this.urlSuffix}`,
        `https://${this.receiptsBucket.bucketRegionalDomainName}/receipts/`,
      ]),
      destinationBucket: this.frontendBucket,
      distribution: this.distribution,
      distributionPaths: ['/*'],
    });

    // =========================================================================
    // 8. Outputs（フロントエンド環境変数テンプレート .env.example 用）
    // =========================================================================
    new CfnOutput(this, 'Region', {
      value: this.region,
      description: 'AWS Region',
    });

    new CfnOutput(this, 'ApiBaseUrl', {
      value: this.httpApi.url ?? '',
      description: 'API Gateway HTTP API Base URL',
    });

    new CfnOutput(this, 'UserPoolId', {
      value: this.userPool.userPoolId,
      description: 'Cognito User Pool ID',
    });

    new CfnOutput(this, 'UserPoolClientId', {
      value: this.userPoolClient.userPoolClientId,
      description: 'Cognito User Pool Client ID',
    });

    new CfnOutput(this, 'CloudFrontUrl', {
      value: `https://${this.distribution.distributionDomainName}`,
      description: 'CloudFront Distribution URL',
    });

    new CfnOutput(this, 'FrontendBucketName', {
      value: this.frontendBucket.bucketName,
      description: 'S3 Bucket for Web Frontend Hosting',
    });
  }
}
