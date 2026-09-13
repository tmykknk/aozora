'use client';

import { useReceiptAttachment } from '@/lib/use-receipt-attachment';
import {
  type JournalEntry,
  MAX_DESCRIPTION_LENGTH,
  MAX_MEMO_LENGTH,
  type UpdateJournalEntryInput,
  validateJournalEntryInput,
} from '@aozora/shared';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import type { SyntheticEvent } from 'react';
import { useEffect, useState } from 'react';
import { AccountSelect } from './AccountSelect';
import { Amount } from './Amount';
import { ReceiptAttachment } from './ReceiptAttachment';
import { Button } from './ui/Button';
import { Input } from './ui/Input';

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

  const numDebit = Number(debitAmount);
  const numCredit = Number(creditAmount);
  const isBalanced = Number.isSafeInteger(numDebit) && numDebit > 0 && numDebit === numCredit;
  const difference = Math.abs(numDebit - numCredit);

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4">
      <div className="max-h-modal w-full max-w-xl overflow-y-auto bg-canvas p-6">
        <div className="mb-4 flex items-center justify-between border-b border-border-strong pb-3">
          <h3 className="text-base font-bold text-foreground">仕訳の編集</h3>
          <Button type="button" onClick={onClose} disabled={saving || isLoading} variant="link">
            <X className="h-5 w-5" />
          </Button>
        </div>

        {errorMessage && (
          <div className="mb-4 flex items-start space-x-2 border-b border-border-strong bg-canvas p-3 text-xs text-primary">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <fieldset disabled={busy} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="edit-entryDate"
                  className="mb-1 block text-xs font-normal text-foreground"
                >
                  取引日
                </label>
                <Input
                  id="edit-entryDate"
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="edit-description"
                  className="mb-1 block text-xs font-normal text-foreground"
                >
                  摘要
                </label>
                <Input
                  id="edit-description"
                  maxLength={MAX_DESCRIPTION_LENGTH}
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 bg-canvas p-3.5 sm:grid-cols-2">
              {/* 借方 */}
              <div className="space-y-2">
                <span className="block text-xs font-bold text-primary">【借方】</span>
                <div>
                  <label htmlFor="edit-debitAccount" className="mb-1 block text-xs text-foreground">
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
                  <label htmlFor="edit-debitAmount" className="mb-1 block text-xs text-foreground">
                    金額
                  </label>
                  <Input
                    id="edit-debitAmount"
                    type="number"
                    min="1"
                    value={debitAmount}
                    onChange={(e) => setDebitAmount(e.target.value)}
                    required
                    className="font-amount"
                  />
                </div>
              </div>

              {/* 貸方 */}
              <div className="space-y-2 border-t border-border-strong pt-3 sm:border-t-0 sm:border-l sm:pl-4 sm:pt-0">
                <span className="block text-xs font-bold text-foreground">【貸方】</span>
                <div>
                  <label
                    htmlFor="edit-creditAccount"
                    className="mb-1 block text-xs text-foreground"
                  >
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
                  <label htmlFor="edit-creditAmount" className="mb-1 block text-xs text-foreground">
                    金額
                  </label>
                  <Input
                    id="edit-creditAmount"
                    type="number"
                    min="1"
                    value={creditAmount}
                    onChange={(e) => setCreditAmount(e.target.value)}
                    required
                    className="font-amount"
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="edit-memo" className="mb-1 block text-xs font-normal text-foreground">
                メモ
              </label>
              <Input
                id="edit-memo"
                maxLength={MAX_MEMO_LENGTH}
                type="text"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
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
                  <span className="flex items-center space-x-1 text-xs text-success">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>貸借一致 OK</span>
                  </span>
                ) : (
                  <span className="text-xs text-primary">
                    差額: <Amount value={-difference} />
                  </span>
                )}
              </div>

              <div className="flex space-x-2">
                <Button type="button" onClick={onClose} variant="ghost">
                  キャンセル
                </Button>
                <Button type="submit" variant="compact" disabled={busy || !isBalanced}>
                  {saving || isLoading ? '領収書・仕訳を保存中...' : '更新する'}
                </Button>
              </div>
            </div>
          </fieldset>
        </form>
      </div>
    </div>
  );
}
