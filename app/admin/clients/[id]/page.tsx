import Link from "next/link";
import { notFound } from "next/navigation";
import { exigerAdmin } from "@/lib/session.ts";
import { adminCRM, adminSemainesKairos } from "@/lib/depot.ts";
import { actualiserKairos, kairosBranche } from "@/lib/kairos.ts";
import { aujourdhui, jour, prochainNumero, facturesPrevues, sante } from "@/lib/crm.ts";
import { Infos, Factures, Abonnement, Etapes, SupprimerClient } from "./Blocs.tsx";
import { ListeAvis, AvisPrevu, ListeSoutien } from "../../Suivi.tsx";
import PastilleSante from "../../PastilleSante.tsx";
import Kairos from "./Kairos.tsx";

// La fiche d'un client (12 déc. 2026) : les factures envoyées, les prochaines étapes, les coordonnées et les notes.
export default async function FicheClient({ params }: { params: Promise<{ id: string }> }) {
  await exigerAdmin();
  const { id } = await params;
  const crm = await adminCRM();
  const { clients, factures, etapes, avis, soutien } = crm;
  const fiche = clients.find((x) => x.id === id);
  if (!fiche) notFound();
  const { panne = false, ...c } = await actualiserKairos(fiche);
  const semaines = c.kairosId ? await adminSemainesKairos(id) : [];
  const sesFactures = factures.filter((f) => f.clientId === id);
  const lui = [{ id: c.id, entreprise: c.entreprise }];

  return (
    <>
      <Link className="retour" href="/admin/clients">← Mes clients</Link>
      <h1 className="titre">{c.entreprise}</h1>
      <p className="sous">
        {c.contact}{c.produit ? ` · ${c.produit}` : ""}{c.debut ? ` · client depuis le ${jour(c.debut)}` : ""}
        {c.siteWeb && <> · <a className="lien" href={c.siteWeb} target="_blank" rel="noopener">{c.siteWeb.replace(/^https?:\/\//i, "").replace(/^www\./i, "")} ↗</a></>}
        {c.refId && <> · <Link className="lien" href={`/admin/references/${c.refId}`}>voir le prospect</Link></>}
      </p>
      <p className="sante-fiche"><PastilleSante sante={sante(c, crm)} raisons /></p>
      <div className="bloc" style={{ marginBottom: 20 }}>
        <h2>Factures</h2>
        <p className="note" style={{ marginTop: -6 }}>Le PDF reste dans votre Google Drive : collez son lien pour l'ouvrir d'ici.</p>
        <Abonnement client={c} />
        <Factures clientId={id} factures={sesFactures} prevues={facturesPrevues(c, factures, aujourdhui())} prochainNumero={prochainNumero(factures)} />
      </div>
      {(c.kairosId || /kairos/i.test(c.produit)) && (
        <div className="kairos-carte">
          <div className="kc-tete">
            <h2 className="kc-logo" aria-label="Kairos Soumission"><small>AGENCE JUTRAS</small><b>KAIROS</b><i /><small>SOUMISSION</small></h2>
            {c.kairosId && c.kairosEtat && <span className={`pastille ${c.kairosEtat.statut === "active" ? "p-kairos" : "p-alerte"}`}>{c.kairosEtat.statut === "active" ? "Accès actif" : "Accès suspendu"}</span>}
          </div>
          <p className="note kc-note">Des nombres seulement : l'Agence Jutras ne voit jamais les demandes ni les clients de son client.</p>
          <Kairos client={c} semaines={semaines} panne={panne} branche={kairosBranche()} />
        </div>
      )}
      <div className="deux">
        <div className="pile">
          <div className="bloc">
            <h2>Prochaines étapes</h2>
            <Etapes clientId={id} etapes={etapes.filter((e) => e.clientId === id)} />
          </div>
          <div className="bloc">
            <h2>Soutien</h2>
            <ListeSoutien demandes={soutien.filter((d) => d.clientId === id)} clients={lui} seul />
          </div>
          <div className="bloc">
            <h2>Avis</h2>
            <ListeAvis avis={avis.filter((a) => a.clientId === id)} clients={lui} seul />
            <AvisPrevu clientId={id} valeur={c.avisPrevu} />
          </div>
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
