'use client';

import { useReceiptAttachment } from '@/lib/use-receipt-attachment';
import { type CreateJournalEntryInput, validateJournalEntryInput } from '@aozora/shared';
import { AlertCircle, CheckCircle2, PlusCircle } from 'lucide-react';
import type React from 'react';
import { useState } from 'react';
import { AccountSelect } from './AccountSelect';
import { ReceiptAttachment } from './ReceiptAttachment';

interface JournalEntryFormProps {
  onSubmit: (input: CreateJournalEntryInput) => Promise<void>;
  isLoading?: boolean;
}

export function JournalEntryForm({ onSubmit, isLoading = false }: JournalEntryFormProps) {
  const today = new Date().toISOString().split('T')[0];

  const [entryDate, setEntryDate] = useState(today);
  const [description, setDescription] = useState('');
  const [debitAccount, setDebitAccount] = useState('');
  const [debitAmount, setDebitAmount] = useState<string>('');
  const [creditAccount, setCreditAccount] = useState('');
  const [creditAmount, setCreditAmount] = useState<string>('');
  const [memo, setMemo] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const attachment = useReceiptAttachment();
  const [saving, setSaving] = useState(false);
  const busy = isLoading || saving || attachment.processing;

  const numDebit = Number.parseInt(debitAmount, 10) || 0;
  const numCredit = Number.parseInt(creditAmount, 10) || 0;
  const isBalanced = numDebit > 0 && numDebit === numCredit;
  const difference = Math.abs(numDebit - numCredit);

  // 借方金額を入力した時、貸方金額が未入力または同額だった場合は自動補完
  const handleDebitAmountChange = (val: string) => {
    setDebitAmount(val);
    if (!creditAmount || creditAmount === debitAmount) {
      setCreditAmount(val);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErrorMessage(null);

    const input: CreateJournalEntryInput = {
      entryDate,
      description: description.trim(),
      debitAccount,
      debitAmount: numDebit,
      creditAccount,
      creditAmount: numCredit,
      memo: memo.trim() || undefined,
    };

    const validation = validateJournalEntryInput(input);
    if (!validation.isValid) {
      setErrorMessage(validation.errors.map((error) => error.message).join('、'));
      return;
    }

    setSaving(true);
    try {
      input.receiptKey = await attachment.upload(entryDate, numDebit);
      await onSubmit(input);
      attachment.reset();
      // 成功したら摘要や金額をリセット（日付や科目は連続入力しやすいように一部維持）
      setDescription('');
      setDebitAmount('');
      setCreditAmount('');
      setMemo('');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '仕訳の登録に失敗しました');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
        <h2 className="flex items-center space-x-2 text-base font-semibold text-slate-800">
          <PlusCircle className="h-5 w-5 text-sky-600" />
          <span>新しい仕訳の登録</span>
        </h2>
        {/* リアルタイム貸借一致インジケーター */}
        {numDebit > 0 && (
          <div className="flex items-center space-x-1 text-xs">
            {isBalanced ? (
              <span className="flex items-center space-x-1 rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>貸借一致 OK (¥{numDebit.toLocaleString()})</span>
              </span>
            ) : (
              <span className="flex items-center space-x-1 rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-700">
                <AlertCircle className="h-3.5 w-3.5" />
                <span>貸借差額 ¥{difference.toLocaleString()}</span>
              </span>
            )}
          </div>
        )}
      </div>

      {errorMessage && (
        <div className="mb-4 rounded-lg bg-red-50 p-3 text-xs text-red-700 border border-red-200 flex items-start space-x-2">
          <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <fieldset disabled={busy} className="space-y-4">
          {/* 取引日 & 摘要 */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="entryDate" className="block text-xs font-medium text-slate-600 mb-1">
                取引日 <span className="text-red-500">*</span>
              </label>
              <input
                id="entryDate"
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                required
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="description"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                摘要（内容） <span className="text-red-500">*</span>
              </label>
              <input
                id="description"
                type="text"
                placeholder="例: AWS利用料、カフェ代、売上振込など"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
            </div>
          </div>

          {/* 借方（左） & 貸方（右） */}
          <div className="grid grid-cols-1 gap-4 rounded-lg bg-slate-50 p-3.5 sm:grid-cols-2">
            {/* 借方 (Debit) */}
            <div className="space-y-2">
              <span className="block text-xs font-bold uppercase tracking-wider text-sky-700">
                【借方】（左側: 資産の増加・費用の発生）
              </span>
              <div>
                <label
                  htmlFor="debitAccount"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  勘定科目 <span className="text-red-500">*</span>
                </label>
                <AccountSelect
                  id="debitAccount"
                  value={debitAccount}
                  onChange={setDebitAccount}
                  className="w-full"
                  required
                />
              </div>
              <div>
                <label
                  htmlFor="debitAmount"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  金額（円） <span className="text-red-500">*</span>
                </label>
                <input
                  id="debitAmount"
                  type="number"
                  min="1"
                  placeholder="0"
                  value={debitAmount}
                  onChange={(e) => handleDebitAmountChange(e.target.value)}
                  required
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 font-mono focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
                />
              </div>
            </div>

            {/* 貸方 (Credit) */}
            <div className="space-y-2 border-t border-slate-200 pt-3 sm:border-t-0 sm:border-l sm:pl-4 sm:pt-0">
              <span className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                【貸方】（右側: 資産の減少・収益の発生）
              </span>
              <div>
                <label
                  htmlFor="creditAccount"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  勘定科目 <span className="text-red-500">*</span>
                </label>
                <AccountSelect
                  id="creditAccount"
                  value={creditAccount}
                  onChange={setCreditAccount}
                  className="w-full"
                  required
                />
              </div>
              <div>
                <label
                  htmlFor="creditAmount"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  金額（円） <span className="text-red-500">*</span>
                </label>
                <input
                  id="creditAmount"
                  type="number"
                  min="1"
                  placeholder="0"
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                  required
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 font-mono focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
                />
              </div>
            </div>
          </div>

          {/* 補足メモ */}
          <div>
            <label htmlFor="memo" className="block text-xs font-medium text-slate-600 mb-1">
              補足メモ（任意）
            </label>
            <input
              id="memo"
              type="text"
              placeholder="インボイス登録番号、案件名、按分計算根拠など"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
            />
          </div>

          <ReceiptAttachment id="create-receipt" attachment={attachment} />

          {/* 送信ボタン */}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isLoading || !isBalanced}
              className={`rounded-lg px-5 py-2.5 text-sm font-medium text-white shadow-sm transition ${
                isLoading || !isBalanced
                  ? 'cursor-not-allowed bg-slate-400'
                  : 'bg-sky-600 hover:bg-sky-700 active:bg-sky-800'
              }`}
            >
              {saving || isLoading ? '領収書・仕訳を保存中...' : '仕訳を登録する'}
            </button>
          </div>
        </fieldset>
      </form>
    </div>
  );
}
