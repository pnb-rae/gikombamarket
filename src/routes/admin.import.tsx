import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Upload, Download, FileSpreadsheet, CheckCircle2, AlertCircle, SkipForward } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/import")({
  component: ImportPage,
});

const TEMPLATE_HEADERS = ["sku", "name", "description", "price", "stock", "category", "images", "status"];
const TEMPLATE_ROWS = [
  ["GK-001", "Vintage Denim Jacket", "Light wash, size M", "1200", "5", "Clothes", "https://example.com/a.jpg|https://example.com/b.jpg", "active"],
  ["GK-002", "Leather Sneakers", "Used, size 42", "1800", "3", "Shoes", "https://example.com/c.jpg", "active"],
];

type RowResult =
  | { row: number; status: "ok"; sku?: string; name: string }
  | { row: number; status: "skipped"; reason: string; sku?: string }
  | { row: number; status: "error"; reason: string; sku?: string };

function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') { inQuotes = false; }
      else { cur += ch; }
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ",") { row.push(cur); cur = ""; }
      else if (ch === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; }
      else if (ch === "\r") { /* skip */ }
      else cur += ch;
    }
  }
  if (cur.length || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim().length));
}

function downloadTemplate() {
  const csv = [TEMPLATE_HEADERS.join(","), ...TEMPLATE_ROWS.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "gikomba-products-template.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function ImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<RowResult[] | null>(null);

  const runImport = async () => {
    if (!file) return;
    setBusy(true);
    setResults(null);
    try {
      const text = await file.text();
      const rows = parseCSV(text);
      if (rows.length < 2) { toast.error("CSV is empty"); setBusy(false); return; }
      const header = rows[0].map((h) => h.trim().toLowerCase());
      const required = ["name", "price"];
      for (const r of required) {
        if (!header.includes(r)) { toast.error(`Missing required column: ${r}`); setBusy(false); return; }
      }
      const idx = (k: string) => header.indexOf(k);

      // Load categories once
      const { data: cats } = await supabase.from("categories").select("id,name,slug");
      const catByName = new Map<string, { id: string; name: string; slug: string }>();
      for (const c of cats ?? []) catByName.set(c.name.trim().toLowerCase(), c);

      const out: RowResult[] = [];
      const seenSku = new Set<string>();

      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        const get = (k: string) => (idx(k) >= 0 ? (r[idx(k)] ?? "").trim() : "");
        const name = get("name");
        const priceStr = get("price");
        const sku = get("sku") || undefined;
        const stock = Number(get("stock") || "1");
        const status = (get("status") || "active").toLowerCase();
        const description = get("description") || null;
        const imagesRaw = get("images");
        const categoryName = get("category");

        if (!name) { out.push({ row: i + 1, status: "error", reason: "Missing name", sku }); continue; }
        const price = Number(priceStr);
        if (!Number.isFinite(price) || price <= 0) { out.push({ row: i + 1, status: "error", reason: "Invalid price", sku }); continue; }
        if (!Number.isFinite(stock) || stock < 0) { out.push({ row: i + 1, status: "error", reason: "Invalid stock", sku }); continue; }
        if (!["active", "draft", "out_of_stock"].includes(status)) { out.push({ row: i + 1, status: "error", reason: "Invalid status", sku }); continue; }

        if (sku) {
          if (seenSku.has(sku)) { out.push({ row: i + 1, status: "skipped", reason: "Duplicate SKU in file", sku }); continue; }
          seenSku.add(sku);
          const { data: existing } = await supabase.from("products").select("id").eq("sku", sku).maybeSingle();
          if (existing) { out.push({ row: i + 1, status: "skipped", reason: "SKU already exists", sku }); continue; }
        }

        // Resolve / create category
        let category_id: string | null = null;
        if (categoryName) {
          const key = categoryName.toLowerCase();
          const found = catByName.get(key);
          if (found) category_id = found.id;
          else {
            const slug = categoryName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
            const { data: created, error: cErr } = await supabase
              .from("categories").insert({ name: categoryName, slug }).select("id,name,slug").single();
            if (cErr) { out.push({ row: i + 1, status: "error", reason: `Category: ${cErr.message}`, sku }); continue; }
            category_id = created.id;
            catByName.set(key, created);
          }
        }

        const images = imagesRaw
          ? imagesRaw.split(/[|,;\s]+/).map((u) => u.trim()).filter((u) => /^https?:\/\//i.test(u))
          : [];

        const is_active = status !== "draft";
        const effectiveStock = status === "out_of_stock" ? 0 : stock;

        const { error: insErr } = await supabase.from("products").insert({
          name, description, price_kes: price, stock: effectiveStock,
          category_id, images, sku: sku ?? null, status, is_active,
          condition: "used",
        });
        if (insErr) { out.push({ row: i + 1, status: "error", reason: insErr.message, sku }); continue; }
        out.push({ row: i + 1, status: "ok", sku, name });
      }

      setResults(out);
      const ok = out.filter((r) => r.status === "ok").length;
      const sk = out.filter((r) => r.status === "skipped").length;
      const er = out.filter((r) => r.status === "error").length;
      toast.success(`Imported ${ok}, skipped ${sk}, failed ${er}`);
    } catch (e) {
      console.error(e);
      toast.error(e instanceof Error ? e.message : "Import failed");
    } finally {
      setBusy(false);
    }
  };

  const total = results?.length ?? 0;
  const okCount = results?.filter((r) => r.status === "ok").length ?? 0;
  const skipCount = results?.filter((r) => r.status === "skipped").length ?? 0;
  const errCount = results?.filter((r) => r.status === "error").length ?? 0;

  return (
    <div>
      <h1 className="font-display text-4xl md:text-5xl mb-2">Bulk import</h1>
      <p className="text-muted-foreground mb-6">Upload a CSV to add many products at once.</p>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="font-display text-2xl mb-2">1. Get the template</h2>
          <p className="text-sm text-muted-foreground mb-4">
            Columns: <code className="text-xs bg-muted px-1 rounded">{TEMPLATE_HEADERS.join(", ")}</code>.
            Separate multiple image URLs with <code className="text-xs bg-muted px-1 rounded">|</code>.
          </p>
          <Button onClick={downloadTemplate} variant="outline">
            <Download className="h-4 w-4 mr-2" /> Download CSV template
          </Button>
        </div>
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="font-display text-2xl mb-2">2. Upload your file</h2>
          <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-border rounded-md p-6 cursor-pointer hover:border-accent">
            <FileSpreadsheet className="h-8 w-8 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">{file?.name ?? "Choose a .csv file"}</span>
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResults(null); }} />
          </label>
          <Button onClick={runImport} disabled={!file || busy} className="mt-4 w-full bg-accent text-accent-foreground hover:bg-accent/90 font-bold uppercase tracking-wider">
            <Upload className="h-4 w-4 mr-2" /> {busy ? "Importing…" : "Run import"}
          </Button>
        </div>
      </div>

      {results && (
        <div className="mt-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            <Stat label="Total rows" value={total} />
            <Stat label="Imported" value={okCount} tone="ok" />
            <Stat label="Skipped" value={skipCount} tone="warn" />
            <Stat label="Failed" value={errCount} tone="err" />
          </div>
          <div className="rounded-lg border border-border bg-card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted text-xs uppercase">
                <tr><th className="text-left p-2 w-16">Row</th><th className="text-left p-2 w-24">Status</th><th className="text-left p-2 w-32">SKU</th><th className="text-left p-2">Detail</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {results.map((r) => (
                  <tr key={r.row} className={r.status === "error" ? "bg-destructive/5" : r.status === "skipped" ? "bg-muted/30" : ""}>
                    <td className="p-2 font-mono">{r.row}</td>
                    <td className="p-2">
                      {r.status === "ok" && <span className="inline-flex items-center gap-1 text-xs font-bold uppercase text-accent"><CheckCircle2 className="h-3 w-3" /> OK</span>}
                      {r.status === "skipped" && <span className="inline-flex items-center gap-1 text-xs font-bold uppercase text-muted-foreground"><SkipForward className="h-3 w-3" /> SKIP</span>}
                      {r.status === "error" && <span className="inline-flex items-center gap-1 text-xs font-bold uppercase text-destructive"><AlertCircle className="h-3 w-3" /> ERROR</span>}
                    </td>
                    <td className="p-2 font-mono text-xs">{r.sku ?? "—"}</td>
                    <td className="p-2 text-muted-foreground">{r.status === "ok" ? r.name : r.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "ok" | "warn" | "err" }) {
  const color = tone === "ok" ? "text-accent" : tone === "err" ? "text-destructive" : tone === "warn" ? "text-muted-foreground" : "text-foreground";
  return (
    <div className="rounded-lg bg-card border border-border p-4">
      <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`font-display text-3xl mt-1 ${color}`}>{value}</p>
    </div>
  );
}
