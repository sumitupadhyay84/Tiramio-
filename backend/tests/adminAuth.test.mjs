import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

process.env.ADMIN_STATUS_SECRET = 'campaign-auth-test-secret';
const { parseAdminToken } = await import('../../src/lib/adminAuth.js');

test('Next.js admin auth accepts valid Express sessions and rejects tampering', () => {
  const timestamp = Date.now().toString(36);
  const username = 'admin';
  const payload = `${timestamp}.${username}`;
  const signature = crypto.createHmac('sha256', process.env.ADMIN_STATUS_SECRET).update(payload).digest('hex');
  const token = `${payload}.${signature}`;
  assert.deepEqual(parseAdminToken(token), { authenticated: true, username, role: 'administrator' });
  assert.equal(parseAdminToken(`${payload}.bad-signature`), null);
});
