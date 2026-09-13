# What

オレオレ複式簿記アプリです。

# Why

勤めていた会社で直接雇用から業務委託に切り替えたことで個人事業主となり、確定申告が必要になりました。  
青色申告決算書を提出するため、シンプルでいいので複式簿記をつけるアプリを自前でこさえてみようと思ったのがきっかけです。  
色々な選択肢がありますが、今回はAWSの習得も兼ねてこのアーキテクチャでの実装を進めました。
でもデザインはAIっぽいし、ログインもめんどいのでスプレッドシートなどで記帳する気がします😂  
折を見てブラッシュアップしたいと思います。

---

# 環境セットアップ手順

このドキュメントは、実装エージェント（Claude Code等）向けの `AGENTS.md` / `SKILL.md` とは別に、**開発者本人がAWSアカウント側で行う初期セットアップ**をまとめたものです。エージェントに実装を依頼する前に、この内容が完了している必要があります。

---

## 0. アーキテクチャ概要

このアプリで採用しているAWSサービスと、それぞれの役割を整理します。

```mermaid
flowchart LR
    User[ブラウザ]

    subgraph AWS["AWS"]
        CF[CloudFront<br/>配信・CDN・DDoS対策]
        S3F[(S3<br/>フロントエンド静的ファイル)]
        Cognito[Cognito<br/>ユーザー認証]
        APIGW[API Gateway<br/>HTTP API]
        Lambda[Lambda<br/>APIハンドラ]
        DDB[(DynamoDB<br/>JournalEntries)]
        S3R[(S3<br/>領収書)]
    end

    User -- "①サイト閲覧 HTTPS" --> CF
    CF -- "OAC経由で読み取り" --> S3F
    User -- "②ログイン" --> Cognito
    User -- "③API呼び出し + JWT" --> APIGW
    APIGW -- "JWT検証" --> Cognito
    APIGW --> Lambda
    Lambda --> DDB
    Lambda -.署名付きURL発行.-> S3R
    User -- "署名付きURLでPUT / GET" --> S3R
```

### 各サービスの役割

| サービス | 役割 |
|---|---|
| **CloudFront** | インターネットからの入口（CDN）。HTTPS化、キャッシュ、Freeプランを選択していればWAF/DDoS対策もここで受け持つ |
| **S3（フロントエンド用）** | `next build`で生成した静的ファイル（HTML/JS/CSS）の置き場所。非公開設定にし、CloudFrontのOAC経由でのみ読み取りを許可 |
| **Cognito** | ユーザー認証を担当。ログインするとJWT（アクセストークン）を発行する。セルフサインアップは無効化し、ユーザーは自分1人だけを手動作成 |
| **API Gateway（HTTP API）** | バックエンドAPIの入口。全ルートにCognito Authorizerを設定し、有効なJWTを持つリクエストだけをLambdaに通す |
| **Lambda** | 実際の処理を行う部分（仕訳のCRUD、BS/PL集計、CSVエクスポート）。リクエストが来たときだけ起動し、普段は課金されない |
| **DynamoDB** | 仕訳データの保存先（`JournalEntries`テーブル1つ）。無料枠に収まるよう容量固定・GSIなしで設計 |
| **S3（領収書用）** | 仕訳に添付する領収書を保管する非公開バケット。ブラウザから署名付きURLでアップロードする |
| **CDK** | 上記すべてのAWSリソースをコードで定義し、`cdk deploy`で一括構築・更新するためのツール（AWSコンソールでの手作業を排除） |

### リクエストの流れ（例：仕訳を1件登録する場合）

1. ブラウザで本番URL（CloudFront）にアクセスし、静的なフロントエンド画面が表示される
2. ログイン操作を行うと、ブラウザがCognitoと直接やり取りし、JWTを取得する
3. 「仕訳を登録」ボタンを押すと、ブラウザはJWTを添えてAPI Gatewayにリクエストを送る
4. API GatewayはCognito Authorizerでそのトークンが有効か検証する
5. 検証OKならLambda（APIハンドラ）が起動し、内容を検証したうえでDynamoDBに書き込む
6. 結果がAPI Gateway → ブラウザへ返り、画面が更新される

