import { useEffect, useMemo, useState } from "react";
import { useShowPrices } from "../lib/use-price-visibility";
import { enlaceProducto } from "./BuscadorGlobal";

// Pagina /buscar?q=...: todos los resultados del catalogo, con "Cargar mas".

type Producto = Parameters<typeof enlaceProducto>[0];
const POR_PAGINA = 24;

function precio(p: number | null) {
  if (p == null) return "Consultar precio";
  return `$${Number.isInteger(p) ? p : p.toFixed(2)}`;
}

export default function ResultadosBusqueda({ apiBaseUrl, channelId }: { apiBaseUrl: string; channelId: string }) {
  const base = useMemo(() => (apiBaseUrl && channelId ? `${apiBaseUrl.replace(/\/+$/, "")}/api/storefront/${channelId}` : ""), [apiBaseUrl, channelId]);
  const showPrices = useShowPrices(base);
  const [q, setQ] = useState("");
  const [texto, setTexto] = useState("");
  const [items, setItems] = useState<Producto[]>([]);
  const [pagina, setPagina] = useState(1);
  const [hayMas, setHayMas] = useState(false);
  const [estado, setEstado] = useState<"inicio" | "cargando" | "listo" | "error">("inicio");

  useEffect(() => {
    const inicial = new URLSearchParams(window.location.search).get("q") ?? "";
    setQ(inicial);
    setTexto(inicial);
  }, []);

  async function cargar(p: number, reemplazar: boolean, consulta = q) {
    if (!base || consulta.trim().length < 2) return;
    setEstado("cargando");
    try {
      const params = new URLSearchParams({ q: consulta.trim(), page: String(p), limit: String(POR_PAGINA) });
      const r = await fetch(`${base}/products?${params}`);
      if (!r.ok) throw new Error();
      const d = (await r.json()) as { items: Producto[]; hasMore: boolean };
      setItems((prev) => (reemplazar ? d.items : [...prev, ...d.items]));
      setHayMas(Boolean(d.hasMore));
      setPagina(p);
      setEstado("listo");
    } catch {
      setEstado("error");
    }
  }

  useEffect(() => {
    if (q.trim().length >= 2) cargar(1, true, q);
  }, [q, base]);

  return (
    <div>
      <form
        className="mx-auto flex max-w-2xl items-center gap-2 rounded-full border-2 border-primary-800 bg-white p-1.5 pl-5"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const limpio = texto.trim();
          window.history.replaceState(null, "", `/buscar?q=${encodeURIComponent(limpio)}`);
          setQ(limpio);
        }}
      >
        <label htmlFor="rb-entrada" className="sr-only">Buscar en todo el catálogo</label>
        <input id="rb-entrada" type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nombre, marca o código" className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none" />
        <button type="submit" className="rounded-full bg-primary-800 px-5 py-2.5 font-semibold text-white hover:bg-primary-700">Buscar</button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-muted" aria-live="polite">
        {q.trim().length < 2
          ? "Escribe al menos 2 letras."
          : estado === "error"
            ? "No se pudo buscar ahora. Intenta de nuevo en un momento."
            : estado === "cargando" && !items.length
              ? "Buscando…"
              : items.length
                ? `Resultados para «${q.trim()}»`
                : `No encontramos «${q.trim()}». Prueba con otra palabra o escríbenos por WhatsApp.`}
      </p>

      <ul className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((p) => (
          <li key={p.publicProductId}>
            <a href={enlaceProducto(p)} className="group block overflow-hidden rounded-2xl bg-white shadow-md transition-transform duration-300 hover:-translate-y-1 hover:shadow-xl">
              <div className="aspect-square overflow-hidden bg-white">
                {p.imageUrl && <img src={p.imageUrl} alt={p.name} loading="lazy" className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105" />}
              </div>
              <div className="p-4">
                {p.category?.label && <p className="text-xs font-semibold uppercase tracking-wide text-primary-800">{p.category.label}</p>}
                <p className="mt-1 line-clamp-2 font-display text-base text-ink">{p.name}</p>
                <p className="mt-2 font-semibold text-ink">{showPrices ? precio(p.publicPrice) : "Consultar precio"}</p>
              </div>
            </a>
          </li>
        ))}
      </ul>

      {hayMas && (
        <div className="mt-10 text-center">
          <button type="button" disabled={estado === "cargando"} onClick={() => cargar(pagina + 1, false)} className="rounded-full border-2 border-primary-800 px-6 py-3 font-semibold text-primary-800 hover:bg-primary-800 hover:text-white disabled:opacity-50">
            {estado === "cargando" ? "Cargando…" : "Cargar más"}
          </button>
        </div>
      )}
    </div>
  );
}
