'use client';

import { createTotpUri } from '@/lib/totp';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

export function TotpSetupQr({ secret, accountName }: { secret: string; accountName: string }) {
  const [src, setSrc] = useState<string>();
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(createTotpUri(secret, accountName), {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 224,
    })
      .then((dataUrl) => {
        if (active) setSrc(dataUrl);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [accountName, secret]);

  if (error)
    return (
      <p className="text-xs text-primary">
        QRコードを生成できませんでした。下のキーを手動で登録してください。
      </p>
    );
  if (!src) return <p className="text-xs text-foreground-muted">QRコードを生成しています…</p>;

  return (
    <img
      src={src}
      width={224}
      height={224}
      alt="認証アプリで読み取るためのQRコード"
      className="border border-border-default bg-white p-2"
    />
  );
}
