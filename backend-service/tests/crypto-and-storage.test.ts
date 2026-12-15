import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decryptSecret,
  encryptSecret,
  signSupabaseJwt,
  signUrlToken,
  verifySupabaseJwt,
  verifyUrlToken,
} from '../src/lib/crypto.ts';
import { RateLimiter } from '../src/lib/rate-limiter.ts';

test('AES-256-GCM secret encryption round-trip', () => {
  const masterKey = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const secret = 'super-secret-project-jwt-key';
  const enc = encryptSecret(secret, masterKey);
  assert.notEqual(enc, secret);
  assert.equal(decryptSecret(enc, masterKey), secret);
});

test('Supabase JWT signing and verification', async () => {
  const secret = 'my-project-secret-at-least-32-bytes-long';
  const token = await signSupabaseJwt({ iss: 'supabase', ref: 'proj123', role: 'anon' }, secret);
  const payload = await verifySupabaseJwt(token, secret);
  assert.equal(payload.ref, 'proj123');
  assert.equal(payload.role, 'anon');
});

test('Signed URL token verification rejects expired or tampered tokens', () => {
  const secret = 'master-secret';
  const valid = signUrlToken(
    { projectId: 'p1', bucket: 'avatars', path: 'u1.png', exp: Math.floor(Date.now() / 1000) + 60 },
    secret
  );
  const parsed = verifyUrlToken(valid, secret);
  assert.equal(parsed?.bucket, 'avatars');
  assert.equal(verifyUrlToken(`${valid}tamper`, secret), null);

  const expired = signUrlToken(
    { projectId: 'p1', bucket: 'avatars', path: 'u1.png', exp: Math.floor(Date.now() / 1000) - 10 },
    secret
  );
  assert.equal(verifyUrlToken(expired, secret), null);
});

test('RateLimiter throws 503 when Valkey/Redis is not connected (no fallback)', async () => {
  const rl = new RateLimiter('redis://127.0.0.1:6399');
  await assert.rejects(
    () => rl.allow('proj-test', 100),
    (err: { statusCode?: number; message?: string }) =>
      err.statusCode === 503 && /Valkey\/Redis/.test(err.message ?? '')
  );
});
