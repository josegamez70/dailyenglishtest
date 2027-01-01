import { rewriteItalianHtml } from '../../italianHtml.ts';
import { isItalianPath } from '../../locale.ts';

type EdgeContext = {
  next: () => Promise<Response>;
};

export default async (request: Request, context: EdgeContext) => {
  const pathname = new URL(request.url).pathname;
  const response = await context.next();
  if (!isItalianPath(pathname)) return response;
  const type = response.headers.get('content-type') || '';
  if (!type.includes('text/html')) return response;
  const html = await response.text();
  const headers = new Headers(response.headers);
  headers.set('content-type', 'text/html; charset=utf-8');
  headers.delete('content-length');
  return new Response(rewriteItalianHtml(html, pathname), { status: response.status, headers });
};
