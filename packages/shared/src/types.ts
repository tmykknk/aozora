/**
 * 勘定科目の5大カテゴリ区分
 */
export type AccountCategory =
  | 'assets' // 資産
  | 'liabilities' // 負債
  | 'equity' // 純資産
  | 'revenue' // 収益
  | 'expense'; // 費用

/**
 * 勘定科目定義
 */
export interface Account {
  /** 勘定科目コード（例: 'cash', 'ordinary_deposit'） */
  code: string;
  /** 勘定科目名（日本語表示名、例: '現金', '普通預金'） */
  name: string;
  /** 勘定科目カテゴリ */
  category: AccountCategory;
  /** 説明（任意） */
  description?: string;
}

/**
 * 仕訳（JournalEntry）データモデル
 * DynamoDB テーブル `JournalEntries` の1レコードに対応
 */
export interface JournalEntry {
  /** パーティションキー (PK): ユーザー識別子（Cognito sub等） */
  userId: string;
  /** ソートキー (SK): `entryDate#entryId`（例: `2026-09-05#01J8Z3K9QG7X8VNPZ6R4M2T1AB`） */
  sk: string;
  /** 一意ID (ULID): SKと重複格納。フロントでの参照・操作用 */
  entryId: string;
  /** 取引日 (`yyyy-mm-dd`) */
  entryDate: string;
  /** 摘要 */
  description: string;
  /** 借方勘定科目コード（または勘定科目名） */
  debitAccount: string;
  /** 借方金額（正の整数） */
  debitAmount: number;
  /** 貸方勘定科目コード（または勘定科目名） */
  creditAccount: string;
  /** 貸方金額（正の整数、debitAmountと一致すること） */
  creditAmount: number;
  /** メモ（任意） */
  memo?: string;
  /** 作成日時 (ISO8601 UTC) */
  createdAt: string;
  /** 更新日時 (ISO8601 UTC) */
  updatedAt: string;
}

/**
 * 仕訳作成リクエスト入力値
 */
export interface CreateJournalEntryInput {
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
  entryDate: string;
  description: string;
  debitAccount: string;
  debitAmount: number;
  creditAccount: string;
  creditAmount: number;
  memo?: string;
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
 * CSVエクスポート用行データ
 */
export interface JournalEntryCsvRow {
  取引日: string;
  借方勘定科目: string;
  借方金額: number;
  貸方勘定科目: string;
  貸方金額: number;
  摘要: string;
}
