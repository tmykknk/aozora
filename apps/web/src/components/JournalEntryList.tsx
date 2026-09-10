'use client';
import { Amount } from './Amount';
import { ReceiptViewButton } from './ReceiptViewButton';
import { Button } from './ui/Button';
import { Select } from './ui/Select';

import { type JournalEntry, findAccount } from '@aozora/shared';
import { Calendar, Edit3, Trash2 } from 'lucide-react';

interface JournalEntryListProps {
  entries: JournalEntry[];
  isLoading: boolean;
  onEdit: (entry: JournalEntry) => void;
  onDelete: (entry: JournalEntry) => Promise<void>;
  filterYear: string;
  onFilterYearChange: (year: string) => void;
}

export function JournalEntryList({
  entries,
  isLoading,
  onEdit,
  onDelete,
  filterYear,
  onFilterYearChange,
}: JournalEntryListProps) {
  const currentYear = new Date().getFullYear();
  const yearOptions = [
    currentYear.toString(),
    (currentYear - 1).toString(),
    (currentYear - 2).toString(),
  ];

  return (
    <div className="border-b border-border-strong py-8 sm:py-section">
      {/* ツールバー */}
      <div className="flex flex-wrap items-center justify-between border-b border-border-strong py-5">
        <div className="flex items-center space-x-2">
          <Calendar className="h-4 w-4 text-primary" />
          <h2 className="text-xl font-bold text-foreground">仕訳帳一覧 ({entries.length} 件)</h2>
        </div>

        {/* 年度切り替えセレクタ */}
        <div className="flex items-center space-x-2 text-xs">
          <label htmlFor="filterYear" className="text-foreground">
            表示年度:
          </label>
          <Select
            id="filterYear"
            value={filterYear}
            onChange={(e) => onFilterYearChange(e.target.value)}
            variant="filter"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}年度
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* テーブル本体 */}
      <div className="overflow-x-auto">
        <table className="min-w-ledger w-full text-left text-sm [&_td]:align-top [&_td:first-child]:pl-0 [&_td:last-child]:pr-0 [&_th:first-child]:pl-0 [&_th:last-child]:pr-0">
          <caption className="sr-only">{filterYear}年度の仕訳帳</caption>
          <thead className="border-b border-border-strong bg-canvas text-foreground">
            <tr>
              <th className="px-4 py-5 text-xs font-normal text-foreground-muted">取引日</th>
              <th className="px-4 py-5 text-xs font-normal text-foreground-muted">
                借方（科目 / 金額）
              </th>
              <th className="px-4 py-5 text-xs font-normal text-foreground-muted">
                貸方（科目 / 金額）
              </th>
              <th className="px-4 py-5 text-xs font-normal text-foreground-muted">摘要</th>
              <th className="px-4 py-5 text-xs font-normal text-foreground-muted">メモ</th>
              <th className="px-4 py-5 text-right text-xs font-normal text-foreground-muted">
                操作
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-strong">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-foreground-muted">
                  読み込み中...
                </td>
              </tr>
            ) : entries.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-foreground-muted">
                  {filterYear}年度の仕訳データはまだ登録されていません。
                </td>
              </tr>
            ) : (
              entries.map((entry) => {
                const debitAcc = findAccount(entry.debitAccount);
                const creditAcc = findAccount(entry.creditAccount);

                return (
                  <tr key={entry.entryId} className="hover:bg-canvas">
                    {/* 取引日 */}
                    <td className="whitespace-nowrap px-4 py-6 font-amount font-normal text-foreground">
                      {entry.entryDate}
                    </td>

                    {/* 借方 */}
                    <td className="px-4 py-6">
                      <div className="font-normal text-foreground">
                        {debitAcc ? debitAcc.name : entry.debitAccount}
                      </div>
                      <Amount
                        value={entry.debitAmount}
                        className="mt-2 block whitespace-nowrap text-xs"
                      />
                    </td>

                    {/* 貸方 */}
                    <td className="px-4 py-6">
                      <div className="font-normal text-foreground">
                        {creditAcc ? creditAcc.name : entry.creditAccount}
                      </div>
                      <Amount
                        value={entry.creditAmount}
                        className="mt-2 block whitespace-nowrap text-xs"
                      />
                    </td>

                    {/* 摘要 */}
                    <td className="max-w-xs whitespace-normal break-words px-4 py-6 font-normal text-foreground">
                      {entry.description}
                    </td>

                    {/* メモ */}
                    <td className="max-w-xs whitespace-normal break-words px-4 py-6 text-xs text-foreground-muted">
                      {entry.memo || '-'}
                    </td>

                    {/* 操作 */}
                    <td className="whitespace-nowrap px-4 py-6 text-right">
                      <div className="flex items-center justify-end space-x-1">
                        {entry.receiptKey && <ReceiptViewButton receiptKey={entry.receiptKey} />}
                        <Button
                          type="button"
                          onClick={() => onEdit(entry)}
                          title="編集"
                          className="min-h-0"
                          variant="link"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                `「${entry.description} (¥${entry.debitAmount.toLocaleString()})」を削除しますか？`,
                              )
                            ) {
                              onDelete(entry);
                            }
                          }}
                          title="削除"
                          className="min-h-0"
                          variant="link"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
