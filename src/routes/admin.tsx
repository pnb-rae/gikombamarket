import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { LayoutDashboard, Package, ShoppingCart, LogOut, Home, Upload, ScrollText } from "lucide-react";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin — Gikomba.com" }] }),
  component: AdminLayout,
});

function AdminLayout() {
  const { loading, session, isAdmin } = useAuth();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth" });
  }, [loading, session, navigate]);

  if (loading) {
    return <div className="min-h-screen grid place-items-center text-muted-foreground">Loading…</div>;
  }
  if (!session) return null;

  if (!isAdmin) {
    return (
      <div className="min-h-screen grid place-items-center p-4">
        <div className="max-w-md text-center">
          <h1 className="font-display text-5xl">Not an admin</h1>
          <p className="text-muted-foreground mt-2">
            You're signed in as <span className="font-mono">{session.user.email}</span> but don't have admin access yet.
          </p>
          <p className="text-sm text-muted-foreground mt-4">
            Ask the site owner to grant you the <code className="bg-muted px-1 rounded">admin</code> role in the backend.
          </p>
          <div className="mt-6 flex gap-2 justify-center">
            <Button asChild variant="outline"><Link to="/">Back home</Link></Button>
            <Button onClick={async () => { await supabase.auth.signOut(); navigate({ to: "/auth" }); }}>Sign out</Button>
          </div>
        </div>
      </div>
    );
  }

  const links = [
    { to: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
    { to: "/admin/products", label: "Products", icon: Package, exact: false },
    { to: "/admin/import", label: "Import", icon: Upload, exact: false },
    { to: "/admin/orders", label: "Orders", icon: ShoppingCart, exact: false },
    { to: "/admin/audit", label: "Audit log", icon: ScrollText, exact: false },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-muted/30">
      <aside className="md:w-60 md:min-h-screen bg-ink text-background md:flex md:flex-col">
        <div className="p-5 border-b border-background/10">
          <Link to="/" className="font-display text-2xl">GIKOMBA<span className="text-accent">.</span></Link>
          <p className="text-xs text-background/50 mt-1">Admin panel</p>
        </div>
        <nav className="p-3 flex md:flex-col gap-1 overflow-x-auto">
          {links.map(({ to, label, icon: Icon, exact }) => {
            const active = exact ? path === to : path.startsWith(to);
            return (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-semibold uppercase tracking-wider whitespace-nowrap ${
                  active ? "bg-accent text-accent-foreground" : "text-background/70 hover:bg-background/10"
                }`}
              >
                <Icon className="h-4 w-4" /> {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto p-3 border-t border-background/10 hidden md:block">
          <Link to="/" className="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-background/70 hover:bg-background/10">
            <Home className="h-4 w-4" /> View site
          </Link>
          <button
            onClick={async () => { await supabase.auth.signOut(); navigate({ to: "/auth" }); }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-background/70 hover:bg-background/10"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>
      <main className="flex-1 p-4 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}
