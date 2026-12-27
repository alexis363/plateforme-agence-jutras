import { exigerAdmin } from "@/lib/session.ts";
import { adminCRM } from "@/lib/depot.ts";
import { ListeSoutien } from "../Suivi.tsx";

// « Soutien » (27 déc. 2026) : les demandes des clients. Alexis les inscrit lui-même tant que l'espace client n'existe pas.
export default async function PageSoutien() {
  await exigerAdmin();
  const { clients, soutien } = await adminCRM();
  return (
    <>
      <h1 className="titre">Demandes de <em>soutien</em></h1>
      <p className="sous">Inscrivez ici ce qu'un client vous signale par texto, courriel ou téléphone. La plus ancienne est en haut.</p>
      <div className="bloc" style={{ maxWidth: 820 }}>
        <h2>Ouvertes</h2>
        {clients.length === 0 && <p className="note">Créez d'abord une fiche dans « Mes clients ».</p>}
        <ListeSoutien demandes={soutien} clients={clients.map(({ id, entreprise }) => ({ id, entreprise }))} />
      </div>
    </>
  );
}
