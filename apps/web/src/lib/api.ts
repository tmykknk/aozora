import type {
  BalanceSheet,
  CreateJournalEntryInput,
  DateRangeQueryParams,
  JournalEntry,
  MonthlySales,
  ProfitAndLossStatement,
  ReceiptUploadInput,
  ReceiptUploadResponse,
  UpdateJournalEntryInput,
} from '@aozora/shared';
import { getValidIdToken } from './cognito';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, '') || '';

// 閲覧の直前に期限付きURLを取得する。
export async function apiReceiptViewUrl(key: string): Promise<string> {
  const response = await fetchWithAuth('/receipts/view-url', {
    method: 'POST',
    body: JSON.stringify({ key }),
  });
  if (!response.ok) throw new Error(`領収書の閲覧URLを取得できませんでした (${response.status})`);
  const data: unknown = await response.json();
  if (
    !data ||
    typeof data !== 'object' ||
    !('viewUrl' in data) ||
    typeof data.viewUrl !== 'string' ||
    !data.viewUrl.startsWith('https://')
  ) {
    throw new Error('閲覧URLの応答が不正です');
  }
  return data.viewUrl;
}

// Cognito認証付きでアップロード先を取得する。
export async function apiReceiptUploadUrl(
  input: ReceiptUploadInput,
): Promise<ReceiptUploadResponse> {
  const response = await fetchWithAuth('/receipts/upload-url', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const data: unknown = await response.json().catch(() => null);
    if (
      typeof data === 'object' &&
      data !== null &&
      'error' in data &&
      typeof data.error === 'object' &&
      data.error !== null &&
      'message' in data.error &&
      typeof data.error.message === 'string'
    ) {
      throw new Error(data.error.message);
    }
    throw new Error(`アップロードURLの取得に失敗しました (${response.status})`);
  }
  const data: unknown = await response.json();
  if (
    typeof data !== 'object' ||
    data === null ||
    !('uploadUrl' in data) ||
    typeof data.uploadUrl !== 'string' ||
    !('key' in data) ||
    typeof data.key !== 'string'
  ) {
    throw new Error('アップロード先の応答が不正です');
  }
  return { uploadUrl: data.uploadUrl, key: data.key };
}

async function fetchWithAuth(endpoint: string, options: RequestInit = {}): Promise<Response> {
  const token = await getValidIdToken();

  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  const url = `${API_BASE_URL}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers,
  });

  return response;
}

export async function apiListEntries(
  params?: DateRangeQueryParams,
): Promise<{ entries: JournalEntry[]; nextToken?: string }> {
  const query = new URLSearchParams();
  if (params?.year) query.set('year', params.year);
  if (params?.startDate) query.set('startDate', params.startDate);
  if (params?.endDate) query.set('endDate', params.endDate);

  const qs = query.toString();
  const endpoint = `/entries${qs ? `?${qs}` : ''}`;
  const res = await fetchWithAuth(endpoint);

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData?.error?.message || `仕訳一覧の取得に失敗しました (${res.status})`);
  }

  return res.json();
}

export async function apiCreateEntry(
  input: CreateJournalEntryInput,
): Promise<{ entry: JournalEntry }> {
  const res = await fetchWithAuth('/entries', {
    method: 'POST',
    body: JSON.stringify(input),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData?.error?.message || `仕訳の作成に失敗しました (${res.status})`);
  }

  return res.json();
}

export async function apiUpdateEntry(
  id: string,
  input: UpdateJournalEntryInput,
): Promise<{ entry: JournalEntry }> {
  const res = await fetchWithAuth(`/entries/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData?.error?.message || `仕訳の更新に失敗しました (${res.status})`);
  }

  return res.json();
}

export async function apiDeleteEntry(id: string, entryDate?: string): Promise<{ entryId: string }> {
  const qs = entryDate ? `?entryDate=${encodeURIComponent(entryDate)}` : '';
  const res = await fetchWithAuth(`/entries/${encodeURIComponent(id)}${qs}`, {
    method: 'DELETE',
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData?.error?.message || `仕訳の削除に失敗しました (${res.status})`);
  }

  return res.json();
}

export interface ReportsSummaryResponse {
  fiscalYear: string;
  asOfDate: string;
  entryCount: number;
  profitAndLoss: ProfitAndLossStatement;
  balanceSheet: BalanceSheet;
  // 旧API（未デプロイ）応答では欠けるため任意
  monthlySales?: MonthlySales;
}

export async function apiGetReportsSummary(year: string): Promise<ReportsSummaryResponse> {
  const res = await fetchWithAuth(`/reports/summary?year=${encodeURIComponent(year)}`);

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData?.error?.message || `決算集計の取得に失敗しました (${res.status})`);
  }

  return res.json();
}

export async function apiDownloadCsv(
  year: string,
  type: 'journal' | 'ledger' = 'journal',
): Promise<Blob> {
  const res = await fetchWithAuth(`/export/csv?year=${encodeURIComponent(year)}&type=${type}`);

  if (!res.ok) {
    throw new Error(`CSVのダウンロードに失敗しました (${res.status})`);
  }

  return res.blob();
}
