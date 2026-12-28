// Ficha de un producto individual del catálogo en vivo (Storefront API de
// Omviqa) -- a diferencia de storefront-snapshot.ts (foto del build, para
// listas), esto se pide en cada visita (ver
// src/pages/productos/[category]/p/[id]/[...slug].astro, la única ruta con
// "export const prerender = false"): con miles de SKUs reales no cabe
// generar una página estática por producto, y el precio/stock no puede
// quedar congelado hasta el próximo build.
import { storefrontBaseUrl } from "./storefront-config";

export interface StorefrontProductDetail {
  publicProductId: string;
  code: string | null;
  name: string;
  slug: string;
  category: { slug: string; label: string } | null;
  subcategory: string | null;
  brand: string | null;
  publicPrice: number | null;
  currency: string;
  imageUrl: string | null;
  /** Fotos adicionales, si Omviqa las publica (hoy el producto trae solo `imageUrl`). */
  images?: string[] | null;
  shortDescription: string | null;
}

/**
 * Resultado de pedir una ficha. Se distingue "no existe" de "no se pudo preguntar":
 * hasta dic-2026 cualquier fallo (incluido el 429 del limitador de Omviqa, 120 peticiones
 * por minuto compartidas por todo el worker) se pintaba como 404 "Producto no encontrado",
 * y un rastreo rápido de Google recibía 404 en fichas que sí existen. Un 404 le dice al
 * buscador que quite la página; un 503 le dice que vuelva luego.
 */
export type StorefrontProductResult =
  | { kind: "ok"; product: StorefrontProductDetail }
  | { kind: "not_found" }
  | { kind: "unavailable" };

export async function getStorefrontProduct(id: string): Promise<StorefrontProductResult> {
  const base = storefrontBaseUrl();
  if (!base) return { kind: "unavailable" };
  try {
    // La ficha (nombre, foto, descripción, precio público) se guarda unos minutos en la caché de
    // Cloudflare para no gastar el cupo de Omviqa en cada visita. Las existencias NO: van en vivo
    // (getStorefrontAvailability), porque nunca se muestra disponible algo que no está en físico.
    const res = await fetch(`${base}/products/${id}`, {
      signal: AbortSignal.timeout(8000),
      cf: { cacheTtlByStatus: { "200-299": 300, "404": 60, "400-403": 0, "405-599": 0 } },
    } as RequestInit);
    if (res.status === 404) return { kind: "not_found" };
    if (!res.ok) return { kind: "unavailable" };
    const data = (await res.json()) as { product?: StorefrontProductDetail };
    return data.product ? { kind: "ok", product: data.product } : { kind: "not_found" };
  } catch {
    return { kind: "unavailable" };
  }
}

/**
 * Si el producto esta en la SUCURSAL ahora mismo, segun Omviqa (inventario del
 * contribuyente actual). Solo se afirma "in_stock"; todo lo demas -- no hay,
 * saldo negativo, sin respuesta o API anterior -- es "unknown" y la pagina solo
 * ofrece "Cotizar precio". Nunca se dice "agotado".
 */
export type StorefrontAvailability = "in_stock" | "unknown";

export async function getStorefrontAvailability(id: string): Promise<StorefrontAvailability> {
  const base = storefrontBaseUrl();
  if (!base) return "unknown";
  try {
    const res = await fetch(`${base}/availability?ids=${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return "unknown";
    const data = (await res.json()) as { items?: Record<string, string> };
    return data.items?.[id] === "in_stock" ? "in_stock" : "unknown";
  } catch {
    return "unknown";
  }
}
