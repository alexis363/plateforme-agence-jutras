import { exigerClient } from "@/lib/session.ts";
import ChangerMotDePasse from "../../compte/profil/ChangerMotDePasse.tsx";

export default async function ProfilClient() {
  const { membre: m, client } = await exigerClient();
  return (
    <>
      <h1 className="titre">Mon <em>profil</em></h1>
      <p className="sous">Vos coordonnées et votre mot de passe.</p>
      <div className="bloc" style={{ maxWidth: 720 }}>
        <label className="champ"><span>Entreprise</span><input value={client.entreprise} readOnly /></label>
        <label className="champ"><span>Nom</span><input value={`${m.prenom} ${m.nom}`} readOnly /></label>
        <label className="champ"><span>Courriel</span><input value={m.courriel} readOnly /></label>
        <label className="champ"><span>Cellulaire</span><input value={m.cellulaire} readOnly /></label>
        <p className="note" style={{ margin: 0 }}>Une information a changé ? Écrivez à alexis@agencejutras.com.</p>
      </div>
      <div className="bloc" style={{ maxWidth: 720, marginTop: 20 }}>
        <h2>Mot de passe</h2>
        <ChangerMotDePasse />
      </div>
    </>
  );
}
