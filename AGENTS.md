# AGENTS.md — 個人用複式簿記アプリ

このファイルは、このリポジトリで作業するすべてのAIコーディングエージェント向けの指示書です。実装を始める前に必ず読んでください。

## プロジェクト概要

個人利用のシンプルな複式簿記・青色申告記帳アプリ。バックエンドはAWSのフルサーバーレス構成とし、**月額コストを実質0円に抑えることを最優先の設計方針**とする。

## MVPスコープ（今回実装する範囲）

1. 仕訳（JournalEntry）のCRUD — 作成・一覧・編集・削除
2. 貸借対照表（BS）・損益計算書（PL）の自動集計・表示
3. 仕訳帳のCSVエクスポート（バックアップ／他ソフト連携用）

この3点をこの順で実装する。認証フローの本格運用、複数明細への分割仕訳、複数ユーザー対応は **今回のスコープ外**。勝手に範囲を広げないこと。

- 領収書アップロード機能（証憑保管）: 仕訳の登録・編集時にPresigned URL方式でReceiptsBucketへアップロードし、JournalEntryのreceiptKeyに1件を紐付ける。仕訳から期限付きURLで閲覧できる。仕訳の削除・添付の差し替えでも保管済みファイルは削除しない。

## リポジトリ構成（モノレポ）

```
.
├── apps/
│   ├── web/              # Next.js（静的書き出し）フロントエンド
│   └── api/              # Lambda関数（TypeScript）
├── infra/                # AWS CDK（TypeScript）— 全AWSリソース定義
├── packages/
│   └── shared/           # JournalEntry・勘定科目などの共有型定義
├── pnpm-workspace.yaml
└── package.json
```

## 技術スタックと固定方針（変更しないこと）

- パッケージマネージャ: **pnpm**（bun・npmは使わない）
- 言語: TypeScript で統一（フロント・バックエンド・IaCすべて）
- TypeScript型定義ルール: `any` 型の使用は禁止。型指定が不確定な場合は `unknown` を使用し、適宜型ガードを実装するか、適切な型定義・ジェネリクスを使用すること
- フロントエンド: Next.js（`output: 'export'` の静的書き出し）→ S3 + CloudFront
- API: API Gateway（HTTP API）+ Lambda
- DB: DynamoDB（テーブルは `JournalEntries` 1つのみ。詳細は `references/data-model.md`）
- 認証: Cognito（ポートフォリオ提示用に実装するが、実運用は1ユーザーのみ想定）
- IaC: AWS CDK（TypeScript）
- リージョン: **ap-northeast-1（東京）固定**
- CI/CD: GitHub Actions から `cdk deploy`

## 絶対に守ること（コスト・セキュリティの制約）

`references/data-model.md` に記載のDynamoDB設定は、無料枠に収まるよう決め打ちで確定済み。CDKで実装する際、以下を変更しないこと：

- テーブルクラス: DynamoDB Standard
- キャパシティモード: プロビジョニング済み、読み込み1 / 書き込み1（オートスケーリングは無効のまま）
- セカンダリインデックス（GSI/LSI）は作成しない — 追加コストの原因になる。日付範囲の絞り込みはソートキー（`entryDate#entryId`）の `begins_with` / `between` で行う
- 暗号化キーはAWS所有キーのまま（カスタマー管理KMSキーは有料なので使わない）
- 削除保護（Deletion Protection）は有効のまま

**環境変数・秘密情報の管理ルール**：実際の環境変数の値（`.env.local`）は人間側の開発者がローカルで管理する。AIエージェントに実環境変数の値（APIエンドポイントやCognito IDなど）を入力・読込させないこと。コード上には `.env.example` の形式でキー構造のテンプレートのみを用意する。

