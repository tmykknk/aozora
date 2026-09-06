import type {
  BalanceSheet,
  CreateJournalEntryInput,
  DateRangeQueryParams,
  JournalEntry,
  ProfitAndLossStatement,
  UpdateJournalEntryInput,
} from '@aozora/shared';
import { getValidIdToken } from './cognito';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, '') || '';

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
}

export async function apiGetReportsSummary(year: string): Promise<ReportsSummaryResponse> {
  const res = await fetchWithAuth(`/reports/summary?year=${encodeURIComponent(year)}`);

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData?.error?.message || `決算集計の取得に失敗しました (${res.status})`);
  }

  return res.json();
}

export async function apiDownloadCsv(year: string): Promise<Blob> {
  const res = await fetchWithAuth(`/export/csv?year=${encodeURIComponent(year)}`);

  if (!res.ok) {
    throw new Error(`CSVのダウンロードに失敗しました (${res.status})`);
  }

  return res.blob();
}
