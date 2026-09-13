import { isValidDateString } from './validation.js';

export type ReceiptFileExtension = 'pdf' | 'jpg' | 'jpeg' | 'png';
export const MAX_RECEIPT_BYTES = 10 * 1024 * 1024;

export interface ReceiptUploadInput {
  entryDate: string;
  amount: number;
  counterparty: string;
  fileExtension: ReceiptFileExtension;
  fileSize: number;
}

export interface ReceiptUploadResponse {
  uploadUrl: string;
  key: string;
}

// JSONの構造と各入力値を検証する。
export function isReceiptUploadInput(input: unknown): input is ReceiptUploadInput {
  if (typeof input !== 'object' || input === null) return false;
  return (
    'fileSize' in input &&
    typeof input.fileSize === 'number' &&
    Number.isSafeInteger(input.fileSize) &&
    input.fileSize > 0 &&
    input.fileSize <= MAX_RECEIPT_BYTES &&
    'entryDate' in input &&
    typeof input.entryDate === 'string' &&
    isValidDateString(input.entryDate) &&
    'amount' in input &&
    typeof input.amount === 'number' &&
    Number.isSafeInteger(input.amount) &&
    input.amount > 0 &&
    'counterparty' in input &&
    typeof input.counterparty === 'string' &&
    input.counterparty.trim().length > 0 &&
    'fileExtension' in input &&
    typeof input.fileExtension === 'string' &&
    ['pdf', 'jpg', 'jpeg', 'png'].includes(input.fileExtension)
  );
}
