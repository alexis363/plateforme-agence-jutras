"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Trouve } from "@/lib/recherche.ts";

// La barre de recherche de la console, en haut du menu (27 déc. 2026) : les résultats s'affichent en tapant.
export default function Recherche() {
  const chemin = usePathname();
  const [q, setQ] = useState("");
  const [trouves, setTrouves] = useState<Trouve[] | null>(null);
  const [erreur, setErreur] = useState(false);
  const tour = useRef(0);

  useEffect(() => { setQ(""); setTrouves(null); }, [chemin]);
  useEffect(() => {
    const ici = ++tour.current; // une réponse en retard ne remplace pas la plus récente
    setErreur(false);
    if (q.trim().length < 2) { setTrouves(null); return; }
    const attente = setTimeout(async () => {
      const rep = await fetch("/api/admin/recherche", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q }) }).catch(() => null);
      const corps = rep?.ok ? await rep.json().catch(() => null) : null;
      if (ici !== tour.current) return;
      setErreur(!corps);
      setTrouves(corps?.trouves ?? null);
    }, 250);
    return () => clearTimeout(attente);
  }, [q]);

  const fermer = () => { setQ(""); setTrouves(null); };
  return (
    <div className="recherche" onKeyDown={(e) => { if (e.key === "Escape") fermer(); }}>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} maxLength={100} placeholder="Client, facture, prospect…" aria-label="Chercher dans la console" autoComplete="off" />
      {(trouves || erreur) && (
        <div className="recherche-liste" aria-live="polite">
          {erreur && <p>La recherche ne répond pas. Réessayez.</p>}
          {trouves?.length === 0 && <p>Rien trouvé.</p>}
          {trouves?.map((t, i) => (
            <Link key={i} href={t.href} onClick={fermer}><small>{t.genre}</small><b>{t.titre}</b><span>{t.detail}</span></Link>
          ))}
        </div>
      )}
    </div>
  );
}
