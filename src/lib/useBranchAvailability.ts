import { useEffect, useState } from "react";

// Que productos de una lista estan en la SUCURSAL ahora mismo.
//
// La web solo ofrece "Agregar a cotizacion" de lo que Omviqa confirma en la
// sucursal (contribuyente actual). Todo lo demas -- no hay, saldo negativo,
// sin respuesta, API vieja -- se queda en "Cotizar precio". Por eso el estado
// de partida es "nadie esta en sucursal" y solo se agrega lo confirmado:
// un fallo de red deja la lista en el lado seguro, nunca al reves.
//
// `base` es la Storefront API del canal (.../api/storefront/<canal>). Va de a
// 24 ids, el maximo que acepta el endpoint, y no repite lo ya preguntado.

const LOTE = 24;
const preguntados = new Set<string>();
const enSucursal = new Set<string>();

export function useBranchAvailability(base: string, ids: string[]): Set<string> {
  const [, setVersion] = useState(0);
  const clave = ids.join(",");

  useEffect(() => {
    if (!base) return;
    const pendientes = ids.filter((id) => !preguntados.has(id));
    if (pendientes.length === 0) return;
    const controller = new AbortController();
    for (let i = 0; i < pendientes.length; i += LOTE) {
      const lote = pendientes.slice(i, i + LOTE);
      fetch(`${base}/availability?ids=${lote.map(encodeURIComponent).join(",")}`, { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { items?: Record<string, string> } | null) => {
          if (!data?.items) return;
          for (const id of lote) {
            preguntados.add(id);
            if (data.items[id] === "in_stock") enSucursal.add(id);
          }
          setVersion((v) => v + 1);
        })
        .catch(() => undefined);
    }
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, clave]);

  return enSucursal;
}
