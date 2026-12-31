"use client";
// Tegels zoals in de app, voor de startpagina.
import { Patroon } from "./ui";

export function Tegels({ spellen }: { spellen: [string, string][] }) {
  return (
    <div className="voortegels">
      {spellen.map(([id, naam]) => (
        <div key={id} className="voortegel" style={{ background: `var(--${id})` }}>
          <Patroon id={id} h={100} />
          <span className="naam" style={{ ["--n" as string]: naam.length }}>{naam}</span>
        </div>
      ))}
    </div>
  );
}
