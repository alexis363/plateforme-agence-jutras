"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Avis, DemandeSoutien } from "@/lib/types.ts";
import { aujourdhui, jour } from "@/lib/crm.ts";
import { appel } from "./appel.ts";

// Les avis et les demandes de soutien (27 déc. 2026). Les mêmes blocs servent sur la fiche d'un client (un seul client)
// et sur les pages « Avis des clients » et « Soutien » (tous les clients : on choisit dans la liste).
type Choix = { id: string; entreprise: string };

function useAction() {
  const router = useRouter();
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");
  async function agir(url: string, methode: string, corps?: object, question?: string): Promise<boolean> {
    if (question && !window.confirm(question)) return false;
    setOccupe(true);
    const err = await appel(url, methode, corps);
    setOccupe(false);
    setErreur(err ?? "");
    if (!err) router.refresh();
    return !err;
  }
  return { occupe, erreur, agir };
}

function ChoixClient({ clients }: { clients: Choix[] }) {
  if (clients.length === 1) return <input type="hidden" name="client" value={clients[0].id} />;
  return (
    <label className="champ"><span>Client</span>
      <select name="client" required defaultValue="">
        <option value="" disabled>Choisir…</option>
        {clients.map((c) => <option key={c.id} value={c.id}>{c.entreprise}</option>)}
      </select>
    </label>
  );
}

export function ListeAvis({ avis, clients, seul = false }: { avis: Avis[]; clients: Choix[]; seul?: boolean }) {
  const { occupe, erreur, agir } = useAction();
  const [ouvert, setOuvert] = useState(false);
  const nom = (id: string) => clients.find((c) => c.id === id)?.entreprise ?? "?";

  async function ajouter(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (await agir(`/api/admin/clients/${f.get("client")}/avis`, "POST", {
      recuLe: f.get("recuLe"), note: Number(f.get("note")), texte: f.get("texte") ?? "",
      publiable: f.get("publiable") === "on", aRegler: f.get("aRegler") === "on",
    })) setOuvert(false);
  }

  return (
    <>
      {avis.length === 0 && <p className="vide">Aucun avis reçu pour l'instant.</p>}
      {avis.map((a) => (
        <div className="suivi-carte" key={a.id}>
          <div className="suivi-tete">
            {!seul && <Link href={`/admin/clients/${a.clientId}`}><b>{nom(a.clientId)}</b></Link>}
            <span className="etoiles" role="img" aria-label={`${a.note} sur 5`}>{"★".repeat(a.note)}<i>{"★".repeat(5 - a.note)}</i></span>
            <small>{jour(a.recuLe)}</small>
          </div>
          {a.texte && <p>« {a.texte} »</p>}
          <div className="suivi-actions">
            {a.aRegler && <span className="pastille p-alerte">À régler</span>}
            <span className={`pastille ${a.publiable ? "p-ok" : "p-neutre"}`}>{a.publie ? "Sur le site" : a.publiable ? "Publication autorisée" : "Privé"}</span>
            {a.publiable && (
              <button type="button" className={a.publie ? "lien" : "btn-2 btn-publier"} disabled={occupe} onClick={() => agir(`/api/admin/avis/${a.id}`, "PATCH", { publie: !a.publie }, a.publie ? undefined
                : `Publier cet avis sur www.agencejutras.com?\n\n${a.note} sur 5\n« ${a.texte} »\n\nIl sera signé du nom du contact et de l'entreprise (${nom(a.clientId)}). Vérifiez que le client a accepté ce texte exact, sans prix ni gain non mesuré.`)}>{a.publie ? "Retirer du site" : "Publier sur le site"}</button>
            )}
            <button type="button" className="lien" disabled={occupe} onClick={() => agir(`/api/admin/avis/${a.id}`, "PATCH", { aRegler: !a.aRegler })}>{a.aRegler ? "C'est réglé" : "À régler"}</button>
            <button type="button" className="lien" disabled={occupe} onClick={() => agir(`/api/admin/avis/${a.id}`, "PATCH", { publiable: !a.publiable }, a.publiable ? undefined : "Le client a-t-il autorisé par écrit la publication de son avis?")}>{a.publiable ? "Remettre privé" : "Autorisé par écrit"}</button>
            <button type="button" className="lien-danger" disabled={occupe} onClick={() => agir(`/api/admin/avis/${a.id}`, "DELETE", undefined, "Supprimer cet avis?")}>Supprimer</button>
          </div>
        </div>
      ))}
      {!ouvert ? (clients.length > 0 && <button type="button" className="btn-2" style={{ marginTop: 14 }} onClick={() => setOuvert(true)}>+ Inscrire un avis</button>) : (
        <form onSubmit={ajouter} className="form-ligne">
          <ChoixClient clients={clients} />
          <div className="np-deux">
            <label className="champ"><span>Note</span>
              <select name="note" defaultValue="5">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} sur 5</option>)}</select>
            </label>
            <label className="champ"><span>Reçu le</span><input name="recuLe" type="date" required defaultValue={aujourdhui()} /></label>
          </div>
          <label className="champ"><span>Ce que le client a dit</span><textarea name="texte" maxLength={2000} /></label>
          <label className="case"><input type="checkbox" name="aRegler" /> Quelque chose est à régler</label>
          <label className="case"><input type="checkbox" name="publiable" /> Le client a autorisé la publication par écrit</label>
          <div className="supp-boutons" style={{ justifyContent: "flex-start" }}>
            <button className="btn" disabled={occupe}>{occupe ? "Ajout…" : "Inscrire l'avis"}</button>
            <button type="button" className="btn-2" onClick={() => setOuvert(false)}>Annuler</button>
          </div>
        </form>
      )}
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
    </>
  );
}

