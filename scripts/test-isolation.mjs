// Prouve qu'un membre ne voit jamais les références d'un autre, et que la console est fermée aux membres.
// Le test passe par les vraies routes : inscription (qui ouvre la session, 23 nov. 2026), session, pages et API.
//
//   npm run local, puis npm run test:isolation                       → sur le fichier local
//   npm run supabase, puis npm run test:isolation -- --supabase      → sur la vraie base Supabase (.env.local)
//
// Il lit la base seulement pour retrouver ce qu'un humain lirait ailleurs (le lien reçu par courriel, l'adresse
// du lien) et pour vérifier qu'une référence n'a pas bougé. Les membres de test s'appellent « …@test.local ».
import { readFileSync } from "node:fs";

const SUPABASE = process.argv.includes("--supabase");
if (SUPABASE) process.loadEnvFile(".env.local");
const APP = process.env.TEST_APP_URL ?? "http://localhost:3100";
const id = Date.now().toString(36);
let echecs = 0;
const verifier = (ok, quoi) => { console.log(`${ok ? "✓" : "✗"} ${quoi}`); if (!ok) echecs++; };
const json = (corps) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });

async function table(nom) {
  const rep = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${nom}?select=*`, {
    headers: { apikey: process.env.SUPABASE_SECRET_KEY, Authorization: `Bearer ${process.env.SUPABASE_SECRET_KEY}` },
  });
  if (!rep.ok) throw new Error(`Lecture de ${nom} : ${rep.status}`);
  return rep.json();
}
async function lireBase() {
  if (SUPABASE) {
    const [membres, references] = await Promise.all([table("membres"), table("refs")]);
    return { membres, references };
  }
  return JSON.parse(readFileSync(".donnees/base.json", "utf8"));
}
let instantane = { membres: [], references: [] };
const base = () => instantane;
const relire = async () => { instantane = await lireBase(); };
const courriels = () => { try { return JSON.parse(readFileSync(".donnees/courriels.json", "utf8")); } catch { return []; } };

const MDP = "un mot de passe de test";

async function inscrire(prenom, cell) {
  const courriel = `${prenom.toLowerCase()}-${id}@test.local`;
  const rep = await fetch(`${APP}/api/inscription`, json({ prenom, nom: "Test", cellulaire: cell, courriel, motDePasse: MDP, accepteRegles: true, prenomVisible: true }));
  const temoin = (rep.headers.get("set-cookie") ?? "").split(";")[0];
  verifier(rep.ok && temoin.startsWith("aj_session="), `inscription de ${prenom} : la session s'ouvre tout de suite`);
  await relire();
  const membre = base().membres.find((m) => m.courriel === courriel);
  return { courriel, slug: membre.slug, temoin };
}

const page = (chemin, temoin) => fetch(`${APP}${chemin}`, { redirect: "manual", headers: temoin ? { Cookie: temoin } : {} });

// 1. Deux membres, A et B : le compte et le lien sont actifs dès l'inscription.
const A = await inscrire("Annie", "418-555-1001");
const B = await inscrire("Bruno", "418-555-1002");
const sa = { temoin: A.temoin };
const sb = { temoin: B.temoin };
verifier((await page(`/r/${A.slug}`)).status === 200, "le lien d'Annie fonctionne dès l'inscription");

// 2b. Connexion par courriel et mot de passe.
const connecter = (courriel, motDePasse) => fetch(`${APP}/api/connexion`, json({ courriel, motDePasse }));
verifier((await connecter(A.courriel, "mauvais mot de passe")).status === 401, "un mauvais mot de passe est refusé");
const bonne = await connecter(A.courriel, MDP);
const temoinA2 = (bonne.headers.get("set-cookie") ?? "").split(";")[0];
verifier(bonne.ok && temoinA2.startsWith("aj_session="), "le bon mot de passe ouvre la session");
verifier((await page("/compte", temoinA2)).status === 200, "la session ouverte par mot de passe donne accès au compte");
verifier((await page("/compte/qui-referer", temoinA2)).status === 200, "la page « Qui référer ? » s'ouvre pour un membre connecté");
verifier((await page("/compte/comment-ca-fonctionne", temoinA2)).status === 200, "la page « Comment ça fonctionne » s'ouvre pour un membre connecté");
verifier(!(await (await page("/compte/profil", temoinA2)).text()).includes("scrypt$"), "le mot de passe haché n'apparaît jamais dans une page");

