import {
  ensureStoreContext,
  listStoresFromBackendService,
  restDelete,
  restPatch,
  restSelect,
  restUpsert,
  updateStoreInBackendService,
} from "./backendService.js";

export interface AiCrawlerRules {
  gptBot: boolean;
  claudeBot: boolean;
  perplexityBot: boolean;
  googleExtended: boolean;
  ccBot: boolean;
}

export interface GlobalSeoSettings {
  storeSlug: string;
  siteName: string;
  titleTemplate: string;
  defaultDescription: string;
  defaultOgImage: string;
  twitterHandle: string;
  organizationName: string;
  organizationLogo: string;
  organizationEmail: string;
  organizationPhone: string;
  sameAs: string[];
  googleSiteVerification: string;
  ga4MeasurementId: string;
  customDomain: string;
  llmsIntroText: string;
  aiCrawlers: AiCrawlerRules;
  updatedAt: string;
}

export interface PageSeoOverride {
  id: string;
  storeSlug: string;
  targetType: "page" | "product" | "collection" | "blog" | "static";
  targetKey: string;
  metaTitle: string;
  metaDescription: string;
  canonicalOverride: string;
  noindex: boolean;
  nofollow: boolean;
  ogImage: string;
  updatedAt: string;
}

export interface BlogFaqItem {
  question: string;
  answer: string;
}

export interface BlogPostRecord {
  id: string;
  storeSlug: string;
  slug: string;
  title: string;
  excerpt: string;
  contentHtml: string;
  coverImage: string;
  coverAlt: string;
  status: "draft" | "scheduled" | "published";
  publishedAt: string;
  updatedAt: string;
  createdAt: string;
  author: string;
  category: string;
  tags: string[];
  seoTitle: string;
  seoDescription: string;
  canonicalOverride: string;
  noindex: boolean;
  nofollow: boolean;
  ogImage: string;
  faqs: BlogFaqItem[];
  relatedProductHandles: string[];
  readingTimeMinutes: number;
}

export interface RedirectRecord {
  id: string;
  storeSlug: string;
  fromPath: string;
  toPath: string;
  statusCode: number;
  createdAt: string;
  updatedAt: string;
}

interface SeoSettingsRow {
  id: string;
  site_name: string;
  title_template: string;
  default_description: string;
  default_og_image: string;
  twitter_handle: string;
  organization_name: string;
  organization_logo: string;
  organization_email: string;
  organization_phone: string;
  same_as: string[];
  google_site_verification: string;
  ga4_measurement_id: string;
  custom_domain: string;
  llms_intro_text: string;
  ai_crawlers: AiCrawlerRules;
  updated_at: string;
}

interface PageSeoRow {
  id: string;
  target_type: string;
  target_key: string;
  meta_title: string;
  meta_description: string;
  canonical_override: string;
  noindex: boolean;
  nofollow: boolean;
  og_image: string;
  updated_at: string;
}

interface BlogPostRow {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content_html: string;
  cover_image: string;
  cover_alt: string;
  status: string;
  published_at: string;
  created_at: string;
  updated_at: string;
  author: string;
  category: string;
  tags: string[];
  seo_title: string;
  seo_description: string;
  canonical_override: string;
  noindex: boolean;
  nofollow: boolean;
  og_image: string;
  faqs: BlogFaqItem[];
  related_product_handles: string[];
  reading_time_minutes: number;
}

interface RedirectRow {
  id: string;
  from_path: string;
  to_path: string;
  status_code: number;
  created_at: string;
  updated_at: string;
}

export function defaultGlobalSeo(storeSlug: string): GlobalSeoSettings {
  const brandLabel = storeSlug
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");

  return {
    storeSlug,
    siteName: brandLabel || "anythingecom Store",
    titleTemplate: "%s | " + (brandLabel || "anythingecom Store"),
    defaultDescription:
      "Shop curated products, seasonal releases, and stories from " +
      (brandLabel || "our store") +
      ".",
    defaultOgImage: "",
    twitterHandle: "",
    organizationName: brandLabel || "anythingecom Store",
    organizationLogo: "",
    organizationEmail: "",
    organizationPhone: "",
    sameAs: [],
    googleSiteVerification: "",
    ga4MeasurementId: "",
    customDomain: "",
    llmsIntroText: "",
    aiCrawlers: {
      gptBot: true,
      claudeBot: true,
      perplexityBot: true,
      googleExtended: true,
      ccBot: false,
    },
    updatedAt: new Date().toISOString(),
  };
}