// Quand demander le prochain avis : une date sur la fiche du client.
export function AvisPrevu({ clientId, valeur }: { clientId: string; valeur: string | null }) {
  const { occupe, erreur, agir } = useAction();
  return (
    <form className="ajout-etape" key={valeur ?? "aucun"} onSubmit={(e) => {
      e.preventDefault();
      agir(`/api/admin/clients/${clientId}`, "PATCH", { avisPrevu: String(new FormData(e.currentTarget).get("quand")) || null });
    }}>
      <label className="note" htmlFor={`avis-${clientId}`} style={{ alignSelf: "center" }}>Demander un avis le</label>
      <input id={`avis-${clientId}`} name="quand" type="date" defaultValue={valeur ?? ""} />
      <button className="btn-2" disabled={occupe}>Enregistrer</button>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
    </form>
  );
}

export function ListeSoutien({ demandes, clients, seul = false }: { demandes: DemandeSoutien[]; clients: Choix[]; seul?: boolean }) {
  const { occupe, erreur, agir } = useAction();
  const [ouvert, setOuvert] = useState(false);
  const ajd = aujourdhui();
  const nom = (id: string) => clients.find((c) => c.id === id)?.entreprise ?? "?";
  const jours = (de: string, a: string) => Math.max(0, Math.round((Date.parse(a) - Date.parse(de)) / 86400e3));
  const duree = (n: number) => (n === 0 ? "le jour même" : `en ${n} jour${n > 1 ? "s" : ""}`);
  // La plus vieille demande ouverte en premier : c'est elle qui attend depuis le plus longtemps.
  const ouvertes = demandes.filter((d) => !d.regleeLe).sort((a, b) => a.ouverteLe.localeCompare(b.ouverteLe));
  const reglees = demandes.filter((d) => d.regleeLe).sort((a, b) => b.regleeLe!.localeCompare(a.regleeLe!));

  async function ajouter(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (await agir(`/api/admin/clients/${f.get("client")}/soutien`, "POST", { ouverteLe: f.get("ouverteLe"), sujet: f.get("sujet"), details: f.get("details") ?? "" })) setOuvert(false);
  }

  const carte = (d: DemandeSoutien) => {
    const n = jours(d.ouverteLe, ajd);
    return (
      <div className="suivi-carte" key={d.id}>
        <div className="suivi-tete">
          <b>{d.sujet}</b>
          {!seul && <Link href={`/admin/clients/${d.clientId}`}>{nom(d.clientId)}</Link>}
          <small>{jour(d.ouverteLe)}{d.parClient ? " · écrite par le client" : ""}</small>
        </div>
        {d.details && <p>{d.details}</p>}
        <div className="suivi-actions">
          {d.regleeLe
            ? <span className="pastille p-ok">Réglée {duree(jours(d.ouverteLe, d.regleeLe))}</span>
            : <span className={`pastille ${n >= 7 ? "p-alerte" : "p-cours"}`}>{n === 0 ? "Ouverte aujourd'hui" : `Ouverte depuis ${n} jour${n > 1 ? "s" : ""}`}</span>}
          <button type="button" className="lien" disabled={occupe} onClick={() => agir(`/api/admin/soutien/${d.id}`, "PATCH", { reglee: !d.regleeLe })}>{d.regleeLe ? "Rouvrir" : "Marquer réglée"}</button>
          <button type="button" className="lien-danger" disabled={occupe} onClick={() => agir(`/api/admin/soutien/${d.id}`, "DELETE", undefined, `Supprimer la demande « ${d.sujet} »?`)}>Supprimer</button>
        </div>
      </div>
    );
  };

  return (
    <>
      {ouvertes.length === 0 && <p className="vide">Aucune demande ouverte.</p>}
      {ouvertes.map(carte)}
      {!ouvert ? (clients.length > 0 && <button type="button" className="btn-2" style={{ marginTop: 14 }} onClick={() => setOuvert(true)}>+ Inscrire une demande</button>) : (
        <form onSubmit={ajouter} className="form-ligne">
          <ChoixClient clients={clients} />
          <label className="champ"><span>Sujet</span><input name="sujet" required minLength={2} maxLength={150} placeholder="La dictée comprend mal les noms de rue" /></label>
          <label className="champ"><span>Détails</span><textarea name="details" maxLength={2000} /></label>
          <label className="champ"><span>Reçue le</span><input name="ouverteLe" type="date" required defaultValue={ajd} max={ajd} /></label>
          <div className="supp-boutons" style={{ justifyContent: "flex-start" }}>
            <button className="btn" disabled={occupe}>{occupe ? "Ajout…" : "Inscrire la demande"}</button>
            <button type="button" className="btn-2" onClick={() => setOuvert(false)}>Annuler</button>
          </div>
        </form>
      )}
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      {reglees.length > 0 && <details className="fermes" style={{ marginTop: 14 }}><summary>Demandes réglées ({reglees.length})</summary>{reglees.map(carte)}</details>}
    </>
  );
}
