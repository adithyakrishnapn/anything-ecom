import { NextResponse } from 'next/server';
import { publishDueStoreBlogPosts } from '@/lib/seoPersistence';

function isAuthorizedCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return process.env.NODE_ENV !== 'production';
  }
  const auth = request.headers.get('authorization');
  if (auth && auth.toLowerCase().startsWith('bearer ') && auth.slice(7).trim() === secret) {
    return true;
  }
  const { searchParams } = new URL(request.url);
  return searchParams.get('secret') === secret;
}

async function handleCron(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const storeSlug = searchParams.get('storeSlug')?.trim() || undefined;
  const published = await publishDueStoreBlogPosts(storeSlug);
  return NextResponse.json({
    ok: true,
    publishedCount: published.length,
    published,
  });
}

export async function GET(request: Request) {
  return handleCron(request);
}

export async function POST(request: Request) {
  return handleCron(request);
}