function mapGlobalRow(storeSlug: string, row: SeoSettingsRow): GlobalSeoSettings {
  const defaults = defaultGlobalSeo(storeSlug);
  return {
    storeSlug,
    siteName: row.site_name || defaults.siteName,
    titleTemplate: row.title_template || defaults.titleTemplate,
    defaultDescription: row.default_description || defaults.defaultDescription,
    defaultOgImage: row.default_og_image || "",
    twitterHandle: row.twitter_handle || "",
    organizationName: row.organization_name || defaults.organizationName,
    organizationLogo: row.organization_logo || "",
    organizationEmail: row.organization_email || "",
    organizationPhone: row.organization_phone || "",
    sameAs: Array.isArray(row.same_as) ? row.same_as : [],
    googleSiteVerification: row.google_site_verification || "",
    ga4MeasurementId: row.ga4_measurement_id || "",
    customDomain: row.custom_domain || "",
    llmsIntroText: row.llms_intro_text || "",
    aiCrawlers: { ...defaults.aiCrawlers, ...(row.ai_crawlers ?? {}) },
    updatedAt: row.updated_at || defaults.updatedAt,
  };
}

function mapPageSeoRow(storeSlug: string, row: PageSeoRow): PageSeoOverride {
  const allowed = ["page", "product", "collection", "blog", "static"] as const;
  const targetType = allowed.includes(row.target_type as (typeof allowed)[number])
    ? (row.target_type as PageSeoOverride["targetType"])
    : "page";
  return {
    id: row.id,
    storeSlug,
    targetType,
    targetKey: row.target_key,
    metaTitle: row.meta_title,
    metaDescription: row.meta_description,
    canonicalOverride: row.canonical_override,
    noindex: Boolean(row.noindex),
    nofollow: Boolean(row.nofollow),
    ogImage: row.og_image,
    updatedAt: row.updated_at,
  };
}

function mapBlogRow(storeSlug: string, row: BlogPostRow): BlogPostRecord {
  const status =
    row.status === "published" || row.status === "scheduled"
      ? row.status
      : "draft";
  return {
    id: row.id,
    storeSlug,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    contentHtml: row.content_html,
    coverImage: row.cover_image,
    coverAlt: row.cover_alt,
    status,
    publishedAt: row.published_at || "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    author: row.author,
    category: row.category,
    tags: Array.isArray(row.tags) ? row.tags : [],
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
    canonicalOverride: row.canonical_override,
    noindex: Boolean(row.noindex),
    nofollow: Boolean(row.nofollow),
    ogImage: row.og_image,
    faqs: Array.isArray(row.faqs) ? row.faqs : [],
    relatedProductHandles: Array.isArray(row.related_product_handles)
      ? row.related_product_handles
      : [],
    readingTimeMinutes: Number(row.reading_time_minutes || 1),
  };
}

