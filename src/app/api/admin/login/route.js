import { NextResponse } from 'next/server';
import { checkLoginRateLimit, createAdminToken, getClientIp, recordFailedLogin, resetLoginAttempts, validateAdminCredentials } from '@/lib/adminAuth';

export async function POST(request) {
  const ip = getClientIp(request);
  const attemptLimit = checkLoginRateLimit(ip);
  if (!attemptLimit.allowed) {
    return NextResponse.json({ success: false, message: `Too many login attempts. Try again in ${attemptLimit.minutesLeft} minute(s).` }, { status: 429 });
  }
  try {
    const body = await request.json().catch(() => ({}));
    const username = String(body.username || '').trim();
    const password = String(body.secretKey || body.password || '').trim();

    if (!username || !password) {
      recordFailedLogin(ip);
      return NextResponse.json(
        { success: false, message: 'Invalid administrative credentials. Access denied.' },
        { status: 401 }
      );
    }

    const isValid = validateAdminCredentials(username, password);
    if (!isValid) {
      recordFailedLogin(ip);
      return NextResponse.json(
        { success: false, message: 'Invalid administrative credentials. Access denied.' },
        { status: 401 }
      );
    }

    resetLoginAttempts(ip);
    const token = createAdminToken(username);

    return NextResponse.json({
      success: true,
      token,
      admin: {
        username,
        role: 'administrator',
        authenticatedAt: new Date().toISOString()
      }
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: 'Internal server error.' }, { status: 500 });
  }
}
