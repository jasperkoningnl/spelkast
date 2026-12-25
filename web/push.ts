"use client";
import type { Staat } from "./staat";

export const kanMelden = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export const magMelden = () => kanMelden() && Notification.permission === "granted";

const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

// Meldt dit toestel aan. Moet op iPhone beginnen met een tik van de speler, want anders vraagt iOS geen toestemming.
export async function meldAan(st: Staat): Promise<boolean> {
  if (!kanMelden() || (await Notification.requestPermission()) !== "granted") return false;
  const sw = await navigator.serviceWorker.ready;
  const abonnement =
    (await sw.pushManager.getSubscription()) ??
    (await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes((await st.haal<{ sleutel: string }>("webpush")).sleutel) }));
  await st.stuur("webpush", { abonnement });
  return true;
}
export async function meldAf(st: Staat) {
  if (!kanMelden()) return;
  const a = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (!a) return;
  await st.stuur("webpush/weg", { endpoint: a.endpoint });
  await a.unsubscribe();
}
