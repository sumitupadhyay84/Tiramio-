-- Society Special Spin & Win campaign tables. Apply after schema.sql.
CREATE TABLE IF NOT EXISTS campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  whatsapp_number TEXT NOT NULL DEFAULT '918433198122',
  min_quantity INTEGER NOT NULL DEFAULT 3 CHECK (min_quantity > 0),
  min_order_paise INTEGER NOT NULL DEFAULT 129900 CHECK (min_order_paise >= 0),
  max_discount_paise INTEGER NOT NULL DEFAULT 110000 CHECK (max_discount_paise >= 0),
  coupon_validity_days INTEGER NOT NULL DEFAULT 15 CHECK (coupon_validity_days > 0),
  allow_stacking BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_at > start_at)
);

CREATE TABLE IF NOT EXISTS campaign_societies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  UNIQUE (campaign_id, name)
);

CREATE TABLE IF NOT EXISTS campaign_prizes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  discount_percentage SMALLINT NOT NULL CHECK (discount_percentage BETWEEN 1 AND 100),
  probability NUMERIC(7,4) NOT NULL CHECK (probability >= 0 AND probability <= 100),
  max_winners INTEGER CHECK (max_winners IS NULL OR max_winners >= 0),
  current_winners INTEGER NOT NULL DEFAULT 0 CHECK (current_winners >= 0),
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (campaign_id, discount_percentage),
  UNIQUE (campaign_id, id),
  CHECK (max_winners IS NULL OR current_winners <= max_winners)
);

CREATE TABLE IF NOT EXISTS campaign_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  mobile VARCHAR(13) NOT NULL CHECK (mobile ~ '^\+91[6-9][0-9]{9}$'),
  society TEXT NOT NULL,
  prize_id UUID NOT NULL,
  coupon_code VARCHAR(32) NOT NULL UNIQUE,
  spun_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, mobile),
  FOREIGN KEY (campaign_id, prize_id) REFERENCES campaign_prizes(campaign_id, id)
);
CREATE INDEX IF NOT EXISTS idx_campaign_entries_coupon ON campaign_entries(coupon_code);
CREATE INDEX IF NOT EXISTS idx_campaign_entries_spun ON campaign_entries(campaign_id, spun_at DESC);

CREATE TABLE IF NOT EXISTS campaign_coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id UUID NOT NULL UNIQUE REFERENCES campaign_entries(id) ON DELETE CASCADE,
  code VARCHAR(32) NOT NULL UNIQUE,
  claim_status TEXT NOT NULL DEFAULT 'NOT_CLAIMED' CHECK (claim_status IN ('NOT_CLAIMED','PENDING_CONFIRMATION','VERIFIED','REJECTED')),
  redemption_status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (redemption_status IN ('AVAILABLE','REDEEMED','EXPIRED')),
  expires_at TIMESTAMPTZ NOT NULL,
  redeemed_at TIMESTAMPTZ,
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  order_reference TEXT,
  redeemed_discount_paise INTEGER CHECK (redeemed_discount_paise IS NULL OR redeemed_discount_paise >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((redemption_status = 'REDEEMED') = (redeemed_at IS NOT NULL))
);
ALTER TABLE campaign_coupons ADD COLUMN IF NOT EXISTS order_reference TEXT;

CREATE TABLE IF NOT EXISTS campaign_order_enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id),
  coupon_id UUID NOT NULL REFERENCES campaign_coupons(id),
  customer_name TEXT NOT NULL,
  mobile VARCHAR(13) NOT NULL CHECK (mobile ~ '^\+91[6-9][0-9]{9}$'),
  society TEXT NOT NULL,
  flat_number TEXT NOT NULL DEFAULT '',
  selected_products JSONB NOT NULL,
  fulfilment TEXT NOT NULL CHECK (fulfilment IN ('Pickup','Delivery')),
  delivery_address TEXT,
  notes TEXT,
  subtotal_paise INTEGER NOT NULL CHECK (subtotal_paise >= 0),
  discount_paise INTEGER NOT NULL CHECK (discount_paise >= 0),
  final_paise INTEGER NOT NULL CHECK (final_paise >= 0),
  status TEXT NOT NULL DEFAULT 'PENDING_CONFIRMATION' CHECK (status IN ('PENDING_CONFIRMATION','VERIFIED','REJECTED')),
  whatsapp_redirected_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (coupon_id)
);
ALTER TABLE campaign_order_enquiries ADD COLUMN IF NOT EXISTS flat_number TEXT NOT NULL DEFAULT '';

