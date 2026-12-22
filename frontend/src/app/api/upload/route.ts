import { NextResponse } from 'next/server';
import { assertStudioAccess } from '@/lib/auth/studioAuth';
import { saveUploadedImage } from '@/lib/uploads';

export async function POST(request: Request) {
  const access = await assertStudioAccess(request);
  if (!access.authorized) {
    return NextResponse.json({ error: access.reason || 'Forbidden' }, { status: 403 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const storeSlug = String(formData.get('storeSlug') || 'demo-store').trim() || 'demo-store';

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'file is required' }, { status: 400 });
    }

    const result = await saveUploadedImage({ storeSlug, file });
    if (!result.ok || !result.url) {
      return NextResponse.json({ error: result.error || 'Upload failed' }, { status: 400 });
    }

    return NextResponse.json({ url: result.url });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upload failed' },
      { status: 500 }
    );
  }
}