// Se réinscrire avec le même courriel n'ouvre pas le compte existant et ne change pas son mot de passe.
const pirate = await fetch(`${APP}/api/inscription`, json({ prenom: "Pirate", nom: "Test", cellulaire: "418-555-9999", courriel: A.courriel, motDePasse: "le mot de passe du pirate", accepteRegles: true, prenomVisible: true }));
verifier(pirate.status === 409 && !(pirate.headers.get("set-cookie") ?? "").includes("aj_session"), "se réinscrire avec un courriel existant n'ouvre aucune session");
verifier((await connecter(A.courriel, "le mot de passe du pirate")).status === 401 && (await connecter(A.courriel, MDP)).ok, "se réinscrire avec un courriel existant ne change pas son mot de passe");

// Trop d'essais : bloqué, même avec le bon mot de passe.
const D = await inscrire("Denis", "418-555-1004");
for (let i = 0; i < 5; i++) await connecter(D.courriel, "pas le bon");
verifier((await connecter(D.courriel, MDP)).status === 429, "après 5 essais ratés, le compte est bloqué 15 minutes");

// Mot de passe oublié : le lien sert une fois, l'ancien mot de passe ne marche plus.
await fetch(`${APP}/api/mot-de-passe-oublie`, json({ courriel: B.courriel }));
const jetonReinit = new URL(courriels().find((c) => c.a === B.courriel && c.lien?.includes("/reinitialiser")).lien).searchParams.get("jeton");
const NOUVEAU = "un tout nouveau mot de passe";
verifier((await fetch(`${APP}/api/reinitialiser`, json({ jeton: jetonReinit, motDePasse: NOUVEAU }))).ok, "le lien « mot de passe oublié » permet d'en choisir un nouveau");
verifier((await fetch(`${APP}/api/reinitialiser`, json({ jeton: jetonReinit, motDePasse: "encore un autre essai" }))).status === 400, "ce lien ne sert qu'une fois");
verifier((await connecter(B.courriel, MDP)).status === 401 && (await connecter(B.courriel, NOUVEAU)).ok, "l'ancien mot de passe ne marche plus, le nouveau oui");
verifier((await fetch(`${APP}/api/mot-de-passe`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ actuel: MDP, nouveau: "x".repeat(12) }) })).status === 401, "sans session, le mot de passe ne se change pas");

// 3. Une référence pour B seulement.
const secret = `Secret ${id}`;
const rep = await fetch(`${APP}/api/r/${B.slug}/demande`, json({ contact: "Dany Client", entreprise: secret, metier: "Émondage", cellulaire: "418-555-2001", courriel: `prospect-${id}@test.local`, casseTete: "", moment: "lundi, midi" }));
verifier(rep.ok, "une demande arrive par le lien de B");

const htmlB = await (await page("/compte/references", sb.temoin)).text();
const htmlA = await (await page("/compte/references", sa.temoin)).text();
verifier(htmlB.includes(secret), "B voit sa référence");
verifier(!htmlA.includes(secret), "A ne voit PAS la référence de B");
verifier(!(await (await page("/compte", sa.temoin)).text()).includes(secret), "l'accueil de A ne montre pas la référence de B");

