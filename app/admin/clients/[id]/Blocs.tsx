"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Client, Facture, EtapeClient } from "@/lib/types.ts";
import { aujourdhui, jour, argent, statutFacture, LIBELLE_STATUT, CLASSE_STATUT } from "@/lib/crm.ts";
import ConfirmerSuppression from "../../../ConfirmerSuppression.tsx";

// Les blocs interactifs de la fiche client (12 déc. 2026). Chaque action appelle une route de la console, puis recharge.
async function appel(url: string, methode: string, corps?: object): Promise<string | null> {
  const rep = await fetch(url, { method: methode, headers: { "Content-Type": "application/json" }, body: corps ? JSON.stringify(corps) : undefined });
  if (rep.ok) return null;
  return (await rep.json().catch(() => ({}))).erreur ?? "Une erreur est survenue. Rien n'a changé.";
}

// ---------- Les coordonnées et les notes ----------
export function Infos({ client }: { client: Client }) {
  const router = useRouter();
  const [occupe, setOccupe] = useState(false);
  const [msg, setMsg] = useState("");
  async function enregistrer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setOccupe(true);
    const err = await appel(`/api/admin/clients/${client.id}`, "PATCH", f);
    setOccupe(false);
    setMsg(err ?? "✓ Enregistré");
    if (!err) router.refresh();
    setTimeout(() => setMsg(""), 2500);
  }
  return (
    <form onSubmit={enregistrer}>
      <div className="np-deux">
        <label className="champ"><span>Entreprise</span><input name="entreprise" required minLength={2} maxLength={80} defaultValue={client.entreprise} /></label>
        <label className="champ"><span>Contact</span><input name="contact" maxLength={80} defaultValue={client.contact} /></label>
      </div>
      <div className="np-deux">
        <label className="champ"><span>Courriel</span><input name="courriel" type="email" maxLength={120} defaultValue={client.courriel} /></label>
        <label className="champ"><span>Cellulaire</span><input name="cellulaire" maxLength={20} defaultValue={client.cellulaire} /></label>
      </div>
      <div className="np-deux">
        <label className="champ"><span>Site web</span><input name="siteWeb" maxLength={300} placeholder="emondagejmf.com" defaultValue={client.siteWeb} /></label>
        <label className="champ"><span>Client depuis</span><input name="debut" type="date" defaultValue={client.debut ?? ""} /></label>
      </div>
      <label className="champ"><span>Produit</span><input name="produit" maxLength={40} defaultValue={client.produit} /></label>
      <label className="champ"><span>Notes privées</span><textarea name="notes" maxLength={4000} defaultValue={client.notes} /></label>
      <button className="btn" disabled={occupe}>{occupe ? "Enregistrement…" : "Enregistrer"}</button>
      <span className="ok" style={{ marginLeft: 14 }} role="status">{msg}</span>
    </form>
  );
}

