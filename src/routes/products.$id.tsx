import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SiteLayout } from "@/components/SiteLayout";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { buildOrderMessage, formatKES, whatsappLink } from "@/lib/format";
import { useCart } from "@/lib/cart";
import { ProductGallery } from "@/components/ProductGallery";
import { toast } from "sonner";
import { ShoppingBag, Plus, Minus, ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/products/$id")({
  component: ProductDetail,
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <SiteLayout>
        <div className="container-page py-20 text-center">
          <h1 className="font-display text-4xl">Something went wrong</h1>
          <p className="text-muted-foreground mt-2">{error.message}</p>
          <Button className="mt-4" onClick={() => { router.invalidate(); reset(); }}>Retry</Button>
        </div>
      </SiteLayout>
    );
  },
  notFoundComponent: () => (
    <SiteLayout>
      <div className="container-page py-20 text-center">
        <h1 className="font-display text-5xl">Product not found</h1>
        <Button asChild className="mt-4"><Link to="/products">Back to shop</Link></Button>
      </div>
    </SiteLayout>
  ),
});

type Product = {
  id: string;
  name: string;
  description: string | null;
  price_kes: number;
  images: string[];
  condition: "new" | "used";
  stock: number;
  category_id: string | null;
};

function ProductDetail() {
  const { id } = Route.useParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const cart = useCart();

  useEffect(() => {
    supabase.from("products").select("*").eq("id", id).eq("is_active", true).maybeSingle()
      .then(({ data }) => {
        setProduct(data as Product | null);
        setLoading(false);
      });
  }, [id]);

  if (loading) return <SiteLayout><div className="container-page py-20 text-center text-muted-foreground">Loading…</div></SiteLayout>;
  if (!product) {
    return (
      <SiteLayout>
        <div className="container-page py-20 text-center">
          <h1 className="font-display text-5xl">Product not found</h1>
          <Button asChild className="mt-4"><Link to="/products">Back to shop</Link></Button>
        </div>
      </SiteLayout>
    );
  }

  const outOfStock = product.stock <= 0;

  const addToCart = () => {
    if (outOfStock) return;
    const safeQty = Math.min(qty, product.stock);
    cart.add({ id: product.id, name: product.name, price: Number(product.price_kes), image: product.images[0] ?? null }, safeQty);
    toast.success(`${product.name} added to cart`);
  };

  const orderViaWA = () => {
    if (outOfStock) return;
    const msg = buildOrderMessage({
      orderId: product.id,
      items: [{ name: product.name, quantity: qty, price: Number(product.price_kes) }],
      total: Number(product.price_kes) * qty,
      customerName: "(to be confirmed)",
      customerPhone: "(to be confirmed)",
    });
    window.open(whatsappLink(msg), "_blank");
  };

  return (
    <SiteLayout>
      <div className="container-page py-6 md:py-10">
        <Link to="/products" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6">
          <ArrowLeft className="h-4 w-4" /> Back to shop
        </Link>

        <div className="grid md:grid-cols-2 gap-8 lg:gap-12">
          {/* Gallery */}
          <ProductGallery images={product.images} alt={product.name} />

          {/* Info */}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-block rounded-sm bg-muted px-2 py-1 text-[10px] font-bold uppercase tracking-wider">
                {product.condition}
              </span>
              {outOfStock && (
                <span className="inline-block rounded-sm bg-destructive text-destructive-foreground px-2 py-1 text-[10px] font-bold uppercase tracking-wider">
                  Out of stock
                </span>
              )}
            </div>
            <h1 className="mt-3 font-display text-4xl md:text-5xl leading-tight">{product.name}</h1>
            <p className="mt-3 font-display text-4xl text-accent">{formatKES(product.price_kes)}</p>

            {product.description && (
              <p className="mt-6 text-base text-muted-foreground whitespace-pre-line">{product.description}</p>
            )}

            <div className="mt-6 flex items-center gap-3">
              <span className="text-sm font-semibold uppercase tracking-wider">Qty</span>
              <div className="flex items-center border border-border rounded-md">
                <button onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={outOfStock} className="p-2.5 hover:bg-muted disabled:opacity-50"><Minus className="h-4 w-4" /></button>
                <span className="w-10 text-center font-bold">{qty}</span>
                <button onClick={() => setQty((q) => Math.min(product.stock || 1, q + 1))} disabled={outOfStock || qty >= product.stock} className="p-2.5 hover:bg-muted disabled:opacity-50"><Plus className="h-4 w-4" /></button>
              </div>
              {!outOfStock && product.stock < 10 && (
                <span className="text-xs text-accent font-semibold">Only {product.stock} left</span>
              )}
            </div>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Button onClick={addToCart} disabled={outOfStock} size="lg" className="h-12 font-bold uppercase tracking-wider disabled:opacity-50">
                <ShoppingBag className="h-4 w-4 mr-2" /> {outOfStock ? "Out of stock" : "Add to cart"}
              </Button>
              <Button onClick={orderViaWA} disabled={outOfStock} size="lg" className="h-12 font-bold uppercase tracking-wider bg-whatsapp text-whatsapp-foreground hover:bg-whatsapp/90 disabled:opacity-50">
                Order on WhatsApp
              </Button>
            </div>

            <p className="mt-4 text-xs text-muted-foreground">
              Delivery across Nairobi & Kenya. Pay on delivery available.
            </p>
          </div>
        </div>
      </div>
    </SiteLayout>
  );
}
