
-- Fix function search_path
ALTER FUNCTION public.touch_updated_at() SET search_path = public;

-- Restrict execution of SECURITY DEFINER helpers
REVOKE EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) FROM anon, authenticated, public;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.touch_updated_at() FROM anon, authenticated, public;

-- Tighten orders insert policy: require non-empty name + phone, sane lengths
DROP POLICY "Anyone can create orders" ON public.orders;
CREATE POLICY "Anyone can create orders"
  ON public.orders FOR INSERT TO anon, authenticated
  WITH CHECK (
    length(trim(customer_name)) BETWEEN 1 AND 100
    AND length(trim(customer_phone)) BETWEEN 7 AND 20
    AND (delivery_location IS NULL OR length(delivery_location) <= 300)
    AND (notes IS NULL OR length(notes) <= 500)
    AND total_kes >= 0
    AND status = 'pending'
  );

DROP POLICY "Anyone can create order items" ON public.order_items;
CREATE POLICY "Anyone can create order items"
  ON public.order_items FOR INSERT TO anon, authenticated
  WITH CHECK (
    quantity > 0 AND quantity <= 1000
    AND unit_price_kes >= 0
    AND length(product_name) BETWEEN 1 AND 200
  );

-- Restrict listing files in product-images bucket (URL access still works)
DROP POLICY "Product images are publicly readable" ON storage.objects;
CREATE POLICY "Product images served via URL"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'));
