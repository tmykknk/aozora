import { App, Aspects } from 'aws-cdk-lib';
import { AozoraStack } from '../lib/aozora-stack.js';
import { NoDynamoDbIndexesAspect } from '../lib/aspects/no-dynamodb-indexes-aspect.js';

const app = new App();

// リージョンは ap-northeast-1（東京）固定
const env = {
  region: 'ap-northeast-1',
  account: process.env.CDK_DEFAULT_ACCOUNT,
};

const stack = new AozoraStack(app, 'AozoraStack', {
  env,
  description: 'Aozora Blue Return Bookkeeping Application Stack',
});

// コスト逸脱防止ガード: GSI/LSIが1つでも定義されていたら cdk synth / cdk deploy を失敗させる
Aspects.of(app).add(new NoDynamoDbIndexesAspect());

app.synth();
