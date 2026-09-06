'use client';

import { EditEntryModal } from '@/components/EditEntryModal';
import { Header, type TabType } from '@/components/Header';
import { JournalEntryForm } from '@/components/JournalEntryForm';
import { JournalEntryList } from '@/components/JournalEntryList';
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
import type React from 'react';
import { useCallback, useEffect, useState } from 'react';

// ============================================================
// ログイン画面
// ============================================================
function LoginPage({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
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
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-sky-50 via-white to-slate-100 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-600 text-white shadow-lg shadow-sky-200">
            <FileText className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800">あおぞら申告</h1>
          <p className="mt-1 text-sm text-slate-500">個人事業主向け 複式簿記・青色申告</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          {error && (
            <div className="mb-4 flex items-start space-x-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                メールアドレス
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="user@example.com"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
            </div>
            <div>
              <label
                htmlFor="login-password"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                パスワード
              </label>
              <input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                placeholder="••••••••"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className={`flex w-full items-center justify-center space-x-2 rounded-lg px-4 py-2.5 text-sm font-medium text-white shadow-sm transition ${
                loading
                  ? 'cursor-not-allowed bg-slate-400'
                  : 'bg-sky-600 hover:bg-sky-700 active:bg-sky-800'
              }`}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              <span>{loading ? 'ログイン中...' : 'ログイン'}</span>
            </button>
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
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className={`border-b border-slate-100 px-4 py-2.5 text-xs font-semibold ${colorClass}`}>
        {title}
      </div>
      <div className="divide-y divide-slate-50">
        {accounts.length === 0 ? (
          <div className="px-4 py-3 text-xs text-slate-400">該当する取引はありません</div>
        ) : (
          accounts.map((acc) => (
            <div
              key={acc.accountName}
              className="flex items-center justify-between px-4 py-2 text-xs"
            >
              <span className="text-slate-700">{acc.accountName}</span>
              <span className="font-mono font-medium text-slate-800">
                ¥{acc.amount.toLocaleString()}
              </span>
            </div>
          ))
        )}
      </div>
      <div
        className={`flex items-center justify-between border-t border-slate-200 px-4 py-2.5 text-xs font-semibold ${colorClass}`}
      >
        <span>合計</span>
        <span className="font-mono">¥{total.toLocaleString()}</span>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* ツールバー */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-800">
          貸借対照表（BS）・損益計算書（PL）
        </h2>
        <div className="flex items-center space-x-2 text-xs">
          <label htmlFor="reportYear" className="text-slate-600">
            対象年度:
          </label>
          <select
            id="reportYear"
            value={year}
            onChange={(e) => handleYearChange(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800 shadow-sm focus:border-sky-500 focus:outline-none"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}年度
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-sky-600" />
          <span className="ml-2 text-sm text-slate-500">集計データを取得中...</span>
        </div>
      )}

      {error && (
        <div className="flex items-start space-x-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {data && !loading && (
        <>
          {/* サマリーカード */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <SummaryCard
              label="収益合計"
              value={data.profitAndLoss.revenueTotal}
              icon={<TrendingUp className="h-4 w-4" />}
              color="text-emerald-700 bg-emerald-50 border-emerald-200"
            />
            <SummaryCard
              label="費用合計"
              value={data.profitAndLoss.expenseTotal}
              icon={<TrendingDown className="h-4 w-4" />}
              color="text-rose-700 bg-rose-50 border-rose-200"
            />
            <SummaryCard
              label="当期純利益"
              value={data.profitAndLoss.netIncome}
              icon={
                data.profitAndLoss.netIncome >= 0 ? (
                  <TrendingUp className="h-4 w-4" />
                ) : (
                  <TrendingDown className="h-4 w-4" />
                )
              }
              color={
                data.profitAndLoss.netIncome >= 0
                  ? 'text-sky-700 bg-sky-50 border-sky-200'
                  : 'text-amber-700 bg-amber-50 border-amber-200'
              }
            />
          </div>

          {/* BS 貸借一致チェック */}
          <div
            className={`flex items-center space-x-2 rounded-lg border px-4 py-2.5 text-xs font-medium ${
              data.balanceSheet.isBalanced
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {data.balanceSheet.isBalanced ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            <span>
              {data.balanceSheet.isBalanced
                ? `貸借一致 OK — 資産合計 ¥${data.balanceSheet.assetTotal.toLocaleString()} = 負債・純資産合計 ¥${data.balanceSheet.totalEquityAndLiabilities.toLocaleString()}`
                : `貸借不一致 — 資産合計 ¥${data.balanceSheet.assetTotal.toLocaleString()} ≠ 負債・純資産合計 ¥${data.balanceSheet.totalEquityAndLiabilities.toLocaleString()}`}
            </span>
          </div>

          {/* PL: 損益計算書 */}
          <div>
            <h3 className="mb-3 text-sm font-semibold text-slate-700">
              損益計算書（PL）— {year}年度
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {renderAccountTable(
                '収益',
                data.profitAndLoss.revenueAccounts,
                data.profitAndLoss.revenueTotal,
                'text-emerald-700 bg-emerald-50/50',
              )}
              {renderAccountTable(
                '費用',
                data.profitAndLoss.expenseAccounts,
                data.profitAndLoss.expenseTotal,
                'text-rose-700 bg-rose-50/50',
              )}
            </div>
          </div>

          {/* BS: 貸借対照表 */}
          <div>
            <h3 className="mb-3 text-sm font-semibold text-slate-700">
              貸借対照表（BS）— {year}年度（
              {data.balanceSheet.asOfDate}時点）
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* 左側: 資産 */}
              {renderAccountTable(
                '資産の部',
                data.balanceSheet.assetAccounts,
                data.balanceSheet.assetTotal,
                'text-sky-700 bg-sky-50/50',
              )}
              {/* 右側: 負債 + 純資産 */}
              <div className="space-y-4">
                {renderAccountTable(
                  '負債の部',
                  data.balanceSheet.liabilityAccounts,
                  data.balanceSheet.liabilityTotal,
                  'text-amber-700 bg-amber-50/50',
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
                  'text-indigo-700 bg-indigo-50/50',
                )}
              </div>
            </div>
          </div>

          <div className="text-right text-[11px] text-slate-400">
            仕訳件数: {data.entryCount}件 / 集計基準日: {data.asOfDate}
          </div>
        </>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div className={`rounded-lg border p-4 ${color}`}>
      <div className="mb-1 flex items-center space-x-1.5 text-xs font-medium opacity-80">
        {icon}
        <span>{label}</span>
      </div>
      <div className="font-mono text-lg font-bold">¥{value.toLocaleString()}</div>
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
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center space-x-2 border-b border-slate-100 pb-3">
          <Download className="h-5 w-5 text-sky-600" />
          <h2 className="text-base font-semibold text-slate-800">仕訳帳CSVエクスポート</h2>
        </div>

        <p className="mb-4 text-xs leading-relaxed text-slate-500">
          指定年度の仕訳データをCSV形式でダウンロードします。
          <br />
          UTF-8（BOM付き）形式のため、Excel で直接開いても文字化けしません。
          freee・やよい等の他ソフトへの手動インポートや確定申告の控えにご利用ください。
        </p>

        <div className="space-y-4">
          <div>
            <label htmlFor="exportYear" className="mb-1 block text-xs font-medium text-slate-600">
              対象年度
            </label>
            <select
              id="exportYear"
              value={year}
              onChange={(e) => {
                setYear(e.target.value);
                setSuccess(false);
              }}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm focus:border-sky-500 focus:outline-none"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}年度
                </option>
              ))}
            </select>
          </div>

          {error && (
            <div className="flex items-start space-x-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center space-x-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              <span>CSVファイルをダウンロードしました</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleDownload}
            disabled={loading}
            className={`flex w-full items-center justify-center space-x-2 rounded-lg px-4 py-2.5 text-sm font-medium text-white shadow-sm transition ${
              loading
                ? 'cursor-not-allowed bg-slate-400'
                : 'bg-sky-600 hover:bg-sky-700 active:bg-sky-800'
            }`}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>{loading ? 'ダウンロード中...' : 'CSVをダウンロード'}</span>
          </button>
        </div>
      </div>

      {/* CSV仕様説明 */}
      <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-4 text-[11px] leading-relaxed text-slate-500">
        <p className="mb-1 font-medium text-slate-600">CSV出力仕様</p>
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
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center space-x-2 text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin" />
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
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100/50">
      <Header currentTab={currentTab} onTabChange={setCurrentTab} onLogout={handleLogout} />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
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
      <footer className="border-t border-slate-200 bg-white/60 py-4 text-center text-[11px] text-slate-400">
        あおぞら申告 MVP — 個人事業主向け複式簿記・青色申告アプリ
      </footer>
    </div>
  );
}
