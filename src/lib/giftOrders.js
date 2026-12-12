import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getPool, hasDatabase } from './pgDb.js';

const FEELINGS = new Map([
  ['happy', 'Happy'],
  ['thank-you', 'Thank You'],
  ['sorry', 'Sorry'],
  ['proud', 'Proud Moment'],
]);
const BOXES = new Map([
  ['classic', { name: 'Classic Acrylic', capacity: '250 ml' }],
  ['square', { name: 'Square Acrylic', capacity: '350 ml' }],
]);
const GIFT_PACKAGES = new Map([
  ['love', 'With Love'],
  ['celebrate', 'Celebrate'],
  ['gratitude', 'Deep Gratitude'],
  ['because', 'Just Because'],
]);
const CARDS = new Set(["I'm Sorry", 'Happy Birthday', 'With Love', 'Thank You']);
const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DATA_DIR = IS_SERVERLESS ? path.join('/tmp', 'tiramio-data') : path.join(process.cwd(), 'data');
const ENQUIRIES_FILE = path.join(DATA_DIR, 'gift-enquiries.json');

function inputError(message) {
  return Object.assign(new Error(message), { statusCode: 400 });
}

function cleanText(value, field, min, max) {
  if (typeof value !== 'string') throw inputError(`Enter a valid ${field}.`);
  const text = value.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim();
  if (text.length < min || text.length > max) throw inputError(`${field} must be between ${min} and ${max} characters.`);
  return text;
}

export function validateGiftEnquiry(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw inputError('Check the gift details and try again.');
  const allowedFields = new Set(['emotion', 'boxId', 'giftPackageId', 'card', 'recipientName', 'phone', 'address', 'city', 'state', 'pin']);
  if (Object.keys(input).some(key => !allowedFields.has(key))) throw inputError('The gift request contains unsupported fields.');

  const emotion = typeof input.emotion === 'string' ? input.emotion.trim() : '';
  const boxId = typeof input.boxId === 'string' ? input.boxId.trim() : '';
  const giftPackageId = typeof input.giftPackageId === 'string' ? input.giftPackageId.trim() : '';
  const card = typeof input.card === 'string' ? input.card.trim() : '';
  if (!FEELINGS.has(emotion)) throw inputError('Choose a valid gift sentiment.');
  if (!BOXES.has(boxId)) throw inputError('Choose a valid acrylic box.');
  if (!GIFT_PACKAGES.has(giftPackageId)) throw inputError('Choose a valid gift packaging option.');
  if (!CARDS.has(card)) throw inputError('Choose a valid greeting card.');

  const recipientName = cleanText(input.recipientName, 'recipient name', 2, 80);
  const phoneRaw = typeof input.phone === 'string' ? input.phone : '';
  const phoneDigits = phoneRaw.replace(/\D/g, '');
  const phone = phoneDigits.length === 12 && phoneDigits.startsWith('91') ? phoneDigits.slice(2) : phoneDigits;
  if (!/^[6-9]\d{9}$/.test(phone)) throw inputError('Enter a valid 10-digit Indian mobile number.');
  const address = cleanText(input.address, 'delivery address', 5, 300);
  const city = cleanText(input.city, 'city', 2, 60);
  const state = cleanText(input.state, 'state', 2, 60);
  const pin = typeof input.pin === 'string' ? input.pin.trim() : '';
  if (!/^\d{6}$/.test(pin)) throw inputError('Enter a valid 6-digit PIN code.');

  return { emotion, boxId, giftPackageId, card, recipientName, phone, address, city, state, pin };
}

function readEnquiries() {
  try {
    const parsed = JSON.parse(fs.readFileSync(ENQUIRIES_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return [];
  }
}

function writeEnquiryFile(enquiry) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const enquiries = readEnquiries();
  enquiries.unshift(enquiry);
  fs.writeFileSync(ENQUIRIES_FILE, JSON.stringify(enquiries, null, 2), 'utf8');
}

export async function createGiftEnquiry(input) {
  const data = validateGiftEnquiry(input);
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const feeling = FEELINGS.get(data.emotion);
  const box = BOXES.get(data.boxId);
  const giftPackage = GIFT_PACKAGES.get(data.giftPackageId);
  const message = [
    'Hello Dear Misu! I would like to create a personalized gift.',
    '',
    `Gift enquiry: ${id}`,
    `Recipient name: ${data.recipientName}`,
    `Mobile number: ${data.phone}`,
    `Delivery address: ${data.address}`,
    `City: ${data.city}`,
    `State: ${data.state}`,
    `PIN code: ${data.pin}`,
    '',
    `Gift sentiment: ${feeling}`,
    `Acrylic box: ${box.name} (${box.capacity})`,
    `Gift packaging: ${giftPackage}`,
    `Greeting card: ${data.card}`,
  ].join('\n');
  const whatsappNumber = String(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '918433198122').replace(/\D/g, '');
  if (!/^\d{10,15}$/.test(whatsappNumber)) throw Object.assign(new Error('WhatsApp contact is not configured.'), { statusCode: 503 });
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;

  const enquiry = {
    id,
    ...data,
    whatsapp_url_created_at: createdAt,
    created_at: createdAt,
  };
  if (!hasDatabase()) {
    if (IS_SERVERLESS || process.env.NODE_ENV === 'production') {
      throw Object.assign(new Error('Gift request storage is not configured. Please try again later.'), { statusCode: 503 });
    }
    writeEnquiryFile(enquiry);
  } else {
    await getPool().query(
      `INSERT INTO gift_enquiries
       (id, emotion, acrylic_box, gift_package_id, greeting_card, recipient_name, phone, delivery_address, city, state, pin, whatsapp_url_created_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$12)`,
      [id, data.emotion, data.boxId, data.giftPackageId, data.card, data.recipientName, data.phone, data.address, data.city, data.state, data.pin, createdAt]
    );
  }
  return { enquiryId: id, whatsappUrl };
}