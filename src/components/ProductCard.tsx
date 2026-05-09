import { Link } from "@tanstack/react-router";
import { formatKES } from "@/lib/format";

export type ProductCardData = {
  id: string;
  name: string;
  price_kes: number;
  images: string[];
  condition: "new" | "used";
  stock?: number;
};

export function ProductCard({ product }: { product: ProductCardData }) {
  const img = product.images?.[0];
  const outOfStock = typeof product.stock === "number" && product.stock <= 0;
  return (
    <Link
      to="/products/$id"
      params={{ id: product.id }}
      className="group block rounded-lg overflow-hidden bg-card border border-border hover:border-foreground/20 hover:shadow-md transition-all"
    >
      <div className="relative aspect-square bg-muted overflow-hidden">
        {img ? (
          <img
            src={img}
            alt={product.name}
            loading="lazy"
            className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${outOfStock ? "grayscale opacity-70" : ""}`}
          />
        ) : (
          <div className="h-full w-full grid place-items-center text-muted-foreground text-xs">
            No image
          </div>
        )}
        <span className="absolute top-2 left-2 rounded-sm bg-background/90 backdrop-blur px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
          {product.condition}
        </span>
        {outOfStock && (
          <span className="absolute top-2 right-2 rounded-sm bg-destructive text-destructive-foreground px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            Out of stock
          </span>
        )}
      </div>
      <div className="p-3">
        <h3 className="text-sm font-semibold line-clamp-2 min-h-10">{product.name}</h3>
        <div className="mt-1.5 flex items-baseline justify-between">
          <span className="font-display text-xl text-accent">{formatKES(product.price_kes)}</span>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground group-hover:text-foreground">
            View →
          </span>
        </div>
      </div>
    </Link>
  );
}
