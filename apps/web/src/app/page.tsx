'use client';

import { Amount } from '@/components/Amount';
import { EditEntryModal } from '@/components/EditEntryModal';
import { Header, type TabType } from '@/components/Header';
import { JournalEntryForm } from '@/components/JournalEntryForm';
import { JournalEntryList } from '@/components/JournalEntryList';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import {
  type ReportsSummaryResponse,
  apiCreateEntry,
  apiDeleteEntry,
  apiDownloadCsv,
  apiGetReportsSummary,
  apiListEntries,
  apiUpdateEntry,
} from '@/lib/api';
import {
  getValidIdToken,
  isCognitoConfigured,
  loginWithCognito,
  logoutCognito,
} from '@/lib/cognito';
import type {
  BalanceSheet,
  CreateJournalEntryInput,
  JournalEntry,
  ProfitAndLossStatement,
  UpdateJournalEntryInput,
} from '@aozora/shared';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  LogIn,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { ReactNode, SyntheticEvent } from 'react';
import { useCallback, useEffect, useState } from 'react';

// ============================================================
// ログイン画面
// ============================================================
function LoginPage({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await loginWithCognito(email, password);
      onLogin();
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
          {error && (
            <div className="mb-4 flex items-start space-x-2 border-b border-border-strong bg-canvas p-3 text-xs text-primary">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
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
            <Button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center space-x-2"
            >
              {loading ? <Loader2 className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
              <span>{loading ? 'ログイン中...' : 'ログイン'}</span>
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// BS/PL レポート表示コンポーネント
// ============================================================
function ReportsTab() {
  const currentYear = new Date().getFullYear().toString();
  const [year, setYear] = useState(currentYear);
  const [data, setData] = useState<ReportsSummaryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const yearOptions = [
    new Date().getFullYear().toString(),
    (new Date().getFullYear() - 1).toString(),
    (new Date().getFullYear() - 2).toString(),
  ];

  const fetchReport = useCallback(async (y: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiGetReportsSummary(y);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : '決算集計の取得に失敗しました');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReport(year);
  }, [year, fetchReport]);

  const handleYearChange = (y: string) => {
    setYear(y);
  };

  const renderAccountTable = (
    title: string,
    accounts: { accountName: string; amount: number }[],
    total: number,
    colorClass: string,
  ) => (
    <div className="border-b border-border-default bg-canvas">
      <div className={`border-b border-border-default px-4 py-2.5 text-xs font-bold ${colorClass}`}>
        {title}
      </div>
      <div className="divide-y divide-border-default">
        {accounts.length === 0 ? (
          <div className="px-4 py-3 text-xs text-foreground-muted">該当する取引はありません</div>
        ) : (
          accounts.map((acc) => (
            <div
              key={acc.accountName}
              className="flex items-center justify-between px-4 py-2 text-xs"
            >
              <span className="text-foreground">{acc.accountName}</span>
              <Amount value={acc.amount} />
            </div>
          ))
        )}
      </div>
      <div
        className={`flex items-center justify-between border-t border-border-default px-4 py-2.5 text-xs font-bold ${colorClass}`}
      >
        <span>合計</span>
        <Amount value={total} />
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* ツールバー */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-foreground">貸借対照表（BS）・損益計算書（PL）</h2>
        <div className="flex items-center space-x-2 text-xs">
          <label htmlFor="reportYear" className="text-foreground">
            対象年度:
          </label>
          <Select
            id="reportYear"
            value={year}
            onChange={(e) => handleYearChange(e.target.value)}
            variant="filter"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}年度
              </option>
            ))}
          </Select>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 text-primary" />
          <span className="ml-2 text-sm text-foreground-muted">集計データを取得中...</span>
        </div>
      )}

      {error && (
        <div className="flex items-start space-x-2 border-b border-border-strong bg-canvas p-3 text-xs text-primary">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>{error}</span>
        </div>
      )}

      {data && !loading && (
        <>
          {/* 余白と罫線で区切る決算サマリー */}
          <div className="grid grid-cols-1 gap-8 border-y border-border-strong py-8 sm:grid-cols-3">
            <SummaryMetric
              label="収益合計"
              value={data.profitAndLoss.revenueTotal}
              icon={<TrendingUp className="h-4 w-4" />}
              color="text-success"
            />
            <SummaryMetric
              label="費用合計"
              value={data.profitAndLoss.expenseTotal}
              icon={<TrendingDown className="h-4 w-4" />}
              color="text-primary"
            />
            <SummaryMetric
              label="当期純利益"
              value={data.profitAndLoss.netIncome}
              icon={
                data.profitAndLoss.netIncome >= 0 ? (
                  <TrendingUp className="h-4 w-4" />
                ) : (
                  <TrendingDown className="h-4 w-4" />
                )
              }
              color={data.profitAndLoss.netIncome >= 0 ? 'text-success' : 'text-primary'}
            />
          </div>

          {/* BS 貸借一致チェック */}
          <div
            className={`flex items-center space-x-2  border-b px-4 py-2.5 text-xs font-normal ${
              data.balanceSheet.isBalanced
                ? 'border-border-strong bg-canvas text-success'
                : 'border-border-strong bg-canvas text-primary'
            }`}
          >
            {data.balanceSheet.isBalanced ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            <span>
              {data.balanceSheet.isBalanced ? '貸借一致 OK' : '貸借不一致'} — 資産合計{' '}
              <Amount value={data.balanceSheet.assetTotal} />{' '}
              {data.balanceSheet.isBalanced ? '=' : '≠'} 負債・純資産合計{' '}
              <Amount value={data.balanceSheet.totalEquityAndLiabilities} />
            </span>
          </div>

          {/* PL: 損益計算書 */}
          <div>
            <h3 className="mb-3 text-sm font-bold text-foreground">損益計算書（PL）— {year}年度</h3>
            <div className="grid grid-cols-1 gap-10 sm:grid-cols-2">
              {renderAccountTable(
                '収益',
                data.profitAndLoss.revenueAccounts,
                data.profitAndLoss.revenueTotal,
                'text-success',
              )}
              {renderAccountTable(
                '費用',
                data.profitAndLoss.expenseAccounts,
                data.profitAndLoss.expenseTotal,
                'text-primary',
              )}
            </div>
          </div>

          {/* BS: 貸借対照表 */}
          <div>
            <h3 className="mb-3 text-sm font-bold text-foreground">
              貸借対照表（BS）— {year}年度（
              {data.balanceSheet.asOfDate}時点）
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* 左側: 資産 */}
              {renderAccountTable(
                '資産の部',
                data.balanceSheet.assetAccounts,
                data.balanceSheet.assetTotal,
                'text-primary',
              )}
              {/* 右側: 負債 + 純資産 */}
              <div className="space-y-4">
                {renderAccountTable(
                  '負債の部',
                  data.balanceSheet.liabilityAccounts,
                  data.balanceSheet.liabilityTotal,
                  'text-primary',
                )}
                {renderAccountTable(
                  '純資産の部',
                  [
                    ...data.balanceSheet.equityAccounts,
                    {
                      accountName: '当期純利益',
                      amount: data.balanceSheet.netIncome,
                    },
                  ],
                  data.balanceSheet.equityTotal + data.balanceSheet.netIncome,
                  'text-primary',
                )}
              </div>
            </div>
          </div>

          <div className="text-right text-micro text-foreground-muted">
            仕訳件数: {data.entryCount}件 / 集計基準日: {data.asOfDate}
          </div>
        </>
      )}
    </div>
  );
}

