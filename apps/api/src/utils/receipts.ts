import { S3Client } from '@aws-sdk/client-s3';

export const receiptsClient = new S3Client({ requestChecksumCalculation: 'WHEN_REQUIRED' });

// 自分の保管領域にある、命名規則に従ったキーだけを許可する。
export function isOwnedReceiptKey(key: unknown, userId: string): key is string {
  if (typeof key !== 'string' || Buffer.byteLength(key, 'utf8') > 1024) return false;
  const prefix = `receipts/${userId}/`;
  if (!key.startsWith(prefix)) return false;
  return /^\d{4}-\d{2}-\d{2}_[1-9]\d*_[^/\\_]+_[0-7][0-9A-HJKMNP-TV-Z]{25}\.(pdf|jpg|jpeg|png)$/.test(
    key.slice(prefix.length),
  );
}
