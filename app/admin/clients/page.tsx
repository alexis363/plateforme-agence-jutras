import Link from "next/link";
import { exigerAdmin } from "@/lib/session.ts";
import { adminCRM } from "@/lib/depot.ts";
import { aujourdhui, jour, argent, statutFacture } from "@/lib/crm.ts";
import NouveauClient from "./NouveauClient.tsx";

// « Mes clients » (bloc 2, 12 déc. 2026) : chaque client, sa prochaine étape et ce qu'il reste à payer.
export default async function MesClients() {
  await exigerAdmin();
  const { clients, factures, etapes, tablesManquantes } = await adminCRM();
  const ajd = aujourdhui();

  return (
    <>
      <div className="titre-actions">
        <h1 className="titre">Mes <em>clients</em></h1>
        <NouveauClient />
      </div>
      <p className="sous">La fiche de chaque client : ses factures envoyées et ses prochaines étapes.</p>
      {tablesManquantes && <p className="erreur" style={{ marginBottom: 16 }}>Les tables du CRM n'existent pas encore dans Supabase : exécutez `migration-2026-12-12-clients.sql`.</p>}
      {clients.length === 0 ? <p className="vide">Aucun client pour l'instant. Créez la première fiche avec « + Nouveau client », ou depuis un prospect arrivé à l'étape « Client ».</p> : (
        <div className="table-defile"><table>
          <thead><tr><th>Client</th><th>Depuis</th><th>Prochaine étape</th><th>Reste à payer</th></tr></thead>
          <tbody>
            {clients.map((c) => {
              const fs = factures.filter((f) => f.clientId === c.id);
              const du = fs.filter((f) => !f.payeeLe).reduce((s, f) => s + f.montant, 0);
              const retard = fs.some((f) => statutFacture(f, ajd) === "retard");
              const prochaine = etapes.filter((e) => e.clientId === c.id && !e.faite).sort((a, b) => a.quand.localeCompare(b.quand))[0];
              return (
                <tr key={c.id}>
                  <td><Link href={`/admin/clients/${c.id}`} style={{ textDecoration: "none" }}><b style={{ fontWeight: 500 }}>{c.entreprise}</b><br /><small style={{ color: "var(--sec)" }}>{c.contact}{c.produit ? ` · ${c.produit}` : ""}</small></Link></td>
                  <td>{jour(c.debut)}</td>
                  <td>{prochaine ? <span className={prochaine.quand < ajd ? "erreur" : ""} style={{ margin: 0 }}>{jour(prochaine.quand)} · {prochaine.quoi}</span> : <span style={{ color: "var(--sec)" }}>—</span>}</td>
                  <td>{du ? <span className={`pastille ${retard ? "p-alerte" : "p-cours"}`}>{argent(du)}{retard ? " · en retard" : ""}</span> : <span className="pastille p-ok">À jour</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
      )}
    </>
  );
}
