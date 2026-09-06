import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';

/**
 * プレースホルダー Lambda ハンドラ
 * Step 3 で各ルート別のハンドラ（仕訳CRUD、集計、エクスポート）を実装します。
 */
export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: 'Aozora API placeholder',
      routeKey: event.routeKey,
    }),
  };
}
