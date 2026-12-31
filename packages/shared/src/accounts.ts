import type { Account, AccountCategory } from './types.js';

/**
 * 勘定科目のカテゴリ日本語表示名マッピング
 */
export const ACCOUNT_CATEGORY_LABELS: Record<AccountCategory, string> = {
  assets: '資産',
  liabilities: '負債',
  equity: '純資産',
  revenue: '収益',
  expense: '費用',
} as const;

/**
 * 標準勘定科目定義一覧
 * （DB化せずコード上で固定管理。追加が必要な場合はこの配列を拡張する）
 */
export const DEFAULT_ACCOUNTS = [
  // 資産 (assets)
  { code: 'cash', name: '現金', category: 'assets' },
  { code: 'ordinary_deposit', name: '普通預金', category: 'assets' },
  { code: 'owners_drawings', name: '事業主貸', category: 'assets' },
  { code: 'accounts_receivable', name: '売掛金', category: 'assets' },
  { code: 'prepaid_expenses', name: '前払費用', category: 'assets' },
  { code: 'tools_furniture_fixtures', name: '工具器具備品', category: 'assets' },

  // 負債 (liabilities)
  { code: 'accounts_payable', name: '買掛金', category: 'liabilities' },
  { code: 'accrued_expenses', name: '未払金', category: 'liabilities' },
  { code: 'owners_capital_borrowings', name: '事業主借', category: 'liabilities' },
  { code: 'advances_received', name: '前受金', category: 'liabilities' },

  // 純資産 (equity)
  { code: 'opening_capital', name: '元入金', category: 'equity' },

  // 収益 (revenue)
  { code: 'sales', name: '売上', category: 'revenue' },
  { code: 'miscellaneous_income', name: '雑収入', category: 'revenue' },

  // 費用 (expense)
  { code: 'purchases', name: '仕入', category: 'expense' },
  { code: 'rent', name: '地代家賃', category: 'expense' },
  { code: 'communication_expense', name: '通信費', category: 'expense' },
  { code: 'supplies_expense', name: '消耗品費', category: 'expense' },
  { code: 'depreciation_expense', name: '減価償却費', category: 'expense' },
  { code: 'payment_fee', name: '支払手数料', category: 'expense' },
  { code: 'travel_transportation', name: '旅費交通費', category: 'expense' },
  { code: 'entertainment_expense', name: '接待交際費', category: 'expense' },
  { code: 'books_periodicals', name: '新聞図書費', category: 'expense' },
  { code: 'training_expense', name: '研修費', category: 'expense' },
  { code: 'utilities', name: '水道光熱費', category: 'expense' },
  { code: 'taxes_and_dues', name: '租税公課', category: 'expense' },
  { code: 'miscellaneous_expense', name: '雑費', category: 'expense' },
] as const satisfies readonly Account[];

export type AccountCode = (typeof DEFAULT_ACCOUNTS)[number]['code'];

/**
 * 勘定科目コードによる高速参照マップ
 */
export const ACCOUNT_BY_CODE_MAP = new Map<string, Account>(
  DEFAULT_ACCOUNTS.map((account) => [account.code, account]),
);

/**
 * 勘定科目日本語名による高速参照マップ
 */
export const ACCOUNT_BY_NAME_MAP = new Map<string, Account>(
  DEFAULT_ACCOUNTS.map((account) => [account.name, account]),
);

/**
 * コードまたは名前から勘定科目を取得（見つからない場合はundefined）
 */
export function findAccount(identifier: string): Account | undefined {
  return ACCOUNT_BY_CODE_MAP.get(identifier) ?? ACCOUNT_BY_NAME_MAP.get(identifier);
}

/**
 * コードまたは名前で指定された勘定科目識別子を、正規のコードに変換する
 * （バリデーション済みの入力に対して使う想定。未登録科目ならエラー）
 */
export function normalizeAccountCode(identifier: string): string {
  const account = findAccount(identifier.trim());
  if (!account) {
    throw new Error(`未登録の勘定科目です: ${identifier}`);
  }
  return account.code;
}

/**
 * 指定カテゴリに属する勘定科目リストを取得
 */
export function getAccountsByCategory(category: AccountCategory): Account[] {
  return DEFAULT_ACCOUNTS.filter((acc) => acc.category === category);
}
