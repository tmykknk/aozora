import { isValidDateString } from '@aozora/shared';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';

// 小さなJSON APIのみを受け付け、過大な入力を解析前に拒否する。
export function parseRequestBody(event: APIGatewayProxyEventV2): unknown {
  if (!event.body || event.body.length > 24 * 1024) throw new Error('入力サイズが不正です');
  const body = event.isBase64Encoded
    ? Buffer.from(event.body, 'base64').toString('utf8')
    : event.body;
  if (Buffer.byteLength(body, 'utf8') > 16 * 1024) throw new Error('入力サイズが不正です');
  return JSON.parse(body);
}

export function isValidYear(year: string): boolean {
  return /^\d{4}$/.test(year) && year !== '0000';
}

// 現行のUUIDと、従来想定のULIDの両方を受け付ける。
export function isValidEntryId(id: string): boolean {
  return /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-7][0-9A-HJKMNP-TV-Z]{25})$/i.test(
    id,
  );
}

export function isValidPeriod({
  year,
  startDate,
  endDate,
}: Record<string, string | undefined>): boolean {
  return (
    (year === undefined || isValidYear(year)) &&
    (startDate === undefined || isValidDateString(startDate)) &&
    (endDate === undefined || isValidDateString(endDate)) &&
    !(year !== undefined && (startDate !== undefined || endDate !== undefined)) &&
    !(startDate !== undefined && endDate !== undefined && startDate > endDate)
  );
}

// トークンのキー構造と所有者を検証し、任意のDynamoDBキーを渡させない。
export function parseNextToken(token: string, userId: string): { userId: string; sk: string } {
  if (token.length > 2048 || !/^[A-Za-z0-9_-]+$/.test(token)) throw new Error('無効なトークン');
  const value: unknown = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new Error('無効なトークン');
  const key = value as Record<string, unknown>;
  if (Object.keys(key).length !== 2 || key.userId !== userId || typeof key.sk !== 'string')
    throw new Error('無効なトークン');
  const parts = key.sk.split('#');
  if (parts.length !== 2 || !isValidDateString(parts[0]) || !isValidEntryId(parts[1]))
    throw new Error('無効なトークン');
  return { userId, sk: key.sk };
}
