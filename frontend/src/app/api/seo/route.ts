import { NextResponse } from 'next/server';
import { z } from 'zod';
import { assertStudioAccess } from '@/lib/auth/studioAuth';
import {
  getStoreSeoBundle,
  saveGlobalSeo,
  savePageSeo,
} from '@/lib/seoPersistence';

const GlobalSeoSchema = z.object({
  type: z.literal('global'),
  storeSlug: z.string().min(1),
  siteName: z.string().min(1).max(120),
  titleTemplate: z.string().max(120).default('%s'),
  defaultDescription: z.string().max(500).default(''),
  defaultOgImage: z.string().max(1000).default(''),
  twitterHandle: z.string().max(80).default(''),
  organizationName: z.string().max(120).default(''),
  organizationLogo: z.string().max(1000).default(''),
  organizationEmail: z.string().max(200).default(''),
  organizationPhone: z.string().max(60).default(''),
  sameAs: z.array(z.string().max(500)).default([]),
  googleSiteVerification: z.string().max(200).default(''),
  ga4MeasurementId: z.string().max(60).default(''),
  customDomain: z.string().max(255).default(''),
  llmsIntroText: z.string().max(2000).default(''),
  aiCrawlers: z.object({
    gptBot: z.boolean(),
    claudeBot: z.boolean(),
    perplexityBot: z.boolean(),
    googleExtended: z.boolean(),
    ccBot: z.boolean(),
  }),
});

const PageSeoSchema = z.object({
  type: z.literal('page'),
  id: z.string().optional(),
  storeSlug: z.string().min(1),
  targetType: z.enum(['page', 'product', 'collection', 'blog', 'static']),
  targetKey: z.string().min(1).max(200),
  metaTitle: z.string().max(200).default(''),
  metaDescription: z.string().max(500).default(''),
  canonicalOverride: z.string().max(1000).default(''),
  noindex: z.boolean().default(false),
  nofollow: z.boolean().default(false),
  ogImage: z.string().max(1000).default(''),
});

const PostPayloadSchema = z.discriminatedUnion('type', [
  GlobalSeoSchema,
  PageSeoSchema,
]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const storeSlug = searchParams.get('storeSlug')?.trim() || 'demo-store';
  const bundle = await getStoreSeoBundle(storeSlug);
  return NextResponse.json(bundle);
}

export async function POST(request: Request) {
  const access = await assertStudioAccess(request);
  if (!access.authorized) {
    return NextResponse.json({ error: access.reason || 'Forbidden' }, { status: 403 });
  }

  try {
    const raw = await request.json();
    const parsed = PostPayloadSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join('; ') },
        { status: 400 }
      );
    }

    if (parsed.data.type === 'global') {
      const { type: _t, ...payload } = parsed.data;
      const global = await saveGlobalSeo(payload);
      return NextResponse.json({ global });
    }

    const { type: _t, ...payload } = parsed.data;
    const page = await savePageSeo(payload);
    return NextResponse.json({ page });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save SEO settings' },
      { status: 500 }
    );
  }
}
