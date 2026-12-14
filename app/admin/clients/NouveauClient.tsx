"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { aujourdhui } from "@/lib/crm.ts";

type Prerempli = { refId: string | null; entreprise: string; contact: string; courriel: string; cellulaire: string; siteWeb: string; notes: string };

// Créer une fiche client : à la main (« + Nouveau client ») ou depuis un prospect arrivé à « Client » (12 déc. 2026).
export default function NouveauClient({ bouton = "+ Nouveau client", classe = "btn", prerempli }: { bouton?: string; classe?: string; prerempli?: Prerempli }) {
  const router = useRouter();
  const fenetre = useRef<HTMLDialogElement>(null);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");
  const p = prerempli;

  async function creer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setOccupe(true);
    setErreur("");
    const rep = await fetch("/api/admin/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        refId: p?.refId ?? null, entreprise: f.get("entreprise"), contact: f.get("contact") ?? "", courriel: f.get("courriel") ?? "",
        cellulaire: f.get("cellulaire") ?? "", siteWeb: f.get("siteWeb") ?? "", produit: f.get("produit") ?? "Kairos", debut: f.get("debut") ?? "", notes: f.get("notes") ?? "",
      }),
    });
    const corps = await rep.json().catch(() => ({}));
    setOccupe(false);
    if (!rep.ok) return setErreur(corps.erreur ?? "Une erreur est survenue. Rien n'a été créé.");
    fenetre.current?.close();
    router.push(`/admin/clients/${corps.id}`);
  }

  return (
    <>
      <button type="button" className={classe} onClick={() => { setErreur(""); fenetre.current?.showModal(); }}>{bouton}</button>
      <dialog ref={fenetre} className="suppression nouveau-prospect" aria-labelledby="nc-titre">
        <h2 id="nc-titre">Nouveau client</h2>
        <form onSubmit={creer}>
          <label className="champ"><span>Entreprise</span><input name="entreprise" required minLength={2} maxLength={80} defaultValue={p?.entreprise} autoFocus /></label>
          <div className="np-deux">
            <label className="champ"><span>Contact</span><input name="contact" maxLength={80} defaultValue={p?.contact} /></label>
            <label className="champ"><span>Cellulaire</span><input name="cellulaire" inputMode="tel" maxLength={20} defaultValue={p?.cellulaire} /></label>
          </div>
          <div className="np-deux">
            <label className="champ"><span>Courriel</span><input name="courriel" type="email" maxLength={120} defaultValue={p?.courriel} /></label>
            <label className="champ"><span>Client depuis</span><input name="debut" type="date" defaultValue={aujourdhui()} /></label>
          </div>
          <div className="np-deux">
            <label className="champ"><span>Site web</span><input name="siteWeb" maxLength={300} placeholder="emondagejmf.com" defaultValue={p?.siteWeb} /></label>
            <label className="champ"><span>Produit</span><input name="produit" maxLength={40} defaultValue="Kairos" /></label>
          </div>
          <label className="champ"><span>Notes privées</span><textarea name="notes" maxLength={4000} defaultValue={p?.notes} /></label>
          <p className="erreur" role="alert">{erreur}</p>
          <div className="supp-boutons">
            <button type="button" className="btn-2" onClick={() => fenetre.current?.close()}>Annuler</button>
            <button className="btn" disabled={occupe}>{occupe ? "Création…" : "Créer la fiche client"}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
