"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ETAPES } from "@/lib/regles.ts";

// « + Nouveau prospect » : une fiche créée à la main, pour un prospect venu sans ambassadeur (12 déc. 2026).
export default function NouveauProspect() {
  const router = useRouter();
  const fenetre = useRef<HTMLDialogElement>(null);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");

  async function creer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setOccupe(true);
    setErreur("");
    const rep = await fetch("/api/admin/references", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prenom: f.get("prenom"), nom: f.get("nom") ?? "", entreprise: f.get("entreprise"), cellulaire: f.get("cellulaire") ?? "",
        courriel: f.get("courriel") ?? "", siteWeb: f.get("siteWeb") ?? "", casseTete: f.get("casseTete") ?? "", notes: f.get("notes") ?? "", etape: Number(f.get("etape")),
      }),
    });
    const corps = await rep.json().catch(() => ({}));
    setOccupe(false);
    if (!rep.ok) return setErreur(corps.erreur ?? "Une erreur est survenue. Rien n'a été créé.");
    form.reset();
    fenetre.current?.close();
    router.refresh();
  }

  return (
    <>
      <button type="button" className="btn" onClick={() => { setErreur(""); fenetre.current?.showModal(); }}>+ Nouveau prospect</button>
      <dialog ref={fenetre} className="suppression nouveau-prospect" aria-labelledby="np-titre">
        <h2 id="np-titre">Nouveau prospect</h2>
        <p className="note" style={{ marginTop: -6 }}>Une fiche ajoutée à la main, sans ambassadeur : aucune récompense à verser.</p>
        <form onSubmit={creer}>
          <div className="np-deux">
            <label className="champ"><span>Prénom</span><input name="prenom" required maxLength={40} autoFocus /></label>
            <label className="champ"><span>Nom</span><input name="nom" maxLength={40} /></label>
          </div>
          <label className="champ"><span>Nom de l'entreprise</span><input name="entreprise" required minLength={2} maxLength={80} /></label>
          <div className="np-deux">
            <label className="champ"><span>Cellulaire</span><input name="cellulaire" inputMode="tel" placeholder="418-555-0123" /></label>
            <label className="champ"><span>Courriel</span><input name="courriel" type="email" maxLength={120} /></label>
          </div>
          <label className="champ"><span>Site web</span><input name="siteWeb" maxLength={300} placeholder="emondagejmf.com" /></label>
          <label className="champ"><span>Étape</span>
            <select name="etape" defaultValue="1">
              {ETAPES.slice(0, 5).map((e, i) => <option key={e} value={i + 1}>{i + 1}. {e}</option>)}
            </select>
          </label>
          <label className="champ"><span>Son plus gros casse-tête</span><textarea name="casseTete" maxLength={600} /></label>
          <label className="champ"><span>Notes privées</span><textarea name="notes" maxLength={2000} placeholder="Comment vous l'avez connu, quoi lui dire au prochain appel…" /></label>
          <p className="erreur" role="alert">{erreur}</p>
          <div className="supp-boutons">
            <button type="button" className="btn-2" onClick={() => fenetre.current?.close()}>Annuler</button>
            <button className="btn" disabled={occupe}>{occupe ? "Création…" : "Créer la fiche"}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
