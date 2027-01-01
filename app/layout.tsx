import "./stijl.css";
export const metadata = { title: "Spelkamer", description: "Dagelijkse puzzels en spellen met familie en vrienden", metadataBase: new URL("https://spelkamer.eu"), openGraph: { title: "Spelkamer", description: "Dagelijkse puzzels en spellen met familie en vrienden", url: "https://spelkamer.eu", siteName: "Spelkamer", locale: "nl_NL", type: "website" }, twitter: { card: "summary_large_image" }, icons: { icon: [{ url: "/icoon-192.png", type: "image/png" }], apple: "/icoon-180.png" } };
export const viewport = { width: "device-width", initialScale: 1, themeColor: "#0E4A52" };
export default function Basis({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl">
      <body>{children}</body>
    </html>
  );
}
