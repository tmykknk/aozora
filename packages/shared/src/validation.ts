import { findAccount } from './accounts.js';
import type { CreateJournalEntryInput, UpdateJournalEntryInput } from './types.js';

/**
 * DynamoDBのソートキー (SK) を生成する
 * 形式: `${entryDate}#${entryId}`
 */
export function formatSortKey(entryDate: string, entryId: string): string {
  return `${entryDate}#${entryId}`;
}

/**
 * DynamoDBのソートキー (SK) から取引日とentryIdを分解する
 */
export function parseSortKey(sk: string): { entryDate: string; entryId: string } | null {
  const hashIndex = sk.indexOf('#');
  if (hashIndex === -1) {
    return null;
  }
  return {
    entryDate: sk.slice(0, hashIndex),
    entryId: sk.slice(hashIndex + 1),
  };
}

/**
 * 指定年のSK範囲クエリ用パラメータを取得する
 * 例: 2026年の場合、'2026-01-01' から '2026-12-31#\uffff' まで
 */
export function getYearSortKeyRange(year: string | number): {
  startKey: string;
  endKey: string;
} {
  const y = String(year);
  return {
    startKey: `${y}-01-01`,
    endKey: `${y}-12-31#\uffff`,
  };
}

/**
 * 任意の日付範囲のSK範囲クエリ用パラメータを取得する
 */
export function getDateRangeSortKeyRange(
  startDate: string,
  endDate: string,
): { startKey: string; endKey: string } {
  return {
    startKey: startDate,
    endKey: `${endDate}#\uffff`,
  };
}

/**
 * 日付文字列が yyyy-mm-dd 形式かつ有効な日付かを検証する
 */
export function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || dateStr.startsWith('0000-')) {
    return false;
  }
  const date = new Date(dateStr);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === dateStr;
}

export interface ValidationError {
  field: string;
  message: string;
}

/**
 * 仕訳入力値（作成・更新）のバリデーション
 * 以下の制約を検証：
 * 1. 取引日が有効な yyyy-mm-dd 形式であること
 * 2. 摘要が入力されていること
 * 3. 借方勘定科目・貸方勘定科目が指定されており、存在する科目であること
 * 4. 借方金額・貸方金額が1以上の整数であること
 * 5. 借方金額と貸方金額が完全に一致すること（debitAmount === creditAmount）
 */
export function validateJournalEntryInput(input: unknown):
  | {
      isValid: true;
      errors: ValidationError[];
      input: CreateJournalEntryInput & UpdateJournalEntryInput;
    }
  | { isValid: false; errors: ValidationError[] } {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return {
      isValid: false,
      errors: [{ field: 'body', message: '仕訳はオブジェクトで指定してください。' }],
    };
  }
  const value = input as Record<string, unknown>;
  return validateJournalFields(value);
}

export const MAX_DESCRIPTION_LENGTH = 500;
export const MAX_MEMO_LENGTH = 2000;

function validateJournalFields(
  input: Record<string, unknown>,
): ReturnType<typeof validateJournalEntryInput> {
  const errors: ValidationError[] = [];
  if (typeof input.description === 'string' && input.description.length > MAX_DESCRIPTION_LENGTH) {
    errors.push({
      field: 'description',
      message: `摘要は${MAX_DESCRIPTION_LENGTH}文字以下で入力してください。`,
    });
  }
  if (
    input.memo !== undefined &&
    (typeof input.memo !== 'string' || input.memo.length > MAX_MEMO_LENGTH)
  ) {
    errors.push({
      field: 'memo',
      message: `メモは${MAX_MEMO_LENGTH}文字以下の文字列で入力してください。`,
    });
  }
  if (
    input.currentEntryDate !== undefined &&
    (typeof input.currentEntryDate !== 'string' || !isValidDateString(input.currentEntryDate))
  ) {
    errors.push({ field: 'currentEntryDate', message: '更新前の取引日が不正です。' });
  }
  if (
    input.receiptKey !== undefined &&
    (typeof input.receiptKey !== 'string' || input.receiptKey.length > 1024)
  ) {
    errors.push({ field: 'receiptKey', message: '領収書キーが不正です。' });
  }

  // 1. 取引日検証
  if (!input.entryDate || typeof input.entryDate !== 'string') {
    errors.push({ field: 'entryDate', message: '取引日は必須です。' });
  } else if (!isValidDateString(input.entryDate)) {
    errors.push({
      field: 'entryDate',
      message: '取引日は正しい日付形式（yyyy-mm-dd）で入力してください。',
    });
  }

  // 2. 摘要検証
  if (
    !input.description ||
    typeof input.description !== 'string' ||
    input.description.trim() === ''
  ) {
    errors.push({ field: 'description', message: '摘要は必須です。' });
  }

  // 3. 借方勘定科目検証
  if (
    !input.debitAccount ||
    typeof input.debitAccount !== 'string' ||
    input.debitAccount.trim() === ''
  ) {
    errors.push({ field: 'debitAccount', message: '借方勘定科目は必須です。' });
  } else if (!findAccount(input.debitAccount.trim())) {
    errors.push({
      field: 'debitAccount',
      message: `借方勘定科目「${input.debitAccount}」は未登録の科目です。`,
    });
  }

  // 貸方勘定科目検証
  if (
    !input.creditAccount ||
    typeof input.creditAccount !== 'string' ||
    input.creditAccount.trim() === ''
  ) {
    errors.push({ field: 'creditAccount', message: '貸方勘定科目は必須です。' });
  } else if (!findAccount(input.creditAccount.trim())) {
    errors.push({
      field: 'creditAccount',
      message: `貸方勘定科目「${input.creditAccount}」は未登録の科目です。`,
    });
  }

  // 4. 金額検証
  const isPositiveInteger = (val: unknown): val is number =>
    typeof val === 'number' && Number.isSafeInteger(val) && val > 0;

  if (!isPositiveInteger(input.debitAmount)) {
    errors.push({
      field: 'debitAmount',
      message: '借方金額は1以上の整数で入力してください。',
    });
  }

  if (!isPositiveInteger(input.creditAmount)) {
    errors.push({
      field: 'creditAmount',
      message: '貸方金額は1以上の整数で入力してください。',
    });
  }

  // 5. 貸借一致検証 (debitAmount === creditAmount)
  if (
    isPositiveInteger(input.debitAmount) &&
    isPositiveInteger(input.creditAmount) &&
    input.debitAmount !== input.creditAmount
  ) {
    errors.push({
      field: 'creditAmount',
      message: '借方金額と貸方金額が一致していません（貸借一致の原則）。',
    });
  }

  if (errors.length) return { isValid: false, errors };
  return {
    isValid: true,
    errors,
    input: input as unknown as CreateJournalEntryInput & UpdateJournalEntryInput,
  };
}
