import Link from "next/link";
import { exigerAdmin } from "@/lib/session.ts";
import { adminCRM } from "@/lib/depot.ts";
import { aujourdhui, jour } from "@/lib/crm.ts";

// « Suivis » (12 déc. 2026) : les prochaines étapes de tous les clients, la plus proche en haut.
// On les ajoute et on les coche depuis la fiche du client.
export default async function Suivis() {
  await exigerAdmin();
  const { clients, etapes } = await adminCRM();
  const ajd = aujourdhui();
  const nom = (id: string) => clients.find((c) => c.id === id)?.entreprise ?? "?";
  const aFaire = etapes.filter((e) => !e.faite).sort((a, b) => a.quand.localeCompare(b.quand));
  const groupes: [string, typeof aFaire][] = [
    ["En retard", aFaire.filter((e) => e.quand < ajd)],
    ["Aujourd'hui et cette semaine", aFaire.filter((e) => e.quand >= ajd && e.quand <= aujourdhui(7))],
    ["Plus tard", aFaire.filter((e) => e.quand > aujourdhui(7))],
  ];

  return (
    <>
      <h1 className="titre">Les <em>suivis</em></h1>
      <p className="sous">Les prochaines étapes de vos clients. On les ajoute et on les coche dans la fiche du client.</p>
      {aFaire.length === 0 && <p className="vide">Aucune étape à venir. Ajoutez-en une depuis la fiche d'un client.</p>}
      {groupes.filter(([, l]) => l.length).map(([titre, l]) => (
        <div className="bloc" key={titre} style={{ marginBottom: 16 }}>
          <h2>{titre}</h2>
          {l.map((e) => (
            <div className="tache" key={e.id}>
              <div className="t-txt"><b>{e.quoi}</b><small>{nom(e.clientId)} · {jour(e.quand)}</small></div>
              <Link className="lien" href={`/admin/clients/${e.clientId}`}>Ouvrir</Link>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
