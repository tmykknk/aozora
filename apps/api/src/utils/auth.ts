import type { APIGatewayProxyEventV2 } from 'aws-lambda';

/**
 * APIGatewayProxyEventV2 の requestContext.authorizer から Cognito の sub (userId) を取得する
 */
export function extractUserId(event: APIGatewayProxyEventV2): string | null {
  // @ts-expect-error - APIGatewayProxyEventV2 の requestContext.authorizer は any / custom 型
  const claims = event.requestContext?.authorizer?.jwt?.claims;
  if (!claims) {
    return null;
  }
  const sub = claims.sub;
  return typeof sub === 'string' && sub.length > 0 ? sub : null;
}
