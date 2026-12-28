import { siteConfig, canonicalPath } from "./site-config";
import type { Product } from "../types/product";
import type { StorefrontAvailability, StorefrontProductDetail } from "./storefront-product";
import { showPrices } from "./price-visibility";
import { plainDescription } from "./product-description";

export function organizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${siteConfig.url}/#organization`,
    name: siteConfig.name,
    // "Alva Import", "alvaimport"...: las otras formas en que nos nombran y buscan.
    alternateName: [...siteConfig.alternateNames],
    url: siteConfig.url,
    logo: new URL("/brand/alva-icon-512.png", siteConfig.url).toString(),
    description: siteConfig.description,
    slogan: siteConfig.tagline,
    areaServed: { "@type": "City", name: "Portoviejo" },
    knowsAbout: [
      "Muebles para salón de belleza",
      "Camillas estéticas",
      "Sillas de barbería",
      "Insumos de uñas",
      "Productos capilares",
      "Maquillaje",
      "Curso de uñas acrílicas en Portoviejo",
    ],
    sameAs: [siteConfig.instagram],
  };
}

/** Nombre del sitio para buscadores (Google lo usa en los resultados): marca + variantes. */
export function websiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteConfig.url}/#website`,
    name: siteConfig.name,
    alternateName: [...siteConfig.alternateNames],
    url: siteConfig.url,
    inLanguage: "es-EC",
    publisher: { "@id": `${siteConfig.url}/#organization` },
  };
}

type Location = (typeof siteConfig.locations)[number];

export function localBusinessSchema(location: Location, pageUrl?: string) {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: `${siteConfig.name} - ${location.name}`,
    image: new URL("/brand/alva-icon-512.png", siteConfig.url).toString(),
    url: pageUrl,
    telephone: `+${location.whatsappNumber}`,
    address: {
      "@type": "PostalAddress",
      streetAddress: location.address,
      addressLocality: "Portoviejo",
      addressRegion: "Manabí",
      addressCountry: "EC",
    },
    // Área atendida = la ciudad donde está el local (dato ya verificado en la dirección, no
    // se infiere ni se inventa un radio de cobertura no confirmado).
    areaServed: {
      "@type": "City",
      name: "Portoviejo",
    },
    hasMap: location.mapsUrl,
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
        ],
        opens: "09:00",
        closes: "18:00",
      },
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Sunday"],
        opens: "09:00",
        closes: "13:00",
      },
    ],
  };
}

export function localBusinessSchemas() {
  return siteConfig.locations.map((location) => localBusinessSchema(location));
}

export function courseSchema(name: string, description: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name,
    description,
    provider: {
      "@type": "Organization",
      name: siteConfig.name,
      sameAs: siteConfig.url,
    },
  };
}

/**
 * `brand` no viene en el catálogo sanitizado (SEO-002) salvo que el nombre del producto ya la
 * mencione explícitamente (p. ej. "SILETI"). Para el resto se usa el vendedor (Alva
 * Importaciones) como marca — no es un dato inventado, es la identidad real de quien lo vende.
 */
function brandNameFor(product: Product): string {
  if (product.brand) return product.brand;
  const match = product.name.match(/\bSILETI\b/i);
  return match ? "SILETI" : siteConfig.name;
}

export function productSchema(product: Product, pageUrl: string, imageUrl: string) {
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: [imageUrl],
    description: product.features.join(", "),
    category: product.subcategory ?? product.category,
    brand: {
      "@type": "Brand",
      name: brandNameFor(product),
    },
    url: pageUrl,
  };

  if (product.code) schema.sku = product.code;

  // Solo se declara `offers` cuando hay un precio real conocido — nunca se inventa
  // disponibilidad ni condición del artículo (ver DATA_CONFLICTS.md / MASTER_PLAN.md).
  if (product.price !== undefined && showPrices) {
    schema.offers = {
      "@type": "Offer",
      url: pageUrl,
      priceCurrency: product.currency ?? "USD",
      price: product.price,
      seller: {
        "@type": "Organization",
        name: siteConfig.name,
      },
    };
  }

  return schema;
}

/** Igual que productSchema, pero para un producto real del catálogo en vivo (Storefront API) --
 * ver src/lib/storefront-product.ts. No hay `features` aquí, solo la descripción corta que
 * ya trae la API cuando existe. */
export function storefrontProductSchema(
  product: StorefrontProductDetail,
  pageUrl: string,
  availability: StorefrontAvailability = "unknown"
) {
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    url: pageUrl,
    brand: {
      "@type": "Brand",
      name: product.brand || siteConfig.name,
    },
  };

  if (product.imageUrl) schema.image = [product.imageUrl];
  if (product.shortDescription) schema.description = plainDescription(product.shortDescription);
  if (product.code) schema.sku = product.code;
  if (product.category?.label) schema.category = product.category.label;

  // Igual que productSchema: `offers` solo si hay precio real conocido, nunca inventado.
  if (product.publicPrice != null && showPrices) {
    schema.offers = {
      "@type": "Offer",
      url: pageUrl,
      priceCurrency: product.currency || "USD",
      price: product.publicPrice,
      // Solo con existencias confirmadas en vivo; si no se sabe, no se declara.
      ...(availability === "in_stock" && { availability: "https://schema.org/InStock" }),
      seller: {
        "@type": "Organization",
        name: siteConfig.name,
      },
    };
  }

  return schema;
}

export function faqSchema(items: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

export function articleSchema(options: {
  headline: string;
  description: string;
  pageUrl: string;
  datePublished: string;
  imageUrl?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: options.headline,
    description: options.description,
    url: options.pageUrl,
    datePublished: options.datePublished,
    dateModified: options.datePublished,
    author: {
      "@type": "Organization",
      name: siteConfig.name,
      url: siteConfig.url,
    },
    publisher: {
      "@type": "Organization",
      name: siteConfig.name,
      logo: {
        "@type": "ImageObject",
        url: new URL("/brand/alva-icon-512.png", siteConfig.url).toString(),
      },
    },
    ...(options.imageUrl ? { image: [options.imageUrl] } : {}),
  };
}

/**
 * Los cursos de ALVA Academia como lista (ItemList de Course): le dice a buscadores y asistentes
 * de IA que hay DOS cursos y donde esta cada uno.
 */
export function courseListSchema(courses: { name: string; description: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Cursos de ALVA Academia en Portoviejo",
    itemListElement: courses.map((c, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: new URL(canonicalPath(c.path), siteConfig.url).toString(),
      item: {
        "@type": "Course",
        name: c.name,
        description: c.description,
        url: new URL(canonicalPath(c.path), siteConfig.url).toString(),
        provider: { "@type": "Organization", name: siteConfig.name, sameAs: siteConfig.url },
      },
    })),
  };
}

export function breadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: new URL(canonicalPath(item.path), siteConfig.url).toString(),
    })),
  };
}
