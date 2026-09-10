'use client';

import type { useReceiptAttachment } from '@/lib/use-receipt-attachment';
import { ReceiptViewButton } from './ReceiptViewButton';

export function ReceiptAttachment({
  id,
  attachment,
  existingKey,
}: {
  id: string;
  attachment: ReturnType<typeof useReceiptAttachment>;
  existingKey?: string;
}) {
  return (
    <div className="space-y-2 rounded-lg border border-slate-200 p-3 text-sm">
      <label htmlFor={`${id}-file`} className="block font-medium text-slate-700">
        領収書（任意）
      </label>
      {existingKey && <ReceiptViewButton receiptKey={existingKey} />}
      <input
        id={`${id}-file`}
        ref={attachment.fileInput}
        type="file"
        accept="image/*,application/pdf"
        capture="environment"
        onChange={(event) => void attachment.selectFile(event.target.files?.[0])}
        className="block w-full text-sm"
      />
      <p className="text-xs text-slate-500">
        JPEG・PNG・PDFに対応。日付・金額は仕訳の値を使用し、画像は長辺最大2000pxのJPEGに圧縮します。
      </p>
      {attachment.prepared && (
        <>
          <label htmlFor={`${id}-counterparty`} className="block">
            取引先（添付時は必須）
          </label>
          <input
            id={`${id}-counterparty`}
            required
            type="text"
            value={attachment.counterparty}
            onChange={(event) => attachment.setCounterparty(event.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2"
          />
          <p className="text-xs text-slate-500">
            送信サイズ: {Math.ceil(attachment.prepared.blob.size / 1024)} KB
          </p>
        </>
      )}
      <output className="block text-xs text-sky-700">
        {attachment.processing && '画像を処理しています…'}
      </output>
      {attachment.error && (
        <p role="alert" className="text-xs text-red-700">
          {attachment.error}
        </p>
      )}
      {(attachment.prepared || attachment.error) && (
        <button
          type="button"
          onClick={attachment.reset}
          className="text-xs text-slate-600 underline"
        >
          選択を取り消す
        </button>
      )}
      {existingKey && (
        <p className="text-xs text-slate-500">
          新しいファイルを選択すると差し替えます。以前のファイルは保管されます。
        </p>
      )}
    </div>
  );
}
