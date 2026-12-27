import Cadre from "../Cadre.tsx";
import { exigerAdmin } from "@/lib/session.ts";
import { adminTout, adminCRM } from "@/lib/depot.ts";
import Recherche from "./Recherche.tsx";

export const dynamic = "force-dynamic";

export default async function Console({ children }: { children: React.ReactNode }) {
  const admin = await exigerAdmin();
  const [{ references }, { soutien }] = await Promise.all([adminTout(), adminCRM()]);
  const aTraiter = references.filter((r) => !r.fermee && (r.etape === 1 || r.etape === 5)).length;
  return (
    <Cadre
      membre={admin}
      etiquette="Console"
      tete={<Recherche />}
      entrees={[
        { href: "/admin", texte: "Aujourd'hui", icone: "soleil" },
        { href: "/admin/references", texte: "Mes prospects", icone: "lien", groupe: "Programme de référence", nb: aTraiter },
        { href: "/admin/membres", texte: "Ambassadeurs", icone: "personne", groupe: "Programme de référence" },
        { href: "/admin/clients", texte: "Mes clients", icone: "groupe", groupe: "Clients" },
        { href: "/admin/suivis", texte: "Suivis", icone: "calendrier", groupe: "Clients" },
        { href: "/admin/avis", texte: "Avis des clients", icone: "etoile", groupe: "Clients" },
        { href: "/admin/factures", texte: "Factures", icone: "facture", groupe: "Argent et soutien" },
        { href: "/admin/soutien", texte: "Soutien", icone: "bulle", groupe: "Argent et soutien", nb: soutien.filter((d) => !d.regleeLe).length },
        { href: "/admin/reglages", texte: "Réglages", icone: "reglages", groupe: "Agence" },
      ]}
    >
      {children}
    </Cadre>
  );
}