// 4. La console est fermée aux membres et aux visiteurs.
for (const chemin of ["/admin", "/admin/references", "/admin/membres", "/admin/reglages", "/admin/clients", "/admin/factures", "/admin/suivis", "/admin/avis", "/admin/soutien"]) {
  const r = await page(chemin, sa.temoin);
  verifier(r.status >= 300 && r.status < 400 && !(r.headers.get("location") ?? "").includes("/admin"), `un membre est renvoyé hors de ${chemin}`);
}
await relire();
const refB = base().references.find((r) => r.entreprise === secret);
const patch = await fetch(`${APP}/api/admin/references/${refB.id}`, { method: "PATCH", headers: { "Content-Type": "application/json", Cookie: sa.temoin }, body: JSON.stringify({ etape: 6 }) });
verifier(patch.status === 403, "un membre ne peut pas faire avancer une référence");
await relire();
verifier(base().references.find((r) => r.id === refB.id).etape === 1, "la référence n'a pas bougé");
const suppRef = await fetch(`${APP}/api/admin/references/${refB.id}`, { method: "DELETE", headers: { "Content-Type": "application/json", Cookie: sa.temoin }, body: JSON.stringify({ confirmation: "SUPPRIMER" }) });
verifier(suppRef.status === 403, "un membre ne peut pas supprimer une référence");
const suppRefB = await fetch(`${APP}/api/admin/references/${refB.id}`, { method: "DELETE", headers: { "Content-Type": "application/json", Cookie: sb.temoin }, body: JSON.stringify({ confirmation: "SUPPRIMER" }) });
verifier(suppRefB.status === 403, "même l'ambassadeur ne peut pas supprimer sa propre référence");
await relire();
verifier(!!base().references.find((r) => r.id === refB.id), "la référence est toujours là");
const creation = await fetch(`${APP}/api/admin/references`, { method: "POST", headers: { "Content-Type": "application/json", Cookie: sa.temoin }, body: JSON.stringify({ prenom: "Faux", nom: "", entreprise: `Faux ${id}`, cellulaire: "", courriel: "", casseTete: "", notes: "", etape: 1 }) });
verifier(creation.status === 403, "un membre ne peut pas créer de prospect");
const creationAnonyme = await fetch(`${APP}/api/admin/references`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prenom: "Faux", nom: "", entreprise: `Faux ${id}`, cellulaire: "", courriel: "", casseTete: "", notes: "", etape: 1 }) });
verifier(creationAnonyme.status === 403, "sans session, aucun prospect ne se crée");
const crmMembre = await fetch(`${APP}/api/admin/clients`, { method: "POST", headers: { "Content-Type": "application/json", Cookie: sa.temoin }, body: JSON.stringify({ refId: null, entreprise: `Faux ${id}`, contact: "", courriel: "", cellulaire: "", produit: "Kairos", debut: "", notes: "" }) });
verifier(crmMembre.status === 403, "un membre ne peut pas créer de fiche client");
for (const [url, methode] of [["/api/admin/clients/x", "PATCH"], ["/api/admin/clients/x/factures", "POST"], ["/api/admin/factures/x", "PATCH"], ["/api/admin/etapes/x", "DELETE"],
  ["/api/admin/clients/x/avis", "POST"], ["/api/admin/avis/x", "PATCH"], ["/api/admin/avis/x", "DELETE"],
  ["/api/admin/clients/x/soutien", "POST"], ["/api/admin/soutien/x", "PATCH"], ["/api/admin/soutien/x", "DELETE"], ["/api/admin/recherche", "POST"],
  ["/api/admin/membres/x/client", "POST"], ["/api/admin/membres/x/client", "DELETE"],
  ["/api/admin/clients/x/kairos", "PUT"], ["/api/admin/clients/x/kairos", "POST"]]) {
  const r = await fetch(`${APP}${url}`, { method: methode, headers: { "Content-Type": "application/json", Cookie: sa.temoin }, body: "{}" });
  verifier(r.status === 403, `un membre est refusé : ${methode} ${url}`);
}
const corpsReg = JSON.stringify({ duree: 60, pause: 0, disponibilites: {} });
const reg = await fetch(`${APP}/api/admin/reglages`, { method: "PUT", headers: { "Content-Type": "application/json", Cookie: sa.temoin }, body: corpsReg });
verifier(reg.status === 403, "un membre ne peut pas changer les réglages de l'agenda");
const regAnonyme = await fetch(`${APP}/api/admin/reglages`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: corpsReg });
verifier(regAnonyme.status === 403, "sans session, les réglages ne changent pas");

verifier((await fetch(`${APP}/api/admin/kairos`, { headers: { Cookie: sa.temoin } })).status === 403, "un membre ne voit pas les entreprises de Kairos");

// Les avis publiés sont publics : seulement ce que le site affiche, jamais un identifiant ni une coordonnée.
const avisPublics = await fetch(`${APP}/api/avis`);
verifier(avisPublics.ok && (await avisPublics.json()).avis.every((a) => Object.keys(a).sort().join() === "contact,entreprise,note,texte"), "les avis publics ne montrent que la note, le texte et le nom");

// 5. Sans session, ou avec un témoin falsifié : renvoyé à la connexion.
verifier(((await page("/compte")).headers.get("location") ?? "").includes("/connexion"), "sans session, /compte renvoie à la connexion");
verifier(((await page("/compte/qui-referer")).headers.get("location") ?? "").includes("/connexion"), "sans session, « Qui référer ? » renvoie à la connexion");
verifier(((await page("/compte/comment-ca-fonctionne")).headers.get("location") ?? "").includes("/connexion"), "sans session, « Comment ça fonctionne » renvoie à la connexion");
const faux = sa.temoin.replace(/.$/, (c) => (c === "A" ? "B" : "A"));
verifier(((await page("/compte", faux)).headers.get("location") ?? "").includes("/connexion"), "un témoin falsifié est refusé");
verifier((await fetch(`${APP}/api/profil`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: "{}" })).status === 401, "sans session, le profil ne se modifie pas");

