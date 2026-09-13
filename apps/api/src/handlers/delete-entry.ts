import { type JournalEntry, formatSortKey, isValidDateString } from '@aozora/shared';
import { DeleteCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { TABLE_NAME, docClient } from '../db/client.js';
import { extractUserId } from '../utils/auth.js';
import { isValidEntryId } from '../utils/input.js';
import { errorResponse, jsonResponse } from '../utils/response.js';

export async function handleDeleteEntry(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> {
  const userId = extractUserId(event);
  if (!userId) {
    return errorResponse(401, '認証が必要です（有効なトークンがありません）');
  }

  const entryId = event.pathParameters?.id;
  if (!entryId || !isValidEntryId(entryId)) {
    return errorResponse(400, '仕訳ID (id) が指定されていません');
  }

  const entryDate = event.queryStringParameters?.entryDate;
  if (entryDate !== undefined && !isValidDateString(entryDate))
    return errorResponse(400, '取引日が不正です');
  let targetSk: string | undefined;

  if (entryDate) {
    targetSk = formatSortKey(entryDate, entryId);
  } else {
    // entryDateがクエリパラメータにない場合はPKクエリでSKを特定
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
      targetSk = (queryRes.Items[0] as JournalEntry).sk;
    }
  }

  if (!targetSk) {
    return errorResponse(404, '削除対象の仕訳が見つかりません');
  }

  try {
    await docClient.send(
      new DeleteCommand({
        TableName: TABLE_NAME,
        Key: {
          userId,
          sk: targetSk,
        },
      }),
    );

    return jsonResponse(200, {
      message: '仕訳を削除しました',
      entryId,
    });
  } catch (err) {
    console.error('Failed to delete journal entry:', err);
    return errorResponse(500, '仕訳の削除に失敗しました');
  }
}
