import Link from "next/link";
import { exigerAdmin } from "@/lib/session.ts";
import { adminCRM } from "@/lib/depot.ts";
import { aujourdhui, jour, argent, statutFacture, sante } from "@/lib/crm.ts";
import { actualiserKairos } from "@/lib/kairos.ts";
import PastilleSante from "../PastilleSante.tsx";
import NouveauClient from "./NouveauClient.tsx";

// « Mes clients » (bloc 2, 12 déc. 2026) : chaque client, sa prochaine étape et ce qu'il reste à payer.
export default async function MesClients() {
  await exigerAdmin();
  const crm = await adminCRM();
  const { factures, etapes, tablesManquantes } = crm;
  const ajd = aujourdhui();
  // Les clients qui demandent de l'attention en premier, puis par ordre alphabétique.
  const rang = { agir: 0, surveiller: 1, bien: 2 };
  const aJour = await Promise.all(crm.clients.map((c) => actualiserKairos(c)));
  const clients = aJour.map((c) => ({ ...c, sante: sante(c, crm, ajd) }))
    .sort((a, b) => rang[a.sante.niveau] - rang[b.sante.niveau] || a.entreprise.localeCompare(b.entreprise, "fr"));

  return (
    <>
      <div className="titre-actions">
        <h1 className="titre">Mes <em>clients</em></h1>
        <NouveauClient />
      </div>
      <p className="sous">La fiche de chaque client. La couleur vient des factures, du soutien, des avis, des étapes, du dernier contact et de l'utilisation de Kairos.</p>
      {tablesManquantes && <p className="erreur" style={{ marginBottom: 16 }}>La base n'a pas répondu, ou une migration du CRM manque dans Supabase. Rien n'est perdu : rechargez la page.</p>}
      {clients.length === 0 ? <p className="vide">Aucun client pour l'instant. Créez la première fiche avec « + Nouveau client », ou depuis un prospect arrivé à l'étape « Client ».</p> : (
        <div className="table-defile"><table>
          <thead><tr><th>Client</th><th>Santé</th><th>Depuis</th><th>Prochaine étape</th><th>Reste à payer</th></tr></thead>
          <tbody>
            {clients.map((c) => {
              const fs = factures.filter((f) => f.clientId === c.id);
              const du = fs.filter((f) => !f.payeeLe).reduce((s, f) => s + f.montant, 0);
              const retard = fs.some((f) => statutFacture(f, ajd) === "retard");
              const prochaine = etapes.filter((e) => e.clientId === c.id && !e.faite).sort((a, b) => a.quand.localeCompare(b.quand))[0];
              return (
                <tr key={c.id}>
                  <td><Link href={`/admin/clients/${c.id}`} style={{ textDecoration: "none" }}><b style={{ fontWeight: 500 }}>{c.entreprise}</b><br /><small style={{ color: "var(--sec)" }}>{c.contact}{c.produit ? ` · ${c.produit}` : ""}</small></Link></td>
                  <td><PastilleSante sante={c.sante} raisons /></td>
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