function mapRedirectRow(storeSlug: string, row: RedirectRow): RedirectRecord {
  return {
    id: row.id,
    storeSlug,
    fromPath: row.from_path,
    toPath: row.to_path,
    statusCode: Number(row.status_code) === 302 ? 302 : 301,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getGlobalSeoSettings(
  storeSlug: string
): Promise<GlobalSeoSettings> {
  const ctx = await ensureStoreContext(storeSlug);
  const rows = await restSelect<SeoSettingsRow>(
    ctx,
    "seo_settings",
    "id=eq.default&limit=1"
  );
  if (rows[0]) {
    const mapped = mapGlobalRow(ctx.storeSlug, rows[0]);
    if (!mapped.customDomain && ctx.customDomain) {
      mapped.customDomain = ctx.customDomain;
    }
    return mapped;
  }
  return {
    ...defaultGlobalSeo(ctx.storeSlug),
    customDomain: ctx.customDomain,
  };
}

export async function saveGlobalSeoSettings(
  input: Omit<GlobalSeoSettings, "updatedAt">
): Promise<GlobalSeoSettings> {
  const ctx = await ensureStoreContext(input.storeSlug);
  const now = new Date().toISOString();

  await updateStoreInBackendService(ctx.storeSlug, {
    customDomain: input.customDomain,
  });

  const rows = await restUpsert<SeoSettingsRow>(
    ctx,
    "seo_settings",
    {
      id: "default",
      site_name: input.siteName,
      title_template: input.titleTemplate,
      default_description: input.defaultDescription,
      default_og_image: input.defaultOgImage,
      twitter_handle: input.twitterHandle,
      organization_name: input.organizationName,
      organization_logo: input.organizationLogo,
      organization_email: input.organizationEmail,
      organization_phone: input.organizationPhone,
      same_as: JSON.stringify(input.sameAs),
      google_site_verification: input.googleSiteVerification,
      ga4_measurement_id: input.ga4MeasurementId,
      custom_domain: input.customDomain,
      llms_intro_text: input.llmsIntroText,
      ai_crawlers: JSON.stringify(input.aiCrawlers),
      updated_at: now,
    },
    "id"
  );
  return mapGlobalRow(ctx.storeSlug, rows[0]);
}

export async function listPageSeoOverrides(
  storeSlug: string
): Promise<PageSeoOverride[]> {
  const ctx = await ensureStoreContext(storeSlug);
  const rows = await restSelect<PageSeoRow>(
    ctx,
    "page_seo_overrides",
    "order=updated_at.desc"
  );
  return rows.map((row) => mapPageSeoRow(ctx.storeSlug, row));
}

export async function savePageSeoOverride(
  input: Omit<PageSeoOverride, "id" | "updatedAt"> & { id?: string }
): Promise<PageSeoOverride> {
  const ctx = await ensureStoreContext(input.storeSlug);
  const normalizedKey = input.targetKey.trim();
  const id =
    input.id ||
    `pseo_${input.targetType}_${normalizedKey.replace(/[^a-z0-9_-]/gi, "_")}`;

  const rows = await restUpsert<PageSeoRow>(
    ctx,
    "page_seo_overrides",
    {
      id,
      target_type: input.targetType,
      target_key: normalizedKey,
      meta_title: input.metaTitle,
      meta_description: input.metaDescription,
      canonical_override: input.canonicalOverride,
      noindex: input.noindex,
      nofollow: input.nofollow,
      og_image: input.ogImage,
      updated_at: new Date().toISOString(),
    },
    "target_type,target_key"
  );
  return mapPageSeoRow(ctx.storeSlug, rows[0]);
}

export function slugifyText(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function calculateReadingTime(html: string): number {
  const plain = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (!plain) return 1;
  return Math.max(1, Math.ceil(plain.split(" ").length / 200));
}

export async function listBlogPosts(
  storeSlug: string
): Promise<BlogPostRecord[]> {
  const ctx = await ensureStoreContext(storeSlug);
  const rows = await restSelect<BlogPostRow>(
    ctx,
    "blog_posts",
    "order=updated_at.desc"
  );
  return rows
    .map((row) => mapBlogRow(ctx.storeSlug, row))
    .sort((a, b) =>
      (b.publishedAt || b.updatedAt).localeCompare(a.publishedAt || a.updatedAt)
    );
}

export async function getBlogPost(
  storeSlug: string,
  slugOrId: string
): Promise<BlogPostRecord | null> {
  const posts = await listBlogPosts(storeSlug);
  return posts.find((p) => p.slug === slugOrId || p.id === slugOrId) ?? null;
}

export async function listRedirects(
  storeSlug: string
): Promise<RedirectRecord[]> {
  const ctx = await ensureStoreContext(storeSlug);
  const rows = await restSelect<RedirectRow>(
    ctx,
    "redirects",
    "order=updated_at.desc"
  );
  return rows.map((row) => mapRedirectRow(ctx.storeSlug, row));
}

export function normalizeRedirectPath(rawPath: string): string {
  const trimmed = rawPath.trim();
  if (!trimmed) return "/";
  const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, "") : withSlash;
}

export function hasRedirectCycle(
  existing: RedirectRecord[],
  fromPath: string,
  toPath: string,
  ignoreId?: string
): boolean {
  const normFrom = normalizeRedirectPath(fromPath);
  const normTo = normalizeRedirectPath(toPath);
  if (normFrom === normTo) return true;

  const map = new Map<string, string>();
  for (const r of existing) {
    if (ignoreId && r.id === ignoreId) continue;
    map.set(normalizeRedirectPath(r.fromPath), normalizeRedirectPath(r.toPath));
  }
  map.set(normFrom, normTo);

  const visited = new Set<string>();
  let curr: string | undefined = normFrom;
  while (curr) {
    if (visited.has(curr)) return true;
    visited.add(curr);
    curr = map.get(curr);
  }
  return false;
}

export async function saveRedirect(input: {
  id?: string;
  storeSlug: string;
  fromPath: string;
  toPath: string;
  statusCode: number;
}): Promise<{ ok: boolean; error?: string; redirect?: RedirectRecord }> {
  const ctx = await ensureStoreContext(input.storeSlug);
  const existing = await listRedirects(ctx.storeSlug);
  const fromPath = normalizeRedirectPath(input.fromPath);
  const toPath = input.toPath.startsWith("http")
    ? input.toPath.trim()
    : normalizeRedirectPath(input.toPath);
  const statusCode = input.statusCode === 302 ? 302 : 301;

  if (
    !toPath.startsWith("http") &&
    hasRedirectCycle(existing, fromPath, toPath, input.id)
  ) {
    return {
      ok: false,
      error: `Redirect loop detected between "${fromPath}" and "${toPath}".`,
    };
  }

  const matched = existing.find(
    (r) =>
      (input.id && r.id === input.id) ||
      normalizeRedirectPath(r.fromPath) === fromPath
  );
  const now = new Date().toISOString();
  const id = input.id || matched?.id || `redir_${Date.now().toString(36)}`;

  const rows = await restUpsert<RedirectRow>(
    ctx,
    "redirects",
    {
      id,
      from_path: fromPath,
      to_path: toPath,
      status_code: statusCode,
      created_at: matched?.createdAt || now,
      updated_at: now,
    },
    "from_path"
  );

  return { ok: true, redirect: mapRedirectRow(ctx.storeSlug, rows[0]) };
}

export async function deleteRedirect(
  storeSlug: string,
  id: string
): Promise<boolean> {
  const ctx = await ensureStoreContext(storeSlug);
  const deleted = await restDelete<RedirectRow>(
    ctx,
    "redirects",
    `id=eq.${encodeURIComponent(id)}`
  );
  return deleted.length > 0;
}

export async function saveBlogPost(input: {
  id?: string;
  storeSlug: string;
  slug: string;
  title: string;
  excerpt: string;
  contentHtml: string;
  coverImage: string;
  coverAlt: string;
  status: "draft" | "scheduled" | "published";
  publishedAt: string;
  author: string;
  category: string;
  tags: string[];
  seoTitle: string;
  seoDescription: string;
  canonicalOverride: string;
  noindex: boolean;
  nofollow: boolean;
  ogImage: string;
  faqs: BlogFaqItem[];
  relatedProductHandles: string[];
}): Promise<{
  ok: boolean;
  error?: string;
  post?: BlogPostRecord;
  createdRedirect?: RedirectRecord;
}> {
  const ctx = await ensureStoreContext(input.storeSlug);
  const existing = await listBlogPosts(ctx.storeSlug);
  const cleanSlug =
    slugifyText(input.slug || input.title) || `post-${Date.now().toString(36)}`;

  const duplicate = existing.find(
    (p) => p.slug === cleanSlug && (!input.id || p.id !== input.id)
  );
  if (duplicate) {
    return {
      ok: false,
      error: `Slug "${cleanSlug}" is already in use by another post.`,
    };
  }

  const prev = input.id ? existing.find((p) => p.id === input.id) : undefined;
  const now = new Date().toISOString();
  const status = input.status;
  const publishedAt =
    status === "published" && !input.publishedAt
      ? prev?.publishedAt || now
      : input.publishedAt || "";

  const id = prev?.id || input.id || `post_${Date.now().toString(36)}`;
  const faqs = input.faqs.filter((f) => f.question.trim() && f.answer.trim());
  const tags = input.tags.map((t) => t.trim()).filter(Boolean);
  const relatedProductHandles = input.relatedProductHandles
    .map((h) => h.trim())
    .filter(Boolean);
  const readingTimeMinutes = calculateReadingTime(input.contentHtml);

  const rows = await restUpsert<BlogPostRow>(
    ctx,
    "blog_posts",
    {
      id,
      slug: cleanSlug,
      title: input.title.trim(),
      excerpt: input.excerpt.trim(),
      content_html: input.contentHtml,
      cover_image: input.coverImage.trim(),
      cover_alt: input.coverAlt.trim(),
      status,
      published_at: publishedAt,
      created_at: prev?.createdAt || now,
      updated_at: now,
      author: input.author.trim() || "Editorial Team",
      category: input.category.trim() || "General",
      tags: JSON.stringify(tags),
      seo_title: input.seoTitle.trim(),
      seo_description: input.seoDescription.trim(),
      canonical_override: input.canonicalOverride.trim(),
      noindex: Boolean(input.noindex),
      nofollow: Boolean(input.nofollow),
      og_image: input.ogImage.trim(),
      faqs: JSON.stringify(faqs),
      related_product_handles: JSON.stringify(relatedProductHandles),
      reading_time_minutes: readingTimeMinutes,
    },
    "id"
  );

  const savedPost = mapBlogRow(ctx.storeSlug, rows[0]);

  let createdRedirect: RedirectRecord | undefined;
  if (prev && prev.slug && prev.slug !== savedPost.slug && prev.status === "published") {
    const redir = await saveRedirect({
      storeSlug: ctx.storeSlug,
      fromPath: `/blog/${prev.slug}`,
      toPath: `/blog/${savedPost.slug}`,
      statusCode: 301,
    });
    if (redir.ok && redir.redirect) {
      createdRedirect = redir.redirect;
    }
  }

  return { ok: true, post: savedPost, createdRedirect };
}

export async function deleteBlogPost(
  storeSlug: string,
  idOrSlug: string
): Promise<boolean> {
  const ctx = await ensureStoreContext(storeSlug);
  const byId = await restDelete<BlogPostRow>(
    ctx,
    "blog_posts",
    `id=eq.${encodeURIComponent(idOrSlug)}`
  );
  if (byId.length > 0) return true;
  const bySlug = await restDelete<BlogPostRow>(
    ctx,
    "blog_posts",
    `slug=eq.${encodeURIComponent(idOrSlug)}`
  );
  return bySlug.length > 0;
}

export async function publishDueBlogPosts(
  storeSlug?: string
): Promise<Array<{ storeSlug: string; slug: string; id: string }>> {
  const storeSlugs = storeSlug
    ? [storeSlug]
    : (await listStoresFromBackendService()).map((s) => s.storeSlug);

  const nowMs = Date.now();
  const published: Array<{ storeSlug: string; slug: string; id: string }> = [];

  for (const slug of storeSlugs) {
    const ctx = await ensureStoreContext(slug);
    const scheduled = await restSelect<BlogPostRow>(
      ctx,
      "blog_posts",
      "status=eq.scheduled"
    );
    for (const row of scheduled) {
      if (row.published_at && Date.parse(row.published_at) <= nowMs) {
        await restPatch<BlogPostRow>(
          ctx,
          "blog_posts",
          `id=eq.${encodeURIComponent(row.id)}`,
          { status: "published", updated_at: new Date().toISOString() }
        );
        published.push({ storeSlug: ctx.storeSlug, slug: row.slug, id: row.id });
      }
    }
  }

  return published;
}
