import {
  type JournalEntry,
  calculateBalanceSheet,
  calculateMonthlySales,
  calculateProfitAndLoss,
  getYearSortKeyRange,
} from '@aozora/shared';
import { QueryCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { TABLE_NAME, docClient } from '../db/client.js';
import { extractUserId } from '../utils/auth.js';
import { isValidYear } from '../utils/input.js';
import { errorResponse, jsonResponse } from '../utils/response.js';

export async function handleReportsSummary(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> {
  const userId = extractUserId(event);
  if (!userId) {
    return errorResponse(401, '認証が必要です（有効なトークンがありません）');
  }

  const year = event.queryStringParameters?.year ?? new Date().getFullYear().toString();
  if (!isValidYear(year)) return errorResponse(400, '年度は4桁で指定してください');

  const { startKey, endKey } = getYearSortKeyRange(year);

  // 指定年度の仕訳全件をページネーションして取得
  const allEntries: JournalEntry[] = [];
  let lastEvaluatedKey: Record<string, unknown> | undefined;

  try {
    do {
      const command = new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: 'userId = :userId AND sk BETWEEN :startSk AND :endSk',
        ExpressionAttributeValues: {
          ':userId': userId,
          ':startSk': startKey,
          ':endSk': endKey,
        },
        ExclusiveStartKey: lastEvaluatedKey,
      });

      const response = await docClient.send(command);
      if (response.Items) {
        allEntries.push(...(response.Items as JournalEntry[]));
      }
      lastEvaluatedKey = response.LastEvaluatedKey;
    } while (lastEvaluatedKey);

    const asOfDate = `${year}-12-31`;
    const profitAndLoss = calculateProfitAndLoss(allEntries, year);
    const balanceSheet = calculateBalanceSheet(allEntries, year, asOfDate);
    const monthlySales = calculateMonthlySales(allEntries, year);

    return jsonResponse(200, {
      fiscalYear: year,
      asOfDate,
      entryCount: allEntries.length,
      profitAndLoss,
      balanceSheet,
      monthlySales,
    });
  } catch (err) {
    console.error('Failed to calculate reports summary:', err);
    return errorResponse(500, '決算集計の算出に失敗しました');
  }
}
