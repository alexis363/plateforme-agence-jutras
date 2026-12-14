"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

// Le site web d'un prospect ou d'un client, à voir et à changer depuis sa fiche (13 déc. 2026).
// `url` : la route PATCH qui reçoit { siteWeb } (prospect ou client).
export default function SiteWeb({ url, valeur }: { url: string; valeur: string }) {
  const router = useRouter();
  const [edition, setEdition] = useState(false);
  const [texte, setTexte] = useState(valeur);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    setOccupe(true);
    const rep = await fetch(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ siteWeb: texte }) });
    setOccupe(false);
    if (!rep.ok) return setErreur((await rep.json().catch(() => ({}))).erreur ?? "Adresse web invalide.");
    setErreur(""); setEdition(false);
    router.refresh();
  }

  if (!edition)
    return (
      <span className="site-web">
        {valeur ? <a href={valeur} target="_blank" rel="noopener">{valeur.replace(/^https?:\/\//i, "").replace(/^www\./i, "")} ↗</a> : <span style={{ color: "var(--sec)" }}>—</span>}
        <button type="button" className="lien" onClick={() => { setTexte(valeur); setEdition(true); }}>{valeur ? "Changer" : "Ajouter"}</button>
      </span>
    );
  return (
    <form className="site-web-form" onSubmit={enregistrer}>
      <input value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="emondagejmf.com" maxLength={300} autoFocus aria-label="Site web" />
      <button className="btn-2" disabled={occupe}>{occupe ? "…" : "Enregistrer"}</button>
      <button type="button" className="lien" onClick={() => { setEdition(false); setErreur(""); }}>Annuler</button>
      {erreur && <span className="erreur" role="alert" style={{ width: "100%" }}>{erreur}</span>}
    </form>
  );
}