-- Keep all campaign-owned records removable through the campaign row. These
-- constraints are replaced explicitly so this script upgrades existing DBs too.
ALTER TABLE campaign_order_enquiries
  DROP CONSTRAINT IF EXISTS campaign_order_enquiries_campaign_id_fkey;
ALTER TABLE campaign_order_enquiries
  ADD CONSTRAINT campaign_order_enquiries_campaign_id_fkey
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE;
ALTER TABLE campaign_order_enquiries
  DROP CONSTRAINT IF EXISTS campaign_order_enquiries_coupon_id_fkey;
ALTER TABLE campaign_order_enquiries
  ADD CONSTRAINT campaign_order_enquiries_coupon_id_fkey
  FOREIGN KEY (coupon_id) REFERENCES campaign_coupons(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_campaign_enquiries_campaign ON campaign_order_enquiries(campaign_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_campaign_enquiries_coupon ON campaign_order_enquiries(coupon_id);

CREATE TABLE IF NOT EXISTS campaign_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  admin_id TEXT NOT NULL,
  action TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS campaign_metrics (
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  metric TEXT NOT NULL CHECK (metric IN ('VISITS','MOBILE_SUBMISSIONS','VALID_MOBILE_SUBMISSIONS','INVALID_MOBILE_ATTEMPTS','CLAIM_BUTTON_CLICKS')),
  metric_count BIGINT NOT NULL DEFAULT 0 CHECK (metric_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (campaign_id, metric)
);

CREATE OR REPLACE FUNCTION prevent_campaign_coupon_reredemption() RETURNS trigger AS $$
BEGIN
  IF OLD.redemption_status = 'REDEEMED' AND NEW.redemption_status <> 'REDEEMED' THEN
    RAISE EXCEPTION 'Redeemed coupons cannot be reopened';
  END IF;
  IF NEW.redemption_status = 'REDEEMED' AND OLD.redemption_status <> 'REDEEMED' AND OLD.redeemed_at IS NOT NULL THEN
    RAISE EXCEPTION 'Coupon has already been redeemed';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS campaign_coupon_redemption_guard ON campaign_coupons;
CREATE TRIGGER campaign_coupon_redemption_guard BEFORE UPDATE ON campaign_coupons
FOR EACH ROW EXECUTE FUNCTION prevent_campaign_coupon_reredemption();

-- Create the initial 15-day promotion once when this migration is applied.
DO $$
DECLARE campaign_key UUID;
BEGIN
  SELECT id INTO campaign_key FROM campaigns WHERE name='Dear Misu – Society Special Spin & Win' ORDER BY created_at LIMIT 1;
  IF campaign_key IS NULL THEN
    INSERT INTO campaigns(name,start_at,end_at,is_active,whatsapp_number,min_quantity,min_order_paise,max_discount_paise,coupon_validity_days,allow_stacking)
    VALUES('Dear Misu – Society Special Spin & Win',now(),now()+interval '15 days',true,'918433198122',3,129900,110000,15,false)
    RETURNING id INTO campaign_key;
    INSERT INTO campaign_societies(campaign_id,name) VALUES
      (campaign_key,'Sanctuary'),(campaign_key,'Tropical Garden'),(campaign_key,'Terrace Home');
    INSERT INTO campaign_prizes(campaign_id,discount_percentage,probability,max_winners,is_enabled) VALUES
      (campaign_key,5,40,NULL,true),(campaign_key,10,30,NULL,true),(campaign_key,15,20,NULL,true),
      (campaign_key,20,8,NULL,true),(campaign_key,50,2,5,true);
  END IF;
END $$;
