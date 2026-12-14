import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useShowPrices } from "../lib/use-price-visibility";
import "../styles/buscador.css";

// Buscador general del sitio (en la cabecera, en todas las paginas).
// Busca en todo el catalogo, no solo dentro de una categoria: escribe y salen
// resultados al instante con foto; "Ver todos" lleva a /buscar?q=...
// Atajos: "/" o Ctrl+K abren; Esc cierra.

type Producto = {
  publicProductId: string;
  name: string;
  slug: string;
  category: { slug: string; label: string } | null;
  brand: string | null;
  publicPrice: number | null;
  imageUrl: string | null;
};

const LIMITE = 8;

function precio(p: number | null) {
  if (p == null) return "Consultar precio";
  return `$${Number.isInteger(p) ? p : p.toFixed(2)}`;
}

export function enlaceProducto(p: Producto) {
  return `/productos/${p.category?.slug ?? "catalogo"}/p/${p.publicProductId}/${p.slug}`;
}

export default function BuscadorGlobal({ apiBaseUrl, channelId }: { apiBaseUrl: string; channelId: string }) {
  const base = useMemo(() => (apiBaseUrl && channelId ? `${apiBaseUrl.replace(/\/+$/, "")}/api/storefront/${channelId}` : ""), [apiBaseUrl, channelId]);
  const showPrices = useShowPrices(base);
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Producto[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(false);
  const [activo, setActivo] = useState(-1);
  const entrada = useRef<HTMLInputElement>(null);
  const pedido = useRef(0);

  // Atajos de teclado y apertura desde cualquier boton con data-abrir-buscador.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const escribiendo = /input|textarea|select/i.test((e.target as HTMLElement)?.tagName ?? "") || (e.target as HTMLElement)?.isContentEditable;
      if ((e.key === "/" && !escribiendo) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
        e.preventDefault();
        setAbierto(true);
      }
    };
    const clic = (e: MouseEvent) => {
      if ((e.target as HTMLElement)?.closest?.("[data-abrir-buscador]")) {
        e.preventDefault();
        setAbierto(true);
      }
    };
    window.addEventListener("keydown", tecla);
    document.addEventListener("click", clic);
    return () => {
      window.removeEventListener("keydown", tecla);
      document.removeEventListener("click", clic);
    };
  }, []);

  useEffect(() => {
    if (!abierto) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.classList.add("lenis-stopped");
    const t = window.setTimeout(() => entrada.current?.focus(), 30);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    window.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = antes;
      document.documentElement.classList.remove("lenis-stopped");
      window.clearTimeout(t);
      window.removeEventListener("keydown", esc);
    };
  }, [abierto]);

  // Busqueda en vivo (con pausa de 300 ms mientras se escribe).
  useEffect(() => {
    const texto = q.trim();
    setActivo(-1);
    if (!base || texto.length < 2) {
      setItems([]);
      setTotal(null);
      setCargando(false);
      setError(false);
      return;
    }
    const id = ++pedido.current;
    setCargando(true);
    const ctrl = new AbortController();
    const t = window.setTimeout(() => {
      const params = new URLSearchParams({ q: texto, page: "1", limit: String(LIMITE) });
      fetch(`${base}/products?${params}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d: { items: Producto[]; total?: number; hasMore?: boolean }) => {
          if (id !== pedido.current) return;
          setItems(Array.isArray(d.items) ? d.items : []);
          setTotal(typeof d.total === "number" ? d.total : null);
          setError(false);
        })
        .catch(() => {
          if (id === pedido.current && !ctrl.signal.aborted) setError(true);
        })
        .finally(() => {
          if (id === pedido.current) setCargando(false);
        });
    }, 300);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
  }, [q, base]);

  const verTodos = `/buscar?q=${encodeURIComponent(q.trim())}`;
  const irA = (url: string) => {
    window.location.href = url;
  };
  const teclas = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActivo((a) => Math.min(items.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActivo((a) => Math.max(-1, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activo >= 0 && items[activo]) irA(enlaceProducto(items[activo]));
      else if (q.trim()) irA(verTodos);
    }
  };

  return (
    <>
      {/* Campo visible en la cabecera (escritorio); en celular, el icono de lupa (ver Header). */}
      <button type="button" className="bg-disparador" onClick={() => setAbierto(true)} aria-label="Buscar productos">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <span className="bg-disparador-texto">Buscar productos…</span>
        <kbd className="bg-atajo">/</kbd>
      </button>

      {/* Al body: la cabecera tiene desenfoque y atraparia una capa fija dentro de ella. */}
      {abierto && createPortal(
        <div className="bg-capa" role="dialog" aria-modal="true" aria-label="Buscar productos" data-lenis-prevent onClick={() => setAbierto(false)}>
          <div className="bg-panel" onClick={(e) => e.stopPropagation()}>
            <form className="bg-form" role="search" onSubmit={(e) => { e.preventDefault(); if (q.trim()) irA(verTodos); }}>
              <svg className="bg-lupa" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <label htmlFor="bg-entrada" className="bg-sr">Buscar en todo el catálogo</label>
              <input
                ref={entrada}
                id="bg-entrada"
                className="bg-entrada"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={teclas}
                placeholder="Busca por nombre, marca o código: lámpara, gel, camilla…"
                autoComplete="off"
                role="combobox"
                aria-expanded={items.length > 0}
                aria-controls="bg-resultados"
                aria-activedescendant={activo >= 0 ? `bg-r-${activo}` : undefined}
              />
              <button type="button" className="bg-cerrar" onClick={() => setAbierto(false)} aria-label="Cerrar buscador">Esc</button>
            </form>

            <div className="bg-cuerpo">
              {q.trim().length < 2 && (
                <div className="bg-sugerencias">
                  <p className="bg-rotulo">Búsquedas frecuentes</p>
                  <div className="bg-chips">
                    {["Lámpara de uñas", "Gel", "Camilla", "Monómero", "Esmalte", "Shampoo", "Sillón de barbería", "Brochas"].map((s) => (
                      <button key={s} type="button" className="bg-chip" onClick={() => setQ(s)}>{s}</button>
                    ))}
                  </div>
                </div>
              )}

              {q.trim().length >= 2 && (
                <>
                  <p className="bg-rotulo" aria-live="polite">
                    {cargando ? "Buscando…" : error ? "No se pudo buscar ahora. Intenta de nuevo." : items.length ? `Resultados${total != null ? ` (${total})` : ""}` : "Sin resultados. Prueba con otra palabra o escríbenos por WhatsApp."}
                  </p>
                  <ul id="bg-resultados" className="bg-lista" role="listbox">
                    {items.map((p, i) => (
                      <li key={p.publicProductId} id={`bg-r-${i}`} role="option" aria-selected={i === activo}>
                        <a href={enlaceProducto(p)} className={`bg-item ${i === activo ? "bg-item-activo" : ""}`} onMouseEnter={() => setActivo(i)}>
                          <span className="bg-foto">{p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy" /> : null}</span>
                          <span className="bg-texto">
                            <span className="bg-nombre">{p.name}</span>
                            <span className="bg-meta">{[p.category?.label, p.brand].filter(Boolean).join(" · ")}</span>
                          </span>
                          <span className="bg-precio">{showPrices ? precio(p.publicPrice) : "Consultar"}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                  {items.length > 0 && (
                    <a href={verTodos} className="bg-ver-todos">Ver todos los resultados de «{q.trim()}» →</a>
                  )}
                </>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
