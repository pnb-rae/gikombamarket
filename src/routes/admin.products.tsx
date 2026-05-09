import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { formatKES } from "@/lib/format";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, X, Upload, Star } from "lucide-react";

export const Route = createFileRoute("/admin/products")({
  component: ProductsAdmin,
});

type Category = { id: string; name: string };
type Product = {
  id: string;
  name: string;
  description: string | null;
  price_kes: number;
  category_id: string | null;
  condition: "new" | "used";
  images: string[];
  stock: number;
  is_featured: boolean;
  is_active: boolean;
};

function emptyForm(): Omit<Product, "id"> {
  return { name: "", description: "", price_kes: 0, category_id: null, condition: "used", images: [], stock: 1, is_featured: false, is_active: true };
}

function ProductsAdmin() {
  const [items, setItems] = useState<Product[]>([]);
  const [cats, setCats] = useState<Category[]>([]);
  const [editing, setEditing] = useState<(Omit<Product, "id"> & { id?: string }) | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [{ data: p }, { data: c }] = await Promise.all([
      supabase.from("products").select("*").order("created_at", { ascending: false }),
      supabase.from("categories").select("id,name").order("sort_order"),
    ]);
    setItems((p as Product[]) ?? []);
    setCats(c ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!editing) return;
    if (!editing.name.trim() || editing.price_kes <= 0) {
      toast.error("Name and price required");
      return;
    }
    const payload = { ...editing, name: editing.name.trim(), description: editing.description?.trim() || null };
    let err;
    if (editing.id) {
      const { id, ...rest } = payload;
      ({ error: err } = await supabase.from("products").update(rest).eq("id", id as string));
    } else {
      const { id: _id, ...rest } = payload;
      ({ error: err } = await supabase.from("products").insert(rest));
    }
    if (err) return toast.error(err.message);
    toast.success("Saved");
    setEditing(null);
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this product?")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Deleted");
    load();
  };

  const uploadImages = async (files: FileList) => {
    if (!editing) return;
    const urls: string[] = [];
    for (const file of Array.from(files)) {
      const ext = file.name.split(".").pop();
      const path = `${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("product-images").upload(path, file);
      if (error) { toast.error(error.message); continue; }
      const { data } = supabase.storage.from("product-images").getPublicUrl(path);
      urls.push(data.publicUrl);
    }
    setEditing({ ...editing, images: [...editing.images, ...urls] });
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-4xl md:text-5xl">Products</h1>
          <p className="text-muted-foreground text-sm">{items.length} total</p>
        </div>
        <Button onClick={() => setEditing(emptyForm())} className="bg-accent text-accent-foreground hover:bg-accent/90 font-bold uppercase tracking-wider">
          <Plus className="h-4 w-4 mr-1" /> Add product
        </Button>
      </div>

      {loading ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-12 text-center">
          <p className="font-display text-2xl">No products yet</p>
          <p className="text-sm text-muted-foreground mt-1">Add your first product to get started.</p>
        </div>
      ) : (
        <div className="grid gap-2">
          {items.map((p) => (
            <div key={p.id} className="flex items-center gap-3 p-3 rounded-lg bg-card border border-border">
              <div className="h-14 w-14 rounded-md bg-muted overflow-hidden shrink-0">
                {p.images[0] && <img src={p.images[0]} alt={p.name} className="h-full w-full object-cover" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold truncate">{p.name}</h3>
                  {p.is_featured && <Star className="h-3.5 w-3.5 text-accent fill-accent" />}
                  {!p.is_active && <span className="text-[10px] uppercase font-bold text-muted-foreground">hidden</span>}
                </div>
                <p className="text-sm text-muted-foreground">{formatKES(p.price_kes)} • {p.condition} • stock {p.stock}</p>
              </div>
              <Button size="icon" variant="ghost" onClick={() => setEditing(p)}><Pencil className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" onClick={() => remove(p.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-end md:place-items-center p-0 md:p-4 overflow-auto" onClick={() => setEditing(null)}>
          <div className="bg-background w-full md:max-w-2xl md:rounded-lg max-h-[95vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-background border-b border-border p-4 flex items-center justify-between">
              <h2 className="font-display text-2xl">{editing.id ? "Edit product" : "New product"}</h2>
              <button onClick={() => setEditing(null)}><X className="h-5 w-5" /></button>
            </div>
            <div className="p-4 space-y-4">
              <Field label="Name *">
                <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="input" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Price (KSh) *">
                  <input type="number" value={editing.price_kes} onChange={(e) => setEditing({ ...editing, price_kes: Number(e.target.value) })} className="input" />
                </Field>
                <Field label="Stock">
                  <input type="number" value={editing.stock} onChange={(e) => setEditing({ ...editing, stock: Number(e.target.value) })} className="input" />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Category">
                  <select value={editing.category_id ?? ""} onChange={(e) => setEditing({ ...editing, category_id: e.target.value || null })} className="input">
                    <option value="">— None —</option>
                    {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </Field>
                <Field label="Condition">
                  <select value={editing.condition} onChange={(e) => setEditing({ ...editing, condition: e.target.value as "new" | "used" })} className="input">
                    <option value="used">Used</option>
                    <option value="new">New</option>
                  </select>
                </Field>
              </div>
              <Field label="Description">
                <textarea value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} rows={4} className="input resize-none" />
              </Field>

              <Field label="Images">
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {editing.images.map((src, i) => (
                    <div key={i} className="relative aspect-square rounded-md overflow-hidden bg-muted group">
                      <img src={src} alt="" className="h-full w-full object-cover" />
                      <button
                        onClick={() => setEditing({ ...editing, images: editing.images.filter((_, j) => j !== i) })}
                        className="absolute top-1 right-1 h-6 w-6 grid place-items-center rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  <label className="aspect-square rounded-md border-2 border-dashed border-border grid place-items-center cursor-pointer hover:border-accent">
                    <Upload className="h-5 w-5 text-muted-foreground" />
                    <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => e.target.files && uploadImages(e.target.files)} />
                  </label>
                </div>
              </Field>

              <div className="flex gap-4">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={editing.is_featured} onChange={(e) => setEditing({ ...editing, is_featured: e.target.checked })} />
                  Featured
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={editing.is_active} onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })} />
                  Active (visible)
                </label>
              </div>
            </div>
            <div className="sticky bottom-0 bg-background border-t border-border p-4 flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setEditing(null)}>Cancel</Button>
              <Button className="flex-1 bg-accent text-accent-foreground hover:bg-accent/90 font-bold uppercase" onClick={save}>Save</Button>
            </div>
          </div>
        </div>
      )}
      <style>{`.input{width:100%;height:2.5rem;padding:0 .75rem;border-radius:.5rem;background:var(--muted);font-size:.875rem;outline:none;border:1px solid transparent}.input:focus{box-shadow:0 0 0 2px var(--ring)}textarea.input,select.input{height:auto;min-height:2.5rem;padding:.5rem .75rem}`}</style>
    </div>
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
