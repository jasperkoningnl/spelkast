"use client";
import { useEffect, useState } from "react";

export function Doorsturen({ t }: { t: string }) {
  const [android, zet] = useState<boolean | null>(null);
  const [fout, zetFout] = useState("");
  useEffect(() => zet(/android/i.test(navigator.userAgent)), []);
  const hier = async () => {
    try {
      const r = await fetch("/api/inlog/link", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t }) });
      const j = await r.json();
      if (!r.ok) return zetFout(j.fout);
      localStorage.setItem("token", j.token);
      location.href = "/spelen";
    } catch {
      zetFout("Dat lukte niet. Controleer je internet.");
    }
  };
  if (android === null) return <main />;
  return (
    <main>
      <h1>Bijna binnen</h1>
      {android ? (
        <>
          <p>Tik op de knop om Spelkamer te openen op deze telefoon.</p>
          <a className="knop" href={`intent://inloggen?t=${t}#Intent;scheme=spelkamer;package=eu.spelkamer.app;end`}>Open Spelkamer</a>
          <p className="zacht">Gebeurt er niets? Vul dan de code uit de e-mail in de app in. Heb je de app nog niet, <a href="/">download hem hier</a>.</p>
          {/* Tot iedereen over is: de oude app heette De Spelkast en had een ander adres in Android. */}
          <p className="zacht">Heb je nog de oude app De Spelkast? <a href={`intent://inloggen?t=${t}#Intent;scheme=spelkast;package=nl.jasperkoning.spelkast;end`}>Open die</a>.</p>
        </>
      ) : (
        <>
          <p>Staat Spelkamer op je beginscherm? Open hem daar en vul de code van zes cijfers uit de e-mail in.</p>
          <p className="zacht">Speel je liever in deze browser, log dan hier in. De code uit de e-mail werkt daarna niet meer.</p>
          <button type="button" className="knop" onClick={hier}>Log in deze browser in</button>
        </>
      )}
      {fout && <p className="mis">{fout}</p>}
    </main>
  );
}
