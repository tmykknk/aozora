/**
 * 勘定科目カテゴリ区分
 * 簿記の5大要素
 */
export type AccountCategory =
  | 'assets' // 資産
  | 'liabilities' // 負債
  | 'equity' // 純資産（元入金等）
  | 'revenue' // 収益（売上等）
  | 'expense'; // 費用（経費等）

/**
 * 勘定科目定義
 */
export interface Account {
  code: string;
  name: string;
  category: AccountCategory;
  description?: string;
}

/**
 * 仕訳データモデル (DynamoDB: JournalEntries テーブル)
 * PK: userId
 * SK: sk = entryDate#entryId
 */
export interface JournalEntry {
  userId: string;
  sk: string; // entryDate#entryId (例: 2026-03-15#c3b8a1f4-...)
  entryId: string; // UUID v4
  entryDate: string; // yyyy-mm-dd
  description: string; // 摘要
  debitAccount: string; // 借方勘定科目コード
  debitAmount: number; // 借方金額 (正の整数)
  creditAccount: string; // 貸方勘定科目コード
  creditAmount: number; // 貸方金額 (debitAmount と同値)
  memo?: string; // 補足メモ
  receiptKey?: string; // 紐付けた領収書のS3オブジェクトキー（1件）
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}

/**
 * 仕訳新規作成リクエスト入力値
 */
export interface CreateJournalEntryInput {
  receiptKey?: string;
  entryDate: string;
  description: string;
  debitAccount: string;
  debitAmount: number;
  creditAccount: string;
  creditAmount: number;
  memo?: string;
}

/**
 * 仕訳更新リクエスト入力値
 */
export interface UpdateJournalEntryInput {
  receiptKey?: string; // 省略時は既存の紐付けを維持
  entryDate: string;
  description: string;
  debitAccount: string;
  debitAmount: number;
  creditAccount: string;
  creditAmount: number;
  memo?: string;
  currentEntryDate?: string; // 更新前の取引日（日付変更時の旧SK特定用・省略可）
}

/**
 * 期間指定クエリパラメータ
 */
export interface DateRangeQueryParams {
  startDate?: string;
  endDate?: string;
  year?: string;
}

/**
 * 科目別集計行（BS/PL用）
 */
export interface AccountBalance {
  accountCode: string;
  accountName: string;
  category: AccountCategory;
  amount: number;
}

/**
 * 損益計算書 (PL: Profit and Loss Statement)
 * 収益合計 − 費用合計 = 当期純利益
 */
export interface ProfitAndLossStatement {
  fiscalYear: string;
  revenueAccounts: AccountBalance[];
  revenueTotal: number;
  expenseAccounts: AccountBalance[];
  expenseTotal: number;
  netIncome: number; // 当期純利益（売上総利益/純利益）
}

/**
 * 貸借対照表 (BS: Balance Sheet)
 * 資産合計 = 負債合計 + (元入金 + 当期純利益)
 */
export interface BalanceSheet {
  fiscalYear: string;
  asOfDate: string;
  assetAccounts: AccountBalance[];
  assetTotal: number;
  liabilityAccounts: AccountBalance[];
  liabilityTotal: number;
  equityAccounts: AccountBalance[];
  equityTotal: number; // 元入金などの純資産
  netIncome: number; // 当期純利益（PLより引き継ぎ）
  totalEquityAndLiabilities: number; // 負債合計 + (純資産合計 + 当期純利益)
  isBalanced: boolean; // 貸借一致フラグ: assetTotal === totalEquityAndLiabilities
}

/**
 * 月別売上（青色申告決算書2ページ「月別売上（収入）金額」転記用）
 * 収益科目（売上・雑収入）の貸方−借方を月ごとに集計する
 */
export interface MonthlySales {
  fiscalYear: string;
  months: { month: number; amount: number }[]; // 1〜12月の12件
  total: number;
}

/**
 * CSVエクスポート用行データ
 */
export interface JournalEntryCsvRow {
  取引日: string;
  借方勘定科目: string;
  借方金額: number;
  貸方勘定科目: string;
  貸方金額: number;
  摘要: string;
  メモ?: string;
}