**IAMに関する重要な注意**：このプロジェクトの開発者アカウントは、IAM Identity Center経由で `AdministratorAccess` パーミッションセットを使ってAWSコンソールにログインしている。これは開発者本人がコンソール／CLIで作業するための**人間用**のアクセス許可であり、Lambdaがランタイムで引き受ける実行ロールとは完全に別の仕組みである。この `AdministratorAccess` を **Lambda関数の実行ロールに流用してはいけない**。CDKでLambda関数を定義する際は、必ずリソースを限定した最小権限の実行ロールを関数ごとに個別に付与すること。例：

- `JournalEntries` テーブルへの `dynamodb:GetItem` / `PutItem` / `Query` / `UpdateItem` / `DeleteItem` のみ（他テーブルへのアクセスや `*` は不可）
- 領収書用S3バケットへの `s3:PutObject` / `GetObject` のみ、対象バケットに限定
- `AdministratorAccess` や `iam:*` をLambda実行ロールにアタッチすることは禁止

## セキュリティ要件（絶対に守ること）

- API Gatewayの全ルートは **Cognito JWT Authorizer** で保護すること。認証なしで仕訳の読み書きができるエンドポイントを作らない
- Cognito User Poolは **セルフサインアップを無効化** する。ユーザーは開発者本人1人のみで、管理者コマンド（`aws cognito-idp admin-create-user` 等）で手動作成する運用とする
- フロントエンド用S3バケットは **ブロックパブリックアクセスを有効化** し、CloudFrontの **Origin Access Control (OAC)** 経由でのみ読み取り可能にする。バケットを直接インターネットに公開しない
- 領収書等を置くS3バケットも同様に非公開とし、Lambda経由（発行した署名付きURL等）以外からのアクセスを許可しない
- ローカル開発以外の場所（コード内、リポジトリ）にAWSの長期アクセスキーを一切保存しない。ローカルはIAM Identity Center経由のSSOセッションのみを使う

## デプロイ運用（当面の方針）

CI/CD（GitHub Actionsからの自動デプロイ）は当面整備しない。開発者のローカル環境からSSOセッションで認証し、`cdk deploy` を手動実行する運用とする。GitHub ActionsからのOIDC連携は、MVPが安定した後の別タスクとして扱う。

## コマンド

- 開発: `pnpm dev`（`apps/web`）
- ビルド: `pnpm build`
- デプロイ: `pnpm deploy`
- 型チェック: `pnpm typecheck`
- リンター検証・自動修正: `pnpm lint` / `pnpm lint --fix`
- フォーマット検証・自動修正: `pnpm format:check` / `pnpm format`

## 実装の進め方

1. `packages/shared` に型定義（`JournalEntry`, `Account`, `AccountCategory`）を作成
2. `infra/`（DynamoDB, Cognito, API Gateway, Lambda, S3/CloudFront）を実装。  
   - DynamoDBテーブルは `references/data-model.md` の設定通りに新規作成として定義する
   - スタック内のDynamoDBテーブルにGSI/LSIが1つでも定義されていたら `cdk synth`/`cdk deploy` を失敗させるCDK Aspect（コスト逸脱防止のガード）を実装し、`infra/` に組み込む
3. `apps/api` に仕訳CRUDのLambdaハンドラを実装
4. `apps/web` に一覧・入力フォームUIを実装（`.env.example` を参考に開発者がローカルで `.env.local` を設定）
5. BS/PL集計ロジックとCSVエクスポートを実装
6. コード修正・機能追加を完了する際は、必ず `pnpm typecheck`、`pnpm lint --fix`、`pnpm format` を順に実行し、型エラー・構文エラー・スタイルの崩れをすべて解消・修復すること  
7. コストに影響する変更（新規AWSリソースの追加、GSI追加、キャパシティ変更など）を行う必要が出てきた場合は、実装を進める前に必ずユーザーに確認する

## 不明点がある場合

上記のいずれかと矛盾する判断が必要になった場合、または仕様が曖昧な場合は、実装を進めずユーザーに確認すること。特にAWSリソースの追加・変更を伴う判断は必ず確認を取る。
