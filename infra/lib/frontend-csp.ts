import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import * as path from 'node:path';
import { type ISource, Source } from 'aws-cdk-lib/aws-s3-deployment';

// ビルド済みHTMLの内容だけを許可し、任意のインラインコードは許可しない。
function inlineHashes(html: string, tag: 'script' | 'style'): string[] {
  const hashes = new Set<string>();
  const pattern = new RegExp(`<${tag}\\b([^>]*)>([\\s\\S]*?)<\\/${tag}\\s*>`, 'gi');
  for (const match of html.matchAll(pattern)) {
    if (tag === 'script' && /\bsrc\s*=/i.test(match[1])) continue;
    // HTMLパーサーと同じ改行に正規化してハッシュを計算する。
    const content = match[2].replace(/\r\n?/g, '\n');
    hashes.add(`'sha256-${createHash('sha256').update(content).digest('base64')}'`);
  }
  return [...hashes];
}

export function addDocumentCsp(html: string, connectSources: string[]): string {
  if (!/<head>/i.test(html)) throw new Error('CSPの付与先となるhead要素がありません');
  const policy = [
    "default-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "form-action 'self'",
    ["script-src 'self'", ...inlineHashes(html, 'script')].join(' '),
    "script-src-attr 'none'",
    ["style-src 'self' https://fonts.googleapis.com", ...inlineHashes(html, 'style')].join(' '),
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    ["connect-src 'self'", ...connectSources].join(' '),
    "worker-src 'none'",
    "frame-src 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
  const attribute = policy.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  // リソース読み込みより前に適用する。埋め込み制限は管理ポリシーのX-Frame-Optionsに委ねる。
  return html.replace(
    /<head>/i,
    `<head><meta http-equiv="Content-Security-Policy" content="${attribute}">`,
  );
}

export function frontendSources(directory: string, connectSources: string[]): ISource[] {
  const htmlSources: ISource[] = [];
  function visit(relativeDirectory: string) {
    for (const entry of readdirSync(path.join(directory, relativeDirectory), {
      withFileTypes: true,
    })) {
      const relative = path.posix.join(relativeDirectory, entry.name);
      if (entry.isDirectory()) visit(relative);
      else if (entry.isFile() && entry.name.endsWith('.html')) {
        const html = readFileSync(path.join(directory, relative), 'utf8');
        // Source.dataはAPI ID・バケット名などのCDKトークンをデプロイ時に解決する。
        htmlSources.push(Source.data(relative, addDocumentCsp(html, connectSources)));
      }
    }
  }
  visit('');
  if (!htmlSources.length) throw new Error('先にフロントエンドをビルドしてください');
  return [Source.asset(directory, { exclude: ['*.html', '**/*.html'] }), ...htmlSources];
}
