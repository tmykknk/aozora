import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { handleCreateEntry } from './handlers/create-entry.js';
import { handleDeleteEntry } from './handlers/delete-entry.js';
import { handleExportCsv } from './handlers/export-csv.js';
import { handleListEntries } from './handlers/list-entries.js';
import { handleReceiptUploadUrl } from './handlers/receipt-upload-url.js';
import { handleReceiptViewUrl } from './handlers/receipt-view-url.js';
import { handleReportsSummary } from './handlers/reports-summary.js';
import { handleUpdateEntry } from './handlers/update-entry.js';
import { errorResponse, jsonResponse } from './utils/response.js';

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const method = event.requestContext.http.method;
  const routeKey = event.routeKey;

  // CORS プリフライトリクエスト (OPTIONS)
  if (method === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type,Authorization',
      },
    };
  }

  // routeKey によるルーティング（CDKで定義したルート）
  switch (routeKey) {
    case 'POST /receipts/view-url':
      return handleReceiptViewUrl(event);
    case 'POST /receipts/upload-url':
      return handleReceiptUploadUrl(event);

    case 'GET /entries':
      return handleListEntries(event);

    case 'POST /entries':
      return handleCreateEntry(event);

    case 'PUT /entries/{id}':
      return handleUpdateEntry(event);

    case 'DELETE /entries/{id}':
      return handleDeleteEntry(event);

    case 'GET /reports/summary':
      return handleReportsSummary(event);

    case 'GET /export/csv':
      return handleExportCsv(event);

    default:
      return errorResponse(404, `指定されたルートは見つかりません: ${method} ${event.rawPath}`);
  }
}
