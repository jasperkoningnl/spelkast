import { Paneel } from "./paneel";
import "./beheer.css";

export const metadata = { title: "Beheer Spelkamer", robots: { index: false, follow: false } };

export default function Beheer() {
  return <Paneel />;
}
