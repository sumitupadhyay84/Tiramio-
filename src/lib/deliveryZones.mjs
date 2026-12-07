export const ALLOWED_DELIVERY_CITIES = [
  'Delhi',
  'Noida',
  'Greater Noida West',
  'Greater Noida',
  'Ghaziabad',
];

export const OTHER_DELIVERY_LOCATION = 'Other Location';

export const DELIVERY_CITY_OPTIONS = [
  ...ALLOWED_DELIVERY_CITIES,
  OTHER_DELIVERY_LOCATION,
];

export const COMING_SOON_MESSAGE = 'Coming Soon in this Location';

// Official India Post PIN ranges for the serviceable delivery zones.
// Greater Noida West includes overlapping border codes (201009, 201016) used by Gaur City / Crossings Republik.
const CITY_PIN_RANGES = {
  Delhi: [[110001, 110100]],
  Noida: [[201301, 201320]],
  'Greater Noida West': [
    [201301, 201320],
    [201009, 201009],
    [201016, 201016],
  ],
  'Greater Noida': [
    [201306, 201320],
    [203201, 203202],
    [203207, 203207],
  ],
  Ghaziabad: [
    [201001, 201020],
    [201102, 201103],
    [201201, 201206],
  ],
};

export function sanitizePincode(value) {
  return String(value || '').replace(/\D/g, '').slice(0, 6);
}

function isPinInRanges(pinNum, ranges) {
  return ranges.some(([min, max]) => pinNum >= min && pinNum <= max);
}

export function isPincodeValidForCity(city, pincode) {
  const cleanPin = sanitizePincode(pincode);
  if (!/^\d{6}$/.test(cleanPin)) return false;
  const ranges = CITY_PIN_RANGES[city];
  if (!ranges) return false;
  return isPinInRanges(Number(cleanPin), ranges);
}

export function isPincodeServiceable(pincode) {
  const cleanPin = sanitizePincode(pincode);
  if (!/^\d{6}$/.test(cleanPin)) return false;
  const pinNum = Number(cleanPin);
  return Object.values(CITY_PIN_RANGES).some(ranges => isPinInRanges(pinNum, ranges));
}

export function detectCityLabelFromPincode(pincode) {
  const cleanPin = sanitizePincode(pincode);
  if (!/^\d{6}$/.test(cleanPin)) return '';
  const pinNum = Number(cleanPin);
  if (isPinInRanges(pinNum, CITY_PIN_RANGES.Delhi)) return 'Delhi';
  if (isPinInRanges(pinNum, CITY_PIN_RANGES.Ghaziabad)) return 'Ghaziabad';
  if (
    isPinInRanges(pinNum, CITY_PIN_RANGES.Noida) ||
    isPinInRanges(pinNum, CITY_PIN_RANGES['Greater Noida']) ||
    isPinInRanges(pinNum, CITY_PIN_RANGES['Greater Noida West'])
  ) {
    return 'Noida / Greater Noida';
  }
  return '';
}

export function suggestCityFromPincode(pincode) {
  const cleanPin = sanitizePincode(pincode);
  if (!/^\d{6}$/.test(cleanPin)) return '';
  const pinNum = Number(cleanPin);
  if (isPinInRanges(pinNum, CITY_PIN_RANGES.Delhi)) return 'Delhi';
  if (pinNum === 201318) return 'Greater Noida West';
  if (isPinInRanges(pinNum, CITY_PIN_RANGES.Ghaziabad)) return 'Ghaziabad';
  if (
    [201306, 201308, 201310, 201311, 201312, 201314, 201320].includes(pinNum) ||
    isPinInRanges(pinNum, [[203201, 203202], [203207, 203207]])
  ) {
    return 'Greater Noida';
  }
  if (isPinInRanges(pinNum, CITY_PIN_RANGES.Noida)) return 'Noida';
  return '';
}

export function validateDeliveryLocation({ city, pincode }) {
  const normalizedCity = String(city || '').trim();
  const cleanPin = sanitizePincode(pincode);

  if (normalizedCity === OTHER_DELIVERY_LOCATION) {
    return { ok: false, reason: 'coming_soon', message: COMING_SOON_MESSAGE };
  }

  if (cleanPin.length === 6 && !isPincodeServiceable(cleanPin)) {
    return { ok: false, reason: 'coming_soon', message: COMING_SOON_MESSAGE };
  }

  if (!normalizedCity) {
    return { ok: false, reason: 'missing_city', message: 'Please select your delivery city / area.' };
  }

  if (!ALLOWED_DELIVERY_CITIES.includes(normalizedCity)) {
    return { ok: false, reason: 'coming_soon', message: COMING_SOON_MESSAGE };
  }

  if (cleanPin.length === 0) {
    return { ok: false, reason: 'missing_pincode', message: 'Please enter your 6-digit PIN code.' };
  }

  if (cleanPin.length !== 6) {
    return { ok: false, reason: 'invalid_pincode', message: 'Please enter a valid 6-digit PIN code.' };
  }

  if (!isPincodeValidForCity(normalizedCity, cleanPin)) {
    const detected = detectCityLabelFromPincode(cleanPin);
    return {
      ok: false,
      reason: 'city_pincode_mismatch',
      message: detected
        ? `PIN code ${cleanPin} belongs to ${detected}. Please select the matching Delivery City / Area.`
        : `PIN code ${cleanPin} does not match ${normalizedCity}. Please verify your city and PIN code.`,
    };
  }

  return { ok: true, city: normalizedCity, pincode: cleanPin };
}

export function validateApiDeliveryOrder({ fulfilment, deliveryCity, pincode, address }) {
  if (fulfilment !== 'Delivery') return { ok: true };

  const cleanAddress = String(address || '').trim();
  if (!cleanAddress) {
    return { ok: false, reason: 'missing_address', message: 'Delivery address is required for delivery orders.' };
  }

  const hasStructuredFields =
    (deliveryCity != null && String(deliveryCity).trim() !== '') ||
    (pincode != null && String(pincode).trim() !== '');

  if (hasStructuredFields) {
    return validateDeliveryLocation({ city: deliveryCity, pincode });
  }

  // Fallback for direct API callers that pass only a combined address string.
  const pinMatch = cleanAddress.match(/\b(\d{6})\b/);
  if (!pinMatch) {
    return {
      ok: false,
      reason: 'missing_pincode',
      message: 'Please select a delivery city and include a valid 6-digit PIN code.',
    };
  }

  if (!isPincodeServiceable(pinMatch[1])) {
    return { ok: false, reason: 'coming_soon', message: COMING_SOON_MESSAGE };
  }

  return { ok: true, pincode: pinMatch[1] };
}

export function formatDeliveryAddress({ address, city, pincode }) {
  const cleanAddress = String(address || '').trim();
  const cleanCity = String(city || '').trim();
  const cleanPin = sanitizePincode(pincode);
  if (!cleanAddress) return '';

  const parts = [cleanAddress];
  if (cleanCity && !new RegExp(`\\b${cleanCity.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(cleanAddress)) {
    parts.push(cleanCity);
  }
  const base = parts.join(', ');
  if (cleanPin && !base.includes(cleanPin)) {
    return `${base} - ${cleanPin}`;
  }
  return base;
}