// 6. Un lien qui n'existe pas renvoie « introuvable ».
verifier((await page(`/r/personne-${id}`)).status === 404, "un lien inconnu n'existe pas");

// 6b. Le formulaire du site : 15 minutes pour Kairos ou une heure de consultation (30 déc. 2026).
// Réserver pour vrai se teste seulement en local : sur la vraie base, un prospect et un événement seraient créés.
const plages = async (type) => (await (await fetch(`${APP}/api/rdv/plages${type ? `?type=${type}` : ""}`)).json()).jours.flatMap((j) => j.plages.map((p) => p.debut));
const [courtes, longues] = [await plages(), await plages("consultation")];
verifier(longues.length > 0 && longues.length < courtes.length && longues.every((p) => courtes.includes(p)), "une heure de consultation offre seulement les plages où une heure complète est libre");
if (!SUPABASE) {
  const plus = (iso, min) => new Date(Date.parse(iso) + min * 60e3).toISOString();
  const reserver = (debut, type) => fetch(`${APP}/api/rdv`, json({ prenom: "Site", nom: "Test", entreprise: `Site ${id}`, cellulaire: "418-555-3001", courriel: `site-${id}@test.local`, casseTete: "", debut, ...(type ? { type } : {}) }));
  const h = longues[0];
  verifier((await reserver(h, "consultation")).ok, "une consultation d'une heure se réserve");
  const apres = await plages();
  verifier([0, 15, 30, 45].every((m) => !apres.includes(plus(h, m))), "la consultation bloque l'heure au complet, même pour les rencontres de 15 minutes");
  verifier((await reserver(plus(h, 45))).status === 409, "personne ne peut réserver 15 minutes au milieu d'une consultation");
  const courte = apres.find((p) => longues.includes(p));
  verifier((await reserver(courte)).ok && !(await plages("consultation")).includes(courte), "une rencontre de 15 minutes empêche une consultation au même moment");
  verifier((await reserver(courtes.at(-1), "autre")).status === 400, "un type de rencontre inconnu est refusé");
}

// 7. Les règles : se référer soi-même, et le premier qui réfère gagne.
await fetch(`${APP}/api/r/${B.slug}/demande`, json({ contact: "Bruno Test", entreprise: `Moi ${id}`, metier: "Ramonage", cellulaire: "418-555-1002", courriel: `prospect-${id}@test.local`, casseTete: "", moment: "lundi, midi" }));
await relire();
verifier(!!base().references.find((r) => r.entreprise === `Moi ${id}`)?.fermee, "se référer soi-même ne compte pas");
await fetch(`${APP}/api/r/${A.slug}/demande`, json({ contact: "Dany Client", entreprise: `Doublon ${id}`, metier: "Émondage", cellulaire: "(418) 555-2001", courriel: `prospect-${id}@test.local`, casseTete: "", moment: "mardi, midi" }));
await relire();
verifier(base().references.find((r) => r.entreprise === `Doublon ${id}`)?.fermee === "Déjà référée par un autre ambassadeur", "le premier qui réfère gagne");

