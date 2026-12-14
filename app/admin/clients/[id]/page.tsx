import Link from "next/link";
import { notFound } from "next/navigation";
import { exigerAdmin } from "@/lib/session.ts";
import { adminCRM } from "@/lib/depot.ts";
import { jour, prochainNumero } from "@/lib/crm.ts";
import { Infos, Factures, Etapes, SupprimerClient } from "./Blocs.tsx";

// La fiche d'un client (12 déc. 2026) : les factures envoyées, les prochaines étapes, les coordonnées et les notes.
export default async function FicheClient({ params }: { params: Promise<{ id: string }> }) {
  await exigerAdmin();
  const { id } = await params;
  const { clients, factures, etapes } = await adminCRM();
  const c = clients.find((x) => x.id === id);
  if (!c) notFound();
  const sesFactures = factures.filter((f) => f.clientId === id);

  return (
    <>
      <Link className="retour" href="/admin/clients">← Mes clients</Link>
      <h1 className="titre">{c.entreprise}</h1>
      <p className="sous">
        {c.contact}{c.produit ? ` · ${c.produit}` : ""}{c.debut ? ` · client depuis le ${jour(c.debut)}` : ""}
        {c.siteWeb && <> · <a className="lien" href={c.siteWeb} target="_blank" rel="noopener">{c.siteWeb.replace(/^https?:\/\//i, "").replace(/^www\./i, "")} ↗</a></>}
        {c.refId && <> · <Link className="lien" href={`/admin/references/${c.refId}`}>voir le prospect</Link></>}
      </p>
      <div className="bloc" style={{ marginBottom: 20 }}>
        <h2>Factures</h2>
        <p className="note" style={{ marginTop: -6 }}>Le PDF reste dans votre Google Drive : collez son lien pour l'ouvrir d'ici.</p>
        <Factures clientId={id} factures={sesFactures} prochainNumero={prochainNumero(factures)} />
      </div>
      <div className="deux">
        <div className="bloc">
          <h2>Prochaines étapes</h2>
          <Etapes clientId={id} etapes={etapes.filter((e) => e.clientId === id)} />
        </div>
        <div className="pile">
          <div className="bloc">
            <h2>Coordonnées et notes</h2>
            <Infos client={c} />
          </div>
          <div className="bloc zone-danger">
            <SupprimerClient id={id} entreprise={c.entreprise} nbFactures={sesFactures.length} />
          </div>
        </div>
      </div>
    </>
  );
}
