import { Doorsturen } from "./doorsturen";

// Uitnodigingen en inloglinks horen niet in zoekmachines.
export const metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Op Android opent deze link normaal direct in de app. Deze pagina is er voor als dat niet lukt en voor iPhone en computer.
export default async function Inloggen({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  return <Doorsturen t={((await searchParams).t ?? "").replace(/[^\w-]/g, "")} />;
}
