const issuer = 'あおぞら申告';

// 認証アプリが読み取る標準のTOTP URIを、Cognitoが返す一時キーから組み立てる。
export function createTotpUri(secret: string, accountName: string): string {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(accountName)}`;
  const query = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  });
  return `otpauth://totp/${label}?${query.toString()}`;
}
