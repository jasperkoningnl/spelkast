"use client";
// Schermafbeeldingen in telefoonlijstjes, om doorheen te vegen of te klikken.
import { useEffect, useRef, useState } from "react";

export function SchermSlider({ schermen }: { schermen: readonly (readonly [string, string])[] }) {
  const baan = useRef<HTMLDivElement>(null);
  const [nu, zetNu] = useState(0);

  useEffect(() => {
    const el = baan.current;
    if (!el) return;
    const kijk = () => {
      const midden = el.scrollLeft + el.clientWidth / 2;
      let beste = 0, afstand = Infinity;
      [...el.children].forEach((c, i) => {
        const k = c as HTMLElement;
        const d = Math.abs(k.offsetLeft + k.offsetWidth / 2 - midden);
        if (d < afstand) { afstand = d; beste = i; }
      });
      zetNu(beste);
    };
    kijk();
    el.addEventListener("scroll", kijk, { passive: true });
    return () => el.removeEventListener("scroll", kijk);
  }, []);

  const ga = (i: number) => {
    const el = baan.current;
    const k = el?.children[Math.max(0, Math.min(schermen.length - 1, i))] as HTMLElement | undefined;
    if (el && k) el.scrollTo({ left: k.offsetLeft + k.offsetWidth / 2 - el.clientWidth / 2, behavior: "smooth" });
  };

  return (
    <div className="slider" aria-roledescription="carrousel" aria-label="Schermafbeeldingen van de app">
      <div className="sbaan" ref={baan}>
        {schermen.map(([n, t], i) => (
          <figure key={n} className={i === nu ? "nu" : ""} aria-label={`${i + 1} van ${schermen.length}: ${t}`}>
            <div className="stel"><img src={`/schermen/${n}.webp`} alt={t} width={320} height={693} loading={i < 3 ? "eager" : "lazy"} /></div>
            <figcaption>{t}</figcaption>
          </figure>
        ))}
      </div>
      <button type="button" className="spijl links" aria-label="Vorige" onClick={() => ga(nu - 1)} disabled={nu === 0}>‹</button>
      <button type="button" className="spijl rechts" aria-label="Volgende" onClick={() => ga(nu + 1)} disabled={nu === schermen.length - 1}>›</button>
      <div className="sstippen">
        {schermen.map(([n], i) => (
          <button type="button" key={n} aria-label={`Scherm ${i + 1}`} aria-current={i === nu} className={i === nu ? "nu" : ""} onClick={() => ga(i)} />
        ))}
      </div>
    </div>
  );
}
