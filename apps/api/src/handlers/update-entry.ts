import {
  type JournalEntry,
  type UpdateJournalEntryInput,
  formatSortKey,
  normalizeAccountCode,
  validateJournalEntryInput,
} from '@aozora/shared';
import { GetCommand, PutCommand, QueryCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { TABLE_NAME, docClient } from '../db/client.js';
import { extractUserId } from '../utils/auth.js';
import { isOwnedReceiptKey } from '../utils/receipts.js';
import { errorResponse, jsonResponse } from '../utils/response.js';

export async function handleUpdateEntry(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> {
  const userId = extractUserId(event);
  if (!userId) {
    return errorResponse(401, '認証が必要です（有効なトークンがありません）');
  }

  const entryId = event.pathParameters?.id;
  if (!entryId) {
    return errorResponse(400, '仕訳ID (id) が指定されていません');
  }

  if (!event.body) {
    return errorResponse(400, 'リクエストボディが空です');
  }

  let input: UpdateJournalEntryInput;
  try {
    input = JSON.parse(event.body) as UpdateJournalEntryInput;
  } catch {
    return errorResponse(400, 'リクエストボディが有効なJSONではありません');
  }

  // 入力バリデーション
  if (
    !input ||
    typeof input !== 'object' ||
    (input.receiptKey !== undefined && !isOwnedReceiptKey(input.receiptKey, userId))
  ) {
    return errorResponse(400, '入力値または領収書キーが不正です');
  }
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

  // 既存レコードの検索・特定
  let existingEntry: JournalEntry | undefined;

  if (input.currentEntryDate) {
    const existingSk = formatSortKey(input.currentEntryDate, entryId);
    const getRes = await docClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { userId, sk: existingSk },
      }),
    );
    if (getRes.Item) {
      existingEntry = getRes.Item as JournalEntry;
    }
  }

  // currentEntryDateで特定できなかった、または渡されなかった場合はPKクエリで検索
  if (!existingEntry) {
    const queryRes = await docClient.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: 'userId = :userId',
        FilterExpression: 'entryId = :entryId',
        ExpressionAttributeValues: {
          ':userId': userId,
          ':entryId': entryId,
        },
      }),
    );
    if (queryRes.Items && queryRes.Items.length > 0) {
      existingEntry = queryRes.Items[0] as JournalEntry;
    }
  }

  if (!existingEntry) {
    return errorResponse(404, '指定された仕訳が見つかりません');
  }

  const now = new Date().toISOString();
  const dateChanged = existingEntry.entryDate !== input.entryDate;
  const newSk = formatSortKey(input.entryDate, entryId);

  const updatedEntry: JournalEntry = {
    userId,
    sk: newSk,
    entryId,
    entryDate: input.entryDate,
    description: input.description.trim(),
    debitAccount: normalizedDebitAccount,
    debitAmount: input.debitAmount,
    creditAccount: normalizedCreditAccount,
    creditAmount: input.creditAmount,
    memo: input.memo?.trim() || undefined,
    receiptKey: input.receiptKey ?? existingEntry.receiptKey,
    createdAt: existingEntry.createdAt,
    updatedAt: now,
  };

  try {
    if (dateChanged) {
      // 取引日（SK）が変わる場合は旧レコード削除＋新レコード作成をトランザクション実行
      await docClient.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Delete: {
                TableName: TABLE_NAME,
                Key: { userId, sk: existingEntry.sk },
              },
            },
            {
              Put: {
                TableName: TABLE_NAME,
                Item: updatedEntry,
              },
            },
          ],
        }),
      );
    } else {
      // 日付が同じ場合は同一SKに上書き保存
      await docClient.send(
        new PutCommand({
          TableName: TABLE_NAME,
          Item: updatedEntry,
        }),
      );
    }

    return jsonResponse(200, { entry: updatedEntry });
  } catch (err) {
    console.error('Failed to update journal entry:', err);
    return errorResponse(500, '仕訳の更新に失敗しました');
  }
}
