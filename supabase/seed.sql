-- ============================================================================
-- SYNTHETIC DEMO SEED DATA ONLY — NOT REAL CUSTOMER OR SHOP RECORDS
-- Safe to run on a fresh Supabase database for local/testing evaluation.
-- Replace or delete before production use.
-- ============================================================================

DO $$
DECLARE
  v_demo_user_id uuid := '00000000-0000-4000-8000-000000000001';
  v_shop_id uuid := '10000000-0000-4000-8000-000000000001';
  v_cust_rehman uuid := '20000000-0000-4000-8000-000000000001';
  v_cust_bilal uuid := '20000000-0000-4000-8000-000000000002';
  v_cust_salma uuid := '20000000-0000-4000-8000-000000000003';
  v_cust_tariq uuid := '20000000-0000-4000-8000-000000000004';
  v_cust_imran uuid := '20000000-0000-4000-8000-000000000005';
  v_voided_entry uuid := '30000000-0000-4000-8000-000000000099';
  v_sup_metro uuid := '60000000-0000-4000-8000-000000000001';
  v_sup_almadina uuid := '60000000-0000-4000-8000-000000000002';
BEGIN
  -- 1. Synthetic demo auth user (for testing only)
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = v_demo_user_id) THEN
    INSERT INTO auth.users (
      id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at
    ) VALUES (
      v_demo_user_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'demo-shop@munshi.example',
      crypt('DemoPass123!', gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Demo Kiryana Owner"}'::jsonb,
      now(),
      now()
    );
  END IF;

  -- 2. Demo Shop: Bismillah Kiryana Store (Synthetic)
  INSERT INTO public.shops (
    id, name, owner_user_id, phone, city, default_language, default_credit_limit_paisa
  ) VALUES (
    v_shop_id,
    'Bismillah Kiryana Store (Demo)',
    v_demo_user_id,
    '0300-0000101',
    'Lahore',
    'roman_ur',
    500000
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.shop_members (shop_id, user_id, role, display_name, phone)
  VALUES (v_shop_id, v_demo_user_id, 'owner', 'Ustad Rashid (Owner)', '0300-0000101')
  ON CONFLICT (shop_id, user_id) DO NOTHING;

  -- 3. Synthetic Demo Customers
  INSERT INTO public.customers (id, shop_id, name, phone, whatsapp_phone, address, credit_limit_paisa, due_days, notes, created_by)
  VALUES
    (v_cust_rehman, v_shop_id, 'Haji Abdul Rehman (Demo)', '0301-0000201', '923010000201', 'Gali #4, Mohalla Islamabad', 1000000, 15, 'Mahinay ke start mein hisaab clear karte hain', v_demo_user_id),
    (v_cust_bilal, v_shop_id, 'Bilal Chai Hotel (Demo)', '0321-0000202', '923210000202', 'Main Chowk', 800000, 7, 'Rozana doodh, cheeni aur patti', v_demo_user_id),
    (v_cust_salma, v_shop_id, 'Salma Bibi (Demo)', '0333-0000203', '923330000203', 'House 12, Block B', 400000, 15, 'Ghar ka rashan', v_demo_user_id),
    (v_cust_tariq, v_shop_id, 'Tariq Tailor (Demo)', '0345-0000204', '923450000204', 'Bazaar Market', 500000, 10, 'Cold drink aur snacks', v_demo_user_id),
    (v_cust_imran, v_shop_id, 'Imran Workshop (Demo)', '0312-0000205', '923120000205', 'GT Road', 600000, 14, 'Staff chai biscuit', v_demo_user_id)
  ON CONFLICT (id) DO NOTHING;

  -- 4. Synthetic Demo Ledger Entries (Amounts in PAISA)
  INSERT INTO public.ledger_entries (
    id, shop_id, customer_id, entry_type, amount_paisa, note, due_date, is_voided, voided_at, voided_by, void_reason, created_by, created_by_name, created_at
  ) VALUES
    ('30000000-0000-4000-8000-000000000001', v_shop_id, v_cust_rehman, 'udhaar', 450000, 'Atta 20kg + Ghee 5kg + Cheeni', (CURRENT_DATE - INTERVAL '5 days')::date, false, NULL, NULL, NULL, v_demo_user_id, 'Ustad Rashid (Owner)', now() - INTERVAL '20 days'),
    ('30000000-0000-4000-8000-000000000002', v_shop_id, v_cust_rehman, 'payment', 150000, 'Cash wasooli', NULL, false, NULL, NULL, NULL, v_demo_user_id, 'Ustad Rashid (Owner)', now() - INTERVAL '10 days'),
    ('30000000-0000-4000-8000-000000000003', v_shop_id, v_cust_bilal, 'udhaar', 625000, 'Cheeni 25kg + Patti 5kg', (CURRENT_DATE - INTERVAL '4 days')::date, false, NULL, NULL, NULL, v_demo_user_id, 'Ustad Rashid (Owner)', now() - INTERVAL '12 days'),
    ('30000000-0000-4000-8000-000000000004', v_shop_id, v_cust_bilal, 'udhaar', 300000, 'Doodh crate + Biscuit', (CURRENT_DATE + INTERVAL '2 days')::date, false, NULL, NULL, NULL, v_demo_user_id, 'Salman (Manager)', now() - INTERVAL '2 days'),
    ('30000000-0000-4000-8000-000000000005', v_shop_id, v_cust_bilal, 'payment', 50000, 'Subah ka hisaab', NULL, false, NULL, NULL, NULL, v_demo_user_id, 'Ustad Rashid (Owner)', now() - INTERVAL '1 day'),
    ('30000000-0000-4000-8000-000000000006', v_shop_id, v_cust_salma, 'udhaar', 185000, 'Daal chana, chawal, sabzi masala', (CURRENT_DATE + INTERVAL '10 days')::date, false, NULL, NULL, NULL, v_demo_user_id, 'Usman (Helper)', now() - INTERVAL '3 days'),
    ('30000000-0000-4000-8000-000000000007', v_shop_id, v_cust_tariq, 'udhaar', 220000, 'Cold drink bottles', (CURRENT_DATE - INTERVAL '2 days')::date, false, NULL, NULL, NULL, v_demo_user_id, 'Ustad Rashid (Owner)', now() - INTERVAL '14 days'),
    ('30000000-0000-4000-8000-000000000008', v_shop_id, v_cust_tariq, 'payment', 220000, 'Poora hisaab clear', NULL, false, NULL, NULL, NULL, v_demo_user_id, 'Ustad Rashid (Owner)', now() - INTERVAL '1 day'),
    ('30000000-0000-4000-8000-000000000009', v_shop_id, v_cust_imran, 'udhaar', 340000, 'Chai, biscuit, cold drinks', (CURRENT_DATE - INTERVAL '6 days')::date, false, NULL, NULL, NULL, v_demo_user_id, 'Salman (Manager)', now() - INTERVAL '18 days'),
    (v_voided_entry, v_shop_id, v_cust_imran, 'udhaar', 340000, 'Duplicate entry ghalti se lag gayi', (CURRENT_DATE - INTERVAL '6 days')::date, true, now() - INTERVAL '17 days', v_demo_user_id, 'Ghalti se double entry hui thi', v_demo_user_id, 'Salman (Manager)', now() - INTERVAL '18 days')
  ON CONFLICT (id) DO NOTHING;

  -- 5. Audit log for the voided synthetic entry
  INSERT INTO public.audit_log (
    id, shop_id, actor_user_id, actor_name, action, entity_type, entity_id, before_data, after_data, reason
  ) VALUES (
    '40000000-0000-4000-8000-000000000001',
    v_shop_id,
    v_demo_user_id,
    'Ustad Rashid (Owner)',
    'void_ledger_entry',
    'ledger_entry',
    v_voided_entry,
    '{"amount_paisa": 340000, "entry_type": "udhaar", "is_voided": false}'::jsonb,
    '{"is_voided": true, "void_reason": "Ghalti se double entry hui thi"}'::jsonb,
    'Ghalti se double entry hui thi'
  )
  ON CONFLICT (id) DO NOTHING;

  -- 6. Synthetic Kiryana Items (Phase 2 fields)
  INSERT INTO public.items (
    id, shop_id, name, name_urdu, urdu_name, barcode, category, unit,
    cost_paisa, buy_price_paisa, sale_price_paisa, sell_price_paisa,
    stock_qty, low_stock_threshold, reorder_level
  ) VALUES
    ('50000000-0000-4000-8000-000000000001', v_shop_id, 'Cheeni (Sugar)', 'چینی', 'چینی', '8961000000011', 'Rashan', 'kg', 13800, 13800, 15000, 15000, 42, 10, 10),
    ('50000000-0000-4000-8000-000000000002', v_shop_id, 'Banaspati Ghee 1kg', 'بناسپتی گھی 1 کلو', 'بناسپتی گھی 1 کلو', '8961000000028', 'Oil & Ghee', 'piece', 50500, 50500, 54000, 54000, 4, 6, 6),
    ('50000000-0000-4000-8000-000000000003', v_shop_id, 'Tapal Danedar 190g', 'ٹپال دانے دار 190 گرام', 'ٹپال دانے دار', '8961000000035', 'Chai & Drinks', 'piece', 43000, 43000, 46000, 46000, 15, 5, 5),
    ('50000000-0000-4000-8000-000000000004', v_shop_id, 'Chakki Atta 10kg', 'چکی آٹا 10 کلو', 'چکی آٹا 10 کلو', '8961000000042', 'Rashan', 'piece', 112000, 112000, 120000, 120000, 3, 5, 5),
    ('50000000-0000-4000-8000-000000000005', v_shop_id, 'Fresh Milk', 'تازہ دودھ', 'تازہ دودھ', '8961000000059', 'Dairy', 'litre', 19500, 19500, 22000, 22000, 18, 8, 8),
    ('50000000-0000-4000-8000-000000000006', v_shop_id, 'Desi Eggs (Dozen)', 'انڈے درجن', 'انڈے درجن', '8961000000066', 'Dairy', 'dozen', 31000, 31000, 34000, 34000, 7, 4, 4)
  ON CONFLICT (id) DO NOTHING;

  -- 7. Synthetic Suppliers
  INSERT INTO public.suppliers (id, shop_id, name, phone, company, notes)
  VALUES
    (v_sup_metro, v_shop_id, 'Haji Akbar Wholesale (Demo)', '0300-0000901', 'Akbar Grain Market', 'Atta, cheeni, daal'),
    (v_sup_almadina, v_shop_id, 'Al-Madina Distributors (Demo)', '0322-0000902', 'Madina Traders', 'Chai, ghee, cold drinks')
  ON CONFLICT (id) DO NOTHING;

  -- 8. Synthetic Expenses
  INSERT INTO public.expenses (id, shop_id, category, amount_paisa, note, expense_date, created_by, created_by_name)
  VALUES
    ('70000000-0000-4000-8000-000000000001', v_shop_id, 'electricity', 450000, 'Bijli ka bill (demo)', CURRENT_DATE - INTERVAL '2 days', v_demo_user_id, 'Ustad Rashid (Owner)'),
    ('70000000-0000-4000-8000-000000000002', v_shop_id, 'other', 35000, 'Safai aur polythene bags', CURRENT_DATE, v_demo_user_id, 'Salman (Manager)')
  ON CONFLICT (id) DO NOTHING;
END $$;
