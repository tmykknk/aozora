import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { extractUserId } from '../utils/auth.js';
import { isOwnedReceiptKey, receiptsClient } from '../utils/receipts.js';
import { errorResponse, jsonResponse } from '../utils/response.js';

export async function handleReceiptViewUrl(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> {
  const userId = extractUserId(event);
  if (!userId) return errorResponse(401, '認証が必要です');
  let input: unknown;
  try {
    input = JSON.parse(
      event.isBase64Encoded
        ? Buffer.from(event.body ?? '', 'base64').toString('utf8')
        : (event.body ?? ''),
    );
  } catch {
    return errorResponse(400, 'リクエストボディが有効なJSONではありません');
  }
  if (
    !input ||
    typeof input !== 'object' ||
    !('key' in input) ||
    !isOwnedReceiptKey(input.key, userId)
  ) {
    return errorResponse(400, '領収書キーが不正です');
  }

  // 閲覧時にだけ有効期限300秒のGET URLを発行する。
  try {
    const bucket = process.env.RECEIPTS_BUCKET;
    if (!bucket) throw new Error('RECEIPTS_BUCKET is not configured');
    const viewUrl = await getSignedUrl(
      receiptsClient,
      new GetObjectCommand({
        Bucket: bucket,
        Key: input.key,
        ResponseContentDisposition: 'inline',
        ResponseContentType: input.key.endsWith('.pdf')
          ? 'application/pdf'
          : input.key.endsWith('.png')
            ? 'image/png'
            : 'image/jpeg',
      }),
      { expiresIn: 300 },
    );
    return jsonResponse(200, { viewUrl }, { 'Cache-Control': 'no-store' });
  } catch {
    return errorResponse(500, '領収書の閲覧URLを取得できませんでした');
  }
}
