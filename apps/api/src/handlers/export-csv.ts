import {
  type JournalEntry,
  generateJournalCsv,
  getDateRangeSortKeyRange,
  getYearSortKeyRange,
} from '@aozora/shared';
import { QueryCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { TABLE_NAME, docClient } from '../db/client.js';
import { extractUserId } from '../utils/auth.js';
import { isValidPeriod } from '../utils/input.js';
import { csvResponse, errorResponse } from '../utils/response.js';

export async function handleExportCsv(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> {
  const userId = extractUserId(event);
  if (!userId) {
    return errorResponse(401, '認証が必要です（有効なトークンがありません）');
  }

  const queryParams = event.queryStringParameters || {};
  const { year, startDate, endDate } = queryParams;
  if (!isValidPeriod(queryParams) || (startDate === undefined) !== (endDate === undefined)) {
    return errorResponse(400, '年度、または開始日と終了日の両方を指定してください');
  }

  let startSk: string;
  let endSk: string;
  let filename: string;

  if (startDate && endDate) {
    const range = getDateRangeSortKeyRange(startDate, endDate);
    startSk = range.startKey;
    endSk = range.endKey;
    filename = `journal-entries-${startDate}_${endDate}.csv`;
  } else {
    const targetYear = year || new Date().getFullYear().toString();
    const range = getYearSortKeyRange(targetYear);
    startSk = range.startKey;
    endSk = range.endKey;
    filename = `journal-entries-${targetYear}.csv`;
  }

  const allEntries: JournalEntry[] = [];
  let lastEvaluatedKey: Record<string, unknown> | undefined;

  try {
    do {
      const command = new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: 'userId = :userId AND sk BETWEEN :startSk AND :endSk',
        ExpressionAttributeValues: {
          ':userId': userId,
          ':startSk': startSk,
          ':endSk': endSk,
        },
        ExclusiveStartKey: lastEvaluatedKey,
      });

      const response = await docClient.send(command);
      if (response.Items) {
        allEntries.push(...(response.Items as JournalEntry[]));
      }
      lastEvaluatedKey = response.LastEvaluatedKey;
    } while (lastEvaluatedKey);

    const csvData = generateJournalCsv(allEntries, true);
    return csvResponse(csvData, filename);
  } catch (err) {
    console.error('Failed to export csv:', err);
    return errorResponse(500, 'CSVエクスポートに失敗しました');
  }
}
