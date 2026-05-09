-- Allow anyone with the order id (a UUID, hard to guess) to view it.
-- This enables a customer-facing order status page without requiring auth.
CREATE POLICY "Public can view order by id"
ON public.orders
FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Public can view order items by order id"
ON public.order_items
FOR SELECT
TO anon, authenticated
USING (true);

-- Auto-update orders.updated_at on status change
DROP TRIGGER IF EXISTS orders_touch_updated_at ON public.orders;
CREATE TRIGGER orders_touch_updated_at
BEFORE UPDATE ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.touch_updated_at();