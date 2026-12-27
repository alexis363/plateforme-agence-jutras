import Link from "next/link";
import { exigerAdmin } from "@/lib/session.ts";
import { adminCRM } from "@/lib/depot.ts";
import { aujourdhui, jour } from "@/lib/crm.ts";
import { ListeAvis } from "../Suivi.tsx";

// « Avis des clients » (27 déc. 2026) : ce qu'ils disent du service, et quand le leur demander.
export default async function PageAvis() {
  await exigerAdmin();
  const { clients, avis } = await adminCRM();
  const ajd = aujourdhui();
  const aDemander = clients.filter((c) => c.avisPrevu).sort((a, b) => a.avisPrevu!.localeCompare(b.avisPrevu!));
  const moyenne = avis.length ? avis.reduce((s, a) => s + a.note, 0) / avis.length : 0;

  return (
    <>
      <h1 className="titre">Avis des <em>clients</em></h1>
      <p className="sous">
        {avis.length ? `${avis.length} avis reçu${avis.length > 1 ? "s" : ""}, ${moyenne.toLocaleString("fr-CA", { maximumFractionDigits: 1 })} sur 5 en moyenne. ` : ""}
        Une fois autorisé par écrit, un avis peut être publié sur le site. La section du site apparaît avec le premier avis publié.
      </p>
      <div className="deux">
        <div className="bloc">
          <h2>Avis reçus</h2>
          <ListeAvis avis={avis} clients={clients.map(({ id, entreprise }) => ({ id, entreprise }))} />
        </div>
        <div className="bloc">
          <h2>À demander</h2>
          {aDemander.length === 0 && <p className="vide">Aucune demande prévue. La date se choisit sur la fiche du client.</p>}
          {aDemander.map((c) => (
            <div className="tache" key={c.id}>
              <div className="t-txt"><b>{c.entreprise}</b><small>{c.avisPrevu! < ajd ? "En retard · " : ""}{jour(c.avisPrevu)}</small></div>
              <Link className="lien" href={`/admin/clients/${c.id}`}>Ouvrir</Link>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
