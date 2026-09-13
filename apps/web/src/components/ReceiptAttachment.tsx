'use client';

import type { useReceiptAttachment } from '@/lib/use-receipt-attachment';
import { Upload } from 'lucide-react';
import { ReceiptViewButton } from './ReceiptViewButton';
import { Input } from './ui/Input';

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
    <div className="space-y-3 py-5 text-sm">
      <label htmlFor={`${id}-file`} className="block font-normal text-foreground">
        領収書（任意）
      </label>
      {existingKey && <ReceiptViewButton receiptKey={existingKey} />}
      <label
        htmlFor={`${id}-file`}
        className="flex cursor-pointer justify-center items-center gap-3 border border-dashed border-border-upload bg-surface-upload px-4 py-4 text-foreground hover:bg-surface-upload-hover"
      >
        <Upload className="h-5 w-5 shrink-0 text-primary" />
        <span>
          <span className="block font-bold">領収書ファイルを選択</span>
          <span className="mt-0.5 block text-xs text-foreground-muted">
            画像またはPDFをアップロード
          </span>
        </span>
        <input
          id={`${id}-file`}
          ref={attachment.fileInput}
          type="file"
          accept="image/*,application/pdf"
          capture="environment"
          onChange={(event) => void attachment.selectFile(event.target.files?.[0])}
          className="sr-only"
        />
      </label>
      <p className="text-xs text-foreground-muted">
        JPEG・PNG・PDFに対応（選択・送信とも1ファイル10MiBまで）。日付・金額は仕訳の値を使用し、画像は長辺最大2000pxのJPEGに圧縮します。
      </p>
      {attachment.prepared && (
        <>
          <label htmlFor={`${id}-counterparty`} className="block">
            取引先（添付時は必須）
          </label>
          <Input
            id={`${id}-counterparty`}
            required
            type="text"
            value={attachment.counterparty}
            onChange={(event) => attachment.setCounterparty(event.target.value)}
          />
          <p className="text-xs text-foreground-muted">
            送信サイズ: {Math.ceil(attachment.prepared.blob.size / 1024)} KB
          </p>
        </>
      )}
      <output className="block text-xs text-primary">
        {attachment.processing && '画像を処理しています…'}
      </output>
      {attachment.error && (
        <p role="alert" className="text-xs text-primary">
          {attachment.error}
        </p>
      )}
      {(attachment.prepared || attachment.error) && (
        <button
          type="button"
          onClick={attachment.reset}
          className="text-xs text-foreground underline"
        >
          選択を取り消す
        </button>
      )}
      {existingKey && (
        <p className="text-xs text-foreground-muted">
          新しいファイルを選択すると差し替えます。以前のファイルは保管されます。
        </p>
      )}
    </div>
  );
}
