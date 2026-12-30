import { exigerClient } from "@/lib/session.ts";
import { demandesDuMembre } from "@/lib/depot.ts";
import { jour } from "@/lib/crm.ts";
import NouvelleDemande from "./NouvelleDemande.tsx";

export default async function SoutienClient() {
  const { membre } = await exigerClient();
  const demandes = await demandesDuMembre(membre.id);
  return (
    <>
      <h1 className="titre">Demandes de <em>soutien</em></h1>
      <p className="sous">Un problème, une question, un ajustement : écrivez-le ici. C'est urgent ? <a className="lien" href="tel:+15813491258">Appelez Alexis</a></p>
      <div className="bloc" style={{ maxWidth: 720 }}>
        <h2>Nouvelle demande</h2>
        <NouvelleDemande />
      </div>
      <div className="bloc" style={{ maxWidth: 720, marginTop: 20 }}>
        <h2>Vos demandes</h2>
        {demandes.length === 0 && <p className="vide">Aucune demande pour l'instant.</p>}
        {demandes.map((d) => (
          <div className="tache" key={d.id}>
            <div className="t-txt demande-client"><b>{d.sujet}</b><small>Envoyée le {jour(d.ouverteLe)}{d.regleeLe ? ` · réglée le ${jour(d.regleeLe)}` : ""}</small>{d.details && <p>{d.details}</p>}</div>
            <span className={`pastille ${d.regleeLe ? "p-ok" : "p-cours"}`}>{d.regleeLe ? "Réglée" : "En cours"}</span>
          </div>
        ))}
      </div>
    </>
  );
}
