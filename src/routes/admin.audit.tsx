import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Search } from "lucide-react";

export const Route = createFileRoute("/admin/audit")({
  component: AuditPage,
});

type AuditRow = {
  id: string;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  previous_value: unknown;
  new_value: unknown;
  note: string | null;
  created_at: string;
};

const ACTIONS = ["", "stock_decrement", "stock_restore", "order_created", "order_cancelled", "order_status_changed", "bulk_import"];

function AuditPage() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const load = async () => {
    setLoading(true);
    setError(null);
    let query = supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(500);
    if (action) query = query.eq("action", action);
    if (from) query = query.gte("created_at", new Date(from).toISOString());
    if (to) {
      const d = new Date(to); d.setDate(d.getDate() + 1);
      query = query.lt("created_at", d.toISOString());
    }
    const { data, error } = await query;
    if (error) { setError(error.message); setRows([]); }
    else setRows((data as AuditRow[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [action, from, to]);

  const filtered = useMemo(() => {
    if (!q.trim()) return rows;
    const needle = q.trim().toLowerCase();
    return rows.filter((r) =>
      [r.actor_email, r.entity_id, r.entity_type, r.action, r.note].some((v) => (v ?? "").toString().toLowerCase().includes(needle))
    );
  }, [rows, q]);

  return (
    <div>
      <h1 className="font-display text-4xl md:text-5xl mb-2">Audit log</h1>
      <p className="text-muted-foreground mb-6">Track stock changes, order events, and admin actions.</p>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search product, order, admin…" className="w-full h-10 pl-9 pr-3 rounded-md bg-muted text-sm outline-none focus:ring-2 focus:ring-ring" />
        </div>
        <select value={action} onChange={(e) => setAction(e.target.value)} className="h-10 px-3 rounded-md bg-muted text-sm">
          {ACTIONS.map((a) => <option key={a} value={a}>{a || "All actions"}</option>)}
        </select>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-10 px-3 rounded-md bg-muted text-sm" />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-10 px-3 rounded-md bg-muted text-sm" />
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-muted-foreground">Loading…</div>
        ) : error ? (
          <div className="p-8 text-center text-destructive">{error}</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-display text-2xl">No log entries</p>
            <p className="text-sm text-muted-foreground mt-1">Try widening filters or wait for activity.</p>
            <Button variant="outline" className="mt-4" onClick={load}>Refresh</Button>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted text-xs uppercase">
              <tr>
                <th className="text-left p-2 w-44">When</th>
                <th className="text-left p-2 w-44">Action</th>
                <th className="text-left p-2 w-44">Entity</th>
                <th className="text-left p-2 w-44">Admin</th>
                <th className="text-left p-2">Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td className="p-2 whitespace-nowrap text-muted-foreground">{new Date(r.created_at).toLocaleString("en-KE")}</td>
                  <td className="p-2 font-mono text-xs">{r.action}</td>
                  <td className="p-2 font-mono text-xs">{r.entity_type}/{r.entity_id?.slice(0, 8) ?? "—"}</td>
                  <td className="p-2 text-xs">{r.actor_email ?? "system"}</td>
                  <td className="p-2 text-xs">
                    {r.previous_value != null && <span className="text-muted-foreground">from <code className="bg-muted px-1 rounded">{String(JSON.stringify(r.previous_value))}</code> </span>}
                    {r.new_value != null && <span>to <code className="bg-muted px-1 rounded">{String(JSON.stringify(r.new_value))}</code></span>}
                    {r.note && <p className="text-muted-foreground mt-1 italic">{r.note}</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
