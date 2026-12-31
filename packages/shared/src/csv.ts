import { DEFAULT_ACCOUNTS, findAccount } from './accounts.js';
import type { JournalEntry, JournalEntryCsvRow } from './types.js';

/**
 * CSVセル用エスケープ処理（カンマ、引用符、改行の対応）
 */
function escapeCsvCell(val: string | number | undefined | null): string {
  if (val === undefined || val === null) {
    return '';
  }
  const str = String(val);
  // 数式の開始文字（全角・先頭空白を含む）は文字列として出力する。
  if (
    typeof val === 'string' &&
    // biome-ignore lint/suspicious/noControlCharactersInRegex: 制御文字で数式の先頭判定を回避する入力を検出する。
    (/^[\s\u0000-\u001f]*[=+\-@＝＋－＠]/u.test(str) || /^[\t\r\n]/.test(str))
  ) {
    return `"'${str.replace(/"/g, '""')}"`;
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * 仕訳データをCSV用行データに変換する
 */
export function entryToCsvRow(entry: JournalEntry): JournalEntryCsvRow {
  const debitAcc = findAccount(entry.debitAccount);
  const creditAcc = findAccount(entry.creditAccount);

  return {
    取引日: entry.entryDate,
    借方勘定科目: debitAcc ? debitAcc.name : entry.debitAccount,
    借方金額: entry.debitAmount,
    貸方勘定科目: creditAcc ? creditAcc.name : entry.creditAccount,
    貸方金額: entry.creditAmount,
    摘要: entry.description,
    メモ: entry.memo ?? '',
  };
}

/**
 * 仕訳一覧をCSV文字列に変換する（UTF-8 BOM付きオプション対応）
 */
export function generateJournalCsv(entries: JournalEntry[], withBom = true): string {
  const headers = [
    '取引日',
    '借方勘定科目',
    '借方金額',
    '貸方勘定科目',
    '貸方金額',
    '摘要',
    'メモ',
  ];

  const lines: string[] = [headers.map(escapeCsvCell).join(',')];

  // 日付昇順、SK昇順でソート
  const sortedEntries = [...entries].sort((a, b) => a.sk.localeCompare(b.sk));

  for (const entry of sortedEntries) {
    const row = entryToCsvRow(entry);
    const line = [
      escapeCsvCell(row.取引日),
      escapeCsvCell(row.借方勘定科目),
      escapeCsvCell(row.借方金額),
      escapeCsvCell(row.貸方勘定科目),
      escapeCsvCell(row.貸方金額),
      escapeCsvCell(row.摘要),
      escapeCsvCell(row.メモ),
    ].join(',');
    lines.push(line);
  }

  const csvContent = lines.join('\r\n');
  return withBom ? `\uFEFF${csvContent}` : csvContent;
}

/**
 * 総勘定元帳CSVを生成する（UTF-8 BOM付きオプション対応）
 * 勘定科目ごとに仕訳を日付順に並べ、残高（借方−貸方の累計、借方残高が正）を付ける。
 * 1件の仕訳は借方科目・貸方科目の両方に1行ずつ現れる。
 */
export function generateGeneralLedgerCsv(entries: JournalEntry[], withBom = true): string {
  const headers = [
    '勘定科目',
    '取引日',
    '相手勘定科目',
    '摘要',
    '借方金額',
    '貸方金額',
    '残高',
    'メモ',
    '領収書キー',
  ];
  const lines: string[] = [headers.map(escapeCsvCell).join(',')];
  const sortedEntries = [...entries].sort((a, b) => a.sk.localeCompare(b.sk));

  for (const account of DEFAULT_ACCOUNTS) {
    let balance = 0;
    for (const entry of sortedEntries) {
      const isDebit = entry.debitAccount === account.code;
      const isCredit = entry.creditAccount === account.code;
      if (!isDebit && !isCredit) continue;

      const debitAmount = isDebit ? entry.debitAmount : 0;
      const creditAmount = isCredit ? entry.creditAmount : 0;
      balance += debitAmount - creditAmount;

      const counterAccount = findAccount(isDebit ? entry.creditAccount : entry.debitAccount);
      lines.push(
        [
          escapeCsvCell(account.name),
          escapeCsvCell(entry.entryDate),
          escapeCsvCell(counterAccount ? counterAccount.name : ''),
          escapeCsvCell(entry.description),
          escapeCsvCell(debitAmount),
          escapeCsvCell(creditAmount),
          escapeCsvCell(balance),
          escapeCsvCell(entry.memo ?? ''),
          escapeCsvCell(entry.receiptKey ?? ''),
        ].join(','),
      );
    }
  }

  const csvContent = lines.join('\r\n');
  return withBom ? `\uFEFF${csvContent}` : csvContent;
}
