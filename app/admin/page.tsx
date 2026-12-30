import Link from "next/link";
import { exigerAdmin } from "@/lib/session.ts";
import { adminTout, adminCRM } from "@/lib/depot.ts";
import { aujourdhui, jour, argent, statutFacture, facturesPrevues, PREAVIS_FACTURE } from "@/lib/crm.ts";
import { RECOMPENSE, dateCourte, dateLongue } from "@/lib/regles.ts";
import { momentCourt } from "@/lib/agenda.ts";
import { estConsultation } from "@/lib/types.ts";

export default async function Aujourdhui() {
  const admin = await exigerAdmin();
  const [{ membres, references }, crm] = await Promise.all([adminTout(), adminCRM()]);
  // Le CRM des clients (12 déc. 2026) : les étapes dues d'ici 7 jours et les factures en retard.
  const ajd = aujourdhui();
  const nomClient = (id: string) => crm.clients.find((c) => c.id === id)?.entreprise ?? "?";
  const etapesDues = crm.etapes.filter((e) => !e.faite && e.quand <= aujourdhui(7)).sort((a, b) => a.quand.localeCompare(b.quand));
  const enRetard = crm.factures.filter((f) => statutFacture(f, ajd) === "retard");
  // Aussi (27 déc. 2026) : les factures mensuelles à préparer, les demandes de soutien ouvertes et les avis à demander.
  const dans7 = aujourdhui(PREAVIS_FACTURE);
  const aEnvoyer = crm.clients.flatMap((c) => facturesPrevues(c, crm.factures, dans7)).filter((p) => p.date <= dans7).sort((a, b) => a.date.localeCompare(b.date));
  const soutienOuvert = crm.soutien.filter((d) => !d.regleeLe).sort((a, b) => a.ouverteLe.localeCompare(b.ouverteLe));
  const avisDus = crm.clients.filter((c) => c.avisPrevu && c.avisPrevu <= dans7);
  const ambassadeur = (id: string | null) => (id ? membres.find((m) => m.id === id) : undefined);
  const source = (id: string | null, s?: string) => (id ? `référé par ${ambassadeur(id)?.prenom ?? "?"}` : s === "manuel" ? "ajouté à la main" : "pris sur le site web");
  const actifs = references.filter((r) => !r.fermee);
  // Étape 1 « Demande de rendez-vous » : à appeler, le premier rendez-vous en haut.
  const aAppeler = actifs.filter((r) => r.etape === 1).sort((a, b) => (a.rendezVous ?? a.creeLe).localeCompare(b.rendezVous ?? b.creeLe));
  // Étape 5 « Client » d'un prospect référé : la récompense est due dans les 24 h.
  const aVerser = actifs.filter((r) => r.etape === 5 && r.membreId);
  const semaine = Date.now() - 7 * 86400e3;
  const nouveaux = membres.filter((m) => m.confirme && m.role === "membre" && new Date(m.creeLe).getTime() > semaine);
  const pluriel = (n: number, mot: string) => `${mot}${n > 1 ? "s" : ""}`;

  return (
    <>
      <h1 className="titre">Bonjour {admin.prenom}, <em>voici votre semaine.</em></h1>
      <p className="sous">{dateLongue(new Date().toISOString())} · ce qui demande votre attention</p>
      <div className="chiffres">
        <div className={`chiffre${aAppeler.length ? " alerte" : ""}`}><b>{aAppeler.length}</b><span>{pluriel(aAppeler.length, "prospect")} à appeler</span></div>
        <div className={`chiffre${aVerser.length ? " argent" : ""}`}><b>{aVerser.length * RECOMPENSE} $</b><span>de récompenses à verser</span></div>
        <div className="chiffre"><b>{actifs.filter((r) => r.etape < 6).length}</b><span>prospects en cours</span></div>
        <div className="chiffre"><b>{membres.filter((m) => m.confirme && m.role === "membre").length}</b><span>ambassadeurs</span></div>
      </div>
      <div className="deux">
        <div className="bloc">
          <h2>À faire</h2>
          {aAppeler.length + aVerser.length + etapesDues.length + enRetard.length + aEnvoyer.length + soutienOuvert.length + avisDus.length === 0 && <p className="vide">Rien à faire. Les nouvelles demandes de rendez-vous (liens et site web) apparaîtront ici.</p>}
          {enRetard.map((f) => (
            <div className="tache" key={f.id}>
              <div className="t-txt"><b>Facture en retard : {f.numero}, {nomClient(f.clientId)}</b><small>{argent(f.montant)} · échéance le {jour(f.echeance)}</small></div>
              <Link className="lien" href={`/admin/clients/${f.clientId}`}>Ouvrir</Link>
            </div>
          ))}
          {soutienOuvert.map((d) => (
            <div className="tache" key={d.id}>
              <div className="t-txt"><b>Soutien : {d.sujet}, {nomClient(d.clientId)}</b><small>Ouverte le {jour(d.ouverteLe)}</small></div>
              <Link className="lien" href={`/admin/clients/${d.clientId}`}>Ouvrir</Link>
            </div>
          ))}
          {aEnvoyer.map((p) => (
            <div className="tache" key={p.clientId + p.date}>
              <div className="t-txt"><b>Envoyer la facture mensuelle, {nomClient(p.clientId)}</b><small>{argent(p.montant)} · {p.date < ajd ? "était prévue le " : "prévue le "}{jour(p.date)}</small></div>
              <Link className="lien" href={`/admin/clients/${p.clientId}`}>Ouvrir</Link>
            </div>
          ))}
          {avisDus.map((c) => (
            <div className="tache" key={"avis" + c.id}>
              <div className="t-txt"><b>Demander un avis, {c.entreprise}</b><small>{c.avisPrevu! < ajd ? "En retard · " : ""}{jour(c.avisPrevu)}</small></div>
              <Link className="lien" href={`/admin/clients/${c.id}`}>Ouvrir</Link>
            </div>
          ))}
          {etapesDues.map((e) => (
            <div className="tache" key={e.id}>
              <div className="t-txt"><b>{e.quoi}, {nomClient(e.clientId)}</b><small>{e.quand < ajd ? "En retard · " : ""}{jour(e.quand)}</small></div>
              <Link className="lien" href={`/admin/clients/${e.clientId}`}>Ouvrir</Link>
            </div>
          ))}
          {aAppeler.map((r) => (
            <div className="tache" key={r.id}>
              <div className="t-txt"><b>Appeler {r.contact}, {r.entreprise}</b><small>{r.cellulaire} · {r.rendezVous ? `${estConsultation(r.moment) ? "consultation d'une heure" : "rendez-vous"} le ${momentCourt(r.rendezVous)}` : r.moment} · {source(r.membreId, r.source)}</small></div>
              <Link className="lien" href={`/admin/references/${r.id}`}>Ouvrir</Link>
            </div>
          ))}
          {aVerser.map((r) => {
            const m = ambassadeur(r.membreId);
            return (
              <div className="tache" key={r.id}>
                <div className="t-txt"><b>Verser {RECOMPENSE} $ à {m?.prenom} {m?.nom}</b><small>Interac à {m?.courriel} · {r.entreprise} est client · dans les 24 h</small></div>
                <Link className="lien" href={`/admin/references/${r.id}`}>Ouvrir</Link>
              </div>
            );
          })}
        </div>
        <div className="bloc">
          <h2>Nouveaux ambassadeurs</h2>
          <p className="note" style={{ marginTop: -6 }}>Les 7 derniers jours</p>
          {nouveaux.length === 0 && <p className="vide">Aucun cette semaine.</p>}
          {nouveaux.map((m) => (
            <div className="tache" key={m.id}><div className="t-txt"><b>{m.prenom} {m.nom}</b><small>inscrit le {dateCourte(m.creeLe)} · /r/{m.slug}</small></div></div>
          ))}
          <div style={{ marginTop: 12 }}><Link className="lien" href="/admin/membres">Tous les ambassadeurs →</Link></div>
        </div>
      </div>
    </>
  );
}
