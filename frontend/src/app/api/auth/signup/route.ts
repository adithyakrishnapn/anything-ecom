import { NextResponse } from 'next/server';
import { callArriRpc } from '@/lib/arriRpc';
import { SESSION_COOKIE_NAME } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      name?: string;
      email?: string;
      password?: string;
    };

    const name = body.name?.trim() ?? '';
    const email = body.email?.trim() ?? '';
    const password = body.password ?? '';

    if (!name || !email || password.length < 6) {
      return NextResponse.json(
        { error: 'Name, email, and a password of at least 6 characters are required.' },
        { status: 400 }
      );
    }

    const result = await callArriRpc<{
      ok: boolean;
      token: string;
      user: {
        id: string;
        customerId: string;
        name: string;
        email: string;
        status: string;
      };
      error?: string;
    }>('auth/signup', { name, email, password });

    if (!result) {
      return NextResponse.json(
        { error: 'Unable to reach backend authentication service.' },
        { status: 502 }
      );
    }

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || 'Could not create account.' },
        { status: 400 }
      );
    }

    const res = NextResponse.json({ user: result.user });
    res.cookies.set(SESSION_COOKIE_NAME, result.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Signup failed.' },
      { status: 500 }
    );
  }
}
