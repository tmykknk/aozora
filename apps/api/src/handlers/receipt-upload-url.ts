import { type ReceiptUploadResponse, isReceiptUploadInput } from '@aozora/shared';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { ulid } from 'ulid';
import { extractUserId } from '../utils/auth.js';
import { receiptsClient } from '../utils/receipts.js';
import { errorResponse, jsonResponse } from '../utils/response.js';

export async function handleReceiptUploadUrl(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> {
  const userId = extractUserId(event);
  if (!userId) return errorResponse(401, '認証が必要です');

  // Base64のイベントも復号してから、unknownとして入力を検証する。
  let input: unknown;
  try {
    const body = event.isBase64Encoded
      ? Buffer.from(event.body ?? '', 'base64').toString('utf8')
      : (event.body ?? '');
    input = JSON.parse(body);
  } catch {
    return errorResponse(400, 'リクエストボディが有効なJSONではありません');
  }
  if (!isReceiptUploadInput(input)) {
    return errorResponse(
      400,
      '取引日、金額、取引先、拡張子と、1バイト以上10MiB以下のfileSizeを指定してください',
    );
  }

  // 日本語を保持し、パス・項目の区切り文字や制御文字はエスケープする。
  const counterparty = Array.from(input.counterparty.trim(), (character) => {
    const code = character.codePointAt(0) ?? 0;
    return '%/_\\'.includes(character) || code < 32 || code === 127
      ? `%${code.toString(16).toUpperCase().padStart(2, '0')}`
      : character;
  }).join('');
  const key = `receipts/${userId}/${input.entryDate}_${input.amount}_${counterparty}_${ulid()}.${input.fileExtension}`;
  if (Buffer.byteLength(key, 'utf8') > 1024) {
    return errorResponse(400, '取引先名が長すぎます');
  }

  // 既存バケットへのPUTだけを300秒間許可する署名付きURLを発行する。
  try {
    const bucket = process.env.RECEIPTS_BUCKET;
    if (!bucket) throw new Error('RECEIPTS_BUCKET is not configured');
    const contentType =
      input.fileExtension === 'pdf'
        ? 'application/pdf'
        : input.fileExtension === 'png'
          ? 'image/png'
          : 'image/jpeg';
    const uploadUrl = await getSignedUrl(
      receiptsClient,
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: contentType,
        ContentLength: input.fileSize,
        IfNoneMatch: '*',
      }),
      {
        expiresIn: 300,
        signableHeaders: new Set(['content-length', 'content-type', 'if-none-match']),
      },
    );
    return jsonResponse(200, { uploadUrl, key } satisfies ReceiptUploadResponse, {
      'Cache-Control': 'no-store',
    });
  } catch {
    return errorResponse(500, 'アップロードURLの発行に失敗しました');
  }
}
