import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout } from "@/components/SiteLayout";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About Gikomba.com — Nairobi's Market, Online" },
      { name: "description", content: "Connecting buyers across Kenya to the best of Gikomba Market, Nairobi." },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <SiteLayout>
      <div className="container-page py-12 md:py-20 max-w-3xl">
        <h1 className="font-display text-5xl md:text-7xl leading-none">
          BUILT FOR <span className="text-accent">THE HUSTLE.</span>
        </h1>
        <div className="mt-8 space-y-5 text-lg text-muted-foreground">
          <p>
            Gikomba Market in Nairobi is the heartbeat of East Africa's second-hand and wholesale trade — fresh bales, sharp prices, real variety.
          </p>
          <p>
            Gikomba.com brings that energy online. We hand-pick the best of the market and ship it to your door, so you get market prices without the market hassle.
          </p>
          <p>
            Browse, tap, WhatsApp us. Simple.
          </p>
        </div>
      </div>
    </SiteLayout>
  );
}
