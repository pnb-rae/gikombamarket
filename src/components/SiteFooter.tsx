import { Link } from "@tanstack/react-router";
import { WHATSAPP_NUMBER } from "@/lib/format";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-border bg-ink text-background">
      <div className="container-page py-12 grid gap-10 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="font-display text-3xl">
            GIKOMBA<span className="text-accent">.</span>MARKETPLACE
          </div>
          <p className="mt-3 text-sm text-background/70 max-w-sm">
            Affordable second-hand and wholesale finds, sourced fresh from Gikomba Market in Nairobi. Order on WhatsApp, get it delivered.
          </p>
        </div>
        <div>
          <h4 className="font-display text-lg mb-3">Shop</h4>
          <ul className="space-y-2 text-sm text-background/70">
            <li><Link to="/products" className="hover:text-accent">All products</Link></li>
            <li><Link to="/products" search={{ category: "clothes" }} className="hover:text-accent">Clothes</Link></li>
            <li><Link to="/products" search={{ category: "shoes" }} className="hover:text-accent">Shoes</Link></li>
            <li><Link to="/products" search={{ category: "bags" }} className="hover:text-accent">Bags</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="font-display text-lg mb-3">Contact</h4>
          <ul className="space-y-2 text-sm text-background/70">
            <li>
              <a href={`https://wa.me/${WHATSAPP_NUMBER}`} className="hover:text-accent">
                WhatsApp: +254 791 010 693
              </a>
            </li>
            <li>Nairobi, Kenya</li>
            <li><Link to="/about" className="hover:text-accent">About</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-background/10">
        <div className="container-page py-4 text-xs text-background/50 flex flex-wrap items-center justify-between gap-2">
          <span>© {new Date().getFullYear()} gikombamarketplace.com — Built for the hustle.</span>
          <Link to="/auth" className="hover:text-accent">Admin</Link>
        </div>
      </div>
    </footer>
  );
}
