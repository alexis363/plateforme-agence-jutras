import { exigerAdmin } from "@/lib/session.ts";
import { adminCRM, adminTout, adminVisitesParMembre, normaliserCellulaire, normaliserCourriel } from "@/lib/depot.ts";
import { dateCourte } from "@/lib/regles.ts";
import RendreClient from "./RendreClient.tsx";
import SupprimerMembre from "./SupprimerMembre.tsx";

export default async function Membres() {
  await exigerAdmin();
  const [{ membres, references }, visites, { clients }] = await Promise.all([adminTout(), adminVisitesParMembre(), adminCRM()]);
  const libres = clients.filter((c) => !c.membreId);
  const fiche = (c: (typeof clients)[number]) => ({ id: c.id, entreprise: c.entreprise, contact: c.contact });
  const liste = membres.filter((m) => m.role === "membre").sort((a, b) => b.creeLe.localeCompare(a.creeLe));

  return (
    <>
      <h1 className="titre">Les <em>ambassadeurs</em></h1>
      <p className="sous">Les personnes inscrites au programme de référence. Leur lien est actif dès l'inscription.</p>
      {liste.length === 0 ? <p className="vide">Aucun ambassadeur pour l'instant.</p> : (
        <div className="table-defile"><table>
          <thead><tr><th>Ambassadeur</th><th>Lien</th><th>Inscrit le</th><th>Visites du lien</th><th>Demandes de rendez-vous</th><th>Clients</th><th>Espace client</th><th></th></tr></thead>
          <tbody>
            {liste.map((m) => {
              const refs = references.filter((r) => r.membreId === m.id);
              const relie = clients.find((c) => c.membreId === m.id);
              // La fiche qui a le même courriel ou le même cellulaire est proposée d'abord.
              const suggeree = libres.find((c) => (c.courriel && normaliserCourriel(c.courriel) === m.courriel) || (c.cellulaire && normaliserCellulaire(c.cellulaire) === normaliserCellulaire(m.cellulaire)));
              return (
                <tr key={m.id}>
                  <td><b style={{ fontWeight: 500 }}>{m.prenom} {m.nom}</b><br /><small style={{ color: "var(--sec)" }}>{m.courriel} · {m.cellulaire}</small></td>
                  <td>{m.confirme ? `/r/${m.slug}` : <span className="pastille p-neutre">Courriel à confirmer</span>}</td>
                  <td>{dateCourte(m.creeLe)}</td>
                  <td>{visites[m.id] ?? 0}</td>
                  <td>{refs.length}</td>
                  <td>{refs.filter((r) => !r.fermee && r.etape >= 5).length}</td>
                  <td><RendreClient compte={{ id: m.id, nom: `${m.prenom} ${m.nom}`, courriel: m.courriel, cellulaire: m.cellulaire }} relie={relie ? fiche(relie) : null} fiches={libres.map(fiche)} suggeree={suggeree?.id ?? ""} /></td>
                  <td><SupprimerMembre id={m.id} nom={`${m.prenom} ${m.nom}`} courriel={m.courriel} nbReferences={refs.length} /></td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
      )}
    </>
  );
}
