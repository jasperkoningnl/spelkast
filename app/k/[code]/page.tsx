import { Uitnodiging } from "./uitnodiging";

// Uitnodigingen en inloglinks horen niet in zoekmachines.
export const metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Een uitnodiging voor een kamer. Op Android opent de link normaal direct in de app; deze pagina is er voor de rest.
export default async function Kamerlink({ params }: { params: Promise<{ code: string }> }) {
  return <Uitnodiging code={(await params).code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)} />;
}
