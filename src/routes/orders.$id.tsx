import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SiteLayout } from "@/components/SiteLayout";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { buildOrderMessage, formatKES, whatsappLink } from "@/lib/format";
import { CheckCircle2, Clock, Package, XCircle, MessageCircle } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/orders/$id")({
  head: () => ({ meta: [{ title: "Order status — Gikomba.com" }, { name: "robots", content: "noindex" }] }),
  component: OrderStatusPage,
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

type Status = "pending" | "processing" | "completed" | "cancelled";
type Order = {
  id: string;
  customer_name: string;
  customer_phone: string;
  delivery_location: string | null;
  notes: string | null;
  total_kes: number;
  status: Status;
  created_at: string;
  updated_at: string;
};
type Item = { id: string; product_name: string; unit_price_kes: number; quantity: number };

const STEPS: { key: Status; label: string; icon: typeof Clock }[] = [
  { key: "pending", label: "Pending", icon: Clock },
  { key: "processing", label: "Processing", icon: Package },
  { key: "completed", label: "Completed", icon: CheckCircle2 },
];

function OrderStatusPage() {
  const { id } = Route.useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const [{ data: o }, { data: it }] = await Promise.all([
      supabase.from("orders").select("*").eq("id", id).maybeSingle(),
      supabase.from("order_items").select("id,product_name,unit_price_kes,quantity").eq("order_id", id),
    ]);
    setOrder((o as Order) ?? null);
    setItems((it as Item[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel(`order-${id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${id}` }, (payload) => {
        setOrder((prev) => (prev ? { ...prev, ...(payload.new as Order) } : (payload.new as Order)));
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) {
    return <SiteLayout><div className="container-page py-20 text-center text-muted-foreground">Loading…</div></SiteLayout>;
  }
  if (!order) {
    return (
      <SiteLayout>
        <div className="container-page py-20 text-center">
          <h1 className="font-display text-5xl">Order not found</h1>
          <p className="text-muted-foreground mt-2">Check your link or get in touch on WhatsApp.</p>
          <Button asChild className="mt-4"><Link to="/products">Continue shopping</Link></Button>
        </div>
      </SiteLayout>
    );
  }

  const isCancelled = order.status === "cancelled";
  const activeIdx = STEPS.findIndex((s) => s.key === order.status);
  const orderRef = `#${order.id.slice(0, 8).toUpperCase()}`;

  const messageWA = () => {
    const msg = buildOrderMessage({
      orderId: order.id,
      items: items.map((i) => ({ name: i.product_name, quantity: i.quantity, price: Number(i.unit_price_kes) })),
      total: Number(order.total_kes),
      customerName: order.customer_name,
      customerPhone: order.customer_phone,
      deliveryLocation: order.delivery_location,
      notes: order.notes,
      trackingUrl: `${window.location.origin}/orders/${order.id}`,
    });
    window.open(whatsappLink(`Following up on order ${orderRef}\n\n${msg}`), "_blank");
  };

  return (
    <SiteLayout>
      <div className="container-page py-8 md:py-12 max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Order {orderRef}</p>
        <h1 className="font-display text-4xl md:text-5xl mt-1">
          {isCancelled ? "Order cancelled" : "Thanks for your order!"}
        </h1>
        <p className="text-sm text-muted-foreground mt-2">
          Last updated {new Date(order.updated_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}
        </p>

        {/* Status tracker */}
        <div className="mt-8 rounded-lg border border-border bg-card p-5">
          {isCancelled ? (
            <div className="flex items-center gap-3">
              <XCircle className="h-6 w-6 text-destructive" />
              <div>
                <p className="font-bold uppercase tracking-wider text-destructive">Cancelled</p>
                <p className="text-sm text-muted-foreground">Reach out on WhatsApp for help.</p>
              </div>
            </div>
          ) : (
            <ol className="grid grid-cols-3 gap-2">
              {STEPS.map((s, i) => {
                const Icon = s.icon;
                const reached = i <= activeIdx;
                const current = i === activeIdx;
                return (
                  <li key={s.key} className="flex flex-col items-center text-center gap-2 relative">
                    {i < STEPS.length - 1 && (
                      <span className={`absolute top-5 left-[calc(50%+1.25rem)] right-[calc(-50%+1.25rem)] h-0.5 ${i < activeIdx ? "bg-accent" : "bg-border"}`} />
                    )}
                    <span className={`relative grid h-10 w-10 place-items-center rounded-full border-2 ${reached ? "bg-accent border-accent text-accent-foreground" : "bg-background border-border text-muted-foreground"} ${current ? "ring-4 ring-accent/20" : ""}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className={`text-xs font-bold uppercase tracking-wider ${reached ? "text-foreground" : "text-muted-foreground"}`}>{s.label}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* Items */}
        <div className="mt-6 rounded-lg border border-border bg-card overflow-hidden">
          <h2 className="font-display text-2xl px-5 pt-4">Items</h2>
          <div className="divide-y divide-border mt-2">
            {items.map((i) => (
              <div key={i.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold truncate">{i.product_name}</p>
                  <p className="text-xs text-muted-foreground">Qty {i.quantity} × {formatKES(i.unit_price_kes)}</p>
                </div>
                <div className="font-bold">{formatKES(Number(i.unit_price_kes) * i.quantity)}</div>
              </div>
            ))}
          </div>
          <div className="px-5 py-4 flex items-baseline justify-between border-t border-border bg-muted/30">
            <span className="font-display text-xl">Total</span>
            <span className="font-display text-3xl text-accent">{formatKES(order.total_kes)}</span>
          </div>
        </div>

        {/* Delivery */}
        <div className="mt-6 rounded-lg border border-border bg-card p-5 space-y-1 text-sm">
          <h2 className="font-display text-2xl mb-2">Delivery</h2>
          <p><span className="font-semibold">{order.customer_name}</span></p>
          <p>{order.customer_phone}</p>
          {order.delivery_location && <p className="text-muted-foreground">{order.delivery_location}</p>}
          {order.notes && <p className="text-muted-foreground italic">"{order.notes}"</p>}
        </div>

        <div className="mt-6 grid sm:grid-cols-2 gap-3">
          <Button onClick={messageWA} size="lg" className="h-12 bg-whatsapp text-whatsapp-foreground hover:bg-whatsapp/90 font-bold uppercase tracking-wider">
            <MessageCircle className="h-4 w-4 mr-2" /> Message us on WhatsApp
          </Button>
          <Button asChild variant="outline" size="lg" className="h-12 font-bold uppercase tracking-wider">
            <Link to="/products">Continue shopping</Link>
          </Button>
        </div>

        {order.status === "pending" && (
          <div className="mt-4">
            <Button
              variant="outline"
              size="lg"
              className="w-full h-12 font-bold uppercase tracking-wider border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
              onClick={async () => {
                if (!confirm("Cancel this order? Stock will be restored.")) return;
                const { error } = await supabase.rpc("cancel_order", { p_order_id: order.id });
                if (error) { toast.error(error.message); return; }
                toast.success("Order cancelled");
                load();
              }}
            >
              Cancel order
            </Button>
          </div>
        )}

        <p className="text-xs text-muted-foreground text-center mt-6">
          Bookmark this page to check your order status anytime.
        </p>
      </div>
    </SiteLayout>
  );
}
