import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { validateGiftEnquiry } from '../../src/lib/giftOrders.js';

const validGift = {
  emotion: 'happy',
  boxId: 'classic',
  giftPackageId: 'love',
  card: 'Happy Birthday',
  recipientName: 'Harshit',
  phone: '9582158889',
  address: '12 Lake Road, Mallital',
  city: 'Nainital',
  state: 'Uttarakhand',
  pin: '263001',
};

function assertInvalid(input) {
  assert.throws(() => validateGiftEnquiry(input), error => error.statusCode === 400);
}

test('gift validation accepts every supported choice and returns normalized data', () => {
  for (const emotion of ['happy', 'thank-you', 'sorry', 'my-love']) {
    assert.equal(validateGiftEnquiry({ ...validGift, emotion }).emotion, emotion);
  }
  for (const boxId of ['classic', 'square']) {
    assert.equal(validateGiftEnquiry({ ...validGift, boxId }).boxId, boxId);
  }
  for (const giftPackageId of ['love', 'celebrate', 'gratitude', 'because']) {
    assert.equal(validateGiftEnquiry({ ...validGift, giftPackageId }).giftPackageId, giftPackageId);
  }
  for (const card of ["I'm Sorry", 'Happy Birthday', 'With Love', 'Thank You']) {
    assert.equal(validateGiftEnquiry({ ...validGift, card }).card, card);
  }
  assert.equal(validateGiftEnquiry({ ...validGift, phone: '+91 95821-58889' }).phone, '9582158889');
});

test('gift validation rejects missing and unsupported selections or fields', () => {
  assertInvalid(null);
  assertInvalid([]);
  assertInvalid({ ...validGift, emotion: 'surprise' });
  assertInvalid({ ...validGift, boxId: 'large' });
  assertInvalid({ ...validGift, giftPackageId: 'gold' });
  assertInvalid({ ...validGift, card: 'Custom card' });
  assertInvalid({ ...validGift, unknownField: 'ignored?' });
  const { giftPackageId, ...withoutPackage } = validGift;
  assertInvalid(withoutPackage);
});

test('gift validation enforces Indian phone and six-digit PIN formats', () => {
  for (const phone of ['', '1234567890', '958215888', '95821588890', '+1 9582158889']) {
    assertInvalid({ ...validGift, phone });
  }
  for (const pin of ['', '12345', '1234567', '12a456']) {
    assertInvalid({ ...validGift, pin });
  }
});

test('gift validation enforces text lengths and strips control/markup characters', () => {
  for (const [field, value] of [
    ['recipientName', 'A'],
    ['recipientName', 'n'.repeat(81)],
    ['address', '1234'],
    ['address', 'a'.repeat(301)],
    ['city', 'X'],
    ['city', 'c'.repeat(61)],
    ['state', 'X'],
    ['state', 's'.repeat(61)],
  ]) {
    assertInvalid({ ...validGift, [field]: value });
  }
  const cleaned = validateGiftEnquiry({ ...validGift, recipientName: '  Hari<script>\u0000  ' });
  assert.equal(cleaned.recipientName.includes('<'), false);
  assert.equal(cleaned.recipientName.includes('\u0000'), false);
});

test('serverless gift submission refuses temporary storage when the database is absent', async () => {
  const original = {
    vercel: process.env.VERCEL,
    databaseUrl: process.env.DATABASE_URL,
    postgresUrl: process.env.POSTGRES_URL,
  };
  process.env.VERCEL = '1';
  delete process.env.DATABASE_URL;
  delete process.env.POSTGRES_URL;
  try {
    const { createGiftEnquiry } = await import(`../../src/lib/giftOrders.js?serverless-test=${Date.now()}`);
    await assert.rejects(createGiftEnquiry(validGift), error => error.statusCode === 503);
  } finally {
    if (original.vercel === undefined) delete process.env.VERCEL; else process.env.VERCEL = original.vercel;
    if (original.databaseUrl === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = original.databaseUrl;
    if (original.postgresUrl === undefined) delete process.env.POSTGRES_URL; else process.env.POSTGRES_URL = original.postgresUrl;
  }
});
test('gift request rate limit remains enforced per client and resets after its window', async () => {
  const { allowCampaignRequest } = await import('../../src/lib/campaignRateLimit.js');
  const originalNow = Date.now;
  let now = 1_800_000_000_000;
  Date.now = () => now;
  const key = `gift-test-${Math.random()}`;
  try {
    assert.equal(allowCampaignRequest(key, { limit: 2, windowMs: 1000 }), true);
    assert.equal(allowCampaignRequest(key, { limit: 2, windowMs: 1000 }), true);
    assert.equal(allowCampaignRequest(key, { limit: 2, windowMs: 1000 }), false);
    now += 1001;
    assert.equal(allowCampaignRequest(key, { limit: 2, windowMs: 1000 }), true);
  } finally {
    Date.now = originalNow;
  }
});
test('valid gift enquiry persists locally and builds the complete WhatsApp handoff', async () => {
  const originalCwd = process.cwd();
  const keys = ['VERCEL', 'AWS_LAMBDA_FUNCTION_NAME', 'DATABASE_URL', 'POSTGRES_URL', 'NEXT_PUBLIC_WHATSAPP_NUMBER'];
  const originalEnv = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dearmisu-gift-test-'));
  try {
    process.chdir(temporaryRoot);
    for (const key of keys) delete process.env[key];
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER = '919876543210';
    const { createGiftEnquiry } = await import(`../../src/lib/giftOrders.js?local-storage-test=${Date.now()}`);
    const result = await createGiftEnquiry({ ...validGift, emotion: 'my-love', card: 'With Love', giftPackageId: 'gratitude', boxId: 'square' });
    const rows = JSON.parse(fs.readFileSync(path.join(temporaryRoot, 'data', 'gift-enquiries.json'), 'utf8'));
    assert.equal(rows.length, 1);
    assert.equal(rows[0].id, result.enquiryId);
    assert.equal(rows[0].giftPackageId, 'gratitude');
    const whatsapp = new URL(result.whatsappUrl);
    assert.equal(whatsapp.hostname, 'wa.me');
    assert.equal(whatsapp.pathname, '/919876543210');
    const message = whatsapp.searchParams.get('text');
    assert.match(message, /Gift sentiment: My Love/);
    assert.match(message, /Greeting card: With Love/);
    assert.match(message, /Acrylic box: Square Acrylic \(350 ml\)/);
    assert.match(message, /Gift packaging: Deep Gratitude/);
    assert.match(message, /Recipient name: Harshit/);
  } finally {
    process.chdir(originalCwd);
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
    fs.rmSync(temporaryRoot, { recursive: true, force: true });
  }
});