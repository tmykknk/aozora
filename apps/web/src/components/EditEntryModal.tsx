'use client';

import { useReceiptAttachment } from '@/lib/use-receipt-attachment';
import {
  type JournalEntry,
  type UpdateJournalEntryInput,
  validateJournalEntryInput,
} from '@aozora/shared';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import type React from 'react';
import { useEffect, useState } from 'react';
import { AccountSelect } from './AccountSelect';
import { ReceiptAttachment } from './ReceiptAttachment';

interface EditEntryModalProps {
  entry: JournalEntry | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: (id: string, input: UpdateJournalEntryInput) => Promise<void>;
  isLoading?: boolean;
}

export function EditEntryModal({
  entry,
  isOpen,
  onClose,
  onUpdate,
  isLoading = false,
}: EditEntryModalProps) {
  const [entryDate, setEntryDate] = useState('');
  const [description, setDescription] = useState('');
  const [debitAccount, setDebitAccount] = useState('');
  const [debitAmount, setDebitAmount] = useState<string>('');
  const [creditAccount, setCreditAccount] = useState('');
  const [creditAmount, setCreditAmount] = useState<string>('');
  const [memo, setMemo] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const attachment = useReceiptAttachment();
  const resetAttachment = attachment.reset;
  const [saving, setSaving] = useState(false);
  const busy = isLoading || saving || attachment.processing;

  useEffect(() => {
    resetAttachment();
    if (entry && isOpen) {
      setEntryDate(entry.entryDate);
      setDescription(entry.description);
      setDebitAccount(entry.debitAccount);
      setDebitAmount(entry.debitAmount.toString());
      setCreditAccount(entry.creditAccount);
      setCreditAmount(entry.creditAmount.toString());
      setMemo(entry.memo || '');
      setErrorMessage(null);
    }
  }, [entry, isOpen, resetAttachment]);

  if (!isOpen || !entry) return null;

  const numDebit = Number.parseInt(debitAmount, 10) || 0;
  const numCredit = Number.parseInt(creditAmount, 10) || 0;
  const isBalanced = numDebit > 0 && numDebit === numCredit;
  const difference = Math.abs(numDebit - numCredit);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErrorMessage(null);

    const input: UpdateJournalEntryInput = {
      entryDate,
      description: description.trim(),
      debitAccount,
      debitAmount: numDebit,
      creditAccount,
      creditAmount: numCredit,
      memo: memo.trim() || undefined,
      currentEntryDate: entry.entryDate, // 更新前の日付（旧SK特定用）
    };

    const validation = validateJournalEntryInput(input);
    if (!validation.isValid) {
      setErrorMessage(validation.errors.map((error) => error.message).join('、'));
      return;
    }

    setSaving(true);
    try {
      input.receiptKey = await attachment.upload(entryDate, numDebit);
      await onUpdate(entry.entryId, input);
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '仕訳の更新に失敗しました');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] overflow-y-auto w-full max-w-xl rounded-xl bg-white p-6 shadow-xl animate-in fade-in zoom-in-95">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-base font-semibold text-slate-800">仕訳の編集</h3>
          <button
            type="button"
            onClick={onClose}
            disabled={saving || isLoading}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {errorMessage && (
          <div className="mb-4 rounded-lg bg-red-50 p-3 text-xs text-red-700 border border-red-200 flex items-start space-x-2">
            <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <fieldset disabled={busy} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="edit-entryDate"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  取引日
                </label>
                <input
                  id="edit-entryDate"
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  required
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="edit-description"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  摘要
                </label>
                <input
                  id="edit-description"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 rounded-lg bg-slate-50 p-3.5 sm:grid-cols-2">
              {/* 借方 */}
              <div className="space-y-2">
                <span className="block text-xs font-bold text-sky-700">【借方】</span>
                <div>
                  <label htmlFor="edit-debitAccount" className="block text-xs text-slate-600 mb-1">
                    科目
                  </label>
                  <AccountSelect
                    id="edit-debitAccount"
                    value={debitAccount}
                    onChange={setDebitAccount}
                    className="w-full"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="edit-debitAmount" className="block text-xs text-slate-600 mb-1">
                    金額
                  </label>
                  <input
                    id="edit-debitAmount"
                    type="number"
                    min="1"
                    value={debitAmount}
                    onChange={(e) => setDebitAmount(e.target.value)}
                    required
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* 貸方 */}
              <div className="space-y-2 border-t border-slate-200 pt-3 sm:border-t-0 sm:border-l sm:pl-4 sm:pt-0">
                <span className="block text-xs font-bold text-slate-700">【貸方】</span>
                <div>
                  <label htmlFor="edit-creditAccount" className="block text-xs text-slate-600 mb-1">
                    科目
                  </label>
                  <AccountSelect
                    id="edit-creditAccount"
                    value={creditAccount}
                    onChange={setCreditAccount}
                    className="w-full"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="edit-creditAmount" className="block text-xs text-slate-600 mb-1">
                    金額
                  </label>
                  <input
                    id="edit-creditAmount"
                    type="number"
                    min="1"
                    value={creditAmount}
                    onChange={(e) => setCreditAmount(e.target.value)}
                    required
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="edit-memo" className="block text-xs font-medium text-slate-600 mb-1">
                メモ
              </label>
              <input
                id="edit-memo"
                type="text"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <ReceiptAttachment
              id="edit-receipt"
              attachment={attachment}
              existingKey={entry.receiptKey}
            />

            <div className="flex items-center justify-between pt-2">
              <div>
                {isBalanced ? (
                  <span className="flex items-center space-x-1 text-xs text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>貸借一致 OK</span>
                  </span>
                ) : (
                  <span className="text-xs text-amber-700">
                    差額: ¥{difference.toLocaleString()}
                  </span>
                )}
              </div>

              <div className="flex space-x-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  disabled={isLoading || !isBalanced}
                  className={`rounded-lg px-4 py-2 text-sm font-medium text-white shadow-sm transition ${
                    isLoading || !isBalanced
                      ? 'cursor-not-allowed bg-slate-400'
                      : 'bg-sky-600 hover:bg-sky-700'
                  }`}
                >
                  {saving || isLoading ? '領収書・仕訳を保存中...' : '更新する'}
                </button>
              </div>
            </div>
          </fieldset>
        </form>
      </div>
    </div>
  );
}
