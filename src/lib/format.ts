export function formatKES(value: number | string | null | undefined): string {
  const n = typeof value === "string" ? Number(value) : value ?? 0;
  if (!Number.isFinite(n)) return "KSh 0";
  return `KSh ${Math.round(n).toLocaleString("en-KE")}`;
}

export const WHATSAPP_NUMBER = "254791010693";

export function whatsappLink(message: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export type OrderMessageItem = { name: string; quantity: number; price: number };
export type OrderMessageInput = {
  orderId: string;
  items: OrderMessageItem[];
  total: number;
  customerName: string;
  customerPhone: string;
  deliveryLocation?: string | null;
  notes?: string | null;
  trackingUrl?: string;
};

/** Consistent WhatsApp message template for every order. */
export function buildOrderMessage(o: OrderMessageInput): string {
  const lines = o.items
    .map((i) => `• ${i.name} × ${i.quantity} — ${formatKES(i.price * i.quantity)}`)
    .join("\n");
  const parts = [
    `🛒 *New Gikomba.com order #${o.orderId.slice(0, 8).toUpperCase()}*`,
    "",
    "*Items*",
    lines,
    "",
    `*Total:* ${formatKES(o.total)}`,
    "",
    "*Customer*",
    `Name: ${o.customerName}`,
    `Phone: ${o.customerPhone}`,
  ];
  if (o.deliveryLocation) parts.push(`Location: ${o.deliveryLocation}`);
  if (o.notes) parts.push(`Notes: ${o.notes}`);
  if (o.trackingUrl) {
    parts.push("", `Track this order: ${o.trackingUrl}`);
  }
  return parts.join("\n");
}
