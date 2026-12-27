"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Client, SemaineKairos } from "@/lib/types.ts";
import { aujourdhui, jour } from "@/lib/crm.ts";
import { appel } from "../../appel.ts";

// L'état de Kairos chez un client (27 déc. 2026) : des nombres et des dates, jamais ses demandes ni ses clients.
const CANAUX: Record<string, string> = { telephone: "Téléphone", courriel: "Courriel", messenger: "Messenger", meta: "Publicité Facebook" };
const BRANCHEMENTS = [["twilio", "Téléphone"], ["courriel", "Courriel"], ["meta", "Messenger"], ["quickbooks", "QuickBooks"]] as const;
const LOCAL = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" });

function depuis(iso: string | null): string {
  if (!iso) return "Jamais";
  const n = Math.round((Date.parse(aujourdhui()) - Date.parse(LOCAL.format(new Date(iso)))) / 86400e3);
  return n <= 0 ? "Aujourd'hui" : n === 1 ? "Hier" : `Il y a ${n} jours`;
}

export default function Kairos({ client: c, semaines, panne, branche }: { client: Client; semaines: SemaineKairos[]; panne: boolean; branche: boolean }) {
  const router = useRouter();
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");
  const [liste, setListe] = useState<{ id: string; nom: string; demo: boolean }[] | null>(null);

  async function agir(methode: string, corps?: object) {
    setOccupe(true);
    const err = await appel(`/api/admin/clients/${c.id}/kairos`, methode, corps);
    setOccupe(false);
    setErreur(err ?? "");
    if (!err) { setListe(null); router.refresh(); }
  }
  async function ouvrir() {
    setOccupe(true);
    const rep = await fetch("/api/admin/kairos").catch(() => null);
    const d = await rep?.json().catch(() => null);
    setOccupe(false);
    if (rep?.ok && d) { setErreur(""); setListe(d.entreprises); } else setErreur(d?.erreur ?? "Pas de connexion.");
  }

  const u = c.kairosEtat;
  const debut = semaines.findLastIndex((s) => s.demandes + s.devisCrees + s.devisEnvoyes > 0); // on cache les semaines vides d'avant ses débuts
  const canaux = Object.entries(u?.canaux30 ?? {}).sort((a, b) => b[1] - a[1]);

  return (
    <>
      {!branche && <p className="note">Pas encore branché : la clé de Kairos manque dans les réglages de Vercel.</p>}
      {branche && !c.kairosId && !liste && <p className="note">Reliez ce client à son entreprise dans Kairos pour voir s'il s'en sert.</p>}
      {panne && <p className="erreur" role="status">Kairos ne répond pas en ce moment.{u ? " Voici les derniers chiffres connus." : ""}</p>}
      {c.kairosId && u && (
        <>
          <p className="kairos-activite">Dernière activité : <b>{depuis(u.derniereActivite)}</b> · Dernière demande reçue : <b>{depuis(u.derniereDemande)}</b></p>
          <div className="table-defile"><table className="table-simple">
            <thead><tr><th></th><th>7 jours</th><th>30 jours</th></tr></thead>
            <tbody>
              <tr><td>Demandes reçues</td><td>{u.jours7.demandes}</td><td>{u.jours30.demandes}</td></tr>
              <tr><td>Devis créés</td><td>{u.jours7.devisCrees}</td><td>{u.jours30.devisCrees}</td></tr>
              <tr><td>Devis envoyés</td><td>{u.jours7.devisEnvoyes}</td><td>{u.jours30.devisEnvoyes}</td></tr>
            </tbody>
          </table></div>
          <p className="note">En ce moment : {u.demandesOuvertes} demande{u.demandesOuvertes > 1 ? "s" : ""} en cours, {u.devisEnAttente} devis pas encore envoyé{u.devisEnAttente > 1 ? "s" : ""}.
            {canaux.length > 0 && <> Demandes des 30 derniers jours : {canaux.map(([k, n]) => `${CANAUX[k] ?? k} ${n}`).join(", ")}.</>}</p>
          <div className="suivi-actions">
            {BRANCHEMENTS.map(([k, nom]) => <span key={k} className={`pastille ${u.branchements[k] ? "p-ok" : "p-neutre"}`}>{nom} : {u.branchements[k] ? "branché" : "non branché"}</span>)}
          </div>
          {debut >= 0 && (
            <details className="fermes" style={{ marginTop: 14 }}><summary>Semaine par semaine</summary>
              <div className="table-defile" style={{ marginTop: 10 }}><table className="table-simple">
                <thead><tr><th>Semaine du</th><th>Demandes</th><th>Devis créés</th><th>Devis envoyés</th></tr></thead>
                <tbody>{semaines.slice(0, debut + 1).map((s) => <tr key={s.debut}><td>{jour(s.debut)}</td><td>{s.demandes}</td><td>{s.devisCrees}</td><td>{s.devisEnvoyes}</td></tr>)}</tbody>
              </table></div>
            </details>
          )}
        </>
      )}
      {branche && !liste && (
        <div className="suivi-actions" style={{ marginTop: 14 }}>
          {c.kairosId && <button type="button" className="lien" disabled={occupe} onClick={() => agir("POST")}>{occupe ? "Lecture…" : "Actualiser"}</button>}
          <button type="button" className={c.kairosId ? "lien" : "btn-2"} disabled={occupe} onClick={ouvrir}>{c.kairosId ? "Réglages" : "Relier à Kairos"}</button>
          {c.kairosLuLe && <small className="note" style={{ margin: 0 }}>Lu à {new Date(c.kairosLuLe).toLocaleTimeString("fr-CA", { timeZone: "America/Toronto", hour: "2-digit", minute: "2-digit" })}, le {jour(LOCAL.format(new Date(c.kairosLuLe)))}</small>}
        </div>
      )}
      {liste && (
        <form className="form-ligne" onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget), kairosId = String(f.get("entreprise")) || null;
          if (c.kairosId && kairosId !== c.kairosId && !window.confirm("Changer d'entreprise efface les chiffres gardés ici pour ce client. Continuer?")) return;
          agir("PUT", { kairosId, silence: Number(f.get("silence")) });
        }}>
          <div className="np-deux">
            <label className="champ"><span>Son entreprise dans Kairos</span>
              <select name="entreprise" defaultValue={c.kairosId ?? ""}>
                <option value="">Aucune</option>
                {liste.map((x) => <option key={x.id} value={x.id}>{x.nom}{x.demo ? " (démonstration)" : ""}</option>)}
              </select>
            </label>
            <label className="champ"><span>M'avertir après (jours sans activité)</span><input name="silence" type="number" min={1} max={365} required defaultValue={c.kairosSilence ?? 7} /></label>
          </div>
          <div className="supp-boutons" style={{ justifyContent: "flex-start" }}>
            <button className="btn" disabled={occupe}>{occupe ? "Enregistrement…" : "Enregistrer"}</button>
            <button type="button" className="btn-2" onClick={() => setListe(null)}>Annuler</button>
          </div>
        </form>
      )}
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
    </>
  );
}
