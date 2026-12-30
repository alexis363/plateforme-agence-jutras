import Link from "next/link";
import { exigerClient } from "@/lib/session.ts";
import { demandesDuMembre, facturesDuMembre } from "@/lib/depot.ts";
import { aujourdhui, argent, facturesPrevues, jour, statutFacture } from "@/lib/crm.ts";

export default async function AccueilClient() {
  const { membre, client } = await exigerClient();
  const [factures, demandes] = await Promise.all([facturesDuMembre(membre.id), demandesDuMembre(membre.id)]);
  const enCours = demandes.filter((d) => !d.regleeLe);
  const ajd = aujourdhui();
  // La plus ancienne facture à payer d'abord ; sinon, la prochaine de l'abonnement.
  const aPayer = factures.filter((f) => !f.payeeLe).sort((a, b) => (a.echeance ?? a.envoyeeLe).localeCompare(b.echeance ?? b.envoyeeLe));
  const prochaine = facturesPrevues(client, factures, ajd).find((p) => p.date >= ajd);
  const kairos = /kairos/i.test(client.produit);

  return (
    <>
      <h1 className="titre">Bonjour {membre.prenom}, <em>voici votre espace.</em></h1>
      <p className="sous">{client.entreprise}{client.debut ? ` · client depuis le ${jour(client.debut)}` : ""}</p>

      {kairos ? (
        <div className="kairos-carte kc-medium">
          <div className="kc-tete">
            <h2 className="kc-logo" aria-label="Kairos Soumission"><small>AGENCE JUTRAS</small><b>KAIROS</b><i /><small>SOUMISSION</small></h2>
            {client.kairos && <span className={`pastille ${client.kairos === "active" ? "p-kairos" : "p-alerte"}`}>{client.kairos === "active" ? "En service" : "Accès suspendu"}</span>}
          </div>
          <p className="note kc-note">Vos demandes, votre tournée et vos devis, au même endroit.</p>
          {process.env.KAIROS_URL && <a className="btn" href={process.env.KAIROS_URL.trim()} target="_blank" rel="noopener">Ouvrir Kairos</a>}
        </div>
      ) : (
        <div className="bloc" style={{ marginBottom: 20 }}><h2>Votre solution</h2><p style={{ margin: 0 }}>{client.produit}</p></div>
      )}

      <div className="deux">
        <div className="bloc">
          <h2>{aPayer.length ? "À payer" : "Prochaine facture"}</h2>
          {aPayer.length ? (
            <>
              <p className="montant-client">{argent(aPayer.reduce((s, f) => s + f.montant, 0))}</p>
              <p className="note">{aPayer.length > 1 ? `${aPayer.length} factures` : `Facture ${aPayer[0].numero}`}{aPayer[0].echeance ? ` · ${statutFacture(aPayer[0], ajd) === "retard" ? (aPayer.length > 1 ? "la plus ancienne est échue depuis le" : "échue depuis le") : (aPayer.length > 1 ? "la première à payer d'ici le" : "à payer d'ici le")} ${jour(aPayer[0].echeance)}` : ""}</p>
            </>
          ) : prochaine ? (
            <>
              <p className="montant-client">{argent(prochaine.montant)}</p>
              <p className="note">Abonnement mensuel · prévue le {jour(prochaine.date)}</p>
            </>
          ) : <p className="vide">Rien à payer pour l'instant.</p>}
          <Link className="lien" href="/client/factures">Voir mes factures</Link>
        </div>
        <div className="bloc">
          <h2>Une question, un problème ?</h2>
          <p style={{ margin: "0 0 14px", fontSize: 14, color: "var(--sec)" }}>{enCours.length ? `${enCours.length} demande${enCours.length > 1 ? "s" : ""} en cours : « ${enCours[0].sujet} »` : "Vous parlez directement à Alexis."}</p>
          <Link className="btn" href="/client/soutien">{enCours.length ? "Voir mes demandes" : "Écrire une demande"}</Link>
          <p style={{ margin: "14px 0 0" }}><a className="lien" href="tel:+15813491258">Appeler Alexis</a></p>
        </div>
      </div>
    </>
  );
}
