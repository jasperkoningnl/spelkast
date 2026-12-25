import type { Metadata, Viewport } from "next";
import { Spelkast } from "@/web/app";
import "./web.css";

export const metadata: Metadata = {
  title: "De Spelkast",
  manifest: "/spelkast.webmanifest",
  appleWebApp: { capable: true, title: "De Spelkast", statusBarStyle: "default" },
  icons: { icon: "/icoon-192.png", apple: "/icoon-180.png" },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F1F5F4" }, { media: "(prefers-color-scheme: dark)", color: "#0B181B" }],
};
export default function Spelen() {
  return <Spelkast />;
}
