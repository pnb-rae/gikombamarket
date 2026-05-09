import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ZoomIn } from "lucide-react";

type Props = {
  images: string[];
  alt: string;
};

/**
 * Product gallery with:
 * - Thumbnail navigation (click to switch)
 * - Mobile swipe support (touch + drag)
 * - Hover zoom on desktop, tap-to-zoom modal on mobile
 * - Keyboard arrows
 */
export function ProductGallery({ images, alt }: Props) {
  const [active, setActive] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [pos, setPos] = useState({ x: 50, y: 50 });
  const stageRef = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const count = images.length;
  const next = () => setActive((i) => (i + 1) % Math.max(1, count));
  const prev = () => setActive((i) => (i - 1 + count) % Math.max(1, count));

  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomOpen(false);
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const onMouseMove = (e: React.MouseEvent) => {
    const el = stageRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({
      x: ((e.clientX - r.left) / r.width) * 100,
      y: ((e.clientY - r.top) / r.height) * 100,
    });
  };

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.current.x;
    const dy = t.clientY - touchStart.current.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) next();
      else prev();
    }
    touchStart.current = null;
  };

  if (count === 0) {
    return (
      <div className="aspect-square rounded-lg bg-muted grid place-items-center text-muted-foreground">
        No image
      </div>
    );
  }

  const current = images[active];

  return (
    <div>
      <div
        ref={stageRef}
        className="relative aspect-square rounded-lg overflow-hidden bg-muted group cursor-zoom-in select-none"
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        onMouseMove={onMouseMove}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        onClick={() => setZoomOpen(true)}
      >
        <img
          src={current}
          alt={alt}
          className="h-full w-full object-cover transition-transform duration-200 will-change-transform"
          style={
            hovering
              ? { transform: "scale(1.8)", transformOrigin: `${pos.x}% ${pos.y}%` }
              : undefined
          }
          draggable={false}
        />

        <button
          type="button"
          aria-label="Zoom"
          className="absolute top-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-background/80 backdrop-blur text-foreground shadow-sm md:opacity-0 md:group-hover:opacity-100 transition"
          onClick={(e) => { e.stopPropagation(); setZoomOpen(true); }}
        >
          <ZoomIn className="h-4 w-4" />
        </button>

        {count > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous image"
              onClick={(e) => { e.stopPropagation(); prev(); }}
              className="absolute left-2 top-1/2 -translate-y-1/2 grid h-9 w-9 place-items-center rounded-full bg-background/80 backdrop-blur text-foreground shadow-sm"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Next image"
              onClick={(e) => { e.stopPropagation(); next(); }}
              className="absolute right-2 top-1/2 -translate-y-1/2 grid h-9 w-9 place-items-center rounded-full bg-background/80 backdrop-blur text-foreground shadow-sm"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
              {images.map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 rounded-full transition-all ${i === active ? "w-6 bg-accent" : "w-1.5 bg-background/70"}`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {images.map((src, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show image ${i + 1}`}
              className={`h-20 w-20 shrink-0 rounded-md overflow-hidden border-2 transition ${i === active ? "border-accent" : "border-transparent hover:border-border"}`}
            >
              <img src={src} alt="" className="h-full w-full object-cover" draggable={false} />
            </button>
          ))}
        </div>
      )}

      {/* Fullscreen zoom modal */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/95 grid place-items-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <button
            aria-label="Close"
            className="absolute top-4 right-4 text-white/90 text-3xl leading-none"
            onClick={() => setZoomOpen(false)}
          >
            ×
          </button>
          {count > 1 && (
            <>
              <button
                aria-label="Previous"
                onClick={(e) => { e.stopPropagation(); prev(); }}
                className="absolute left-4 top-1/2 -translate-y-1/2 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                aria-label="Next"
                onClick={(e) => { e.stopPropagation(); next(); }}
                className="absolute right-4 top-1/2 -translate-y-1/2 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
          <img
            src={current}
            alt={alt}
            className="max-h-[90vh] max-w-[95vw] object-contain"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          />
        </div>
      )}
    </div>
  );
}