未認証（JWTが無い・無効）の場合は、手順4の時点でLambdaが起動する前にAPI Gatewayが拒否するため、Lambda実行コストは発生しません。

---

## 1. IAM Identity Centerの初期設定

ルートアカウントを日常作業に使わないための設定です。

1. **ルートアカウントでの事前準備**
   - AWSマネジメントコンソールにルートアカウントでログイン
   - 「IAM Identity Center」サービス画面を開き、機能を有効化

2. **アクセス許可セット（Permission Set）の作成**
   - IAM Identity Centerの左メニュー「許可セット (Permission sets)」を選択
   - 「許可セットを作成 (Create permission set)」をクリック
   - タイプ：「プリセット許可セット (Predefined permission set)」を選択
   - 「AdministratorAccess」を選択して作成を完了

3. **ユーザーの作成と招待**
   - 左メニュー「ユーザー (Users)」を選択
   - 「ユーザーを追加 (Add user)」をクリックし、基本情報を入力
   - 登録メールアドレス宛に招待メール（Accept Invite）が送信される

4. **アカウントへのユーザーおよび権限の割り当て**
   - 左メニュー「AWS アカウント (AWS accounts)」を選択
   - 対象のAWSアカウントにチェックを入れる
   - 「ユーザーまたはグループのアサイン」で作成したユーザーを選択
   - アクセス許可セット「AdministratorAccess」を選択して割り当てを完了

5. **作業用ユーザーの初回ログイン**
   - 招待メール内の「Accept Invite」をクリックしてパスワードを設定
   - 「AWS access portal」が開き、割り当てたAWSアカウントと「AdministratorAccess」が表示されることを確認
   - 「Management console」からログイン（以後はこのポータル経由でアクセスする）

### ログインアカウントの使い分け

| ユーザー種別 | 用途 | 注意 |
|---|---|---|
| **ルートユーザー**（金庫の緊急用鍵） | アカウント解約、支払い方法変更など契約レベルの操作のみ | 漏洩するとアカウント全体が乗っ取られる。普段は使用禁止 |
| **AdministratorAccessユーザー**（普段の開発用鍵） | Lambda・DynamoDBの作成など日常の開発・運用作業全般 | 一時認証トークンを使うため比較的安全。破壊的権限（解約等）は持たない |

**重要**: このAdministratorAccessは開発者本人が**コンソール／CLIにログインするための人間用の権限**です。Lambda関数の実行ロールなど、アプリケーションが実行時に使う権限とは完全に別物です（アプリ側の権限設計は `AGENTS.md` を参照）。

---

## 2. AWS CLIのインストールとSSO認証設定

### インストール

未インストールの場合は AWS CLI v2 をインストールする（OS別の手順は AWS公式ドキュメントを参照）。

```
aws --version
```

でバージョンが表示されれば導入済み。

### SSOプロファイルの設定

```
aws configure sso
```

を実行し、以下の通り回答する：

| 項目 | 入力する値 |
|---|---|
| SSO session name | 任意（例: `aozora`） |
| SSO start URL | IAM Identity Centerの「設定」画面に表示される「AWSアクセスポータルURL」（`https://d-xxxxxxxxxx.awsapps.com/start` の形式） |
| SSO region | IAM Identity Centerを有効化したリージョン |
| （ブラウザが開く） | 上記1章で作成したユーザーでログインし、対象アカウント・`AdministratorAccess` を選択 |
| CLI default client Region | `ap-northeast-1` |
| CLI default output format | `json` |
| CLI profile name | `aozora-admin` |

### 動作確認

```
aws sts get-caller-identity --profile aozora-admin
```

自分のアカウントIDとユーザーARNが返ってくれば設定完了。

### 日常の使い方

SSOのセッションは一定時間で失効するため、失効したら都度ログインし直す。

```
aws sso login --profile aozora-admin
```

