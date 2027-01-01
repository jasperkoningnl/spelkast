import type { MetadataRoute } from "next";

// De startpagina en de installatiehandleiding mogen in zoekmachines, de app zelf en persoonlijke links niet.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/k/", "/inloggen", "/spelen", "/beheer"] },
    sitemap: "https://spelkamer.eu/sitemap.xml",
  };
}
