import * as crypto from 'node:crypto';
import {
  type CreateJournalEntryInput,
  type JournalEntry,
  formatSortKey,
  normalizeAccountCode,
  validateJournalEntryInput,
} from '@aozora/shared';
import { PutCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { TABLE_NAME, docClient } from '../db/client.js';
import { extractUserId } from '../utils/auth.js';
import { isOwnedReceiptKey } from '../utils/receipts.js';
import { errorResponse, jsonResponse } from '../utils/response.js';

export async function handleCreateEntry(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> {
  const userId = extractUserId(event);
  if (!userId) {
    return errorResponse(401, '認証が必要です（有効なトークンがありません）');
  }

  if (!event.body) {
    return errorResponse(400, 'リクエストボディが空です');
  }

  let input: CreateJournalEntryInput;
  try {
    input = JSON.parse(event.body) as CreateJournalEntryInput;
  } catch {
    return errorResponse(400, 'リクエストボディが有効なJSONではありません');
  }

  if (
    !input ||
    typeof input !== 'object' ||
    (input.receiptKey !== undefined && !isOwnedReceiptKey(input.receiptKey, userId))
  ) {
    return errorResponse(400, '入力値または領収書キーが不正です');
  }

  // 入力バリデーション（貸借一致、日付形式、金額の正の整数チェック等）
  const validation = validateJournalEntryInput(input);
  if (!validation.isValid) {
    return errorResponse(400, '仕訳入力値に不備があります', validation.errors);
  }

  // 書き込み直前に必ず勘定科目コードを正規化
  let normalizedDebitAccount: string;
  let normalizedCreditAccount: string;
  try {
    normalizedDebitAccount = normalizeAccountCode(input.debitAccount);
    normalizedCreditAccount = normalizeAccountCode(input.creditAccount);
  } catch (err) {
    return errorResponse(400, err instanceof Error ? err.message : '無効な勘定科目です');
  }

  const entryId = crypto.randomUUID();
  const sk = formatSortKey(input.entryDate, entryId);
  const now = new Date().toISOString();

  const newEntry: JournalEntry = {
    userId,
    sk,
    entryId,
    entryDate: input.entryDate,
    description: input.description.trim(),
    debitAccount: normalizedDebitAccount,
    debitAmount: input.debitAmount,
    creditAccount: normalizedCreditAccount,
    creditAmount: input.creditAmount,
    memo: input.memo?.trim() || undefined,
    receiptKey: input.receiptKey,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await docClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: newEntry,
      }),
    );

    return jsonResponse(201, { entry: newEntry });
  } catch (err) {
    console.error('Failed to put journal entry:', err);
    return errorResponse(500, '仕訳の登録に失敗しました');
  }
}