作業中は環境変数でプロファイルを固定しておくと、コマンドのたびに `--profile` を付けずに済む。

```
export AWS_PROFILE=aozora-admin
```

CDKやエージェントが実行するコマンドも、このプロファイル（またはこの環境変数）を通じて認証される想定。

---

## 3. DynamoDBテーブルの設定値（参考）

以下の設定は、CDKで `JournalEntries` テーブルを定義する際に再現すべき内容として `references/data-model.md` に転記済み。無料枠に収めるための決め打ち設定であり、変更しないこと。

- テーブル名: `JournalEntries`
- パーティションキー: `userId`（String）
- ソートキー: `entryDate#entryId`（String）
- テーブルクラス: DynamoDB 標準
- キャパシティモード: プロビジョニング済み（読み込み1 / 書き込み1、オートスケーリング無効）
- セカンダリインデックス（GSI/LSI）: 作成しない
- 保管時の暗号化: Amazon DynamoDBが所有するキー
- 削除保護: 有効化

---

## 4. 環境変数のセットアップと管理方針

### 設定手順

1. **CLI・CDK実行用環境変数**  
   ターミナルで以下を設定してSSO認証プロファイルを適用します（ローカルシェルで実行）。  

  ```bash
  export AWS_PROFILE=aozora-admin
  export AWS_REGION=ap-northeast-1
  pnpm --filter infra cdk bootstrap
  pnpm --filter infra cdk deploy
  ```

2. **フロントエンド用環境変数 (apps/web/.env.local)**  
   CDKの初回デプロイ完了後、ターミナルに出力されるリソース情報を開発者自身が `apps/web/.env.local` に記載して利用します。

   ```bash
   # apps/web/.env.example（テンプレート）
   NEXT_PUBLIC_API_BASE_URL=https://<api-id>.execute-api.ap-northeast-1.amazonaws.com
   NEXT_PUBLIC_COGNITO_USER_POOL_ID=ap-northeast-1_xxxxxxxxx
   NEXT_PUBLIC_COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
   ```

---

## 5. MFAの導入・運用

ログインはパスワードと認証アプリのTOTP（6桁）を使用します。SMSは使用しません。
新しい環境変数・AWSリソースの追加はありません。

### 導入

1. フロントエンドをビルドし、SSO認証後にCDK差分を確認してデプロイします。User Pool・クライアントの置換がないことを確認してください。
2. 既存セッションはMFAを後付けしても再認証されません。`<POOL_ID>` や `<USERNAME>` を文字どおり入力せず、CDK出力の実値に置き換えて実行してください。例:

   ```sh
   export USER_POOL_ID='ap-northeast-1_XXXXXXXXX'
   export COGNITO_USERNAME='登録済みユーザーのUsername'
   aws cognito-idp admin-user-global-sign-out \
     --user-pool-id "$USER_POOL_ID" \
     --username "$COGNITO_USERNAME" \
     --region ap-northeast-1
   ```

   Usernameが分からない場合は、対象プールを指定して次で確認できます（表示された `Username` を使います）。

   ```sh
   aws cognito-idp list-users \
     --user-pool-id "$USER_POOL_ID" \
     --region ap-northeast-1 \
     --query 'Users[].{Username:Username,Email:Attributes[?Name==`email`].Value|[0]}' \
     --output table
   ```
3. ブラウザからログアウトしてログインし直します。認証アプリ未登録の場合は、画面のQRコードを認証アプリで読み取り、6桁のコードを入力します。QRコードを読めない場合は、表示されるセットアップキーを時間ベース（TOTP）として手動登録します。
4. 一度ログアウトし、次回ログインで認証コードが要求されることを確認します。誤ったコードではログインできないことも確認してください。

セットアップキーやコードをログ・スクリーンショット・リポジトリに保存しないでください。
初回の仮パスワード変更は従来どおり管理者側で行います。

### ログアウトと有効期限