// 7b. L'espace client (30 déc. 2026) : fermé aux ambassadeurs, ouvert par la console, et chacun voit seulement son entreprise.
const vers = (r) => new URL(r.headers.get("location") ?? "/aucun", APP).pathname;
verifier((await fetch(`${APP}/api/soutien`, json({ sujet: "Pirate", details: "" }))).status === 401, "sans session, aucune demande de soutien ne s'envoie");
verifier((await fetch(`${APP}/api/soutien`, { ...json({ sujet: "Pirate", details: "" }), headers: { "Content-Type": "application/json", Cookie: sa.temoin } })).status === 403, "un ambassadeur qui n'est pas client n'envoie pas de demande");
for (const chemin of ["/client", "/client/factures", "/client/soutien", "/client/profil"]) {
  verifier(vers(await page(chemin)) === "/connexion", `sans session, ${chemin} renvoie à la connexion`);
  verifier(vers(await page(chemin, sa.temoin)) === "/compte", `un ambassadeur est renvoyé hors de ${chemin}`);
}
// Le reste demande la console : en local seulement, avec le compte de démonstration (npm run demo).
if (!SUPABASE) {
  const adm = await connecter("alexis@agencejutras.com", "demonstration");
  const admin = (adm.headers.get("set-cookie") ?? "").split(";")[0];
  verifier(adm.ok && (await adm.json()).vers === "/admin", "la console s'ouvre");
  const agir = (url, method, corps) => fetch(`${APP}${url}`, { method, headers: { "Content-Type": "application/json", Cookie: admin }, body: JSON.stringify(corps ?? {}) });
  await relire();
  const [mA, mB] = [A, B].map((x) => base().membres.find((m) => m.courriel === x.courriel).id);
  const [entA, entB] = [`Client A ${id}`, `Client B ${id}`];
  const ficheA = (await (await agir(`/api/admin/membres/${mA}/client`, "POST", { entreprise: entA })).json()).id;
  const creeB = await agir("/api/admin/clients", "POST", { refId: null, entreprise: entB, contact: "", courriel: "", cellulaire: "", produit: "Kairos", debut: "", notes: `NOTE-PRIVEE-${id}` });
  const ficheB = (await creeB.json()).id;
  verifier((await agir(`/api/admin/membres/${mB}/client`, "POST", { clientId: ficheA })).status === 409, "une fiche déjà reliée ne passe pas à un autre compte");
  verifier((await agir(`/api/admin/membres/${mB}/client`, "POST", { clientId: ficheB })).ok, "un compte se relie à une fiche existante");
  verifier((await agir(`/api/admin/membres/${mA}/client`, "POST", { entreprise: "Encore" })).status === 409, "un compte n'a qu'une seule fiche client");
  const facture = (n) => ({ numero: n, envoyeeLe: "2026-12-10", echeance: "2026-12-25", montant: 12.34, lien: `https://drive.google.com/prive-${id}`, notes: `NOTE-FACTURE-${id}`, periode: null });
  await agir(`/api/admin/clients/${ficheA}/factures`, "POST", facture(`FA-${id}`));
  await agir(`/api/admin/clients/${ficheB}/factures`, "POST", facture(`FB-${id}`));
  verifier((await (await connecter(A.courriel, MDP)).json()).vers === "/client", "un client arrive dans son espace client en se connectant");
  verifier(vers(await page("/", sa.temoin)) === "/client", "la page d'entrée mène le client à son espace");
  const demander = (temoin, corps) => fetch(`${APP}/api/soutien`, { method: "POST", headers: { "Content-Type": "application/json", Cookie: temoin }, body: JSON.stringify(corps) });
  // B essaie d'écrire au nom de A : l'identifiant envoyé est ignoré, la demande va dans sa propre fiche.
  verifier((await demander(sa.temoin, { sujet: `SA-${id}`, details: "" })).ok && (await demander(sb.temoin, { sujet: `SB-${id}`, details: "Détails", clientId: ficheA })).ok, "un client envoie une demande de soutien");
  verifier((await demander(sb.temoin, { sujet: "", details: "" })).status === 400, "une demande sans sujet est refusée");
  await agir(`/api/admin/clients/${ficheB}/soutien`, "POST", { ouverteLe: "2026-12-20", sujet: "Appel", details: `NOTE-SOUTIEN-${id}` });
  await relire();
  const deB = base().soutien.find((d) => d.sujet === `SB-${id}`);
  verifier(deB.clientId === ficheB && deB.parClient === true, "la demande va dans la fiche du client connecté, jamais dans celle d'un autre");
  verifier(courriels().some((c) => c.a === "alexis@agencejutras.com" && c.sujet.includes(`SB-${id}`)), "Alexis reçoit un courriel");
  verifier((await fetch(`${APP}/api/admin/soutien/${deB.id}`, { method: "PATCH", headers: { "Content-Type": "application/json", Cookie: sb.temoin }, body: JSON.stringify({ reglee: true }) })).status === 403, "un client ne règle pas lui-même une demande");
  let toutB = "";
  for (const chemin of ["/client", "/client/factures", "/client/soutien", "/client/profil"]) {
    const [ra, rb] = [await page(chemin, sa.temoin), await page(chemin, sb.temoin)];
    const [ha, hb] = [await ra.text(), await rb.text()];
    toutB += hb;
    verifier(ra.status === 200 && rb.status === 200 && !ha.includes(entB) && !ha.includes(`FB-${id}`) && !ha.includes(`SB-${id}`) && !hb.includes(`SA-${id}`) && !hb.includes(entA) && !hb.includes(`FA-${id}`), `${chemin} : chaque client voit seulement son entreprise`);
  }
  verifier(toutB.includes(`FB-${id}`) && toutB.includes(entB), "le client voit ses propres factures");
  verifier(toutB.includes(`SB-${id}`) && toutB.includes("En cours"), "le client suit sa demande");
  await agir(`/api/admin/soutien/${deB.id}`, "PATCH", { reglee: true });
  verifier((await (await page("/client/soutien", sb.temoin)).text()).includes("Réglée"), "une demande réglée dans la console l'est aussi pour le client");
  for (let i = 0; i < 9; i++) await demander(sb.temoin, { sujet: `Plus ${i}`, details: "" });
  verifier((await demander(sb.temoin, { sujet: "De trop", details: "" })).status === 429, "après 10 demandes dans la journée, on invite à appeler");
  verifier(!toutB.includes("NOTE-") && !toutB.includes("drive.google.com") && !toutB.includes("scrypt$"), "les notes privées et le lien du Drive ne sortent jamais de la console");
  verifier((await page("/admin", sb.temoin)).status !== 200, "un client reste hors de la console");
  verifier((await page("/compte", sa.temoin)).status === 200 && (await (await page("/compte", sa.temoin)).text()).includes("Espace client"), "un client garde son espace ambassadeur, avec la bascule");
  verifier((await agir(`/api/admin/membres/${mA}/client`, "DELETE")).ok && vers(await page("/client", sa.temoin)) === "/compte", "la console peut refermer l'espace client");
  await relire();
  verifier(base().clients.some((c) => c.id === ficheA) && base().factures.some((f) => f.clientId === ficheA), "la fiche et ses factures restent");
  for (const f of [ficheA, ficheB]) await agir(`/api/admin/clients/${f}`, "DELETE", { confirmation: "SUPPRIMER" });
}

