"use client";
import { useEffect, useState } from "react";

export function Uitnodiging({ code }: { code: string }) {
  const [soort, zet] = useState<"android" | "apple" | "anders" | null>(null);
  useEffect(() => zet(/android/i.test(navigator.userAgent) ? "android" : /iphone|ipad|ipod/i.test(navigator.userAgent) ? "apple" : "anders"), []);
  const [van, zetVan] = useState("");
  useEffect(() => zetVan(new URLSearchParams(location.search).get("van")?.replace(/\D/g, "") ?? ""), []);
  const browser = `/spelen?k=${code}${van ? `&van=${van}` : ""}`;
  if (soort === null) return <main />;
  return (
    <main>
      <h1>Je bent uitgenodigd</h1>
      <p>Iemand wil met je spelen in Spelkamer: elke dag nieuwe puzzels, en spellen tegen elkaar.</p>
      <p className="zacht">De code van de kamer is</p>
      <p className="kamercode">{code}</p>
      {soort === "android" ? (
        <>
          <a className="knop" href={`intent://k/${code}${van ? `?van=${van}` : ""}#Intent;scheme=spelkamer;package=eu.spelkamer.app;S.browser_fallback_url=${encodeURIComponent(`https://spelkamer.eu/`)};end`}>Open in de app</a>
          <p className="zacht">Heb je de app nog niet? Dan kom je bij de download. Vul de code daarna in bij Profiel, Kamers. Of <a href={browser}>speel in de browser</a>.</p>
        </>
      ) : soort === "apple" ? (
        <>
          <p>Staat Spelkamer op je beginscherm? Open hem daar en vul de code in bij Profiel, Kamers.</p>
          <a className="knop" href={browser}>Speel in deze browser</a>
        </>
      ) : (
        <a className="knop" href={browser}>Speel in de browser</a>
      )}
    </main>
  );
}