ログアウト時はSDK経由でRefresh Tokenを失効し、端末内のトークンも削除します。
通信失敗時も端末内は削除し、失効を確認できなかったことをログイン画面に表示します。
別端末を含む全セッションの失効は上記の管理者コマンドで行います。

新規発行するID Token・Access Tokenの有効期間は5分、Refresh Tokenは1日です。
API GatewayのJWT AuthorizerはCognitoの失効状態を問い合わせないため、発行済みJWTは期限まで使用できる場合があります。
変更前のトークンの期限は遡って短縮されません。導入時は旧トークンの有効期限が切れるまでの時間も考慮してください。
発行済み領収書URLも期限（300秒）まで使用できます。

### 認証アプリを紛失した場合

復旧には開発者のAWS SSO管理アクセスを使用します。メールでのパスワード再設定だけではMFAは解除されません。
管理者が本人を確認し、全セッションを失効してから、対象ユーザーのSoftware Token MFA設定を解除します。

```sh
aws cognito-idp admin-set-user-mfa-preference \
  --user-pool-id "$USER_POOL_ID" --username "$COGNITO_USERNAME" \
  --software-token-mfa-settings Enabled=false,PreferredMfa=false \
  --region ap-northeast-1
```

次のパスワードログインで認証アプリを再登録します。User Pool全体のMFA必須設定は解除しません。
AWS側での復旧手順・初回登録・実トークンの失効は本番導入時に開発者が確認してください。

### ローカルのセッションを消す

ローカル画面も接続先Cognitoの設定に従います。MFAの確認はCDK設定をデプロイした後、通常のログイン画面で行ってください。

通常はアプリのログアウトを使用します。ブラウザだけ初期化する場合は、開発者ツールのApplication → Local Storage → localhost:3000で、`CognitoIdentityServiceProvider.`から始まるキーを削除し再読み込みします。これはサーバー側の失効ではありません。認証アプリの登録も解除されません。

---

## 6. 領収書の上書き・容量対策

選択するファイルと圧縮後の送信ファイルは、ともに1バイト以上10MiB（10,485,760バイト）以下に制限します。APIは必須の`fileSize`を検証し、Content-Length・Content-Type・If-None-Matchを署名に含めます。ブラウザはBlobを直接PUTし、Content-Lengthはブラウザが自動設定します。

