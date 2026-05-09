import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { formatKES } from "@/lib/format";
import { toast } from "sonner";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";

export const Route = createFileRoute("/admin/orders")({
  component: OrdersAdmin,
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
  cancelled_at: string | null;
};
type Item = { id: string; product_name: string; unit_price_kes: number; quantity: number };

const STATUSES: Status[] = ["pending", "processing", "completed", "cancelled"];
const STATUS_COLOR: Record<Status, string> = {
  pending: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400",
  processing: "bg-blue-500/15 text-blue-700 dark:text-blue-400",
  completed: "bg-accent/20 text-accent",
  cancelled: "bg-destructive/15 text-destructive",
};

function OrdersAdmin() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [items, setItems] = useState<Record<string, Item[]>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<Status | "all">("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(false);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const load = async () => {
    setLoading(true);
    let q = supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(500);
    if (filter !== "all") q = q.eq("status", filter);
    if (dateFrom) q = q.gte("created_at", new Date(dateFrom).toISOString());
    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      q = q.lte("created_at", end.toISOString());
    }
    if (search) {
      // Match name (case-insensitive) OR phone (digits substring)
      const escaped = search.replace(/[%_]/g, "\\$&");
      q = q.or(`customer_name.ilike.%${escaped}%,customer_phone.ilike.%${escaped}%`);
    }
    const { data, error } = await q;
    if (error) toast.error(error.message);
    setOrders((data as Order[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [filter, search, dateFrom, dateTo]);

  const toggle = async (id: string) => {
    if (open === id) { setOpen(null); return; }
    setOpen(id);
    if (!items[id]) {
      const { data } = await supabase.from("order_items").select("id,product_name,unit_price_kes,quantity").eq("order_id", id);
      setItems((m) => ({ ...m, [id]: (data as Item[]) ?? [] }));
    }
  };

  const updateStatus = async (id: string, status: Status) => {
    const { error } = await supabase.from("orders").update({ status }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(`Marked as ${status}`);
    load();
  };

  const cancelOrder = async (id: string) => {
    if (!confirm("Cancel this order? Stock will be restored.")) return;
    const { error } = await supabase.rpc("cancel_order", { p_order_id: id });
    if (error) return toast.error(error.message);
    toast.success("Order cancelled and stock restored");
    load();
  };

  const clearFilters = () => {
    setFilter("all");
    setSearchInput("");
    setSearch("");
    setDateFrom("");
    setDateTo("");
  };

  const hasFilters = useMemo(
    () => filter !== "all" || !!search || !!dateFrom || !!dateTo,
    [filter, search, dateFrom, dateTo]
  );

  return (
    <div>
      <h1 className="font-display text-4xl md:text-5xl mb-2">Orders</h1>
      <p className="text-muted-foreground text-sm mb-6">
        {loading ? "Loading…" : `${orders.length} ${filter === "all" ? "result" : filter}${orders.length === 1 ? "" : "s"}`}
      </p>

      {/* Filters */}
      <div className="rounded-lg border border-border bg-card p-4 mb-4 space-y-3">
        <div className="grid gap-3 md:grid-cols-[1fr_auto_auto_auto]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name or phone…"
              className="w-full h-10 pl-9 pr-9 rounded-md bg-muted text-sm outline-none focus:ring-2 focus:ring-ring"
            />
            {searchInput && (
              <button onClick={() => setSearchInput("")} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground" aria-label="Clear search">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">From</label>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-10 px-2 rounded-md bg-muted text-sm outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">To</label>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-10 px-2 rounded-md bg-muted text-sm outline-none focus:ring-2 focus:ring-ring" />
          </div>
          {hasFilters && (
            <button onClick={clearFilters} className="self-end h-10 px-3 rounded-md text-xs font-bold uppercase tracking-wider border border-border hover:border-foreground">
              Clear
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <Chip active={filter === "all"} onClick={() => setFilter("all")}>All</Chip>
          {STATUSES.map((s) => (
            <Chip key={s} active={filter === s} onClick={() => setFilter(s)}>{s}</Chip>
          ))}
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-12 text-center">
          <p className="font-display text-2xl">No orders match</p>
          {hasFilters && <p className="text-sm text-muted-foreground mt-1">Try clearing some filters.</p>}
        </div>
      ) : (
        <div className="space-y-2">
          {orders.map((o) => (
            <div key={o.id} className="rounded-lg bg-card border border-border overflow-hidden">
              <button onClick={() => toggle(o.id)} className="w-full p-4 flex items-center gap-3 text-left hover:bg-muted/40">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{o.customer_name}</span>
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${STATUS_COLOR[o.status]}`}>{o.status}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {o.customer_phone} • {new Date(o.created_at).toLocaleString("en-KE")}
                  </p>
                </div>
                <div className="text-right">
                  <div className="font-display text-xl text-accent">{formatKES(o.total_kes)}</div>
                </div>
                {open === o.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {open === o.id && (
                <div className="border-t border-border p-4 bg-muted/20 space-y-3">
                  {o.delivery_location && <p className="text-sm"><span className="font-bold">Location:</span> {o.delivery_location}</p>}
                  {o.notes && <p className="text-sm"><span className="font-bold">Notes:</span> {o.notes}</p>}
                  {o.cancelled_at && <p className="text-xs text-destructive">Cancelled {new Date(o.cancelled_at).toLocaleString("en-KE")}</p>}

                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Items</h4>
                    <div className="space-y-1">
                      {(items[o.id] ?? []).map((it) => (
                        <div key={it.id} className="flex justify-between text-sm">
                          <span>{it.product_name} × {it.quantity}</span>
                          <span className="font-semibold">{formatKES(it.unit_price_kes * it.quantity)}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground self-center mr-1">Set status:</span>
                    {STATUSES.filter((s) => s !== "cancelled").map((s) => (
                      <button
                        key={s}
                        onClick={() => updateStatus(o.id, s)}
                        disabled={s === o.status}
                        className={`px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider border ${
                          s === o.status ? "bg-foreground text-background border-foreground cursor-default" : "border-border hover:border-foreground"
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                    {o.status === "pending" && (
                      <button
                        onClick={() => cancelOrder(o.id)}
                        className="px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider border border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
                      >
                        Cancel order
                      </button>
                    )}
                    <a
                      href={`https://wa.me/${o.customer_phone.replace(/\D/g, "")}`}
                      target="_blank" rel="noreferrer"
                      className="ml-auto px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-whatsapp text-whatsapp-foreground"
                    >
                      WhatsApp customer
                    </a>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider border capitalize ${
        active ? "bg-foreground text-background border-foreground" : "bg-background border-border hover:border-foreground/40"
      }`}
    >
      {children}
    </button>
  );
}
