import { redirect } from "next/navigation";
import { membreConnecte, accueilDe } from "@/lib/session.ts";

export default async function Accueil() {
  const m = await membreConnecte();
  redirect(!m ? "/connexion" : await accueilDe(m));
}
