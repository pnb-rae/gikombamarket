
-- 1) Drop Electronics category (unlink products first; ON DELETE SET NULL not present)
UPDATE public.products
SET category_id = NULL
WHERE category_id = '232c4008-8b52-4d56-8a50-bcaee105c162';

DELETE FROM public.categories
WHERE id = '232c4008-8b52-4d56-8a50-bcaee105c162';

-- 2) cancelled_at column for logging
ALTER TABLE public.orders
ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;

-- 3) Indexes for admin search/filter
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_customer_phone ON public.orders(customer_phone);
CREATE INDEX IF NOT EXISTS idx_orders_customer_name_lower ON public.orders(lower(customer_name));

-- 4) place_order RPC: atomically validate & decrement stock, create order + items
CREATE OR REPLACE FUNCTION public.place_order(
  p_customer_name text,
  p_customer_phone text,
  p_delivery_location text,
  p_notes text,
  p_items jsonb  -- [{product_id, quantity}]
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id uuid;
  v_total numeric := 0;
  v_item jsonb;
  v_product record;
  v_qty integer;
BEGIN
  -- Basic input guards
  IF p_customer_name IS NULL OR length(trim(p_customer_name)) < 1 THEN
    RAISE EXCEPTION 'Customer name required';
  END IF;
  IF p_customer_phone IS NULL OR length(trim(p_customer_phone)) < 7 THEN
    RAISE EXCEPTION 'Valid phone required';
  END IF;
  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Cart is empty';
  END IF;

  -- Lock & validate each product, accumulate total
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::int;
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Invalid quantity';
    END IF;

    SELECT id, name, price_kes, stock, is_active
      INTO v_product
      FROM public.products
      WHERE id = (v_item->>'product_id')::uuid
      FOR UPDATE;

    IF NOT FOUND OR NOT v_product.is_active THEN
      RAISE EXCEPTION 'Product unavailable';
    END IF;
    IF v_product.stock < v_qty THEN
      RAISE EXCEPTION 'Not enough stock for %', v_product.name;
    END IF;

    v_total := v_total + (v_product.price_kes * v_qty);
  END LOOP;

  -- Insert order
  INSERT INTO public.orders (customer_name, customer_phone, delivery_location, notes, total_kes, status)
  VALUES (trim(p_customer_name), trim(p_customer_phone), NULLIF(trim(coalesce(p_delivery_location,'')),''), NULLIF(trim(coalesce(p_notes,'')),''), v_total, 'pending')
  RETURNING id INTO v_order_id;

  -- Decrement stock + insert items
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::int;

    SELECT id, name, price_kes
      INTO v_product
      FROM public.products
      WHERE id = (v_item->>'product_id')::uuid;

    UPDATE public.products
       SET stock = stock - v_qty
     WHERE id = v_product.id;

    INSERT INTO public.order_items (order_id, product_id, product_name, unit_price_kes, quantity)
    VALUES (v_order_id, v_product.id, v_product.name, v_product.price_kes, v_qty);
  END LOOP;

  RETURN v_order_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.place_order(text, text, text, text, jsonb) TO anon, authenticated;

-- 5) cancel_order RPC: pending only, restore stock
CREATE OR REPLACE FUNCTION public.cancel_order(p_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status order_status;
  v_item record;
BEGIN
  SELECT status INTO v_status FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;
  IF v_status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending orders can be cancelled';
  END IF;

  FOR v_item IN
    SELECT product_id, quantity FROM public.order_items WHERE order_id = p_order_id AND product_id IS NOT NULL
  LOOP
    UPDATE public.products
       SET stock = stock + v_item.quantity
     WHERE id = v_item.product_id;
  END LOOP;

  UPDATE public.orders
     SET status = 'cancelled', cancelled_at = now()
   WHERE id = p_order_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.cancel_order(uuid) TO anon, authenticated;
