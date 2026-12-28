import { useEffect, useState } from "react";
import QuoteButton from "./QuoteButton";
import { useBranchAvailability } from "../lib/useBranchAvailability";
import { whatsappLink } from "../lib/site-config";
import { productInquiryMessage } from "../lib/whatsapp-context";
import { useShowPrices } from "../lib/use-price-visibility";

// Destacados de una categoria (o de toda la tienda, con `mixed`).
//
// source="popular" (por defecto): "Lo mas buscado", calculado por Omviqa con la
// actividad real de los visitantes y solo con lo que esta en sucursal. Si no hay
// suficiente actividad la lista llega corta o vacia y la seccion no se muestra:
// no se rellena con otra cosa.
// source="channel": las ultimas fotos del canal de Telegram, que son novedades
// y se rotulan como tales -- nunca como "lo mas buscado".
//
// El HTML trae los del momento del build y el navegador los refresca al cargar.

export interface HighlightProduct {
  publicProductId: string;
  name: string;
  slug: string;
  brand: string | null;
  publicPrice: number | null;
  imageUrl: string | null;
  code?: string | null;
  /** Con `mixed`, cada producto enlaza a SU categoria. */
  category?: { slug: string; label: string } | null;
}

interface Props {
  apiBaseUrl: string;
  categorySlug: string;
  categoryLabel: string;
  initialItems: HighlightProduct[];
  limit?: number;
  source?: "popular" | "channel";
  /** Todas las categorias mezcladas (el inicio): no se filtra por categoria. */
  mixed?: boolean;
}

function precio(p: number | null): string {
  if (p == null) return "Consultar precio";
  return `$${Number.isInteger(p) ? p : p.toFixed(2)}`;
}

export default function CategoryHighlights({ apiBaseUrl, categorySlug, categoryLabel, initialItems, limit = 8, source = "popular", mixed = false }: Props) {
  const [items, setItems] = useState<HighlightProduct[]>(initialItems);
  const showPrices = useShowPrices(apiBaseUrl);

  useEffect(() => {
    if (!apiBaseUrl) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ source, limit: String(limit) });
    if (!mixed) params.set("category", categorySlug);
    fetch(`${apiBaseUrl}/products?${params.toString()}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: HighlightProduct[] } | null) => {
        // Un fallo o un corte no borra lo que ya se ve. Tampoco se reemplaza por una
        // lista mas corta: la grilla ya renderizada encogeria justo cuando el visitante
        // ya tiene el dedo/cursor sobre una tarjeta, y el clic cae en lo que quedo debajo
        // (categorias, footer) en vez del producto que veia -- el reporte real que motivo
        // este guard.
        if (data && Array.isArray(data.items)) {
          const conFoto = data.items.filter((i) => i.imageUrl);
          setItems((prev) => (conFoto.length >= prev.length ? conFoto : prev));
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [apiBaseUrl, categorySlug, limit, source, mixed]);

  const conFoto = items.filter((i) => i.imageUrl);
  const enSucursal = useBranchAvailability(apiBaseUrl, conFoto.map((i) => i.publicProductId));
  // "Lo mas buscado" con un solo producto no es una lista: si no hay al menos dos, no se muestra.
  if (conFoto.length < (source === "popular" ? 2 : 1)) return null;

  return (
    <section className="px-6 py-14" aria-labelledby={`destacados-${categorySlug}`}>
      <div className="mx-auto max-w-6xl">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary-700">
          {source === "popular" ? "Lo más buscado" : "Novedades"}
        </p>
        <h2 id={`destacados-${categorySlug}`} className="mt-2 font-display text-3xl text-primary-900">
          {source === "popular"
            ? mixed
              ? "Lo que más buscan nuestros clientes"
              : `Lo más buscado en ${categoryLabel}`
            : `Novedades en ${categoryLabel}`}
        </h2>
        <ul className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {conFoto.map((item) => {
            const detailHref = `/productos/${item.category?.slug ?? categorySlug}/p/${item.publicProductId}/${item.slug}`;
            const disponible = enSucursal.has(item.publicProductId);
            return (
              <li key={item.publicProductId} className="glass-card group flex flex-col overflow-hidden rounded-2xl shadow-md">
                <a href={detailHref} className="block aspect-[4/5] overflow-hidden bg-white">
                  <img
                    src={item.imageUrl ?? ""}
                    alt={item.name}
                    loading="lazy"
                    className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105"
                  />
                </a>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  {item.brand && item.brand !== "//" && (
                    <p className="text-xs font-semibold uppercase tracking-wider text-primary-700">{item.brand}</p>
                  )}
                  <a href={detailHref} className="font-display text-base leading-snug text-primary-900 hover:text-primary-700">
                    {item.name}
                  </a>
                  <p className="text-lg font-semibold text-ink" data-precio>{precio(showPrices ? item.publicPrice : null)}</p>
                  <a
                    href={whatsappLink(productInquiryMessage({ name: item.name, code: item.code ?? null, brand: item.brand, path: detailHref }))}
                    target="_blank"
                    rel="noopener"
                    className="mt-auto inline-flex w-fit items-center gap-2 rounded-full bg-primary-800 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-700"
                  >
                    {disponible ? "Consultar" : "Cotizar precio"}
                  </a>
                  {disponible && <QuoteButton id={item.publicProductId} code={item.code ?? null} name={item.name} source="highlights" />}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
