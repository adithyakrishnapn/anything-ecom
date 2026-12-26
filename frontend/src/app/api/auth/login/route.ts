import { NextResponse } from 'next/server';
import { callArriRpc } from '@/lib/arriRpc';
import { SESSION_COOKIE_NAME } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
    };

    const email = body.email?.trim() ?? '';
    const password = body.password ?? '';

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required.' },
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
    }>('auth/login', { email, password });

    if (!result) {
      return NextResponse.json(
        { error: 'Unable to reach backend authentication service.' },
        { status: 502 }
      );
    }

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || 'Invalid email or password.' },
        { status: 401 }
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
      { error: err instanceof Error ? err.message : 'Login failed.' },
      { status: 500 }
    );
  }
}
