import { type JournalEntry, getDateRangeSortKeyRange, getYearSortKeyRange } from '@aozora/shared';
import { QueryCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { TABLE_NAME, docClient } from '../db/client.js';
import { extractUserId } from '../utils/auth.js';
import { isValidPeriod, parseNextToken } from '../utils/input.js';
import { errorResponse, jsonResponse } from '../utils/response.js';

export async function handleListEntries(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> {
  const userId = extractUserId(event);
  if (!userId) {
    return errorResponse(401, '認証が必要です（有効なトークンがありません）');
  }

  const queryParams = event.queryStringParameters || {};
  const { startDate, endDate, year, nextToken, limit } = queryParams;

  if (!isValidPeriod(queryParams)) return errorResponse(400, '年度・日付範囲が不正です');
  if (limit !== undefined && !/^(?:[1-9][0-9]?|100)$/.test(limit))
    return errorResponse(400, 'limitは1〜100の整数で指定してください');
  const parsedLimit = limit === undefined ? 100 : Number(limit);

  // GSIなし: PK (userId) と SK (sk = entryDate#entryId) の範囲条件でクエリ
  let keyConditionExpression = 'userId = :userId';
  const expressionAttributeValues: Record<string, unknown> = {
    ':userId': userId,
  };

  if (year) {
    const { startKey, endKey } = getYearSortKeyRange(year);
    keyConditionExpression += ' AND sk BETWEEN :startSk AND :endSk';
    expressionAttributeValues[':startSk'] = startKey;
    expressionAttributeValues[':endSk'] = endKey;
  } else if (startDate && endDate) {
    const { startKey, endKey } = getDateRangeSortKeyRange(startDate, endDate);
    keyConditionExpression += ' AND sk BETWEEN :startSk AND :endSk';
    expressionAttributeValues[':startSk'] = startKey;
    expressionAttributeValues[':endSk'] = endKey;
  } else if (startDate) {
    keyConditionExpression += ' AND sk >= :startSk';
    expressionAttributeValues[':startSk'] = `${startDate}#`;
  } else if (endDate) {
    keyConditionExpression += ' AND sk <= :endSk';
    expressionAttributeValues[':endSk'] = `${endDate}#\uffff`;
  }

  let exclusiveStartKey: Record<string, unknown> | undefined;
  if (nextToken !== undefined) {
    try {
      exclusiveStartKey = parseNextToken(nextToken, userId);
    } catch {
      return errorResponse(400, '無効な nextToken です');
    }
  }

  try {
    const command = new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: keyConditionExpression,
      ExpressionAttributeValues: expressionAttributeValues,
      Limit: parsedLimit,
      ScanIndexForward: false, // 新しい取引順（降順）
      ExclusiveStartKey: exclusiveStartKey,
    });

    const response = await docClient.send(command);
    const entries = (response.Items ?? []) as JournalEntry[];

    let newNextToken: string | undefined;
    if (response.LastEvaluatedKey) {
      newNextToken = Buffer.from(JSON.stringify(response.LastEvaluatedKey)).toString('base64url');
    }

    return jsonResponse(200, {
      entries,
      nextToken: newNextToken,
    });
  } catch (err) {
    console.error('Failed to query journal entries:', err);
    return errorResponse(500, '仕訳一覧の取得に失敗しました');
  }
}
