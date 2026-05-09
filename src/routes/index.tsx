import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SiteLayout } from "@/components/SiteLayout";
import { ProductCard, type ProductCardData } from "@/components/ProductCard";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import heroImg from "@/assets/hero-market.jpg";
import { ArrowRight, Truck, ShieldCheck, Zap } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Gikomba.com — Affordable Finds from Nairobi's Biggest Market" },
      { name: "description", content: "Shop second-hand and wholesale products sourced fresh from Gikomba Market. Order on WhatsApp, delivered across Kenya." },
      { property: "og:title", content: "Gikomba.com — Nairobi's Market, Online" },
      { property: "og:description", content: "Affordable second-hand and wholesale products from Gikomba Market in Nairobi." },
    ],
  }),
  component: HomePage,
});

type Cat = { id: string; name: string; slug: string };

function HomePage() {
  const [featured, setFeatured] = useState<ProductCardData[]>([]);
  const [latest, setLatest] = useState<ProductCardData[]>([]);
  const [cats, setCats] = useState<Cat[]>([]);

  useEffect(() => {
    (async () => {
      const [{ data: f }, { data: l }, { data: c }] = await Promise.all([
        supabase.from("products").select("id,name,price_kes,images,condition,stock").eq("is_active", true).eq("is_featured", true).limit(8),
        supabase.from("products").select("id,name,price_kes,images,condition,stock").eq("is_active", true).order("created_at", { ascending: false }).limit(8),
        supabase.from("categories").select("id,name,slug").order("sort_order"),
      ]);
      setFeatured((f as ProductCardData[]) ?? []);
      setLatest((l as ProductCardData[]) ?? []);
      setCats(c ?? []);
    })();
  }, []);

  return (
    <SiteLayout>
      {/* HERO */}
      <section className="relative overflow-hidden bg-ink text-background">
        <img
          src={heroImg}
          alt="Gikomba Market clothing stalls at golden hour"
          width={1600}
          height={1100}
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/80 to-transparent" />
        <div className="container-page relative py-20 md:py-28 lg:py-36 max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" /> Fresh from Gikomba Market
          </span>
          <h1 className="mt-5 font-display text-5xl sm:text-6xl md:text-7xl lg:text-8xl leading-[0.95] text-balance">
            NAIROBI'S MARKET, <span className="text-accent">DELIVERED.</span>
          </h1>
          <p className="mt-5 text-lg md:text-xl text-background/80 max-w-xl">
            Affordable second-hand & wholesale finds. Browse, order on WhatsApp, get it dropped at your door.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90 h-12 px-6 text-base font-bold uppercase tracking-wider">
              <Link to="/products">Shop now <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="bg-transparent border-background/30 text-background hover:bg-background hover:text-foreground h-12 px-6 text-base font-bold uppercase tracking-wider">
              <Link to="/about">Our story</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* MARQUEE BAR */}
      <div className="bg-accent text-accent-foreground py-3 overflow-hidden marquee-mask">
        <div className="flex gap-10 whitespace-nowrap font-display text-xl tracking-wider animate-[marquee_30s_linear_infinite]">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-10">
              <span>★ FREE DELIVERY OVER KSH 3,000</span>
              <span>★ FRESH BALES WEEKLY</span>
              <span>★ WHOLESALE PRICES</span>
              <span>★ ORDER ON WHATSAPP</span>
            </div>
          ))}
        </div>
      </div>
      <style>{`@keyframes marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }`}</style>

      {/* CATEGORIES */}
      <section className="container-page py-16">
        <div className="flex items-end justify-between mb-8">
          <h2 className="font-display text-4xl md:text-5xl">Shop by category</h2>
          <Link to="/products" className="text-sm font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground hidden sm:inline">All →</Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
          {cats.map((c) => (
            <Link
              key={c.id}
              to="/products"
              search={{ category: c.slug }}
              className="group aspect-square rounded-lg bg-muted hover:bg-foreground hover:text-background transition-colors flex items-center justify-center text-center p-3"
            >
              <span className="font-display text-2xl tracking-wide">{c.name}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* FEATURED */}
      {featured.length > 0 && (
        <section className="container-page pb-16">
          <div className="flex items-end justify-between mb-8">
            <h2 className="font-display text-4xl md:text-5xl">Featured</h2>
            <Link to="/products" className="text-sm font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground">All →</Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {featured.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}

      {/* LATEST */}
      <section className="container-page pb-16">
        <div className="flex items-end justify-between mb-8">
          <h2 className="font-display text-4xl md:text-5xl">Just in</h2>
          <Link to="/products" className="text-sm font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground">All →</Link>
        </div>
        {latest.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {latest.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-border p-12 text-center text-muted-foreground">
            <p className="font-display text-2xl text-foreground">New stock dropping soon</p>
            <p className="mt-2 text-sm">Check back shortly — fresh bales arrive weekly.</p>
          </div>
        )}
      </section>

      {/* PERKS */}
      <section className="bg-muted">
        <div className="container-page py-12 grid gap-6 md:grid-cols-3">
          {[
            { icon: Zap, t: "Fast orders", d: "Order in seconds via WhatsApp." },
            { icon: Truck, t: "Nairobi delivery", d: "Same-day across Nairobi, countrywide on request." },
            { icon: ShieldCheck, t: "Quality checked", d: "Every item hand-picked from Gikomba Market." },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="flex gap-4">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground">
                <Icon className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-display text-2xl">{t}</h3>
                <p className="text-sm text-muted-foreground">{d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </SiteLayout>
  );
}
