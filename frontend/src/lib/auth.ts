import { cookies } from 'next/headers';
import { callArriRpc } from './arriRpc';

export const SESSION_COOKIE_NAME = 'ae_session';

export interface AuthUser {
  id: string;
  customerId: string;
  name: string;
  email: string;
}

export interface ServerSession {
  token: string;
  user: AuthUser;
}

export async function getServerSession(): Promise<ServerSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const data = await callArriRpc<{
    ok: boolean;
    user: AuthUser;
  }>('auth/me', { token });

  if (!data?.ok || !data.user?.id) {
    return null;
  }

  return { token, user: data.user };
}
