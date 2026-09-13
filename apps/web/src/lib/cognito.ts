import {
  AuthenticationDetails,
  CognitoUser,
  CognitoUserPool,
  type CognitoUserSession,
} from 'amazon-cognito-identity-js';

const poolData = {
  UserPoolId: process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID || '',
  ClientId: process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID || '',
};

let userPool: CognitoUserPool | null = null;
if (typeof window !== 'undefined' && poolData.UserPoolId && poolData.ClientId) {
  userPool = new CognitoUserPool(poolData);
}

export function isCognitoConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID && process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID,
  );
}

export type LoginResult =
  | { step: 'complete' }
  | {
      step: 'totp' | 'setup';
      secret?: string;
      accountName?: string;
      verify: (code: string) => Promise<void>;
    };

export async function loginWithCognito(email: string, pass: string): Promise<LoginResult> {
  if (!userPool) {
    throw new Error('Cognito の環境変数が設定されていません');
  }

  const authDetails = new AuthenticationDetails({
    Username: email,
    Password: pass,
  });

  const cognitoUser = new CognitoUser({
    Username: email,
    Pool: userPool,
  });

  return new Promise((resolve, reject) => {
    cognitoUser.authenticateUser(authDetails, {
      onSuccess: () => resolve({ step: 'complete' }),
      totpRequired: () =>
        resolve({
          step: 'totp',
          verify: (code) => verifyTotp(cognitoUser, code, false),
        }),
      mfaSetup: () =>
        cognitoUser.associateSoftwareToken({
          associateSecretCode: (secret) =>
            resolve({
              step: 'setup',
              secret,
              accountName: email,
              verify: (code) => verifyTotp(cognitoUser, code, true),
            }),
          onFailure: reject,
        }),
      mfaRequired: () =>
        reject(new Error('認証方式が一致しません。管理者にTOTP設定を確認してください。')),
      selectMFAType: () =>
        reject(new Error('認証方式が一致しません。管理者にTOTP設定を確認してください。')),
      onFailure: (err) => {
        reject(err);
      },
      newPasswordRequired: () => {
        reject(
          new Error(
            '初回ログインのため新しいパスワードの設定が必要です。AWS CLIで設定してください。',
          ),
        );
      },
    });
  });
}

// チャレンジ中のユーザーはメモリ内に保持し、コード確認後だけログインを完了する。
function verifyTotp(user: CognitoUser, code: string, setup: boolean): Promise<void> {
  if (!/^\d{6}$/.test(code))
    return Promise.reject(new Error('6桁の認証コードを入力してください。'));
  return new Promise((resolve, reject) => {
    const callbacks = { onSuccess: () => resolve(), onFailure: reject };
    if (setup) user.verifySoftwareToken(code, 'あおぞら申告', callbacks);
    else user.sendMFACode(code, callbacks, 'SOFTWARE_TOKEN_MFA');
  });
}

export async function getValidIdToken(): Promise<string | null> {
  if (!userPool) {
    // ローカル開発用モックトークン
    return 'mock-local-token';
  }

  const currentUser = userPool.getCurrentUser();
  if (!currentUser) {
    return null;
  }

  return new Promise((resolve) => {
    currentUser.getSession((err: Error | null, session: CognitoUserSession | null) => {
      if (err || !session || !session.isValid()) {
        resolve(null);
      } else {
        resolve(session.getIdToken().getJwtToken());
      }
    });
  });
}

export async function logoutCognito(): Promise<void> {
  const user = userPool?.getCurrentUser();
  if (!user) return;
  try {
    await new Promise<void>((resolve, reject) => {
      user.signOut((error?: unknown) => (error ? reject(error) : resolve()));
    });
  } finally {
    // 通信失敗時も、この端末にトークンを残さない。
    user.signOut();
  }
}
