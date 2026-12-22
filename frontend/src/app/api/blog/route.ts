import { NextResponse } from 'next/server';
import { z } from 'zod';
import { assertStudioAccess } from '@/lib/auth/studioAuth';
import {
  deleteStoreBlogPost,
  listStoreBlogPosts,
  saveStoreBlogPost,
} from '@/lib/seoPersistence';

const SaveBlogPostSchema = z.object({
  id: z.string().optional(),
  storeSlug: z.string().min(1).default('demo-store'),
  slug: z.string().max(200).default(''),
  title: z.string().min(1, 'Title is required').max(200),
  excerpt: z.string().max(600).default(''),
  contentHtml: z.string().default('<p></p>'),
  coverImage: z.string().max(1000).default(''),
  coverAlt: z.string().max(300).default(''),
  status: z.enum(['draft', 'scheduled', 'published']).default('draft'),
  publishedAt: z.string().max(100).default(''),
  author: z.string().max(120).default('Editorial Team'),
  category: z.string().max(120).default('General'),
  tags: z.array(z.string().max(80)).default([]),
  seoTitle: z.string().max(200).default(''),
  seoDescription: z.string().max(500).default(''),
  canonicalOverride: z.string().max(1000).default(''),
  noindex: z.boolean().default(false),
  nofollow: z.boolean().default(false),
  ogImage: z.string().max(1000).default(''),
  faqs: z
    .array(
      z.object({
        question: z.string().max(400),
        answer: z.string().max(2000),
      })
    )
    .default([]),
  relatedProductHandles: z.array(z.string().max(120)).default([]),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const storeSlug = searchParams.get('storeSlug')?.trim() || 'demo-store';
  const status = searchParams.get('status')?.trim() || undefined;
  const posts = await listStoreBlogPosts(storeSlug, status ? { status } : undefined);
  return NextResponse.json({ posts });
}

export async function POST(request: Request) {
  const access = await assertStudioAccess(request);
  if (!access.authorized) {
    return NextResponse.json({ error: access.reason || 'Forbidden' }, { status: 403 });
  }

  try {
    const raw = await request.json();
    const parsed = SaveBlogPostSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join('; ') },
        { status: 400 }
      );
    }

    const result = await saveStoreBlogPost(parsed.data);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({
      post: result.post,
      createdRedirect: result.createdRedirect ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save blog post' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const access = await assertStudioAccess(request);
  if (!access.authorized) {
    return NextResponse.json({ error: access.reason || 'Forbidden' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const storeSlug = searchParams.get('storeSlug')?.trim() || 'demo-store';
  const id = searchParams.get('id')?.trim();
  if (!id) {
    return NextResponse.json({ error: 'id is required' }, { status: 400 });
  }

  const deleted = await deleteStoreBlogPost(storeSlug, id);
  return NextResponse.json({ deleted });
}
