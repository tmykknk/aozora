import { type LoginResult, loginWithCognito } from '@/lib/cognito';
import { AlertCircle, FileText, Loader2, LogIn } from 'lucide-react';
import { type SyntheticEvent, useState } from 'react';
import { TotpSetupQr } from './TotpSetupQr';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
// 親のapp/page.tsxがクライアント境界を持つため、ここでは境界を再定義しない。
export function LoginPage({ onLogin, notice }: { onLogin: () => void; notice?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [challenge, setChallenge] = useState<Exclude<LoginResult, { step: 'complete' }> | null>(
    null,
  );
  const [code, setCode] = useState('');

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);

    try {
      if (challenge) {
        await challenge.verify(code);
        setChallenge(null);
        setCode('');
        onLogin();
      } else {
        const result = await loginWithCognito(email, password);
        setPassword('');
        if (result.step === 'complete') onLogin();
        else setChallenge(result);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'ログインに失敗しました。認証情報を確認してください。',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center text-primary">
            <FileText className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">あおぞら申告</h1>
          <p className="mt-1 text-sm text-foreground-muted">個人事業主向け 複式簿記・青色申告</p>
        </div>

        <div className="border-b border-border-strong py-section">
          {notice && (
            <p role="alert" className="mb-4 text-sm text-primary">
              {notice}
            </p>
          )}
          {error && (
            <div className="mb-4 flex items-start space-x-2 border-b border-border-strong bg-canvas p-3 text-xs text-primary">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {challenge ? (
              <div className="space-y-4">
                <h2 className="text-lg">
                  {challenge.step === 'setup' ? '認証アプリの登録' : '2段階認証'}
                </h2>
                {challenge.step === 'setup' && (
                  <>
                    <p className="text-sm">
                      認証アプリでQRコードを読み取ってください。読み取れない場合は、下のキーを時間ベース（TOTP）として手動で登録できます。
                    </p>
                    {challenge.secret && challenge.accountName && (
                      <TotpSetupQr secret={challenge.secret} accountName={challenge.accountName} />
                    )}
                    <p
                      className="break-all select-all border border-border-default bg-surface p-3"
                      aria-label="セットアップキー"
                    >
                      {challenge.secret}
                    </p>
                    <p className="text-xs text-foreground-muted">
                      このキーは他人と共有しないでください。登録後、アプリに表示される6桁のコードを入力してください。
                    </p>
                  </>
                )}
                <label htmlFor="login-code" className="block text-sm">
                  認証アプリの6桁のコード
                </label>
                <Input
                  id="login-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  disabled={loading}
                />
              </div>
            ) : (
              <>
                <div>
                  <label
                    htmlFor="login-email"
                    className="mb-1 block text-xs font-normal text-foreground"
                  >
                    メールアドレス
                  </label>
                  <Input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    placeholder="user@example.com"
                    className="placeholder:text-foreground-muted"
                  />
                </div>
                <div>
                  <label
                    htmlFor="login-password"
                    className="mb-1 block text-xs font-normal text-foreground"
                  >
                    パスワード
                  </label>
                  <Input
                    id="login-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className="placeholder:text-foreground-muted"
                  />
                </div>
              </>
            )}
            <Button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center space-x-2"
            >
              {loading ? <Loader2 className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
              <span>{loading ? '確認中...' : challenge ? 'コードを確認' : 'ログイン'}</span>
            </Button>
            {challenge && (
              <Button
                variant="ghost"
                disabled={loading}
                onClick={() => {
                  setChallenge(null);
                  setCode('');
                  setError(null);
                }}
              >
                ログインからやり直す
              </Button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
