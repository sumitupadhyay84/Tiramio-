import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMING_SOON_MESSAGE,
  formatDeliveryAddress,
  sanitizePincode,
  suggestCityFromPincode,
  validateApiDeliveryOrder,
  validateDeliveryLocation,
} from '../../src/lib/deliveryZones.mjs';

test('accepts all five allowed delivery cities with matching 6-digit PIN codes', () => {
  const validCases = [
    ['Delhi', '110001'],
    ['Delhi', '110096'],
    ['Noida', '201301'],
    ['Noida', '201315'],
    ['Greater Noida West', '201318'],
    ['Greater Noida West', '201306'],
    ['Greater Noida West', '201009'],
    ['Greater Noida', '201310'],
    ['Greater Noida', '203207'],
    ['Ghaziabad', '201001'],
    ['Ghaziabad', '201014'],
    ['Ghaziabad', '201017'],
  ];
  for (const [city, pincode] of validCases) {
    const result = validateDeliveryLocation({ city, pincode });
    assert.equal(result.ok, true, `${city} ${pincode} should be allowed`);
    assert.equal(result.city, city);
    assert.equal(result.pincode, pincode);
  }
});

test('shows Coming Soon in this Location for Other Location and outside PIN codes', () => {
  const comingSoonCases = [
    { city: 'Other Location', pincode: '' },
    { city: 'Other Location', pincode: '122001' },
    { city: 'Delhi', pincode: '122001' }, // Gurugram
    { city: 'Delhi', pincode: '121001' }, // Faridabad
    { city: 'Noida', pincode: '400001' }, // Mumbai
    { city: 'Ghaziabad', pincode: '560001' }, // Bengaluru
    { city: '', pincode: '226001' }, // Lucknow
    { city: 'Mumbai', pincode: '400001' },
  ];
  for (const input of comingSoonCases) {
    const result = validateDeliveryLocation(input);
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'coming_soon');
    assert.equal(result.message, COMING_SOON_MESSAGE);
  }
});

test('requires exactly 6 digits for PIN code and detects city/PIN mismatches', () => {
  assert.equal(sanitizePincode('2013-01abc9'), '201301');

  const missingPin = validateDeliveryLocation({ city: 'Delhi', pincode: '' });
  assert.equal(missingPin.ok, false);
  assert.equal(missingPin.reason, 'missing_pincode');

  const shortPin = validateDeliveryLocation({ city: 'Delhi', pincode: '11001' });
  assert.equal(shortPin.ok, false);
  assert.equal(shortPin.reason, 'invalid_pincode');

  const mismatch = validateDeliveryLocation({ city: 'Delhi', pincode: '201301' });
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.reason, 'city_pincode_mismatch');
});

test('API delivery validation enforces allowed zones and allows Pickup without PIN', () => {
  assert.equal(validateApiDeliveryOrder({ fulfilment: 'Pickup' }).ok, true);

  const okDelivery = validateApiDeliveryOrder({
    fulfilment: 'Delivery',
    deliveryCity: 'Greater Noida West',
    pincode: '201318',
    address: 'Tower B, Gaur City 2',
  });
  assert.equal(okDelivery.ok, true);

  const blockedOutside = validateApiDeliveryOrder({
    fulfilment: 'Delivery',
    deliveryCity: 'Other Location',
    pincode: '122001',
    address: 'DLF Phase 3',
  });
  assert.equal(blockedOutside.ok, false);
  assert.equal(blockedOutside.message, COMING_SOON_MESSAGE);

  const fallbackOutsidePin = validateApiDeliveryOrder({
    fulfilment: 'Delivery',
    address: 'MG Road, Bengaluru - 560001',
  });
  assert.equal(fallbackOutsidePin.ok, false);
  assert.equal(fallbackOutsidePin.message, COMING_SOON_MESSAGE);

  const fallbackMissingPin = validateApiDeliveryOrder({
    fulfilment: 'Delivery',
    address: 'Sector 62, Noida',
  });
  assert.equal(fallbackMissingPin.ok, false);
  assert.equal(fallbackMissingPin.reason, 'missing_pincode');
});

test('formatDeliveryAddress appends city and PIN cleanly without duplication', () => {
  assert.equal(
    formatDeliveryAddress({ address: 'Flat 402, Gaur City 2', city: 'Greater Noida West', pincode: '201318' }),
    'Flat 402, Gaur City 2, Greater Noida West - 201318'
  );
  assert.equal(
    formatDeliveryAddress({ address: 'Sector 18, Noida - 201301', city: 'Noida', pincode: '201301' }),
    'Sector 18, Noida - 201301'
  );
});

test('suggestCityFromPincode auto-suggests serviceable cities and ignores outside PINs', () => {
  assert.equal(suggestCityFromPincode('110001'), 'Delhi');
  assert.equal(suggestCityFromPincode('201301'), 'Noida');
  assert.equal(suggestCityFromPincode('201318'), 'Greater Noida West');
  assert.equal(suggestCityFromPincode('201310'), 'Greater Noida');
  assert.equal(suggestCityFromPincode('201014'), 'Ghaziabad');
  assert.equal(suggestCityFromPincode('122001'), '');
  assert.equal(suggestCityFromPincode('400001'), '');
});
