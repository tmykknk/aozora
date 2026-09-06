# 環境セットアップ手順

このドキュメントは、実装エージェント（Claude Code等）向けの `AGENTS.md` / `SKILL.md` とは別に、**開発者本人がAWSアカウント側で行う初期セットアップ**をまとめたものです。エージェントに実装を依頼する前に、この内容が完了している必要があります。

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

## 関連ファイル

- `AGENTS.md` — 実装エージェント向けの方針・制約・コマンド一覧
- `SKILL.md` — このアプリの実装・保守用スキル
- `references/data-model.md` — DynamoDBスキーマ・勘定科目マスタ・BS/PL計算ロジック・CSV仕様の詳細
