'use client';

import { apiReceiptViewUrl } from '@/lib/api';
import { useState } from 'react';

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
      <button
        type="button"
        onClick={() => void openReceipt()}
        disabled={loading}
        className="text-xs text-sky-700 underline disabled:opacity-50"
      >
        {loading ? '取得中…' : '領収書を開く'}
      </button>
      {error && (
        <span role="alert" className="whitespace-normal text-xs text-red-700">
          {error}
        </span>
      )}
    </span>
  );
}
