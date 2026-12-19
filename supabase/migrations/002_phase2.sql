-- Munshi Phase 2: Stock/Items, Sales/POS, Purchases/Suppliers, Expenses, Roles & Staff Attribution
-- All money values remain integer PAISA (1 PKR = 100 paisa).

-- 1. Update shop_members roles to owner, manager, helper
ALTER TABLE public.shop_members DROP CONSTRAINT IF EXISTS shop_members_role_check;
UPDATE public.shop_members SET role = 'helper' WHERE role = 'staff';
ALTER TABLE public.shop_members
  ADD CONSTRAINT shop_members_role_check CHECK (role IN ('owner', 'manager', 'helper'));

-- 2. Extend items for Phase 2 (name_urdu, barcode, category, buy_price_paisa, sell_price_paisa, reorder_level)
ALTER TABLE public.items
  ADD COLUMN IF NOT EXISTS name_urdu text,
  ADD COLUMN IF NOT EXISTS barcode text,
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'General',
  ADD COLUMN IF NOT EXISTS buy_price_paisa bigint NOT NULL DEFAULT 0 CHECK (buy_price_paisa >= 0),
  ADD COLUMN IF NOT EXISTS sell_price_paisa bigint NOT NULL DEFAULT 0 CHECK (sell_price_paisa >= 0),
  ADD COLUMN IF NOT EXISTS reorder_level numeric(12, 3) NOT NULL DEFAULT 5;

UPDATE public.items
SET
  name_urdu = COALESCE(name_urdu, urdu_name),
  buy_price_paisa = CASE WHEN buy_price_paisa = 0 THEN cost_paisa ELSE buy_price_paisa END,
  sell_price_paisa = CASE WHEN sell_price_paisa = 0 THEN sale_price_paisa ELSE sell_price_paisa END,
  reorder_level = CASE WHEN reorder_level = 5 THEN low_stock_threshold ELSE reorder_level END;

CREATE INDEX IF NOT EXISTS idx_items_barcode ON public.items (shop_id, barcode) WHERE barcode IS NOT NULL;

-- 3. Staff attribution & discount/cost fields
ALTER TABLE public.ledger_entries
  ADD COLUMN IF NOT EXISTS created_by_name text;

ALTER TABLE public.stock_movements
  ADD COLUMN IF NOT EXISTS created_by_name text;

ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS subtotal_paisa bigint NOT NULL DEFAULT 0 CHECK (subtotal_paisa >= 0),
  ADD COLUMN IF NOT EXISTS discount_paisa bigint NOT NULL DEFAULT 0 CHECK (discount_paisa >= 0),
  ADD COLUMN IF NOT EXISTS created_by_name text;

ALTER TABLE public.sale_lines
  ADD COLUMN IF NOT EXISTS unit_cost_paisa bigint NOT NULL DEFAULT 0 CHECK (unit_cost_paisa >= 0);

ALTER TABLE public.purchases
  ADD COLUMN IF NOT EXISTS payment_mode text NOT NULL DEFAULT 'cash' CHECK (payment_mode IN ('cash', 'udhaar')),
  ADD COLUMN IF NOT EXISTS created_by_name text;

ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS created_by_name text;

ALTER TABLE public.audit_log
  ADD COLUMN IF NOT EXISTS actor_name text;

-- 4. Supplier ledger entries (tracks udhaar purchases & payments made to suppliers)
CREATE TABLE IF NOT EXISTS public.supplier_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  entry_type text NOT NULL CHECK (entry_type IN ('udhaar_purchase', 'payment')),
  amount_paisa bigint NOT NULL CHECK (amount_paisa > 0),
  note text,
  reference_purchase_id uuid REFERENCES public.purchases(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_supplier_entries_shop
  ON public.supplier_entries (shop_id, supplier_id, created_at DESC);

ALTER TABLE public.supplier_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "supplier_entries_select_shop" ON public.supplier_entries
  FOR SELECT USING (public.is_shop_member(shop_id));

CREATE POLICY "supplier_entries_insert_shop" ON public.supplier_entries
  FOR INSERT WITH CHECK (public.is_shop_member(shop_id));
