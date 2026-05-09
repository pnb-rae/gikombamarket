import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { SiteLayout } from "@/components/SiteLayout";
import { ProductCard, type ProductCardData } from "@/components/ProductCard";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type Search = {
  q?: string;
  category?: string;
  condition?: "new" | "used";
  min?: number;
  max?: number;
};

export const Route = createFileRoute("/products")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    q: typeof search.q === "string" ? search.q : undefined,
    category: typeof search.category === "string" ? search.category : undefined,
    condition: search.condition === "new" || search.condition === "used" ? search.condition : undefined,
    min: typeof search.min === "number" ? search.min : undefined,
    max: typeof search.max === "number" ? search.max : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Shop all products — Gikomba.com" },
      { name: "description", content: "Browse second-hand clothes, shoes, bags, and accessories from Gikomba Market." },
    ],
  }),
  component: ProductsPage,
});

type Cat = { id: string; name: string; slug: string };

function ProductsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [products, setProducts] = useState<(ProductCardData & { category_id: string | null })[]>([]);
  const [cats, setCats] = useState<Cat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from("categories").select("id,name,slug").order("sort_order").then(({ data }) => setCats(data ?? []));
  }, []);

  const catId = useMemo(() => cats.find((c) => c.slug === search.category)?.id, [cats, search.category]);

  useEffect(() => {
    setLoading(true);
    let q = supabase.from("products").select("id,name,price_kes,images,condition,stock,category_id").eq("is_active", true);
    if (catId) q = q.eq("category_id", catId);
    if (search.condition) q = q.eq("condition", search.condition);
    if (search.min) q = q.gte("price_kes", search.min);
    if (search.max) q = q.lte("price_kes", search.max);
    if (search.q) q = q.ilike("name", `%${search.q}%`);
    q.order("created_at", { ascending: false }).limit(60).then(({ data }) => {
      setProducts((data as never) ?? []);
      setLoading(false);
    });
  }, [catId, search.category, search.condition, search.min, search.max, search.q]);

  const update = (next: Partial<Search>) => navigate({ search: (prev: Search) => ({ ...prev, ...next }) });

  return (
    <SiteLayout>
      <div className="container-page py-8 md:py-12">
        <div className="mb-6">
          <h1 className="font-display text-4xl md:text-5xl">
            {search.q ? `Results for "${search.q}"` : "Shop all"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {loading ? "Loading…" : `${products.length} product${products.length === 1 ? "" : "s"}`}
          </p>
        </div>

        <div className="grid lg:grid-cols-[240px_1fr] gap-8">
          {/* FILTERS */}
          <aside className="space-y-6">
            <div>
              <h3 className="font-display text-xl mb-3">Category</h3>
              <div className="flex flex-wrap gap-2 lg:flex-col">
                <FilterChip active={!search.category} onClick={() => update({ category: undefined })}>All</FilterChip>
                {cats.map((c) => (
                  <FilterChip key={c.id} active={search.category === c.slug} onClick={() => update({ category: c.slug })}>
                    {c.name}
                  </FilterChip>
                ))}
              </div>
            </div>
            <div>
              <h3 className="font-display text-xl mb-3">Condition</h3>
              <div className="flex flex-wrap gap-2 lg:flex-col">
                <FilterChip active={!search.condition} onClick={() => update({ condition: undefined })}>Any</FilterChip>
                <FilterChip active={search.condition === "new"} onClick={() => update({ condition: "new" })}>New</FilterChip>
                <FilterChip active={search.condition === "used"} onClick={() => update({ condition: "used" })}>Used</FilterChip>
              </div>
            </div>
            <div>
              <h3 className="font-display text-xl mb-3">Price (KSh)</h3>
              <div className="flex gap-2">
                <input
                  type="number" placeholder="Min" defaultValue={search.min ?? ""}
                  onBlur={(e) => update({ min: e.target.value ? Number(e.target.value) : undefined })}
                  className="w-full h-10 px-3 rounded-md bg-muted text-sm outline-none focus:ring-2 focus:ring-ring"
                />
                <input
                  type="number" placeholder="Max" defaultValue={search.max ?? ""}
                  onBlur={(e) => update({ max: e.target.value ? Number(e.target.value) : undefined })}
                  className="w-full h-10 px-3 rounded-md bg-muted text-sm outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            </div>
            {(search.q || search.category || search.condition || search.min || search.max) && (
              <Button variant="outline" className="w-full" onClick={() => navigate({ search: {} })}>
                Clear filters
              </Button>
            )}
          </aside>

          {/* GRID */}
          <div>
            {!loading && products.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-12 text-center">
                <p className="font-display text-3xl">No products found</p>
                <p className="mt-2 text-sm text-muted-foreground">Try adjusting your filters.</p>
                <Button asChild className="mt-4"><Link to="/products">Reset</Link></Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                {products.map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
            )}
          </div>
        </div>
      </div>
    </SiteLayout>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-md text-sm font-semibold border transition-colors text-left ${
        active ? "bg-foreground text-background border-foreground" : "bg-background border-border hover:border-foreground/40"
      }`}
    >
      {children}
    </button>
  );
}