新しく発行するURLは`If-None-Match: *`を必須とし、同じキーへの再アップロードを拒否します（[S3の条件付き書き込み](https://docs.aws.amazon.com/AmazonS3/latest/userguide/conditional-writes.html)）。添付の差し替えは新しいキーで保存し、旧ファイルは保持します。自動削除・ライフサイクルルールは追加していません。総保存容量やアップロード件数の上限は設けていません。

反映にはCDK（APIとS3 CORS）およびフロントエンドの両方のデプロイが必要です。先にCDK、続けてフロントエンドを反映し、ブラウザを再読み込みしてください。切り替え中の旧画面からのアップロードは失敗する場合があります。変更前に発行済みのURLには新しい制約が適用されず、最大300秒で失効します。追加の環境変数は不要です。

---

## 7. 入力制限とCSVの扱い

- 摘要は500文字、メモは2000文字まで。金額は1以上の安全な整数（最大9,007,199,254,740,991円）、借方・貸方は同額に限定します。文字数はJavaScriptの文字列長で数えます。
- JSONリクエスト本文は復号後16KiBまで。型が異なる値、不正な日付・年度・期間・一覧件数・ページ送りトークンはAPIで400として拒否します。
- CSVでは数式として解釈され得る文字（`= + - @`、全角相当文字、先頭タブ・改行など）で始まる文字列に、出力時だけアポストロフィを付けます。保存データ、数値、BOM、CRLF、列順は維持します。他ソフトへの取り込み時は、この接頭辞が残る場合があります。表計算ソフトによる再保存・再読込まで一律に安全性を保証する方式ではありません（[OWASPの説明](https://owasp.org/www-community/attacks/CSV_Injection)）。
- Next.js配下を含むPostCSSは`pnpm-workspace.yaml`のoverrideで修正版8.5.28以降に統一しています。依存更新後は`pnpm audit`とビルドで確認します。

---

## 8. CSP・セキュリティヘッダー

### 料金プラン利用中のWeb ACL関連付け

CloudFrontの料金プランをコンソールで有効化した場合、既存のWeb ACL関連付けをCDKにも指定する必要があります。未指定のままDistributionを更新すると、ACLの解除と判断されてデプロイが拒否される場合があります。現在のACLを取得し、以下を開発者のローカルシェルで実行してください。スタックがロールバック中の場合は完了を待ち、`UPDATE_ROLLBACK_FAILED`の場合は先にCloudFormationで復旧してください。

```bash
aws sso login --profile aozora-admin
export AWS_PROFILE=aozora-admin
export AWS_REGION=ap-northeast-1

(
  distribution_id=$(aws cloudformation describe-stack-resources \
    --stack-name AozoraStack \
    --query "StackResources[?ResourceType=='AWS::CloudFront::Distribution'].PhysicalResourceId | [0]" \
    --output text) || exit 1
  web_acl_arn=$(aws cloudfront get-distribution-config \
    --id "$distribution_id" \
    --query 'DistributionConfig.WebACLId' --output text) || exit 1

  if [[ "$web_acl_arn" != arn:aws:wafv2:us-east-1:*:global/webacl/*/* ]]; then
    echo '既存Web ACL ARNを取得できません。CloudFrontの関連付けを確認してください。'
    exit 1
  fi

  pnpm build &&
  pnpm --filter @aozora/infra cdk diff --change-set=false &&
  pnpm --filter @aozora/infra cdk deploy --parameters "ExistingCloudFrontWebAclArn=$web_acl_arn"
)
```

このパラメータは既存ACLを参照するだけで、ACLの新規作成・置換や料金プランの変更は行いません。CloudFront用WAFのARNは`us-east-1`になりますが、アプリのリージョンは東京のままです。一度デプロイが成功すれば、通常のCDK更新では保存済みパラメータが再利用されます。料金プラン利用中は空文字で上書きしないでください。ACLがない新規環境では省略できます。

### CSPの配信方法

Freeプランはカスタムのレスポンスヘッダーポリシーに対応しないため、AWS管理の`SecurityHeadersPolicy`を利用します。料金プランのアップグレードは不要です（[プラン別機能](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html)）。

この管理ポリシーは`X-Content-Type-Options: nosniff`、`X-Frame-Options: SAMEORIGIN`、Strict-Transport-Security、Referrer-Policy、X-XSS-Protectionを付与します。別オリジンからの埋め込みは禁止されますが、同一オリジンからは許可されます。独自のPermissions-PolicyおよびHTTPヘッダーのCSPは付与しません。`frame-ancestors`はHTMLのmetaでは機能しないため、metaには追加しません。

スクリプト・スタイル・通信先のCSPは、CDKがビルド済みHTMLの`head`先頭へ追加します。Next.jsの初期化に必要なインラインスクリプトはHTMLごとのSHA-256ハッシュで許可し、`unsafe-inline`や`unsafe-eval`は使いません。Google FontsのCSS・フォント、QRコードのdata画像、領収書処理のblob画像を許可します。

通信先は同一オリジン、このスタックのAPI Gateway、東京リージョンのCognito、ReceiptsBucketの`/receipts/`配下に限定します。API ID・バケット名はデプロイ時に解決します。CORSがCloudFrontを参照するため、接続先の指定をHTML側へ分けてCDKの循環依存を避けています。HTMLのCSPと管理ポリシーのセキュリティヘッダーで保護します。

反映時はフロントエンドをビルドしてからCDKをデプロイしてください。既存のBucketDeploymentでCSP付きHTMLと静的ファイルをまとめて配信し、CloudFrontのキャッシュを無効化します。`apps/web/out`の直接S3同期ではHTMLのCSPが付かないため、このデプロイ経路を使用してください。追加の環境変数はありません。`pnpm dev`には本番CSPを適用しません。
