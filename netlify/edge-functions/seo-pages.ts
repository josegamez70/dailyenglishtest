import { seoPageBySlug, seoSlugFromPath } from '../../data/seoPages.ts';
import { rewriteSeoHtml } from '../../seoHtml.ts';

type EdgeContext = {
  next: () => Promise<Response>;
};

export default async (request: Request, context: EdgeContext) => {
  const slug = seoSlugFromPath(new URL(request.url).pathname);
  const page = slug ? seoPageBySlug(slug) : undefined;
  const response = await context.next();
  if (!page) return response;
  const type = response.headers.get('content-type') || '';
  if (!type.includes('text/html')) return response;
  const html = await response.text();
  const headers = new Headers(response.headers);
  headers.set('content-type', 'text/html; charset=utf-8');
  headers.delete('content-length');
  return new Response(rewriteSeoHtml(html, page), { status: response.status, headers });
};
