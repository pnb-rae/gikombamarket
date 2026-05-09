import { whatsappLink } from "@/lib/format";

export function WhatsAppFab() {
  return (
    <a
      href={whatsappLink("Hi Gikomba.com, I'd like to place an order.")}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat on WhatsApp"
      className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-whatsapp text-whatsapp-foreground shadow-lg shadow-black/20 px-4 py-3 hover:scale-105 active:scale-95 transition-transform"
    >
      <svg viewBox="0 0 32 32" className="h-5 w-5" fill="currentColor" aria-hidden>
        <path d="M19.11 17.27c-.27-.14-1.6-.79-1.85-.88-.25-.09-.43-.14-.61.14-.18.27-.7.88-.86 1.06-.16.18-.32.2-.59.07-.27-.14-1.13-.42-2.16-1.34-.8-.71-1.34-1.59-1.5-1.86-.16-.27-.02-.42.12-.55.12-.12.27-.32.41-.48.14-.16.18-.27.27-.45.09-.18.05-.34-.02-.48-.07-.14-.61-1.47-.84-2.02-.22-.53-.45-.46-.61-.47l-.52-.01c-.18 0-.48.07-.73.34-.25.27-.96.94-.96 2.29 0 1.35.98 2.66 1.12 2.84.14.18 1.93 2.95 4.69 4.13.66.28 1.17.45 1.57.58.66.21 1.27.18 1.74.11.53-.08 1.6-.65 1.83-1.28.23-.63.23-1.17.16-1.28-.07-.11-.25-.18-.52-.32zM16.02 5.33C10.13 5.33 5.34 10.12 5.34 16c0 2.04.55 3.94 1.5 5.58L5.33 26.67l5.21-1.49a10.6 10.6 0 0 0 5.48 1.49h.01c5.88 0 10.67-4.79 10.68-10.67.01-2.85-1.1-5.53-3.12-7.55a10.6 10.6 0 0 0-7.57-3.12zm0 19.45h-.01a8.8 8.8 0 0 1-4.49-1.23l-.32-.19-3.09.88.83-3.01-.21-.31a8.83 8.83 0 0 1-1.35-4.7c0-4.88 3.97-8.85 8.86-8.85a8.79 8.79 0 0 1 6.27 2.6 8.79 8.79 0 0 1 2.59 6.26c0 4.89-3.97 8.86-8.86 8.86z" />
      </svg>
      <span className="hidden sm:inline text-sm font-bold uppercase tracking-wider">
        WhatsApp
      </span>
    </a>
  );
}
