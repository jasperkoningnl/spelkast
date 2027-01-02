import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://spelkamer.eu/", changeFrequency: "weekly", priority: 1 },
    { url: "https://spelkamer.eu/installeren", changeFrequency: "monthly", priority: 0.6 },
    { url: "https://spelkamer.eu/privacy", changeFrequency: "yearly", priority: 0.3 },
  ];
}