// ---------- Les factures ----------
export function Factures({ clientId, factures, prochainNumero }: { clientId: string; factures: Facture[]; prochainNumero: string }) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);
  const ajd = aujourdhui();
  const total = factures.reduce((s, f) => s + f.montant, 0);
  const paye = factures.filter((f) => f.payeeLe).reduce((s, f) => s + f.montant, 0);

  async function ajouter(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setOccupe(true);
    const err = await appel(`/api/admin/clients/${clientId}/factures`, "POST", {
      numero: f.get("numero"), envoyeeLe: f.get("envoyeeLe"), echeance: f.get("echeance") ?? "",
      montant: Number(String(f.get("montant")).replace(",", ".")), lien: String(f.get("lien") ?? "").trim(), notes: f.get("notes") ?? "",
    });
    setOccupe(false);
    if (err) return setErreur(err);
    form.reset(); setOuvert(false); setErreur("");
    router.refresh();
  }
  async function action(url: string, methode: string, corps?: object, question?: string) {
    if (question && !window.confirm(question)) return;
    const err = await appel(url, methode, corps);
    if (err) window.alert(err); else router.refresh();
  }

  return (
    <>
      <div className="totaux-factures">
        <div><span>Facturé</span><b>{argent(total)}</b></div>
        <div><span>Payé</span><b>{argent(paye)}</b></div>
        <div className={total - paye > 0 ? "du" : ""}><span>Reste à payer</span><b>{argent(total - paye)}</b></div>
      </div>
      {factures.length === 0 ? <p className="vide">Aucune facture suivie pour l'instant.</p> : (
        <div className="table-defile"><table>
          <thead><tr><th>Numéro</th><th>Envoyée</th><th>Échéance</th><th>Montant</th><th>Statut</th><th></th></tr></thead>
          <tbody>
            {factures.map((f) => {
              const s = statutFacture(f, ajd);
              return (
                <tr key={f.id}>
                  <td><span style={{ whiteSpace: "nowrap" }}>{f.lien ? <a href={f.lien} target="_blank" rel="noopener">{f.numero}</a> : f.numero}</span>{f.notes && <><br /><small style={{ color: "var(--sec)" }}>{f.notes}</small></>}</td>
                  <td>{jour(f.envoyeeLe)}</td>
                  <td>{jour(f.echeance)}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{argent(f.montant)}</td>
                  <td><span className={`pastille ${CLASSE_STATUT[s]}`}>{LIBELLE_STATUT[s]}{f.payeeLe ? ` le ${jour(f.payeeLe)}` : ""}</span></td>
                  <td className="actions-ligne">
                    {f.payeeLe
                      ? <button type="button" className="lien" onClick={() => action(`/api/admin/factures/${f.id}`, "PATCH", { payeeLe: null }, `Remettre ${f.numero} comme non payée?`)}>Annuler le paiement</button>
                      : <button type="button" className="lien" onClick={() => action(`/api/admin/factures/${f.id}`, "PATCH", { payeeLe: ajd })}>Marquer payée</button>}
                    <button type="button" className="lien-danger" onClick={() => action(`/api/admin/factures/${f.id}`, "DELETE", undefined, `Retirer ${f.numero} du suivi? Le PDF reste dans votre Drive.`)}>Retirer</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
      )}
      {!ouvert ? <button type="button" className="btn-2" style={{ marginTop: 14 }} onClick={() => setOuvert(true)}>+ Ajouter une facture</button> : (
        <form onSubmit={ajouter} className="form-ligne">
          <div className="np-deux">
            <label className="champ"><span>Numéro</span><input name="numero" required maxLength={30} defaultValue={prochainNumero} /></label>
            <label className="champ"><span>Montant ($)</span><input name="montant" required inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" placeholder="800" /></label>
          </div>
          <div className="np-deux">
            <label className="champ"><span>Envoyée le</span><input name="envoyeeLe" type="date" required defaultValue={ajd} /></label>
            <label className="champ"><span>Échéance</span><input name="echeance" type="date" /></label>
          </div>
          <label className="champ"><span>Lien vers le PDF (Google Drive)</span><input name="lien" type="url" maxLength={500} placeholder="https://drive.google.com/…" /></label>
          <label className="champ"><span>Note</span><input name="notes" maxLength={1000} placeholder="Installation + premier mois, par exemple" /></label>
          <p className="erreur" role="alert">{erreur}</p>
          <div className="supp-boutons" style={{ justifyContent: "flex-start" }}>
            <button className="btn" disabled={occupe}>{occupe ? "Ajout…" : "Ajouter la facture"}</button>
            <button type="button" className="btn-2" onClick={() => { setOuvert(false); setErreur(""); }}>Annuler</button>
          </div>
        </form>
      )}
    </>
  );
}

// ---------- Les prochaines étapes ----------
export function Etapes({ clientId, etapes }: { clientId: string; etapes: EtapeClient[] }) {
  const router = useRouter();
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);
  const ajd = aujourdhui();
  const aFaire = etapes.filter((e) => !e.faite).sort((a, b) => a.quand.localeCompare(b.quand));
  const faites = etapes.filter((e) => e.faite).sort((a, b) => (b.faiteLe ?? "").localeCompare(a.faiteLe ?? ""));

  async function ajouter(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setOccupe(true);
    const err = await appel(`/api/admin/clients/${clientId}/etapes`, "POST", { quand: f.get("quand"), quoi: f.get("quoi") });
    setOccupe(false);
    if (err) return setErreur(err);
    form.reset(); setErreur("");
    router.refresh();
  }
  async function cocher(id: string, faite: boolean) {
    const err = await appel(`/api/admin/etapes/${id}`, "PATCH", { faite });
    if (err) window.alert(err); else router.refresh();
  }
  async function retirer(id: string) {
    if (!window.confirm("Retirer cette étape?")) return;
    const err = await appel(`/api/admin/etapes/${id}`, "DELETE");
    if (err) window.alert(err); else router.refresh();
  }

  const ligne = (e: EtapeClient) => (
    <div className={`etape-c${e.faite ? " faite" : ""}${!e.faite && e.quand < ajd ? " retard" : ""}`} key={e.id}>
      <input type="checkbox" checked={e.faite} onChange={(x) => cocher(e.id, x.target.checked)} aria-label={`Marquer « ${e.quoi} » comme faite`} />
      <div><b>{e.quoi}</b><small>{e.faite ? `Faite le ${jour(e.faiteLe)}` : `${e.quand < ajd ? "En retard · " : ""}${jour(e.quand)}`}</small></div>
      <button type="button" className="reg-retirer" title="Retirer" aria-label={`Retirer « ${e.quoi} »`} onClick={() => retirer(e.id)}>×</button>
    </div>
  );

  return (
    <>
      {aFaire.length === 0 && <p className="vide">Aucune étape à venir.</p>}
      {aFaire.map(ligne)}
      <form onSubmit={ajouter} className="ajout-etape">
        <input name="quand" type="date" required defaultValue={aujourdhui(7)} aria-label="Date" />
        <input name="quoi" required minLength={2} maxLength={200} placeholder="Appel de suivi, demander un avis…" aria-label="Ce qu'il faut faire" />
        <button className="btn" disabled={occupe}>Ajouter</button>
      </form>
      <p className="erreur" role="alert">{erreur}</p>
      {faites.length > 0 && <details className="fermes" style={{ marginTop: 6 }}><summary>Étapes faites ({faites.length})</summary>{faites.map(ligne)}</details>}
    </>
  );
}

// ---------- Supprimer le client ----------
export function SupprimerClient({ id, entreprise, nbFactures }: { id: string; entreprise: string; nbFactures: number }) {
  const router = useRouter();
  return (
    <ConfirmerSuppression
      bouton="Supprimer la fiche client"
      boutonClasse="lien-danger"
      titre={`Supprimer ${entreprise}`}
      pertes={[
        "La fiche du client et vos notes privées.",
        nbFactures ? `Le suivi de ses ${nbFactures} facture${nbFactures > 1 ? "s" : ""} (les PDF restent dans votre Drive).` : "Aucune facture suivie.",
        "Ses prochaines étapes.",
      ]}
      motAEcrire="SUPPRIMER"
      consigneMot="Pour confirmer, écrivez :"
      demanderMotDePasse={false}
      url={`/api/admin/clients/${id}`}
      corps={(mot) => ({ confirmation: mot.trim().toUpperCase() })}
      apres={() => { router.push("/admin/clients"); router.refresh(); }}
    />
  );
}
