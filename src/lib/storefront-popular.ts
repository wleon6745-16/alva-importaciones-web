// "Lo mas buscado en toda la tienda", para el inicio. Lo calcula Omviqa con la
// actividad real de los visitantes (visitantes distintos que vieron, cotizaron
// o escribieron por cada producto) y mezcla las categorias. Si no hay
// suficiente actividad o la API no responde, vuelve vacio y el inicio no
// muestra la seccion: nunca se rellena con otra cosa.
import { storefrontBaseUrl } from "./storefront-config";
import type { HighlightProduct } from "../components/CategoryHighlights";

export async function getPopularProducts(limit = 8): Promise<HighlightProduct[]> {
  const base = storefrontBaseUrl();
  if (!base) return [];
  try {
    const res = await fetch(`${base}/products?source=popular&limit=${limit}`, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: HighlightProduct[] };
    return Array.isArray(data.items) ? data.items.filter((i) => i.imageUrl) : [];
  } catch {
    return [];
  }
}
