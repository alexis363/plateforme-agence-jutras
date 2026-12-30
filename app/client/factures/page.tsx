import { exigerClient } from "@/lib/session.ts";
import { facturesDuMembre } from "@/lib/depot.ts";
import { aujourdhui, argent, facturesPrevues, jour, statutFacture, CLASSE_STATUT } from "@/lib/crm.ts";

const LIBELLE = { payee: "Payée", retard: "En retard", envoyee: "À payer" } as const;

export default async function FacturesClient() {
  const { membre, client } = await exigerClient();
  const factures = await facturesDuMembre(membre.id);
  const ajd = aujourdhui();
  const prochaine = facturesPrevues(client, factures, ajd).find((p) => p.date >= ajd);
  return (
    <>
      <h1 className="titre">Mes <em>factures</em></h1>
      <p className="sous">Paiement par virement Interac au 581-349-1258.</p>
      <div className="bloc" style={{ maxWidth: 720 }}>
        {prochaine && (
          <div className="tache">
            <div className="t-txt"><b>Abonnement mensuel</b><small>Prévue le {jour(prochaine.date)}</small></div>
            <div className="facture-client"><b>{argent(prochaine.montant)}</b><span className="pastille p-neutre">À venir</span></div>
          </div>
        )}
        {factures.map((f) => {
          const s = statutFacture(f, ajd);
          return (
            <div className="tache" key={f.id}>
              <div className="t-txt"><b>{f.numero}</b><small>{f.payeeLe ? `Payée le ${jour(f.payeeLe)}` : f.echeance ? `À payer d'ici le ${jour(f.echeance)}` : `Envoyée le ${jour(f.envoyeeLe)}`}</small></div>
              <div className="facture-client"><b>{argent(f.montant)}</b><span className={`pastille ${CLASSE_STATUT[s]}`}>{LIBELLE[s]}</span></div>
            </div>
          );
        })}
        {!factures.length && !prochaine && <p className="vide">Aucune facture pour l'instant.</p>}
      </div>
      <p className="note" style={{ marginTop: 14 }}>Vos factures en PDF vous sont envoyées par courriel. Il vous en manque une ? Écrivez à alexis@agencejutras.com.</p>
    </>
  );
}
