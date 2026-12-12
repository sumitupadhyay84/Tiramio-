CREATE TABLE IF NOT EXISTS gift_enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  emotion TEXT NOT NULL CONSTRAINT gift_enquiries_emotion_check CHECK (emotion IN ('happy','thank-you','sorry','my-love','proud')),
  acrylic_box TEXT NOT NULL CHECK (acrylic_box IN ('classic','square')),
  gift_package_id TEXT NOT NULL CHECK (gift_package_id IN ('love','celebrate','gratitude','because')),
  greeting_card TEXT NOT NULL CHECK (greeting_card IN ('I''m Sorry','Happy Birthday','With Love','Thank You')),
  recipient_name TEXT NOT NULL CHECK (char_length(recipient_name) BETWEEN 2 AND 80),
  phone VARCHAR(10) NOT NULL CHECK (phone ~ '^[6-9][0-9]{9}$'),
  delivery_address TEXT NOT NULL CHECK (char_length(delivery_address) BETWEEN 5 AND 300),
  city TEXT NOT NULL CHECK (char_length(city) BETWEEN 2 AND 60),
  state TEXT NOT NULL CHECK (char_length(state) BETWEEN 2 AND 60),
  pin VARCHAR(6) NOT NULL CHECK (pin ~ '^[0-9]{6}$'),
  whatsapp_url_created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_gift_enquiries_phone_created ON gift_enquiries(phone, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_gift_enquiries_created ON gift_enquiries(created_at DESC);
ALTER TABLE gift_enquiries ADD COLUMN IF NOT EXISTS gift_package_id TEXT NOT NULL DEFAULT 'love' CHECK (gift_package_id IN ('love','celebrate','gratitude','because'));
ALTER TABLE gift_enquiries DROP CONSTRAINT IF EXISTS gift_enquiries_emotion_check;
ALTER TABLE gift_enquiries ADD CONSTRAINT gift_enquiries_emotion_check CHECK (emotion IN ('happy','thank-you','sorry','my-love','proud'));