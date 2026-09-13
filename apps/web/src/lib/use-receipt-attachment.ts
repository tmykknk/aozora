'use client';

import { apiReceiptUploadUrl } from '@/lib/api';
import { isReceiptUploadInput } from '@aozora/shared';
import { useCallback, useRef, useState } from 'react';
import { type PreparedReceipt, prepareReceiptFile } from './receipt-file';

export function useReceiptAttachment() {
  const [counterparty, setCounterparty] = useState('');
  const [prepared, setPrepared] = useState<PreparedReceipt | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const selection = useRef(0);
  const uploaded = useRef<{ metadata: string; key: string } | null>(null);

  const reset = useCallback(() => {
    selection.current++;
    uploaded.current = null;
    setPrepared(null);
    setCounterparty('');
    setProcessing(false);
    setError('');
    if (fileInput.current) fileInput.current.value = '';
  }, []);

  // 選択直後に圧縮し、再選択や画面切り替え後の古い結果は無視する。
  async function selectFile(file: File | undefined) {
    const current = ++selection.current;
    uploaded.current = null;
    setPrepared(null);
    setError('');
    setProcessing(Boolean(file));
    if (!file) return;
    try {
      const result = await prepareReceiptFile(file);
      if (current === selection.current) setPrepared(result);
    } catch (err) {
      if (current === selection.current)
        setError(err instanceof Error ? err.message : '画像処理に失敗しました');
    } finally {
      if (current === selection.current) setProcessing(false);
    }
  }

  // 仕訳保存の再試行では、アップロード済みの同じキーを再利用する。
  async function upload(entryDate: string, amount: number): Promise<string | undefined> {
    if (processing) throw new Error('画像処理が完了するまでお待ちください');
    if (error) throw new Error(error);
    if (!prepared) return undefined;
    const input = {
      entryDate,
      amount,
      counterparty: counterparty.trim(),
      fileExtension: prepared.fileExtension,
      fileSize: prepared.blob.size,
    };
    if (!isReceiptUploadInput(input))
      throw new Error('領収書の取引先と、仕訳の日付・金額を確認してください');
    const metadata = JSON.stringify(input);
    if (uploaded.current?.metadata === metadata) return uploaded.current.key;
    const { uploadUrl, key } = await apiReceiptUploadUrl(input);
    const response = await fetch(uploadUrl, {
      method: 'PUT',
      body: prepared.blob,
      headers: {
        'If-None-Match': '*',
        'Content-Type': prepared.fileExtension === 'pdf' ? 'application/pdf' : 'image/jpeg',
      },
    });
    if (!response.ok)
      throw new Error(
        '領収書のアップロードに失敗しました。仕訳は保存されていません。再送信してください。',
      );
    uploaded.current = { metadata, key };
    return key;
  }

  return {
    counterparty,
    setCounterparty,
    prepared,
    processing,
    error,
    fileInput,
    reset,
    selectFile,
    upload,
  };
}
