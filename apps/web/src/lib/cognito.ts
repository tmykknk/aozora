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

export async function loginWithCognito(email: string, pass: string): Promise<string> {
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
      onSuccess: (session: CognitoUserSession) => {
        const idToken = session.getIdToken().getJwtToken();
        resolve(idToken);
      },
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

export function logoutCognito(): void {
  if (userPool) {
    const currentUser = userPool.getCurrentUser();
    if (currentUser) {
      currentUser.signOut();
    }
  }
}
