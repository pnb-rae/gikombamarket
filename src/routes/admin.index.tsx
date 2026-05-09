import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { formatKES } from "@/lib/format";
import { Package, ShoppingCart, Clock, CheckCircle2 } from "lucide-react";

export const Route = createFileRoute("/admin/")({
  component: Dashboard,
});

function Dashboard() {
  const [stats, setStats] = useState({ products: 0, orders: 0, pending: 0, revenue: 0 });

  useEffect(() => {
    (async () => {
      const [{ count: products }, { count: orders }, { count: pending }, { data: completed }] = await Promise.all([
        supabase.from("products").select("*", { count: "exact", head: true }),
        supabase.from("orders").select("*", { count: "exact", head: true }),
        supabase.from("orders").select("*", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("orders").select("total_kes").eq("status", "completed"),
      ]);
      const revenue = (completed ?? []).reduce((s, o) => s + Number(o.total_kes ?? 0), 0);
      setStats({ products: products ?? 0, orders: orders ?? 0, pending: pending ?? 0, revenue });
    })();
  }, []);

  const cards = [
    { label: "Total products", value: stats.products.toString(), icon: Package, link: "/admin/products" },
    { label: "Total orders", value: stats.orders.toString(), icon: ShoppingCart, link: "/admin/orders" },
    { label: "Pending orders", value: stats.pending.toString(), icon: Clock, link: "/admin/orders" },
    { label: "Revenue (completed)", value: formatKES(stats.revenue), icon: CheckCircle2, link: "/admin/orders" },
  ];

  return (
    <div>
      <h1 className="font-display text-4xl md:text-5xl mb-2">Dashboard</h1>
      <p className="text-muted-foreground mb-8">Snapshot of your shop today.</p>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(({ label, value, icon: Icon, link }) => (
          <Link key={label} to={link} className="block p-5 rounded-lg bg-card border border-border hover:border-accent transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
              <Icon className="h-5 w-5 text-accent" />
            </div>
            <p className="font-display text-4xl mt-3">{value}</p>
          </Link>
        ))}
      </div>

      <div className="mt-10 grid md:grid-cols-2 gap-4">
        <Link to="/admin/products" className="p-6 rounded-lg bg-foreground text-background hover:bg-accent transition-colors group">
          <Package className="h-6 w-6 mb-3" />
          <h3 className="font-display text-2xl">Manage products →</h3>
          <p className="text-sm opacity-70 mt-1">Add, edit, or remove items from your catalog.</p>
        </Link>
        <Link to="/admin/orders" className="p-6 rounded-lg bg-foreground text-background hover:bg-accent transition-colors group">
          <ShoppingCart className="h-6 w-6 mb-3" />
          <h3 className="font-display text-2xl">View orders →</h3>
          <p className="text-sm opacity-70 mt-1">Process incoming orders and update statuses.</p>
        </Link>
      </div>
    </div>
  );
}
