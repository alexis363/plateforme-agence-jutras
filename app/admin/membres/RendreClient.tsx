"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { appel } from "../appel.ts";

type Fiche = { id: string; entreprise: string; contact: string };
type Compte = { id: string; nom: string; courriel: string; cellulaire: string };

// « Rendre client » (30 déc. 2026) : relie le compte à une fiche client. Les coordonnées s'affichent, parce que
// l'inscription ne vérifie pas le courriel : c'est Alexis qui confirme que c'est la bonne personne.
export default function RendreClient({ compte, relie, fiches, suggeree }: { compte: Compte; relie: Fiche | null; fiches: Fiche[]; suggeree: string }) {
  const router = useRouter();
  const fenetre = useRef<HTMLDialogElement>(null);
  const [choix, setChoix] = useState(suggeree || "nouvelle");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");
  const url = `/api/admin/membres/${compte.id}/client`;

  async function envoyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const entreprise = new FormData(e.currentTarget).get("entreprise");
    setOccupe(true);
    const err = await appel(url, "POST", choix === "nouvelle" ? { entreprise } : { clientId: choix });
    setOccupe(false);
    if (err) return setErreur(err);
    fenetre.current?.close();
    router.refresh();
  }
  async function fermerAcces() {
    if (!window.confirm(`Fermer l'espace client de ${compte.nom}? Sa fiche, ses factures et son espace ambassadeur restent.`)) return;
    const err = await appel(url, "DELETE");
    if (err) window.alert(err); else router.refresh();
  }

  if (relie)
    return (
      <div className="acces-client">
        <Link className="pastille p-ok" href={`/admin/clients/${relie.id}`}>Client · {relie.entreprise}</Link>
        <button type="button" className="lien-danger" onClick={fermerAcces}>Fermer l'accès</button>
      </div>
    );
  return (
    <>
      <button type="button" className="btn-2" style={{ whiteSpace: "nowrap" }} onClick={() => { setErreur(""); setChoix(suggeree || "nouvelle"); fenetre.current?.showModal(); }}>Rendre client</button>
      <dialog ref={fenetre} className="suppression" aria-labelledby={`rc-${compte.id}`}>
        <h2 id={`rc-${compte.id}`}>Rendre {compte.nom} client</h2>
        <p>Vérifiez que c'est la bonne personne : elle verra les factures de cette entreprise.</p>
        <p><b style={{ fontWeight: 500 }}>{compte.courriel}</b><br />{compte.cellulaire}</p>
        <form onSubmit={envoyer}>
          <label className="champ"><span>Fiche client</span>
            <select value={choix} onChange={(e) => setChoix(e.target.value)}>
              {fiches.map((f) => <option key={f.id} value={f.id}>{f.entreprise}{f.contact ? ` · ${f.contact}` : ""}</option>)}
              <option value="nouvelle">+ Nouvelle fiche client</option>
            </select>
          </label>
          {choix === "nouvelle" && <label className="champ"><span>Nom de l'entreprise</span><input name="entreprise" required minLength={2} maxLength={80} /></label>}
          <p className="erreur" role="alert">{erreur}</p>
          <div className="supp-boutons">
            <button type="button" className="btn-2" onClick={() => fenetre.current?.close()}>Annuler</button>
            <button className="btn" disabled={occupe}>{occupe ? "Un instant…" : "Ouvrir son espace client"}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
