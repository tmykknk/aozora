# データモデル詳細

## DynamoDB: `JournalEntries` テーブル

- テーブル名: `JournalEntries`
- パーティションキー (PK): `userId` (String) — 個人利用のため固定値、またはCognitoの `sub` をそのまま使う
- ソートキー (SK): `entryDate#entryId` (String) — 例: `2026-09-05#01J8Z3K9QG7X8VNPZ6R4M2T1AB`（`entryId` はULIDを推奨。時系列ソートと一意性を両立できる）

以下の設定値で固定し、CDKで再現すること（無料枠に収めるための決め打ち設定。変更しない）：

- テーブルクラス: DynamoDB Standard
- キャパシティモード: プロビジョニング済み、読み込み1 RCU / 書き込み1 WCU、オートスケーリング無効
- セカンダリインデックス（GSI/LSI）: 作成しない
- 保管時の暗号化: AWS所有キー（カスタマー管理KMSキーは使わない）
- 削除保護（Deletion Protection）: 有効

`AGENTS.md` にも同じ制約を記載しているので、変更が必要になった場合は両方のファイルを更新すること。

### 属性一覧

| 属性名 | 型 | 説明 |
|---|---|---|
| `userId` | String | PK |
| `entryDate#entryId` | String | SK |
| `entryId` | String (ULID) | 一意ID（SKと重複格納。フロントでの参照用） |
| `entryDate` | String (`yyyy-mm-dd`) | 取引日 |
| `description` | String | 摘要 |
| `debitAccount` | String | 借方勘定科目コード |
| `debitAmount` | Number | 借方金額 |
| `creditAccount` | String | 貸方勘定科目コード |
| `creditAmount` | Number | 貸方金額（保存時に `debitAmount` と同額であることを検証する） |
| `memo` | String（任意） | メモ |
| `createdAt` | String (ISO8601) | 作成日時 |
| `updatedAt` | String (ISO8601) | 更新日時 |

### 制約

- 1仕訳＝借方1行・貸方1行のみ。複数明細への分割仕訳（例: 1つの取引を複数科目に按分する）はMVPスコープ外。
- `debitAmount === creditAmount` をAPI側で必ず検証してから書き込む。
- `entryDate` を変更する更新は、SKが変わるためDynamoDB上は「削除＋新規作成」として扱う。

### クエリパターン（GSIなしで完結させる）

- 年度・期間指定の一覧取得: `Query PK=userId, SK BETWEEN "<fiscalYearStart>" AND "<fiscalYearEnd>#￿"`（`#` の直後は最大文字コードのダミー文字を使い範囲の終端を確実に含める、または `begins_with` を年単位で使う）
- 全件取得してBS/PLを集計する場合も、同じクエリで対象年度分を取得し、Lambda側でカテゴリ別に合算する（DB側での集計は行わない）

## 勘定科目マスタ（DB化せずコードで固定管理）

`packages/shared/src/accounts.ts` に、以下のカテゴリ区分を持つ定数として定義する。ユーザーが将来的に科目を増やす場合もこのファイルを編集する運用とし、DynamoDBテーブルは増やさない。

- **資産 (assets)**: 現金, 普通預金, 事業主貸, 売掛金, 工具器具備品
- **負債 (liabilities)**: 買掛金, 未払金, 事業主借, 前受金
- **純資産 (equity)**: 元入金
- **収益 (revenue)**: 売上, 雑収入
- **費用 (expense)**: 仕入, 地代家賃, 通信費, 消耗品費, 減価償却費, 支払手数料, 旅費交通費, 接待交際費, 新聞図書費, 研修費, 水道光熱費, 租税公課, 雑費

各科目オブジェクトに `category`（上記5区分のいずれか）のタグを持たせ、BS/PL集計時にこのタグで振り分ける。

## BS/PL計算ロジック

- **損益計算書 (PL)**: 収益合計 − 費用合計 = 当期純利益
- **貸借対照表 (BS)**: 資産合計 = 負債合計 +（元入金 + 当期純利益）
- **検算**: レポート生成時に「借方金額の合計 === 貸方金額の合計」を必ずassertし、不一致の場合は集計結果を返さずエラーを返す（複式簿記の貸借一致の原則）

## CSVエクスポート仕様

仕訳帳形式（バックアップ・他ソフト連携用）。列の順序は以下で固定する。

```
取引日,借方勘定科目,借方金額,貸方勘定科目,貸方金額,摘要
2026-09-05,通信費,3000,普通預金,3000,インターネット利用料
```

- 文字コード: UTF-8（BOM付き）— Excelで開いた際の文字化けを防ぐため
- 改行コード: CRLF
- 用途: 日次バックアップ、freee・やよい等の他ソフトへの手動インポート、確定申告書等作成コーナーへ入力する際の手元控え

## 領収書アップロード（仕訳への紐付け）

- 既存の非公開 `ReceiptsBucket` にブラウザから直接PUTする。Cognito JWTで保護された `POST /receipts/upload-url` が、有効期限300秒のPresigned URLとS3キーを返す。
- リクエスト: `{ entryDate, amount, counterparty, fileExtension }`。日付は有効な `yyyy-mm-dd`、金額は正の安全な整数、取引先は空白のみ不可、拡張子は `pdf/jpg/jpeg/png` に限定する。
- S3キー命名規則（**日付→金額→取引先の順序を厳守**）:

```text
receipts/{userId}/{entryDate}_{amount}_{counterparty}_{ulid}.{fileExtension}
```

- `userId` は認証済みCognito JWTの `sub` から取得する。`ulid` はサーバーで毎回生成する。
- 取引先名は前後の空白を除去し、日本語は保持する。区切り文字の混入を防ぐため、`%`、`/`、`_`、バックスラッシュおよび制御文字を `%HH` 形式にエスケープする。キー全体がUTF-8で1024バイトを超える入力は拒否する。
- JPEG/PNG画像はブラウザのCanvas APIで長辺最大2000pxに縮小し、JPEG（quality 0.8、拡張子 `jpg`）として保管する。PDFは変換しない。
- 仕訳の登録・編集時に任意の領収書1件をアップロードし、`JournalEntry.receiptKey`（省略可のString）にS3キーを保存する。日付・金額は仕訳から引き継ぎ、添付時に取引先を入力する。独立したアップロード画面は仕訳画面へ統合する。
- 作成・更新APIは自身の `receipts/{userId}/` 配下の命名規則に従うキーのみ受け付ける。更新時に `receiptKey` が省略された場合は既存の紐付けを維持し、日付変更時も引き継ぐ。既存ファイル名は仕訳の編集に連動して変更しない。
- Cognito JWTで保護した `POST /receipts/view-url` に `{ key }` を送り、所有者を検証した有効期限300秒の閲覧URLを取得する。Lambdaには対象バケットの `receipts/*` への `s3:PutObject` / `s3:GetObject` のみを付与する。
- ファイルのPUTが成功してから仕訳を保存する。仕訳保存が失敗した場合は、同じフォーム・同じ添付情報での再試行時にアップロード済みキーを再利用する。キャンセル・差し替え・仕訳削除時も保管済みファイルは削除しない。
- CORSでは `http://localhost:3000` とCloudFrontのHTTPSドメインからのPUTを許可する。
- 保存期間を確保するため、既存バケットにライフサイクルによる自動削除を追加しない。非公開設定と `RemovalPolicy.RETAIN` を維持する。
