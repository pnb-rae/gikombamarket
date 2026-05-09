
-- Add SKU + status to products
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS sku text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active';

CREATE UNIQUE INDEX IF NOT EXISTS products_sku_key ON public.products(sku) WHERE sku IS NOT NULL;

-- Backfill status from is_active and stock
UPDATE public.products
   SET status = CASE
     WHEN is_active = false THEN 'draft'
     WHEN stock <= 0 THEN 'out_of_stock'
     ELSE 'active'
   END
 WHERE status = 'active';

-- Audit log table
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  actor_email text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  previous_value jsonb,
  new_value jsonb,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_action_idx ON public.audit_logs(action);
CREATE INDEX IF NOT EXISTS audit_logs_entity_idx ON public.audit_logs(entity_type, entity_id);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view audit logs" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins insert audit logs" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Helper to log events (SECURITY DEFINER so RPCs invoked by anon can also write)
CREATE OR REPLACE FUNCTION public.log_audit(
  p_action text,
  p_entity_type text,
  p_entity_id text,
  p_previous jsonb,
  p_new jsonb,
  p_note text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_email text;
BEGIN
  BEGIN
    SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();
  EXCEPTION WHEN others THEN v_email := NULL;
  END;
  INSERT INTO public.audit_logs(actor_id, actor_email, action, entity_type, entity_id, previous_value, new_value, note)
  VALUES (auth.uid(), v_email, p_action, p_entity_type, p_entity_id, p_previous, p_new, p_note);
END;
$$;

-- Update place_order to log
CREATE OR REPLACE FUNCTION public.place_order(p_customer_name text, p_customer_phone text, p_delivery_location text, p_notes text, p_items jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_order_id uuid;
  v_total numeric := 0;
  v_item jsonb;
  v_product record;
  v_qty integer;
  v_old_stock integer;
BEGIN
  IF p_customer_name IS NULL OR length(trim(p_customer_name)) < 1 THEN RAISE EXCEPTION 'Customer name required'; END IF;
  IF p_customer_phone IS NULL OR length(trim(p_customer_phone)) < 7 THEN RAISE EXCEPTION 'Valid phone required'; END IF;
  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN RAISE EXCEPTION 'Cart is empty'; END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := (v_item->>'quantity')::int;
    IF v_qty IS NULL OR v_qty <= 0 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
    SELECT id, name, price_kes, stock, is_active INTO v_product
      FROM public.products WHERE id = (v_item->>'product_id')::uuid FOR UPDATE;
    IF NOT FOUND OR NOT v_product.is_active THEN RAISE EXCEPTION 'Product unavailable'; END IF;
    IF v_product.stock < v_qty THEN RAISE EXCEPTION 'Not enough stock for %', v_product.name; END IF;
    v_total := v_total + (v_product.price_kes * v_qty);
  END LOOP;

  INSERT INTO public.orders (customer_name, customer_phone, delivery_location, notes, total_kes, status)
  VALUES (trim(p_customer_name), trim(p_customer_phone), NULLIF(trim(coalesce(p_delivery_location,'')),''), NULLIF(trim(coalesce(p_notes,'')),''), v_total, 'pending')
  RETURNING id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := (v_item->>'quantity')::int;
    SELECT id, name, price_kes, stock INTO v_product
      FROM public.products WHERE id = (v_item->>'product_id')::uuid;
    v_old_stock := v_product.stock;
    UPDATE public.products SET stock = stock - v_qty WHERE id = v_product.id;
    INSERT INTO public.order_items (order_id, product_id, product_name, unit_price_kes, quantity)
    VALUES (v_order_id, v_product.id, v_product.name, v_product.price_kes, v_qty);

    PERFORM public.log_audit('stock_decrement', 'product', v_product.id::text,
      jsonb_build_object('stock', v_old_stock),
      jsonb_build_object('stock', v_old_stock - v_qty),
      'Order ' || v_order_id::text);
  END LOOP;

  PERFORM public.log_audit('order_created', 'order', v_order_id::text, NULL,
    jsonb_build_object('total_kes', v_total, 'items', jsonb_array_length(p_items)), NULL);

  RETURN v_order_id;
END;
$function$;

-- Update cancel_order to log
CREATE OR REPLACE FUNCTION public.cancel_order(p_order_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_status order_status;
  v_item record;
  v_old_stock integer;
BEGIN
  SELECT status INTO v_status FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF v_status <> 'pending' THEN RAISE EXCEPTION 'Only pending orders can be cancelled'; END IF;

  FOR v_item IN SELECT product_id, quantity FROM public.order_items WHERE order_id = p_order_id AND product_id IS NOT NULL LOOP
    SELECT stock INTO v_old_stock FROM public.products WHERE id = v_item.product_id;
    UPDATE public.products SET stock = stock + v_item.quantity WHERE id = v_item.product_id;
    PERFORM public.log_audit('stock_restore', 'product', v_item.product_id::text,
      jsonb_build_object('stock', v_old_stock),
      jsonb_build_object('stock', v_old_stock + v_item.quantity),
      'Cancel order ' || p_order_id::text);
  END LOOP;

  UPDATE public.orders SET status = 'cancelled', cancelled_at = now() WHERE id = p_order_id;
  PERFORM public.log_audit('order_cancelled', 'order', p_order_id::text,
    jsonb_build_object('status', v_status),
    jsonb_build_object('status', 'cancelled'), NULL);
END;
$function$;