function SummaryMetric({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: number;
  icon: ReactNode;
  color: string;
}) {
  return (
    <div className={` py-4 ${color}`}>
      <div className="mb-1 flex items-center space-x-1.5 text-xs font-normal opacity-80">
        {icon}
        <span>{label}</span>
      </div>
      <Amount value={value} className="block mt-4 text-xl lg:text-2xl font-bold tracking-tight" />
    </div>
  );
}

// ============================================================
// CSVエクスポートタブ
// ============================================================
function ExportTab() {
  const currentYear = new Date().getFullYear().toString();
  const [year, setYear] = useState(currentYear);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const yearOptions = [
    new Date().getFullYear().toString(),
    (new Date().getFullYear() - 1).toString(),
    (new Date().getFullYear() - 2).toString(),
  ];

  const handleDownload = async () => {
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const blob = await apiDownloadCsv(year);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `仕訳帳_${year}年度.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSVのダウンロードに失敗しました');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="border-b border-border-strong bg-canvas p-6">
        <div className="mb-5 flex items-center space-x-2 border-b border-border-strong pb-3">
          <Download className="h-5 w-5 text-primary" />
          <h2 className="text-base font-bold text-foreground">仕訳帳CSVエクスポート</h2>
        </div>

        <p className="mb-4 text-xs leading-relaxed text-foreground-muted">
          指定年度の仕訳データをCSV形式でダウンロードします。
          <br />
          UTF-8（BOM付き）形式のため、Excel で直接開いても文字化けしません。
          freee・やよい等の他ソフトへの手動インポートや確定申告の控えにご利用ください。
        </p>

        <div className="space-y-4">
          <div>
            <label htmlFor="exportYear" className="mb-1 block text-xs font-normal text-foreground">
              対象年度
            </label>
            <Select
              id="exportYear"
              value={year}
              onChange={(e) => {
                setYear(e.target.value);
                setSuccess(false);
              }}
              className="text-sm"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}年度
                </option>
              ))}
            </Select>
          </div>

          {error && (
            <div className="flex items-start space-x-2 border-b border-border-strong bg-canvas p-3 text-xs text-primary">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center space-x-2 border-b border-border-strong bg-canvas p-3 text-xs text-success">
              <CheckCircle2 className="h-4 w-4" />
              <span>CSVファイルをダウンロードしました</span>
            </div>
          )}

          <Button
            type="button"
            onClick={handleDownload}
            disabled={loading}
            className="flex w-full items-center justify-center space-x-2"
          >
            {loading ? <Loader2 className="h-4 w-4" /> : <Download className="h-4 w-4" />}
            <span>{loading ? 'ダウンロード中...' : 'CSVをダウンロード'}</span>
          </Button>
        </div>
      </div>

      {/* CSV仕様説明 */}
      <div className="border-b border-border-strong bg-canvas p-4 text-micro leading-relaxed text-foreground-muted">
        <p className="mb-1 font-normal text-foreground">CSV出力仕様</p>
        <ul className="list-inside list-disc space-y-0.5">
          <li>列: 取引日, 借方勘定科目, 借方金額, 貸方勘定科目, 貸方金額, 摘要, メモ</li>
          <li>文字コード: UTF-8（BOM付き）</li>
          <li>改行コード: CRLF</li>
          <li>日付昇順でソート済み</li>
        </ul>
      </div>
    </div>
  );
}

// ============================================================
// メインアプリケーション
// ============================================================
export default function HomePage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [currentTab, setCurrentTab] = useState<TabType>('journal');

  // 仕訳一覧の状態
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [entriesLoading, setEntriesLoading] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [filterYear, setFilterYear] = useState(new Date().getFullYear().toString());

  // 編集モーダルの状態
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [updateLoading, setUpdateLoading] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState(0);

  // 登録・編集に共通する1箇所だけで保存完了を知らせる。
  useEffect(() => {
    if (!saveFeedback) return;
    const timer = window.setTimeout(() => setSaveFeedback(0), 3000);
    return () => window.clearTimeout(timer);
  }, [saveFeedback]);

  // 初回ログイン状態チェック
  useEffect(() => {
    const checkAuth = async () => {
      if (!isCognitoConfigured()) {
        // Cognito未設定（ローカル開発モード）→ 認証スキップ
        setAuthenticated(true);
        setAuthChecking(false);
        return;
      }

      const token = await getValidIdToken();
      setAuthenticated(Boolean(token));
      setAuthChecking(false);
    };

    checkAuth();
  }, []);

  // 仕訳一覧取得
  const fetchEntries = useCallback(async (year: string) => {
    setEntriesLoading(true);
    try {
      const result = await apiListEntries({ year });
      setEntries(result.entries);
    } catch {
      // エラーは静かに無視（初回は空でも良い）
    } finally {
      setEntriesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authenticated) {
      fetchEntries(filterYear);
    }
  }, [authenticated, filterYear, fetchEntries]);

  // ハンドラ: 新規作成
  const handleCreate = async (input: CreateJournalEntryInput) => {
    setCreateLoading(true);
    try {
      await apiCreateEntry(input);
      setSaveFeedback((count) => count + 1);
      await fetchEntries(filterYear);
    } finally {
      setCreateLoading(false);
    }
  };

  // ハンドラ: 編集開始
  const handleEditStart = (entry: JournalEntry) => {
    setEditingEntry(entry);
    setEditModalOpen(true);
  };

  // ハンドラ: 更新
  const handleUpdate = async (id: string, input: UpdateJournalEntryInput) => {
    setUpdateLoading(true);
    try {
      await apiUpdateEntry(id, input);
      setSaveFeedback((count) => count + 1);
      await fetchEntries(filterYear);
    } finally {
      setUpdateLoading(false);
    }
  };

  // ハンドラ: 削除
  const handleDelete = async (entry: JournalEntry) => {
    await apiDeleteEntry(entry.entryId, entry.entryDate);
    await fetchEntries(filterYear);
  };

  // ハンドラ: ログアウト
  const handleLogout = () => {
    logoutCognito();
    setAuthenticated(false);
    setEntries([]);
  };

  // ハンドラ: ログイン成功
  const handleLoginSuccess = () => {
    setAuthenticated(true);
  };

  // 認証チェック中のローディング表示
  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <div className="flex items-center space-x-2 text-foreground-muted">
          <Loader2 className="h-5 w-5" />
          <span className="text-sm">読み込み中...</span>
        </div>
      </div>
    );
  }

  // 未認証ならログイン画面を表示
  if (!authenticated) {
    return <LoginPage onLogin={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen">
      <Header currentTab={currentTab} onTabChange={setCurrentTab} onLogout={handleLogout} />

      <main className="mx-auto max-w-3xl px-5 py-8 sm:px-10 sm:py-12">
        <output
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-feedback text-sm text-success"
        >
          {saveFeedback > 0 && (
            <span
              key={saveFeedback}
              className="save-feedback flex items-center justify-center gap-2 border-t border-border-strong bg-canvas py-3"
            >
              <CheckCircle2 className="h-4 w-4" />
              仕訳を保存しました
            </span>
          )}
        </output>
        {/* 仕訳帳タブ */}
        {currentTab === 'journal' && (
          <div className="space-y-6">
            <JournalEntryForm onSubmit={handleCreate} isLoading={createLoading} />
            <JournalEntryList
              entries={entries}
              isLoading={entriesLoading}
              onEdit={handleEditStart}
              onDelete={handleDelete}
              filterYear={filterYear}
              onFilterYearChange={setFilterYear}
            />
            <EditEntryModal
              entry={editingEntry}
              isOpen={editModalOpen}
              onClose={() => {
                setEditModalOpen(false);
                setEditingEntry(null);
              }}
              onUpdate={handleUpdate}
              isLoading={updateLoading}
            />
          </div>
        )}

        {/* BS/PL 決算書タブ */}
        {currentTab === 'reports' && <ReportsTab />}

        {/* CSVエクスポートタブ */}
        {currentTab === 'export' && <ExportTab />}
      </main>

      {/* フッター */}
      <footer className="border-t border-border-strong bg-canvas py-4 text-center text-micro text-foreground-muted">
        あおぞら申告 MVP — 個人事業主向け複式簿記・青色申告アプリ
      </footer>
    </div>
  );
}
