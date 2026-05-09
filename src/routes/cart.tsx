import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { SiteLayout } from "@/components/SiteLayout";
import { useCart } from "@/lib/cart";
import { Button } from "@/components/ui/button";
import { buildOrderMessage, formatKES, whatsappLink } from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Trash2, Minus, Plus, ShoppingBag, ArrowLeft, ArrowRight, Check } from "lucide-react";
import { z } from "zod";

export const Route = createFileRoute("/cart")({
  head: () => ({ meta: [{ title: "Your cart — Gikomba.com" }] }),
  component: CartPage,
});

const checkoutSchema = z.object({
  customer_name: z.string().trim().min(2, "Name required").max(100),
  customer_phone: z.string().trim().min(7, "Phone required").max(20),
  delivery_location: z.string().trim().min(2, "Delivery location required").max(300),
  notes: z.string().trim().max(500).optional(),
});

type Step = "cart" | "delivery" | "confirm" | "preview";

function CartPage() {
  const cart = useCart();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("cart");
  const [form, setForm] = useState({ customer_name: "", customer_phone: "", delivery_location: "", notes: "" });
  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState<{ orderId: string; message: string; trackingUrl: string } | null>(null);

  const goToDelivery = () => {
    if (cart.items.length === 0) return;
    setStep("delivery");
  };

  const goToConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = checkoutSchema.safeParse(form);
    if (!parsed.success) {
      toast.error(parsed.error.errors[0]?.message ?? "Check your details");
      return;
    }
    setStep("confirm");
  };

  const submit = async () => {
    const parsed = checkoutSchema.safeParse(form);
    if (!parsed.success) { toast.error("Check your details"); return; }
    setSubmitting(true);
    try {
      const { data: orderId, error } = await supabase.rpc("place_order", {
        p_customer_name: parsed.data.customer_name,
        p_customer_phone: parsed.data.customer_phone,
        p_delivery_location: parsed.data.delivery_location,
        p_notes: parsed.data.notes ?? "",
        p_items: cart.items.map((i) => ({ product_id: i.id, quantity: i.quantity })),
      });
      if (error || !orderId) throw error ?? new Error("Order failed");

      const trackingUrl = `${window.location.origin}/orders/${orderId}/summary`;
      const msg = buildOrderMessage({
        orderId: orderId as string,
        items: cart.items.map((i) => ({ name: i.name, quantity: i.quantity, price: i.price })),
        total: cart.total,
        customerName: parsed.data.customer_name,
        customerPhone: parsed.data.customer_phone,
        deliveryLocation: parsed.data.delivery_location,
        notes: parsed.data.notes || null,
        trackingUrl,
      });

      cart.clear();
      setPreview({ orderId: orderId as string, message: msg, trackingUrl });
      setStep("preview");
      toast.success("Order saved! Review your WhatsApp message.");
    } catch (err: unknown) {
      console.error(err);
      const message = err instanceof Error ? err.message : "Couldn't submit order. Try again.";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.items.length === 0 && step !== "preview") {
    return (
      <SiteLayout>
        <div className="container-page py-20 text-center">
          <ShoppingBag className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
          <h1 className="font-display text-5xl">Your cart is empty</h1>
          <p className="text-muted-foreground mt-2">Discover today's fresh finds.</p>
          <Button asChild className="mt-6"><Link to="/products">Start shopping</Link></Button>
        </div>
      </SiteLayout>
    );
  }

  return (
    <SiteLayout>
      <div className="container-page py-8 md:py-12">
        <h1 className="font-display text-4xl md:text-5xl mb-2">Checkout</h1>
        <Stepper step={step} />

        {step === "cart" && (
          <div className="grid lg:grid-cols-[1fr_400px] gap-8 mt-6">
            <div className="space-y-3">
              {cart.items.map((i) => (
                <div key={i.id} className="flex gap-4 p-3 rounded-lg border border-border bg-card">
                  <div className="h-20 w-20 rounded-md bg-muted overflow-hidden shrink-0">
                    {i.image && <img src={i.image} alt={i.name} className="h-full w-full object-cover" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold line-clamp-2">{i.name}</h3>
                    <p className="text-accent font-display text-xl">{formatKES(i.price)}</p>
                  </div>
                  <div className="flex flex-col items-end justify-between">
                    <button onClick={() => cart.remove(i.id)} className="text-muted-foreground hover:text-destructive" aria-label="Remove">
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <div className="flex items-center border border-border rounded-md">
                      <button onClick={() => cart.update(i.id, i.quantity - 1)} className="p-1.5 hover:bg-muted"><Minus className="h-3 w-3" /></button>
                      <span className="w-8 text-center text-sm font-bold">{i.quantity}</span>
                      <button onClick={() => cart.update(i.id, i.quantity + 1)} className="p-1.5 hover:bg-muted"><Plus className="h-3 w-3" /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <aside className="p-5 rounded-lg border border-border bg-card h-fit lg:sticky lg:top-20 space-y-4">
              <h2 className="font-display text-2xl">Summary</h2>
              <div className="flex items-baseline justify-between">
                <span className="font-display text-xl">Total</span>
                <span className="font-display text-3xl text-accent">{formatKES(cart.total)}</span>
              </div>
              <Button onClick={goToDelivery} size="lg" className="w-full h-12 font-bold uppercase tracking-wider bg-accent text-accent-foreground hover:bg-accent/90">
                Continue <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </aside>
          </div>
        )}

        {step === "delivery" && (
          <form onSubmit={goToConfirm} className="max-w-xl mx-auto mt-6 space-y-4 p-5 rounded-lg border border-border bg-card">
            <h2 className="font-display text-2xl">Delivery details</h2>
            <Field label="Full name *">
              <input required value={form.customer_name} onChange={(e) => setForm((f) => ({ ...f, customer_name: e.target.value }))} maxLength={100} className="input" />
            </Field>
            <Field label="Phone (WhatsApp) *">
              <input required value={form.customer_phone} onChange={(e) => setForm((f) => ({ ...f, customer_phone: e.target.value }))} maxLength={20} placeholder="+254 7XX XXX XXX" className="input" />
            </Field>
            <Field label="Delivery location *">
              <input required value={form.delivery_location} onChange={(e) => setForm((f) => ({ ...f, delivery_location: e.target.value }))} maxLength={300} placeholder="Estate, building, town" className="input" />
            </Field>
            <Field label="Notes (optional)">
              <textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} maxLength={500} rows={3} placeholder="Landmarks, color preferences…" className="input resize-none" />
            </Field>
            <div className="flex gap-2 pt-2">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setStep("cart")}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Back
              </Button>
              <Button type="submit" className="flex-1 bg-accent text-accent-foreground hover:bg-accent/90 font-bold uppercase tracking-wider">
                Review order <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </form>
        )}

        {step === "confirm" && (
          <div className="max-w-xl mx-auto mt-6 space-y-5 p-5 rounded-lg border border-border bg-card">
            <h2 className="font-display text-2xl">Confirm your order</h2>

            <section>
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Items</h3>
              <div className="divide-y divide-border rounded-md border border-border">
                {cart.items.map((i) => (
                  <div key={i.id} className="flex items-center gap-3 p-3">
                    <div className="h-12 w-12 rounded bg-muted overflow-hidden shrink-0">
                      {i.image && <img src={i.image} alt="" className="h-full w-full object-cover" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm truncate">{i.name}</p>
                      <p className="text-xs text-muted-foreground">Qty {i.quantity} × {formatKES(i.price)}</p>
                    </div>
                    <div className="font-bold">{formatKES(i.price * i.quantity)}</div>
                  </div>
                ))}
              </div>
              <div className="flex items-baseline justify-between mt-3">
                <span className="font-display text-xl">Total</span>
                <span className="font-display text-3xl text-accent">{formatKES(cart.total)}</span>
              </div>
            </section>

            <section className="rounded-md border border-border p-3 space-y-1 text-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1">Delivery to</h3>
              <p><span className="font-semibold">{form.customer_name}</span></p>
              <p>{form.customer_phone}</p>
              <p className="text-muted-foreground">{form.delivery_location}</p>
              {form.notes && <p className="text-muted-foreground italic">"{form.notes}"</p>}
              <button type="button" onClick={() => setStep("delivery")} className="text-xs underline text-muted-foreground hover:text-foreground mt-2">Edit details</button>
            </section>

            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setStep("delivery")}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Back
              </Button>
              <Button onClick={submit} disabled={submitting} className="flex-1 h-12 bg-accent text-accent-foreground hover:bg-accent/90 font-bold uppercase tracking-wider">
                {submitting ? "Saving…" : <><Check className="h-4 w-4 mr-1" /> Save & preview WhatsApp</>}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground text-center">You'll review the WhatsApp message before sending. No payment now.</p>
          </div>
        )}

        {step === "preview" && preview && (
          <div className="max-w-xl mx-auto mt-6 space-y-4 p-5 rounded-lg border border-border bg-card">
            <h2 className="font-display text-2xl">Review your WhatsApp message</h2>
            <p className="text-sm text-muted-foreground">
              Order <span className="font-mono font-bold">#{preview.orderId.slice(0, 8).toUpperCase()}</span> saved.
              Review the message below, then click <span className="font-bold">Send via WhatsApp</span>.
            </p>
            <pre className="whitespace-pre-wrap rounded-md border border-border bg-muted p-4 text-xs font-mono leading-relaxed max-h-80 overflow-auto">
{preview.message}
            </pre>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button
                onClick={() => window.open(whatsappLink(preview.message), "_blank", "noopener")}
                className="flex-1 h-12 bg-whatsapp text-whatsapp-foreground hover:bg-whatsapp/90 font-bold uppercase tracking-wider"
              >
                <Check className="h-4 w-4 mr-1" /> Send via WhatsApp
              </Button>
              <Button
                variant="outline"
                className="flex-1 h-12 font-bold uppercase tracking-wider"
                onClick={() => navigate({ to: "/orders/$id/summary", params: { id: preview.orderId } })}
              >
                View order summary
              </Button>
            </div>
            <p className="text-xs text-muted-foreground text-center">
              You can also <Link to="/orders/$id" params={{ id: preview.orderId }} className="underline">track this order</Link> anytime.
            </p>
          </div>
        )}
      </div>
      <style>{`.input{width:100%;height:2.5rem;padding:0 .75rem;border-radius:.5rem;background:var(--muted);font-size:.875rem;outline:none;border:1px solid transparent}.input:focus{box-shadow:0 0 0 2px var(--ring)}textarea.input{height:auto;padding:.5rem .75rem}`}</style>
    </SiteLayout>
  );
}

function Stepper({ step }: { step: Step }) {
  const steps: { key: Step; label: string }[] = [
    { key: "cart", label: "Cart" },
    { key: "delivery", label: "Delivery" },
    { key: "confirm", label: "Confirm" },
    { key: "preview", label: "WhatsApp" },
  ];
  const idx = steps.findIndex((s) => s.key === step);
  return (
    <ol className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
      {steps.map((s, i) => (
        <li key={s.key} className="flex items-center gap-2">
          <span className={`grid h-6 w-6 place-items-center rounded-full ${i <= idx ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"}`}>{i + 1}</span>
          <span className={i <= idx ? "text-foreground" : "text-muted-foreground"}>{s.label}</span>
          {i < steps.length - 1 && <span className={`h-px w-6 ${i < idx ? "bg-accent" : "bg-border"}`} />}
        </li>
      ))}
    </ol>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1">{label}</span>
      {children}
    </label>
  );
}
