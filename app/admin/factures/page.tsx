import Link from "next/link";
import { exigerAdmin } from "@/lib/session.ts";
import { adminCRM } from "@/lib/depot.ts";
import { aujourdhui, jour, argent, statutFacture, LIBELLE_STATUT, CLASSE_STATUT, type StatutFacture } from "@/lib/crm.ts";

const FILTRES: [string, string, (s: StatutFacture) => boolean][] = [
  ["a-payer", "À payer", (s) => s !== "payee"],
  ["retard", "En retard", (s) => s === "retard"],
  ["payees", "Payées", (s) => s === "payee"],
  ["toutes", "Toutes", () => true],
];

// « Factures » (12 déc. 2026) : toutes les factures envoyées, tous clients confondus. Le PDF reste dans le Drive.
export default async function ToutesLesFactures({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  await exigerAdmin();
  const { f = "a-payer" } = await searchParams;
  const { clients, factures } = await adminCRM();
  const ajd = aujourdhui();
  const filtre = FILTRES.find(([cle]) => cle === f) ?? FILTRES[0];
  const liste = factures.filter((x) => filtre[2](statutFacture(x, ajd)));
  const nom = (id: string) => clients.find((c) => c.id === id)?.entreprise ?? "?";
  const du = factures.filter((x) => !x.payeeLe).reduce((s, x) => s + x.montant, 0);

  return (
    <>
      <h1 className="titre">Les <em>factures</em></h1>
      <p className="sous">Ce qui a été envoyé et ce qui reste à payer : {argent(du)}. On ajoute une facture depuis la fiche du client.</p>
      <div className="filtres">
        {FILTRES.map(([cle, texte, test]) => (
          <Link key={cle} href={`/admin/factures?f=${cle}`} className={`filtre${cle === filtre[0] ? " actif" : ""}`}>{texte} ({factures.filter((x) => test(statutFacture(x, ajd))).length})</Link>
        ))}
      </div>
      {liste.length === 0 ? <p className="vide">Aucune facture ici.</p> : (
        <div className="table-defile"><table>
          <thead><tr><th>Numéro</th><th>Client</th><th>Envoyée</th><th>Échéance</th><th>Montant</th><th>Statut</th></tr></thead>
          <tbody>
            {liste.map((x) => {
              const s = statutFacture(x, ajd);
              return (
                <tr key={x.id}>
                  <td style={{ whiteSpace: "nowrap" }}>{x.lien ? <a href={x.lien} target="_blank" rel="noopener">{x.numero}</a> : x.numero}</td>
                  <td><Link href={`/admin/clients/${x.clientId}`}>{nom(x.clientId)}</Link></td>
                  <td>{jour(x.envoyeeLe)}</td>
                  <td>{jour(x.echeance)}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{argent(x.montant)}</td>
                  <td><span className={`pastille ${CLASSE_STATUT[s]}`}>{LIBELLE_STATUT[s]}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
      )}
    </>
  );
}
