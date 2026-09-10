import { isValidDateString } from './validation.js';

export type ReceiptFileExtension = 'pdf' | 'jpg' | 'jpeg' | 'png';

export interface ReceiptUploadInput {
  entryDate: string;
  amount: number;
  counterparty: string;
  fileExtension: ReceiptFileExtension;
}

export interface ReceiptUploadResponse {
  uploadUrl: string;
  key: string;
}

// JSONの構造と各入力値を検証する。
export function isReceiptUploadInput(input: unknown): input is ReceiptUploadInput {
  if (typeof input !== 'object' || input === null) return false;
  return (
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
