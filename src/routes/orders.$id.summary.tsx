import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SiteLayout } from "@/components/SiteLayout";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { formatKES } from "@/lib/format";
import { Printer, Share2, Copy, ArrowLeft } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/orders/$id/summary")({
  head: () => ({
    meta: [
      { title: "Order summary — Gikomba Marketplace" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OrderSummaryPage,
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <SiteLayout>
        <div className="container-page py-20 text-center">
          <h1 className="font-display text-4xl">Couldn't load order</h1>
          <p className="text-muted-foreground mt-2">{error.message}</p>
          <Button className="mt-4" onClick={() => { router.invalidate(); reset(); }}>Retry</Button>
        </div>
      </SiteLayout>
    );
  },
  notFoundComponent: () => (
    <SiteLayout>
      <div className="container-page py-20 text-center">
        <h1 className="font-display text-5xl">Order not found</h1>
        <Button asChild className="mt-4"><Link to="/products">Continue shopping</Link></Button>
      </div>
    </SiteLayout>
  ),
});

type Order = {
  id: string;
  customer_name: string;
  customer_phone: string;
  delivery_location: string | null;
  notes: string | null;
  total_kes: number;
  status: "pending" | "processing" | "completed" | "cancelled";
  created_at: string;
};
type Item = { id: string; product_name: string; unit_price_kes: number; quantity: number };

function OrderSummaryPage() {
  const { id } = Route.useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [{ data: o }, { data: it }] = await Promise.all([
        supabase.from("orders").select("*").eq("id", id).maybeSingle(),
        supabase.from("order_items").select("id,product_name,unit_price_kes,quantity").eq("order_id", id),
      ]);
      setOrder((o as Order) ?? null);
      setItems((it as Item[]) ?? []);
      setLoading(false);
    })();
  }, [id]);

  const copyLink = async () => {
    const url = `${window.location.origin}/orders/${id}/summary`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy");
    }
  };

  const share = async () => {
    const url = `${window.location.origin}/orders/${id}/summary`;
    const ref = `#${id.slice(0, 8).toUpperCase()}`;
    if (navigator.share) {
      try { await navigator.share({ title: `Gikomba order ${ref}`, url }); } catch { /* user dismissed */ }
    } else {
      copyLink();
    }
  };

  if (loading) return <SiteLayout><div className="container-page py-20 text-center text-muted-foreground">Loading…</div></SiteLayout>;
  if (!order) {
    return (
      <SiteLayout>
        <div className="container-page py-20 text-center">
          <h1 className="font-display text-5xl">Order not found</h1>
          <Button asChild className="mt-4"><Link to="/products">Continue shopping</Link></Button>
        </div>
      </SiteLayout>
    );
  }

  const ref = `#${order.id.slice(0, 8).toUpperCase()}`;
  const subtotal = items.reduce((s, i) => s + Number(i.unit_price_kes) * i.quantity, 0);

  return (
    <SiteLayout>
      <div className="container-page py-8 md:py-12 max-w-3xl print:py-4">
        <div className="flex flex-wrap items-center gap-2 mb-6 print:hidden">
          <Button asChild variant="outline" size="sm"><Link to="/products"><ArrowLeft className="h-4 w-4 mr-1" /> Back to shop</Link></Button>
          <div className="flex-1" />
          <Button size="sm" variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4 mr-1" /> Print</Button>
          <Button size="sm" variant="outline" onClick={share}><Share2 className="h-4 w-4 mr-1" /> Share</Button>
          <Button size="sm" variant="outline" onClick={copyLink}><Copy className="h-4 w-4 mr-1" /> Copy link</Button>
        </div>

        <div className="rounded-lg border border-border bg-card p-6 md:p-8 print:border-0 print:p-0">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-border">
            <div>
              <p className="font-display text-3xl">GIKOMBA<span className="text-accent">.</span>MARKETPLACE</p>
              <p className="text-xs text-muted-foreground uppercase tracking-wider mt-1">gikombamarketplace.com</p>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Order</p>
              <p className="font-mono font-bold text-lg">{ref}</p>
              <p className="text-xs text-muted-foreground">{new Date(order.created_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-6 py-6 border-b border-border text-sm">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Customer</h2>
              <p className="font-semibold">{order.customer_name}</p>
              <p>{order.customer_phone}</p>
            </div>
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Delivery</h2>
              <p>{order.delivery_location ?? "—"}</p>
              {order.notes && <p className="text-muted-foreground italic mt-1">"{order.notes}"</p>}
            </div>
          </div>

          <div className="py-6 border-b border-border">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">Items</h2>
            <table className="w-full text-sm">
              <thead className="text-xs uppercase text-muted-foreground border-b border-border">
                <tr>
                  <th className="text-left py-2">Product</th>
                  <th className="text-right py-2 w-16">Qty</th>
                  <th className="text-right py-2 w-28">Unit</th>
                  <th className="text-right py-2 w-28">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((i) => (
                  <tr key={i.id}>
                    <td className="py-2">{i.product_name}</td>
                    <td className="py-2 text-right">{i.quantity}</td>
                    <td className="py-2 text-right">{formatKES(i.unit_price_kes)}</td>
                    <td className="py-2 text-right font-semibold">{formatKES(Number(i.unit_price_kes) * i.quantity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="py-4 space-y-1 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{formatKES(subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Delivery</span><span>To be confirmed</span></div>
            <div className="flex justify-between text-base pt-2 border-t border-border mt-2">
              <span className="font-display text-xl">Grand Total</span>
              <span className="font-display text-2xl text-accent">{formatKES(order.total_kes)}</span>
            </div>
            <div className="flex justify-between pt-2">
              <span className="text-muted-foreground">Status</span>
              <span className="font-bold uppercase tracking-wider text-xs">{order.status}</span>
            </div>
          </div>

          <p className="text-xs text-muted-foreground text-center pt-4 border-t border-border mt-2">
            Thank you for shopping with Gikomba Marketplace. Questions? WhatsApp +254 791 010 693.
          </p>
        </div>
      </div>
      <style>{`@media print { body { background: white; } .print\\:hidden { display: none !important; } }`}</style>
    </SiteLayout>
  );
}
