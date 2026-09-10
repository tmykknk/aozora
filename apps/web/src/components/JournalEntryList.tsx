'use client';
import { ReceiptViewButton } from './ReceiptViewButton';

import { type JournalEntry, findAccount } from '@aozora/shared';
import { Calendar, Edit3, Trash2 } from 'lucide-react';
import React from 'react';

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
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {/* ツールバー */}
      <div className="flex flex-wrap items-center justify-between border-b border-slate-100 px-5 py-3.5 bg-slate-50/60">
        <div className="flex items-center space-x-2">
          <Calendar className="h-4 w-4 text-sky-600" />
          <h2 className="text-sm font-semibold text-slate-800">仕訳帳一覧 ({entries.length} 件)</h2>
        </div>

        {/* 年度切り替えセレクタ */}
        <div className="flex items-center space-x-2 text-xs">
          <label htmlFor="filterYear" className="text-slate-600">
            表示年度:
          </label>
          <select
            id="filterYear"
            value={filterYear}
            onChange={(e) => onFilterYearChange(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800 shadow-sm focus:border-sky-500 focus:outline-none"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}年度
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* テーブル本体 */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-700">
          <thead className="border-b border-slate-200 bg-slate-100/75 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">取引日</th>
              <th className="px-4 py-3 font-semibold">借方（科目 / 金額）</th>
              <th className="px-4 py-3 font-semibold">貸方（科目 / 金額）</th>
              <th className="px-4 py-3 font-semibold">摘要</th>
              <th className="px-4 py-3 font-semibold">メモ</th>
              <th className="px-4 py-3 font-semibold text-right">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400">
                  読み込み中...
                </td>
              </tr>
            ) : entries.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400">
                  {filterYear}年度の仕訳データはまだ登録されていません。
                </td>
              </tr>
            ) : (
              entries.map((entry) => {
                const debitAcc = findAccount(entry.debitAccount);
                const creditAcc = findAccount(entry.creditAccount);

                return (
                  <tr key={entry.entryId} className="hover:bg-sky-50/40 transition-colors">
                    {/* 取引日 */}
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-600 font-medium">
                      {entry.entryDate}
                    </td>

                    {/* 借方 */}
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">
                        {debitAcc ? debitAcc.name : entry.debitAccount}
                      </div>
                      <div className="font-mono text-sky-700 text-xs">
                        ¥{entry.debitAmount.toLocaleString()}
                      </div>
                    </td>

                    {/* 貸方 */}
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">
                        {creditAcc ? creditAcc.name : entry.creditAccount}
                      </div>
                      <div className="font-mono text-slate-600 text-xs">
                        ¥{entry.creditAmount.toLocaleString()}
                      </div>
                    </td>

                    {/* 摘要 */}
                    <td className="px-4 py-3 text-slate-800 font-medium max-w-xs truncate">
                      {entry.description}
                    </td>

                    {/* メモ */}
                    <td className="px-4 py-3 text-slate-500 max-w-xs truncate text-[11px]">
                      {entry.memo || '-'}
                    </td>

                    {/* 操作 */}
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="flex items-center justify-end space-x-1">
                        {entry.receiptKey && <ReceiptViewButton receiptKey={entry.receiptKey} />}
                        <button
                          type="button"
                          onClick={() => onEdit(entry)}
                          title="編集"
                          className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-sky-600 transition"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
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
                          className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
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
