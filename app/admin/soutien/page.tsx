import { exigerAdmin } from "@/lib/session.ts";
import { adminCRM } from "@/lib/depot.ts";
import { ListeSoutien } from "../Suivi.tsx";

// « Soutien » (27 déc. 2026) : les demandes des clients. Le client les écrit dans son espace (30 déc. 2026), ou Alexis les inscrit lui-même.
export default async function PageSoutien() {
  await exigerAdmin();
  const { clients, soutien } = await adminCRM();
  return (
    <>
      <h1 className="titre">Demandes de <em>soutien</em></h1>
      <p className="sous">Les demandes écrites dans l'espace client arrivent ici. Ajoutez celles reçues par texto, courriel ou téléphone : le client ne voit pas celles-là.</p>
      <div className="bloc" style={{ maxWidth: 820 }}>
        <h2>Ouvertes</h2>
        {clients.length === 0 && <p className="note">Créez d'abord une fiche dans « Mes clients ».</p>}
        <ListeSoutien demandes={soutien} clients={clients.map(({ id, entreprise }) => ({ id, entreprise }))} />
      </div>
    </>
  );
}
