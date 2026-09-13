'use client';

import { useReceiptAttachment } from '@/lib/use-receipt-attachment';
import {
  type CreateJournalEntryInput,
  MAX_DESCRIPTION_LENGTH,
  MAX_MEMO_LENGTH,
  validateJournalEntryInput,
} from '@aozora/shared';
import { AlertCircle, CheckCircle2, PlusCircle } from 'lucide-react';
import type { SyntheticEvent } from 'react';
import { useState } from 'react';
import { AccountSelect } from './AccountSelect';
import { Amount } from './Amount';
import { ReceiptAttachment } from './ReceiptAttachment';
import { Button } from './ui/Button';
import { Input } from './ui/Input';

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

  const numDebit = Number(debitAmount);
  const numCredit = Number(creditAmount);
  const isBalanced = Number.isSafeInteger(numDebit) && numDebit > 0 && numDebit === numCredit;
  const difference = Math.abs(numDebit - numCredit);

  // 借方金額を入力した時、貸方金額が未入力または同額だった場合は自動補完
  const handleDebitAmountChange = (val: string) => {
    setDebitAmount(val);
    if (!creditAmount || creditAmount === debitAmount) {
      setCreditAmount(val);
    }
  };

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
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
    <div className="border-b border-border-strong py-8 sm:py-section">
      <div className="mb-8 flex items-center justify-between">
        <h2 className="flex items-center space-x-2 text-xl font-bold text-foreground">
          <PlusCircle className="h-5 w-5 text-primary" />
          <span>新しい仕訳の登録</span>
        </h2>
        {/* リアルタイム貸借一致インジケーター */}
        {numDebit > 0 && (
          <div className="flex items-center space-x-1 text-xs">
            {isBalanced ? (
              <span className="flex items-center space-x-1 bg-canvas px-2.5 py-1 font-normal text-success">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  貸借一致 OK (<Amount value={numDebit} />)
                </span>
              </span>
            ) : (
              <span className="flex items-center space-x-1 bg-canvas px-2.5 py-1 font-normal text-primary">
                <AlertCircle className="h-3.5 w-3.5" />
                <span>
                  貸借差額 <Amount value={-difference} />
                </span>
              </span>
            )}
          </div>
        )}
      </div>

      {errorMessage && (
        <div className="mb-4 flex items-start space-x-2 border-b border-border-strong bg-canvas p-3 text-xs text-primary">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        <fieldset disabled={busy}>
          {/* 取引日 & 摘要 */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div className="mb-field sm:mb-0">
              <label htmlFor="entryDate" className="mb-1 block text-xs font-normal text-foreground">
                取引日 <span className="text-primary">*</span>
              </label>
              <Input
                id="entryDate"
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                required
              />
            </div>
            <div className="mb-field sm:col-span-2 sm:mb-0">
              <label
                htmlFor="description"
                className="mb-1 block text-xs font-normal text-foreground"
              >
                摘要（内容） <span className="text-primary">*</span>
              </label>
              <Input
                id="description"
                maxLength={MAX_DESCRIPTION_LENGTH}
                type="text"
                placeholder="例: AWS利用料、カフェ代、売上振込など"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                className="placeholder:text-foreground-muted"
              />
            </div>
          </div>

          {/* 借方（左） & 貸方（右） */}
          <div className="mt-field grid grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-0">
            {/* 借方 (Debit) */}
            <div className="sm:pr-6">
              <span className="block text-xs font-bold uppercase tracking-wider text-primary">
                【借方】（左側: 資産の増加・費用の発生）
              </span>
              <div className="mb-field mt-4">
                <label
                  htmlFor="debitAccount"
                  className="mb-1 block text-xs font-normal text-foreground"
                >
                  勘定科目 <span className="text-primary">*</span>
                </label>
                <AccountSelect
                  id="debitAccount"
                  value={debitAccount}
                  onChange={setDebitAccount}
                  className="w-full"
                  required
                />
              </div>
              <div className="mb-field">
                <label
                  htmlFor="debitAmount"
                  className="mb-1 block text-xs font-normal text-foreground"
                >
                  金額（円） <span className="text-primary">*</span>
                </label>
                <Input
                  id="debitAmount"
                  type="number"
                  min="1"
                  placeholder="0"
                  value={debitAmount}
                  onChange={(e) => handleDebitAmountChange(e.target.value)}
                  required
                  className="font-amount"
                />
              </div>
            </div>

            {/* 貸方 (Credit) */}
            <div className="border-t border-border-default pt-6 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
              <span className="block text-xs font-bold uppercase tracking-wider text-foreground">
                【貸方】（右側: 資産の減少・収益の発生）
              </span>
              <div className="mb-field mt-4">
                <label
                  htmlFor="creditAccount"
                  className="mb-1 block text-xs font-normal text-foreground"
                >
                  勘定科目 <span className="text-primary">*</span>
                </label>
                <AccountSelect
                  id="creditAccount"
                  value={creditAccount}
                  onChange={setCreditAccount}
                  className="w-full"
                  required
                />
              </div>
              <div className="mb-field">
                <label
                  htmlFor="creditAmount"
                  className="mb-1 block text-xs font-normal text-foreground"
                >
                  金額（円） <span className="text-primary">*</span>
                </label>
                <Input
                  id="creditAmount"
                  type="number"
                  min="1"
                  placeholder="0"
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                  required
                  className="font-amount"
                />
              </div>
            </div>
          </div>

          {/* 補足メモ */}
          <div className="mb-field">
            <label htmlFor="memo" className="mb-1 block text-xs font-normal text-foreground">
              補足メモ（任意）
            </label>
            <Input
              id="memo"
              maxLength={MAX_MEMO_LENGTH}
              type="text"
              placeholder="インボイス登録番号、案件名、按分計算根拠など"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              className="placeholder:text-foreground-muted"
            />
          </div>

          <ReceiptAttachment id="create-receipt" attachment={attachment} />

          {/* 送信ボタン */}
          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={busy || !isBalanced}>
              {saving || isLoading ? '領収書・仕訳を保存中...' : '仕訳を登録する'}
            </Button>
          </div>
        </fieldset>
      </form>
    </div>
  );
}
