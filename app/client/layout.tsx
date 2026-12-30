import Cadre from "../Cadre.tsx";
import { exigerClient } from "@/lib/session.ts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Espace client · Agence Jutras" };

// L'espace client (30 déc. 2026). On vouvoie les clients ; on tutoie seulement les ambassadeurs, dans leur espace.
export default async function EspaceClient({ children }: { children: React.ReactNode }) {
  const { membre } = await exigerClient();
  return (
    <Cadre
      membre={membre}
      etiquette="Espace client"
      bascule="client"
      entrees={[
        { href: "/client", texte: "Accueil", icone: "accueil", groupe: "Espace client", agence: true },
        { href: "/client/factures", texte: "Mes factures", icone: "facture", groupe: "Espace client", agence: true },
        { href: "/client/soutien", texte: "Soutien", icone: "bulle", groupe: "Espace client", agence: true },
        { href: "/client/profil", texte: "Mon profil", icone: "personne", groupe: "Espace client", agence: true },
      ]}
      pied={<div className="statut-compte"><b>Besoin d'aide ?</b><a href="tel:+15813491258">581-349-1258</a><a href="mailto:alexis@agencejutras.com">alexis@agencejutras.com</a></div>}
    >
      {children}
    </Cadre>
  );
}
