'use client';

import { apiReceiptViewUrl } from '@/lib/api';
import { useState } from 'react';
import { Button } from './ui/Button';

export function ReceiptViewButton({ receiptKey }: { receiptKey: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function openReceipt() {
    // クリック時にタブを確保し、非同期取得後のポップアップ拒否を防ぐ。
    const tab = window.open('about:blank', '_blank');
    if (!tab) {
      setError('ポップアップを許可して再度開いてください');
      return;
    }
    tab.opener = null;
    setLoading(true);
    setError('');
    try {
      const url = await apiReceiptViewUrl(receiptKey);
      tab.location.href = url;
    } catch (err) {
      tab.close();
      setError(err instanceof Error ? err.message : '領収書を開けませんでした');
    } finally {
      setLoading(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-start">
      <Button
        type="button"
        onClick={() => void openReceipt()}
        disabled={loading}
        variant="link"
        className="min-h-0 text-xs underline"
      >
        {loading ? '取得中…' : '領収書を開く'}
      </Button>
      {error && (
        <span role="alert" className="whitespace-normal text-xs text-primary">
          {error}
        </span>
      )}
    </span>
  );
}