// 8. Supprimer un compte : jamais le compte d'un autre, toujours avec le mot écrit et le mot de passe.
const supp = (temoin, corps, url = "/api/compte") => fetch(`${APP}${url}`, { method: "DELETE", headers: { "Content-Type": "application/json", ...(temoin ? { Cookie: temoin } : {}) }, body: JSON.stringify(corps) });
verifier((await supp(null, { confirmation: "SUPPRIMER", motDePasse: MDP })).status === 401, "sans session, aucun compte ne se supprime");
verifier((await supp(sa.temoin, { confirmation: "oui", motDePasse: MDP })).status === 400, "sans le mot SUPPRIMER, le compte reste");
verifier((await supp(sa.temoin, { confirmation: "SUPPRIMER", motDePasse: "pas le bon" })).status === 400, "avec un mauvais mot de passe, le compte reste");
await relire();
const idA = base().membres.find((m) => m.courriel === A.courriel).id;
const idB = base().membres.find((m) => m.courriel === B.courriel).id;
verifier((await supp(sb.temoin, { confirmation: A.courriel }, `/api/admin/membres/${idA}`)).status === 403, "un membre ne peut pas supprimer le compte d'un autre");
await relire();
verifier(!!base().membres.find((m) => m.id === idA), "le compte d'Annie est toujours là");
verifier((await supp(sb.temoin, { confirmation: "SUPPRIMER", motDePasse: NOUVEAU })).ok, "Bruno supprime son propre compte");
await relire();
verifier(!base().membres.find((m) => m.id === idB) && !base().references.some((r) => r.membreId === idB), "le compte de Bruno et ses références sont effacés");
verifier(!!base().membres.find((m) => m.id === idA), "le compte d'Annie n'a pas bougé");
verifier(((await page("/compte", sb.temoin)).headers.get("location") ?? "").includes("/connexion"), "l'ancienne session de Bruno ne sert plus");
verifier((await page(`/r/${B.slug}`)).status === 404, "le lien de Bruno n'existe plus");

// Sur la vraie base : retirer les membres de test (leurs références, visites et liens partent avec eux).
if (SUPABASE) {
  const entetes = { apikey: process.env.SUPABASE_SECRET_KEY, Authorization: `Bearer ${process.env.SUPABASE_SECRET_KEY}` };
  for (const t of ["membres", "tentatives"]) {
    await fetch(`${process.env.SUPABASE_URL}/rest/v1/${t}?courriel=like.*%40test.local`, { method: "DELETE", headers: entetes });
  }
  const restants = (await table("membres")).filter((m) => m.courriel.endsWith("@test.local")).length;
  verifier(restants === 0, "les membres de test sont retirés de la base");
}

console.log(echecs ? `\n${echecs} échec(s)` : "\nTout passe.");
process.exit(echecs ? 1 : 0);
