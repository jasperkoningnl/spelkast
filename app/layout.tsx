import "./stijl.css";
export const metadata = { title: "De Spelkast", description: "Spelletjes met de familie", robots: { index: false, follow: false } };
export const viewport = { width: "device-width", initialScale: 1, themeColor: "#0E4A52" };
export default function Basis({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl">
      <body>{children}</body>
    </html>
  );
}
