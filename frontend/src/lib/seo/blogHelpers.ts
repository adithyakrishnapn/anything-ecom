import type { CatalogProduct } from '@/lib/catalogPersistence';
import { slugifyText, type BlogPostRecord } from '@/lib/seoPersistence';

export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

export function sanitizeBlogHtml(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son\w+=(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

export function prepareArticleContent(rawHtml: string): {
  html: string;
  headings: TocHeading[];
} {
  const safeHtml = sanitizeBlogHtml(rawHtml);
  const headings: TocHeading[] = [];
  const usedIds = new Set<string>();

  const html = safeHtml.replace(
    /<h([23])([^>]*)>([\s\S]*?)<\/h\1>/gi,
    (_full, levelStr: string, attrs: string, innerHtml: string) => {
      const level = levelStr === '3' ? 3 : 2;
      const plainText = innerHtml.replace(/<[^>]+>/g, '').trim();
      if (!plainText) return _full;

      let id = slugifyText(plainText) || `section-${headings.length + 1}`;
      if (usedIds.has(id)) {
        id = `${id}-${headings.length + 1}`;
      }
      usedIds.add(id);
      headings.push({ id, text: plainText, level });

      if (/\bid=/.test(attrs)) {
        return `<h${level}${attrs}>${innerHtml}</h${level}>`;
      }
      return `<h${level}${attrs} id="${id}">${innerHtml}</h${level}>`;
    }
  );

  return { html, headings };
}

export function selectRelatedPosts(
  current: BlogPostRecord,
  allPublished: BlogPostRecord[],
  limit = 3
): BlogPostRecord[] {
  const currentTags = new Set(current.tags.map((t) => t.toLowerCase()));
  return allPublished
    .filter((p) => p.id !== current.id)
    .map((p) => {
      let score = 0;
      if (p.category.toLowerCase() === current.category.toLowerCase()) score += 3;
      for (const t of p.tags) {
        if (currentTags.has(t.toLowerCase())) score += 2;
      }
      return { post: p, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.post);
}

export function selectRelatedProducts(
  handles: string[],
  products: CatalogProduct[]
): CatalogProduct[] {
  if (!handles.length) return [];
  const wanted = new Set(handles.map((h) => h.trim().toLowerCase()));
  return products.filter(
    (p) =>
      p.active &&
      (wanted.has(p.id.toLowerCase()) ||
        wanted.has(slugifyText(p.title).toLowerCase()))
  );
}
