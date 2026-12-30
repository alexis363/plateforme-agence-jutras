// SEUL fichier qui touche aux données.
//
// Règle d'isolation : une fonction qu'un membre déclenche reçoit le membre de la SESSION (lib/session.ts),
// jamais un identifiant envoyé par le navigateur. Les fonctions « admin… » ne s'appellent qu'après exigerAdmin().
//
// Deux moteurs :
//  - Supabase, dès que SUPABASE_URL et SUPABASE_SECRET_KEY sont là (en ligne, et sur l'ordinateur avec .env.local) ;
//  - un fichier JSON dans .donnees/, sur l'ordinateur seulement (npm run local), pour les démonstrations et le test.
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID, createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { ClientVu, DemandeVue, FactureVue, Base, Membre, Reference, RdvSite, ReglagesAgenda, Jeton, CourrielLocal, Evenement, Client, Facture, EtapeClient, Avis, DemandeSoutien, UsageKairos, SemaineKairos } from "./types.ts";
import { estConsultation } from "./types.ts";
import { VALIDITE_MOIS } from "./regles.ts";
import { toutesLesPages } from "./pages.ts";

const DOSSIER = path.join(process.cwd(), ".donnees");
const FICHIER = path.join(DOSSIER, "base.json");
const VIDE: Base = { membres: [], references: [], rdvSite: [], visites: [], jetons: [], courriels: [] };

// Sur l'ordinateur, sans Supabase : le fichier local.
export function estLocal(): boolean {
  return process.env.COMPTE_LOCAL === "oui" && !process.env.VERCEL;
}

// La boîte locale des courriels : sur l'ordinateur, tant que SendGrid n'est pas branché.
export function boiteLocale(): boolean {
  return !process.env.VERCEL && !process.env.SENDGRID_API_KEY;
}

let client: SupabaseClient | null = null;
function sb(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL, cle = process.env.SUPABASE_SECRET_KEY;
  if (!url || !cle) return null;
  client ??= createClient(url, cle, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

function moteur(): "supabase" | "fichier" {
  if (sb()) return "supabase";
  if (estLocal()) return "fichier";
  throw new Error("Aucune base configurée : SUPABASE_URL et SUPABASE_SECRET_KEY manquent.");
}

// Une erreur de Supabase arrête tout : jamais de donnée à moitié écrite en silence.
function ok<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(`Base de données : ${r.error.message}`);
  return r.data;
}

// Même chose pour une requête qui renvoie une liste : jamais null.
function liste<T>(r: { data: T[] | null; error: { message: string } | null }): T[] {
  if (r.error) throw new Error(`Base de données : ${r.error.message}`);
  return r.data ?? [];
}

// ---------- Moteur fichier ----------

async function lire(): Promise<Base> {
  try {
    return { ...VIDE, ...JSON.parse(await fs.readFile(FICHIER, "utf8")) };
  } catch {
    return structuredClone(VIDE);
  }
}

// Les écritures passent l'une après l'autre : deux demandes simultanées ne s'écrasent pas.
let file: Promise<unknown> = Promise.resolve();
function ecrire<T>(changer: (b: Base) => T): Promise<T> {
  const suite = file.then(async () => {
    const b = await lire();
    const resultat = changer(b);
    await fs.mkdir(DOSSIER, { recursive: true });
    await fs.writeFile(FICHIER, JSON.stringify(b, null, 2));
    return resultat;
  });
  file = suite.catch(() => undefined);
  return suite;
}

// ---------- Conversions ligne Supabase ↔ objet ----------

type Ligne = Record<string, unknown>;

const membreDe = (r: Ligne): Membre => ({
  id: r.id as string, prenom: r.prenom as string, nom: r.nom as string, cellulaire: r.cellulaire as string,
  courriel: r.courriel as string, slug: r.slug as string, motDePasse: (r.mot_de_passe as string) ?? null,
  role: r.role as Membre["role"], confirme: r.confirme as boolean, accepteRegles: (r.accepte_regles as string) ?? null,
  prenomVisible: r.prenom_visible as boolean, creeLe: r.cree_le as string,
});

const refDe = (r: Ligne): Reference => ({
  id: r.id as string, membreId: (r.membre_id as string) ?? null, entreprise: r.entreprise as string, contact: r.contact as string,
  metier: r.metier as string, cellulaire: r.cellulaire as string, courriel: r.courriel as string,
  casseTete: r.casse_tete as string, moment: r.moment as string, rendezVous: (r.rendez_vous as string) ?? null,
  evenementId: (r.evenement_id as string) ?? null, creeLe: r.cree_le as string, etape: r.etape as number,
  source: r.source === "site" ? "site" : r.source === "manuel" ? "manuel" : "lien",
  siteWeb: (r.site_web as string) ?? "",
  fermee: (r.fermee as string) ?? null, notes: r.notes as string, historique: (r.historique as Evenement[]) ?? [],
});

const rdvSiteDe = (r: Ligne): RdvSite => ({
  id: r.id as string, entreprise: r.entreprise as string, contact: r.contact as string, metier: r.metier as string,
  cellulaire: r.cellulaire as string, courriel: r.courriel as string, casseTete: r.casse_tete as string,
  moment: r.moment as string, rendezVous: (r.rendez_vous as string) ?? null, evenementId: (r.evenement_id as string) ?? null,
  creeLe: r.cree_le as string,
});

const maintenant = () => new Date().toISOString();
export const normaliserCourriel = (c: string) => c.trim().toLowerCase();
export const normaliserCellulaire = (c: string) => c.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");

// ---------- Membres ----------

export async function membreParId(id: string): Promise<Membre | null> {
  const s = sb();
  if (moteur() === "supabase") {
    const r = ok(await s!.from("membres").select("*").eq("id", id).maybeSingle());
    return r ? membreDe(r) : null;
  }
  return (await lire()).membres.find((m) => m.id === id) ?? null;
}

export async function membreParCourriel(courriel: string): Promise<Membre | null> {
  const c = normaliserCourriel(courriel);
  if (moteur() === "supabase") {
    const r = ok(await sb()!.from("membres").select("*").eq("courriel", c).maybeSingle());
    return r ? membreDe(r) : null;
  }
  return (await lire()).membres.find((m) => m.courriel === c) ?? null;
}

// Pour la page publique du lien : seulement un membre confirmé, et seulement ce que la page affiche.
export async function membrePublic(slug: string): Promise<{ id: string; prenom: string | null } | null> {
  if (moteur() === "supabase") {
    const r = ok(await sb()!.from("membres").select("id, prenom, prenom_visible").eq("slug", slug).eq("confirme", true).maybeSingle());
    return r ? { id: r.id as string, prenom: r.prenom_visible ? (r.prenom as string) : null } : null;
  }
  const m = (await lire()).membres.find((x) => x.slug === slug && x.confirme);
  return m ? { id: m.id, prenom: m.prenomVisible ? m.prenom : null } : null;
}

function baseSlug(prenom: string, nom: string): string {
  return `${prenom}-${nom.slice(0, 1)}`
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "membre";
}

function slugLibre(base: string, pris: string[]): string {
  let slug = base;
  for (let n = 2; pris.includes(slug); n++) slug = `${base}${n}`;
  return slug;
}

export type NouveauMembre = { prenom: string; nom: string; cellulaire: string; courriel: string; prenomVisible: boolean; motDePasse: string };

// Retourne le membre existant si le courriel est déjà inscrit : l'inscription ne révèle pas qui est membre,
// et ne change jamais le mot de passe d'un compte existant. `d.motDePasse` est déjà haché.
export async function creerMembre(d: NouveauMembre, role: Membre["role"]): Promise<Membre> {
  const courriel = normaliserCourriel(d.courriel);
  const champs = { prenom: d.prenom.trim(), nom: d.nom.trim(), cellulaire: d.cellulaire.trim(), courriel };
  const base = baseSlug(d.prenom, d.nom);

  if (moteur() === "supabase") {
    const existant = await membreParCourriel(courriel);
    if (existant) return existant;
    const pris = liste(await sb()!.from("membres").select("slug").like("slug", `${base}%`)).map((r) => r.slug as string);
    const r = await sb()!.from("membres").insert({
      ...champs, slug: slugLibre(base, pris), mot_de_passe: d.motDePasse, role, confirme: true, // plus de vérification du courriel (23 nov. 2026)
      accepte_regles: maintenant(), prenom_visible: d.prenomVisible,
    }).select("*").single();
    // Deux inscriptions au même instant : l'unicité du courriel tranche, on renvoie le compte gagnant.
    if (r.error) {
      const gagnant = await membreParCourriel(courriel);
      if (gagnant) return gagnant;
      throw new Error(`Base de données : ${r.error.message}`);
    }
    return membreDe(r.data);
  }

  return ecrire((b) => {
    const existant = b.membres.find((m) => m.courriel === courriel);
    if (existant) return existant;
    const m: Membre = {
      id: randomUUID(), ...champs, slug: slugLibre(base, b.membres.map((x) => x.slug)), motDePasse: d.motDePasse,
      role, confirme: true, accepteRegles: maintenant(), prenomVisible: d.prenomVisible, creeLe: maintenant(),
    };
    b.membres.push(m);
    return m;
  });
}

export async function majProfil(membreId: string, d: { prenom: string; nom: string; cellulaire: string; prenomVisible: boolean }): Promise<void> {
  const champs = { prenom: d.prenom.trim(), nom: d.nom.trim(), cellulaire: d.cellulaire.trim() };
  if (moteur() === "supabase") {
    ok(await sb()!.from("membres").update({ ...champs, prenom_visible: d.prenomVisible }).eq("id", membreId));
    return;
  }
  await ecrire((b) => {
    const m = b.membres.find((x) => x.id === membreId);
    if (!m) throw new Error("Membre introuvable");
    Object.assign(m, champs, { prenomVisible: d.prenomVisible });
  });
}

export async function poserRole(membreId: string, role: Membre["role"]): Promise<void> {
  if (moteur() === "supabase") {
    ok(await sb()!.from("membres").update({ role }).eq("id", membreId));
    return;
  }
  await ecrire((b) => {
    const m = b.membres.find((x) => x.id === membreId);
    if (m) m.role = role;
  });
}

// Seulement pour l'amorçage du compte admin (lib/amorce.ts) : le compte est créé déjà confirmé.
export async function confirmerMembre(membreId: string): Promise<Membre | null> {
  if (moteur() === "supabase") {
    const r = ok(await sb()!.from("membres").update({ confirme: true }).eq("id", membreId).select("*").maybeSingle());
    return r ? membreDe(r) : null;
  }
  return ecrire((b) => {
    const m = b.membres.find((x) => x.id === membreId);
    if (m) m.confirme = true;
    return m ?? null;
  });
}

export async function changerMotDePasse(membreId: string, hache: string): Promise<void> {
  if (moteur() === "supabase") {
    ok(await sb()!.from("membres").update({ mot_de_passe: hache }).eq("id", membreId));
    return;
  }
  await ecrire((b) => {
    const m = b.membres.find((x) => x.id === membreId);
    if (!m) throw new Error("Membre introuvable");
    m.motDePasse = hache;
  });
}

// ---------- Liens envoyés par courriel (jetons à usage unique, gardés hachés) ----------

const hacher = (s: string) => createHash("sha256").update(s).digest("hex");

export async function creerJeton(membreId: string, but: Jeton["but"]): Promise<string> {
  const brut = randomBytes(32).toString("base64url");
  const duree = but === "confirmer" ? 48 * 3600e3 : 30 * 60e3; // 48 h pour confirmer le courriel, 30 min pour changer le mot de passe
  const jeton: Jeton = { hash: hacher(brut), membreId, but, expire: new Date(Date.now() + duree).toISOString(), utilise: false };
  if (moteur() === "supabase") {
    ok(await sb()!.from("jetons").delete().or(`utilise.eq.true,expire.lt.${maintenant()}`));
    ok(await sb()!.from("jetons").insert({ hash: jeton.hash, membre_id: membreId, but, expire: jeton.expire }));
    return brut;
  }
  await ecrire((b) => {
    b.jetons = b.jetons.filter((j) => !j.utilise && new Date(j.expire) > new Date());
    b.jetons.push(jeton);
  });
  return brut;
}

// Consomme un jeton du bon type. Les deux confirment le courriel (le lien est arrivé dans sa boîte) ;
// « reinitialiser » pose en plus le nouveau mot de passe, déjà haché. Null si le lien est invalide, expiré ou déjà utilisé.
export async function consommerJeton(brut: string, but: Jeton["but"], nouveauHache?: string): Promise<Membre | null> {
  if (but === "reinitialiser" && !nouveauHache) return null;
  const hash = hacher(brut);

  if (moteur() === "supabase") {
    // Marquer « utilisé » seulement s'il ne l'était pas : deux clics simultanés, un seul gagne.
    const pris = liste(await sb()!.from("jetons").update({ utilise: true })
      .eq("hash", hash).eq("but", but).eq("utilise", false).gt("expire", maintenant()).select("membre_id"));
    if (!pris.length) return null;
    const membreId = pris[0].membre_id as string;
    const changement: Ligne = { confirme: true };
    if (but === "reinitialiser") {
      changement.mot_de_passe = nouveauHache;
      // Un changement de mot de passe annule les autres liens encore valides de ce membre.
      ok(await sb()!.from("jetons").update({ utilise: true }).eq("membre_id", membreId).eq("but", "reinitialiser"));
    }
    const r = ok(await sb()!.from("membres").update(changement).eq("id", membreId).select("*").maybeSingle());
    return r ? membreDe(r) : null;
  }

  return ecrire((b) => {
    const j = b.jetons.find((x) => x.hash === hash);
    if (!j || j.but !== but || j.utilise || new Date(j.expire) < new Date()) return null;
    const m = b.membres.find((x) => x.id === j.membreId);
    if (!m) return null;
    if (but === "reinitialiser") {
      m.motDePasse = nouveauHache!;
      b.jetons.filter((x) => x.membreId === m.id && x.but === "reinitialiser").forEach((x) => (x.utilise = true));
    }
    j.utilise = true;
    m.confirme = true;
    return m;
  });
}

// ---------- Essais de connexion ratés : 5, puis 15 minutes de blocage ----------

const MAX_ESSAIS = 5;
const BLOCAGE = 15 * 60e3;
const essais = new Map<string, { n: number; jusqua: number }>(); // moteur fichier

export async function estBloque(courriel: string): Promise<boolean> {
  if (moteur() === "supabase") {
    const r = ok(await sb()!.from("tentatives").select("n, jusqua").eq("courriel", courriel).maybeSingle());
    return !!r && (r.n as number) >= MAX_ESSAIS && new Date(r.jusqua as string) > new Date();
  }
  const e = essais.get(courriel);
  return !!e && e.n >= MAX_ESSAIS && e.jusqua > Date.now();
}

export async function noterEchec(courriel: string): Promise<void> {
  const jusqua = Date.now() + BLOCAGE;
  if (moteur() === "supabase") {
    const r = ok(await sb()!.from("tentatives").select("n, jusqua").eq("courriel", courriel).maybeSingle());
    const n = r && new Date(r.jusqua as string) > new Date() ? (r.n as number) + 1 : 1;
    ok(await sb()!.from("tentatives").upsert({ courriel, n, jusqua: new Date(jusqua).toISOString() }));
    return;
  }
  const e = essais.get(courriel);
  essais.set(courriel, { n: e && e.jusqua > Date.now() ? e.n + 1 : 1, jusqua });
}

export async function effacerEchecs(courriel: string): Promise<void> {
  if (moteur() === "supabase") {
    ok(await sb()!.from("tentatives").delete().eq("courriel", courriel));
    return;
  }
  essais.delete(courriel);
}

// ---------- Suppression d'un compte ----------

// Supprime le membre et tout ce qui lui appartient : ses références, ses visites, ses liens par courriel et ses
// essais de connexion. Appelée seulement par /api/compte (le membre de la session, mot de passe vérifié) ou par
// /api/admin/membres/[id] (après le contrôle admin). Les rendez-vous déjà créés restent dans l'agenda Google.
export async function supprimerMembre(membreId: string): Promise<boolean> {
  if (moteur() === "supabase") {
    const m = await membreParId(membreId);
    if (!m) return false;
    ok(await sb()!.from("membres").delete().eq("id", membreId)); // refs, visites et jetons partent avec (on delete cascade)
    ok(await sb()!.from("tentatives").delete().eq("courriel", m.courriel));
    return true;
  }
  const m = (await lire()).membres.find((x) => x.id === membreId);
  if (!m) return false;
  essais.delete(m.courriel);
  return ecrire((b) => {
    b.membres = b.membres.filter((x) => x.id !== membreId);
    b.references = b.references.filter((r) => r.membreId !== membreId);
    b.visites = b.visites.filter((v) => v.membreId !== membreId);
    b.jetons = b.jetons.filter((j) => j.membreId !== membreId);
    for (const c of b.clients ?? []) if (c.membreId === membreId) c.membreId = null;
    return true;
  });
}

// ---------- Références : côté membre (toujours le membre de la session) ----------

export async function referencesDuMembre(membreId: string): Promise<Reference[]> {
  if (moteur() === "supabase") {
    return (await toutesLesPages((de, a) => sb()!.from("refs").select("*", { count: "exact" }).eq("membre_id", membreId)
      .order("cree_le", { ascending: false }).order("id").range(de, a))).map(refDe);
  }
  return (await lire()).references
    .filter((r) => r.membreId === membreId)
    .sort((a, b) => b.creeLe.localeCompare(a.creeLe));
}

export async function visitesDuMembre(membreId: string): Promise<string[]> {
  if (moteur() === "supabase") {
    return (await toutesLesPages((de, a) => sb()!.from("visites").select("le", { count: "exact" }).eq("membre_id", membreId)
      .order("id").range(de, a))).map((v) => v.le as string);
  }
  return (await lire()).visites.filter((v) => v.membreId === membreId).map((v) => v.le);
}

// ---------- Page publique du lien ----------

export async function ajouterVisite(membreId: string): Promise<void> {
  if (moteur() === "supabase") {
    ok(await sb()!.from("visites").insert({ membre_id: membreId }));
    return;
  }
  await ecrire((b) => { b.visites.push({ membreId, le: maintenant() }); });
}

export type NouvelleDemande = Pick<Reference, "entreprise" | "contact" | "metier" | "cellulaire" | "courriel" | "casseTete" | "moment" | "rendezVous" | "evenementId">;

// Le premier qui réfère gagne : une entreprise déjà référée (même cellulaire) dans les 6 derniers mois reste au premier.
// Se référer soi-même ne compte pas. Dans les deux cas, la demande est gardée, mais fermée avec sa raison.
function raisonFermeture(membre: Membre, d: NouvelleDemande, deja: { membreId: string | null } | undefined): string | null {
  const soiMeme = normaliserCellulaire(membre.cellulaire) === normaliserCellulaire(d.cellulaire)
    || (!!d.courriel && normaliserCourriel(d.courriel) === membre.courriel);
  if (soiMeme) return "L'ambassadeur s'est référé lui-même";
  if (deja) return deja.membreId === membre.id ? "Déjà référée par cet ambassadeur"
    : deja.membreId ? "Déjà référée par un autre ambassadeur" : "Déjà prospect : a réservé sur le site web";
  return null;
}

export async function creerReference(membreId: string, d: NouvelleDemande): Promise<Reference> {
  const cell = normaliserCellulaire(d.cellulaire);
  const limite = new Date();
  limite.setMonth(limite.getMonth() - VALIDITE_MOIS);
  const historique = (fermee: string | null): Evenement[] => [
    { le: maintenant(), quoi: fermee ? `Demande de rendez-vous, fermée : ${fermee}` : "Demande de rendez-vous par le lien" },
    ...(d.rendezVous && !fermee ? [{ le: maintenant(), quoi: `Rendez-vous découverte prévu le ${d.moment}` }] : []),
  ];

  if (moteur() === "supabase") {
    const membre = await membreParId(membreId);
    if (!membre?.confirme) throw new Error("Lien inactif");
    const deja = liste(await sb()!.from("refs").select("membre_id").eq("cellulaire_norm", cell).is("fermee", null)
      .gt("cree_le", limite.toISOString()).order("cree_le").limit(1))[0];
    const fermee = raisonFermeture(membre, d, deja ? { membreId: (deja.membre_id as string) ?? null } : undefined);
    const r = ok(await sb()!.from("refs").insert({
      membre_id: membreId, entreprise: d.entreprise, contact: d.contact, metier: d.metier, cellulaire: d.cellulaire,
      cellulaire_norm: cell, courriel: d.courriel, casse_tete: d.casseTete, moment: d.moment, rendez_vous: d.rendezVous,
      evenement_id: d.evenementId, fermee, historique: historique(fermee), source: "lien",
    }).select("*").single());
    return refDe(r);
  }

  return ecrire((b) => {
    const membre = b.membres.find((m) => m.id === membreId && m.confirme);
    if (!membre) throw new Error("Lien inactif");
    const deja = b.references.find((r) => !r.fermee && normaliserCellulaire(r.cellulaire) === cell && new Date(r.creeLe) > limite);
    const fermee = raisonFermeture(membre, d, deja);
    const r: Reference = { id: randomUUID(), membreId, source: "lien", siteWeb: "", ...d, creeLe: maintenant(), etape: 1, fermee, notes: "", historique: historique(fermee) };
    b.references.push(r);
    return r;
  });
}

// Les rendez-vous déjà pris par la plateforme (à partir d'une date) : ils bloquent leur plage même si
// Google Agenda ne les montre pas encore. Seulement des heures, et si c'est
// une consultation d'une heure : rien sur qui les a pris.
export async function rendezVousPris(apres: string): Promise<{ debut: string; consultation: boolean }[]> {
  // Depuis le 19 nov. 2026, les rendez-vous du site sont aussi dans refs (prospects « site »).
  if (moteur() === "supabase") {
    return liste(await sb()!.from("refs").select("rendez_vous, moment").gte("rendez_vous", apres))
      .map((x) => ({ debut: x.rendez_vous as string, consultation: estConsultation(x.moment as string) }));
  }
  const b = await lire();
  return b.references.filter((r) => r.rendezVous && r.rendezVous >= apres).map((r) => ({ debut: r.rendezVous!, consultation: estConsultation(r.moment) }));
}

// ---------- Réglages de l'agenda (lus par tous, écrits seulement par la console) ----------

// null tant qu'Alexis n'a rien enregistré : lib/agenda.ts prend alors ses valeurs par défaut.
export async function lireReglagesAgenda(): Promise<ReglagesAgenda | null> {
  if (moteur() === "supabase") {
    const r = await sb()!.from("reglages").select("valeur").eq("cle", "agenda").maybeSingle();
    // Table absente (migration pas encore exécutée) : les valeurs par défaut s'appliquent, rien ne casse.
    if (r.error) { console.error(`reglages : ${r.error.message}`); return null; }
    return (r.data?.valeur as ReglagesAgenda) ?? null;
  }
  return (await lire()).reglagesAgenda ?? null;
}

// Après exigerAdmin() seulement.
export async function adminEcrireReglagesAgenda(r: ReglagesAgenda): Promise<void> {
  if (moteur() === "supabase") {
    ok(await sb()!.from("reglages").upsert({ cle: "agenda", valeur: r, maj_le: maintenant() }));
    return;
  }
  await ecrire((b) => { b.reglagesAgenda = r; });
}

// ---------- Prospects venus par le site web (sans ambassadeur) ----------

// Depuis le 19 nov. 2026 : un rendez-vous pris sur le site devient un prospect comme les autres (table refs,
// membre_id null, source « site »), avec les mêmes 6 étapes dans « Mes prospects ».
export async function creerRdvSite(d: Omit<RdvSite, "id" | "creeLe">): Promise<Reference> {
  const historique: Evenement[] = [
    { le: maintenant(), quoi: "Demande de rendez-vous sur le site web" },
    ...(d.rendezVous ? [{ le: maintenant(), quoi: estConsultation(d.moment) ? `Prévu : ${d.moment}` : `Rendez-vous découverte prévu le ${d.moment}` }] : []),
  ];
  if (moteur() === "supabase") {
    return refDe(ok(await sb()!.from("refs").insert({
      membre_id: null, source: "site", entreprise: d.entreprise, contact: d.contact, metier: d.metier,
      cellulaire: d.cellulaire, cellulaire_norm: normaliserCellulaire(d.cellulaire), courriel: d.courriel,
      casse_tete: d.casseTete, moment: d.moment, rendez_vous: d.rendezVous, evenement_id: d.evenementId, historique,
    }).select("*").single()) as Ligne);
  }
  return ecrire((b) => {
    const r: Reference = { id: randomUUID(), membreId: null, source: "site", siteWeb: "", ...d, creeLe: maintenant(), etape: 1, fermee: null, notes: "", historique };
    b.references.push(r);
    return r;
  });
}

// ---------- Console d'admin (après exigerAdmin() seulement) ----------

// Un prospect ajouté à la main par Alexis (12 déc. 2026) : sans ambassadeur, source « manuel », mêmes 6 étapes.
export type NouveauProspect = { contact: string; entreprise: string; cellulaire: string; courriel: string; siteWeb: string; casseTete: string; notes: string; etape: number };

export async function adminCreerProspect(d: NouveauProspect): Promise<Reference> {
  const historique: Evenement[] = [{ le: maintenant(), quoi: "Ajouté à la main dans la console" }];
  const etape = Math.min(Math.max(Math.round(d.etape), 1), 5);
  if (moteur() === "supabase") {
    return refDe(ok(await sb()!.from("refs").insert({
      membre_id: null, source: "manuel", entreprise: d.entreprise, contact: d.contact, metier: "", cellulaire: d.cellulaire,
      cellulaire_norm: normaliserCellulaire(d.cellulaire), courriel: d.courriel, casse_tete: d.casseTete,
      moment: "Ajouté à la main", etape, notes: d.notes, historique, ...(d.siteWeb ? { site_web: d.siteWeb } : {}),
    }).select("*").single()) as Ligne);
  }
  return ecrire((b) => {
    const r: Reference = {
      id: randomUUID(), membreId: null, source: "manuel", siteWeb: d.siteWeb, entreprise: d.entreprise, contact: d.contact, metier: "",
      cellulaire: d.cellulaire, courriel: d.courriel, casseTete: d.casseTete, moment: "Ajouté à la main",
      rendezVous: null, evenementId: null, creeLe: maintenant(), etape, fermee: null, notes: d.notes, historique,
    };
    b.references.push(r);
    return r;
  });
}

export const adminTout = cache(async (): Promise<Pick<Base, "membres" | "references">> => {
  if (moteur() === "supabase") {
    const [m, r] = await Promise.all([
      toutesLesPages((de, a) => sb()!.from("membres").select("*", { count: "exact" }).order("id").range(de, a)),
      toutesLesPages((de, a) => sb()!.from("refs").select("*", { count: "exact" }).order("id").range(de, a)),
    ]);
    return { membres: m.map(membreDe), references: r.map(refDe) };
  }
  // Le fichier local d'avant le 19 nov. 2026 gardait les rendez-vous du site à part : ils deviennent des prospects.
  const { membres, references, rdvSite = [] } = await lire();
  const duSite: Reference[] = rdvSite.map((s) => ({ ...s, membreId: null, source: "site", siteWeb: "", etape: 1, fermee: null, notes: "",
    historique: [{ le: s.creeLe, quoi: "Demande de rendez-vous sur le site web" }] }));
  return { membres, references: [...references.map((r) => ({ ...r, source: r.source ?? "lien", siteWeb: r.siteWeb ?? "" })), ...duSite] };
});

// Le nombre de visites de chaque ambassadeur. C'est la base qui compte (vue visites_par_membre, 27 déc. 2026) :
// la console ne télécharge plus chaque visite.
export async function adminVisitesParMembre(): Promise<Record<string, number>> {
  if (moteur() === "supabase") {
    const v = await toutesLesPages((de, a) => sb()!.from("visites_par_membre").select("*", { count: "exact" }).order("membre_id").range(de, a));
    return Object.fromEntries(v.map((x) => [x.membre_id as string, x.nombre as number]));
  }
  const nombres: Record<string, number> = {};
  for (const v of (await lire()).visites) nombres[v.membreId] = (nombres[v.membreId] ?? 0) + 1;
  return nombres;
}

export async function adminMajReference(id: string, d: { etape?: number; fermee?: string | null; notes?: string; siteWeb?: string; quoi?: string }): Promise<Reference | null> {
  const appliquer = (r: Reference) => {
    if (d.etape !== undefined && d.etape >= 1 && d.etape <= 6) r.etape = d.etape;
    if (d.fermee !== undefined) r.fermee = d.fermee;
    if (d.notes !== undefined) r.notes = d.notes;
    if (d.siteWeb !== undefined) r.siteWeb = d.siteWeb;
    if (d.quoi) r.historique.push({ le: maintenant(), quoi: d.quoi });
    return r;
  };
  if (moteur() === "supabase") {
    const ligne = ok(await sb()!.from("refs").select("*").eq("id", id).maybeSingle());
    if (!ligne) return null;
    const r = appliquer(refDe(ligne));
    ok(await sb()!.from("refs").update({
      etape: r.etape, fermee: r.fermee, notes: r.notes, historique: r.historique,
      ...(d.siteWeb !== undefined ? { site_web: r.siteWeb } : {}), // la colonne vient de la migration du 13 déc. 2026
    }).eq("id", id));
    return r;
  }
  return ecrire((b) => {
    const r = b.references.find((x) => x.id === id);
    return r ? appliquer(r) : null;
  });
}

// Supprime une référence, seulement si elle est déjà fermée (demande d'Alexis du 19 nov. 2026 : la console seulement).
export async function adminSupprimerReference(id: string): Promise<"ok" | "introuvable" | "ouverte"> {
  if (moteur() === "supabase") {
    const r = ok(await sb()!.from("refs").select("fermee").eq("id", id).maybeSingle());
    if (!r) return "introuvable";
    if (!r.fermee) return "ouverte";
    ok(await sb()!.from("refs").delete().eq("id", id).not("fermee", "is", null));
    return "ok";
  }
  return ecrire((b) => {
    const r = b.references.find((x) => x.id === id);
    if (!r) return "introuvable";
    if (!r.fermee) return "ouverte";
    b.references = b.references.filter((x) => x.id !== id);
    return "ok";
  });
}

// ---------- CRM des clients (après exigerAdmin() seulement, 12 déc. 2026) ----------

const clientDe = (r: Ligne): Client => ({
  id: r.id as string, refId: (r.ref_id as string) ?? null, membreId: (r.membre_id as string) ?? null, entreprise: r.entreprise as string, contact: r.contact as string,
  courriel: r.courriel as string, cellulaire: r.cellulaire as string, produit: r.produit as string, debut: (r.debut as string) ?? null,
  aboMontant: r.abo_montant == null ? null : Number(r.abo_montant), aboDebut: (r.abo_debut as string) ?? null,
  aboFin: (r.abo_fin as string) ?? null, avisPrevu: (r.avis_prevu as string) ?? null,
  kairosId: (r.kairos_id as string) ?? null, kairosSilence: (r.kairos_silence as number) ?? 7,
  kairosEtat: (r.kairos_etat as UsageKairos) ?? null, kairosLuLe: (r.kairos_lu_le as string) ?? null,
  siteWeb: (r.site_web as string) ?? "",
  notes: r.notes as string, creeLe: r.cree_le as string,
});
const factureDe = (r: Ligne): Facture => ({
  id: r.id as string, clientId: r.client_id as string, numero: r.numero as string, envoyeeLe: r.envoyee_le as string,
  echeance: (r.echeance as string) ?? null, montant: Number(r.montant), payeeLe: (r.payee_le as string) ?? null,
  periode: (r.periode as string) ?? null,
  lien: r.lien as string, notes: r.notes as string, creeLe: r.cree_le as string,
});
const etapeDe = (r: Ligne): EtapeClient => ({
  id: r.id as string, clientId: r.client_id as string, quand: r.quand as string, quoi: r.quoi as string,
  faite: !!r.faite, faiteLe: (r.faite_le as string) ?? null, creeLe: r.cree_le as string,
});

const avisDe = (r: Ligne): Avis => ({
  id: r.id as string, clientId: r.client_id as string, recuLe: r.recu_le as string, note: r.note as number,
  texte: r.texte as string, publiable: !!r.publiable, publie: !!r.publie, aRegler: !!r.a_regler, creeLe: r.cree_le as string,
});
const soutienDe = (r: Ligne): DemandeSoutien => ({
  id: r.id as string, clientId: r.client_id as string, ouverteLe: r.ouverte_le as string, sujet: r.sujet as string,
  details: r.details as string, parClient: !!r.par_client, regleeLe: (r.reglee_le as string) ?? null, creeLe: r.cree_le as string,
});

export type CRM = { clients: Client[]; factures: Facture[]; etapes: EtapeClient[]; avis: Avis[]; soutien: DemandeSoutien[] };

// Tout le CRM. Tant que la migration du 12 déc. 2026 n'est pas exécutée, les tables manquent : on renvoie du vide,
// et la console l'indique au lieu de planter.
// « cache » : le menu et la page partagent la même lecture, le temps d'un affichage.
export const adminCRM = cache(async (): Promise<CRM & { tablesManquantes?: boolean }> => {
  if (moteur() === "supabase") {
    try {
      const [c, f, e, v, d] = await Promise.all([
        toutesLesPages((de, a) => sb()!.from("clients").select("*", { count: "exact" }).order("entreprise").order("id").range(de, a)),
        toutesLesPages((de, a) => sb()!.from("factures").select("*", { count: "exact" }).order("envoyee_le", { ascending: false }).order("id").range(de, a)),
        toutesLesPages((de, a) => sb()!.from("etapes_client").select("*", { count: "exact" }).order("quand").order("id").range(de, a)),
        toutesLesPages((de, a) => sb()!.from("avis").select("*", { count: "exact" }).order("recu_le", { ascending: false }).order("id").range(de, a)),
        toutesLesPages((de, a) => sb()!.from("soutien").select("*", { count: "exact" }).order("ouverte_le", { ascending: false }).order("id").range(de, a)),
      ]);
      return { clients: c.map(clientDe), factures: f.map(factureDe), etapes: e.map(etapeDe), avis: v.map(avisDe), soutien: d.map(soutienDe) };
    } catch (err) {
      console.error(`CRM : ${(err as Error).message}`);
      return { clients: [], factures: [], etapes: [], avis: [], soutien: [], tablesManquantes: true };
    }
  }
  const b = await lire();
  return { clients: b.clients ?? [], factures: b.factures ?? [], etapes: b.etapesClients ?? [], avis: b.avis ?? [], soutien: b.soutien ?? [] };
});

export type NouveauClient = Omit<Client, "id" | "membreId" | "creeLe" | "aboMontant" | "aboDebut" | "aboFin" | "avisPrevu" | "kairosId" | "kairosSilence" | "kairosEtat" | "kairosLuLe">;

// Créer un client. Depuis un prospect (refId) : s'il a déjà sa fiche, on la renvoie au lieu d'en créer une deuxième.
export async function adminCreerClient(d: NouveauClient): Promise<Client> {
  if (moteur() === "supabase") {
    if (d.refId) {
      const deja = ok(await sb()!.from("clients").select("*").eq("ref_id", d.refId).maybeSingle());
      if (deja) return clientDe(deja);
    }
    return clientDe(ok(await sb()!.from("clients").insert({
      ref_id: d.refId, entreprise: d.entreprise, contact: d.contact, courriel: d.courriel, cellulaire: d.cellulaire,
      produit: d.produit, debut: d.debut, notes: d.notes, ...(d.siteWeb ? { site_web: d.siteWeb } : {}),
    }).select("*").single()) as Ligne);
  }
  return ecrire((b) => {
    b.clients ??= [];
    const deja = d.refId ? b.clients.find((c) => c.refId === d.refId) : undefined;
    if (deja) return deja;
    const c: Client = { id: randomUUID(), membreId: null, ...d, aboMontant: null, aboDebut: null, aboFin: null, avisPrevu: null, kairosId: null, kairosSilence: 7, kairosEtat: null, kairosLuLe: null, creeLe: maintenant() };
    b.clients.push(c);
    return c;
  });
}

const COLONNES_CLIENT: Record<string, string> = {
  siteWeb: "site_web", aboMontant: "abo_montant", aboDebut: "abo_debut", aboFin: "abo_fin", avisPrevu: "avis_prevu", kairosSilence: "kairos_silence",
};

export async function adminMajClient(id: string, d: Partial<Omit<Client, "id" | "creeLe" | "refId" | "membreId" | "kairosId" | "kairosEtat" | "kairosLuLe">>): Promise<boolean> {
  if (moteur() === "supabase") {
    const ligne: Ligne = {};
    for (const [k, v] of Object.entries(d)) if (v !== undefined) ligne[COLONNES_CLIENT[k] ?? k] = v;
    const r = ok(await sb()!.from("clients").update(ligne).eq("id", id).select("id"));
    return (r as unknown[]).length > 0;
  }
  return ecrire((b) => {
    const c = (b.clients ?? []).find((x) => x.id === id);
    if (!c) return false;
    Object.assign(c, Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined)));
    return true;
  });
}

// Supprimer un client efface aussi ses factures suivies et ses étapes (le PDF, lui, reste dans le Drive).
export async function adminSupprimerClient(id: string): Promise<boolean> {
  if (moteur() === "supabase") {
    const r = ok(await sb()!.from("clients").delete().eq("id", id).select("id"));
    return (r as unknown[]).length > 0;
  }
  return ecrire((b) => {
    const avant = (b.clients ?? []).length;
    b.clients = (b.clients ?? []).filter((c) => c.id !== id);
    b.factures = (b.factures ?? []).filter((f) => f.clientId !== id);
    b.etapesClients = (b.etapesClients ?? []).filter((e) => e.clientId !== id);
    b.avis = (b.avis ?? []).filter((a) => a.clientId !== id);
    b.soutien = (b.soutien ?? []).filter((d) => d.clientId !== id);
    b.kairosSemaines = (b.kairosSemaines ?? []).filter((s) => s.clientId !== id);
    return b.clients.length < avant;
  });
}

// Relier un compte à une fiche client, ou le délier (null) : c'est ce lien qui ouvre l'espace client (30 déc. 2026).
// Une fiche déjà reliée ne change pas de compte sans être déliée d'abord.
export async function adminRelierMembre(clientId: string, membreId: string | null): Promise<"ok" | "introuvable" | "deja-pris"> {
  if (moteur() === "supabase") {
    let q = sb()!.from("clients").update({ membre_id: membreId }).eq("id", clientId);
    if (membreId) q = q.is("membre_id", null);
    const r = await q.select("id");
    if (r.error?.code === "23505") return "deja-pris";
    return (ok(r) as unknown[]).length ? "ok" : "introuvable";
  }
  return ecrire((b) => {
    const c = (b.clients ?? []).find((x) => x.id === clientId && (!membreId || !x.membreId));
    if (!c) return "introuvable" as const;
    if (membreId && b.clients!.some((x) => x.membreId === membreId)) return "deja-pris" as const;
    c.membreId = membreId;
    return "ok" as const;
  });
}

// ---------- L'espace client : toujours le membre de la SESSION (30 déc. 2026) ----------

// La fiche du client connecté, ou null s'il est seulement ambassadeur. Tant que la migration du 30 déc. 2026 n'est pas
// exécutée, la colonne manque : personne n'a d'espace client, et l'espace ambassadeur marche comme avant.
export const clientDuMembre = cache(async (membreId: string): Promise<ClientVu | null> => {
  const vu = (c: Client): ClientVu => ({
    id: c.id, entreprise: c.entreprise, produit: c.produit, debut: c.debut, aboMontant: c.aboMontant, aboDebut: c.aboDebut, aboFin: c.aboFin,
    kairos: c.kairosId ? c.kairosEtat?.statut ?? null : null,
  });
  if (moteur() === "supabase") {
    const r = await sb()!.from("clients").select("*").eq("membre_id", membreId).maybeSingle();
    if (r.error?.code === "42703" || r.error?.code === "PGRST204") return null;
    const l = ok(r) as Ligne | null;
    return l ? vu(clientDe(l)) : null;
  }
  const c = ((await lire()).clients ?? []).find((x) => x.membreId === membreId);
  return c ? vu(c) : null;
});

// Ses factures, sans les notes de la console ni le lien du Google Drive (privé).
export async function facturesDuMembre(membreId: string): Promise<FactureVue[]> {
  const c = await clientDuMembre(membreId);
  if (!c) return [];
  const l = moteur() === "supabase"
    ? liste(await sb()!.from("factures").select("*").eq("client_id", c.id).order("envoyee_le", { ascending: false })).map(factureDe)
    : ((await lire()).factures ?? []).filter((f) => f.clientId === c.id).sort((a, b) => b.envoyeeLe.localeCompare(a.envoyeeLe));
  return l.map((f) => ({ id: f.id, clientId: f.clientId, numero: f.numero, envoyeeLe: f.envoyeeLe, echeance: f.echeance, montant: f.montant, payeeLe: f.payeeLe, periode: f.periode }));
}

// Ses demandes de soutien, seulement celles qu'il a écrites lui-même. La plus récente en premier.
export async function demandesDuMembre(membreId: string): Promise<DemandeVue[]> {
  const c = await clientDuMembre(membreId);
  if (!c) return [];
  const l = moteur() === "supabase"
    ? liste(await sb()!.from("soutien").select("*").eq("client_id", c.id).eq("par_client", true).order("cree_le", { ascending: false })).map(soutienDe)
    : ((await lire()).soutien ?? []).filter((d) => d.clientId === c.id && d.parClient).sort((a, b) => b.creeLe.localeCompare(a.creeLe));
  return l.map((d) => ({ id: d.id, ouverteLe: d.ouverteLe, sujet: d.sujet, details: d.details, regleeLe: d.regleeLe }));
}

const DEMANDES_PAR_JOUR = 10; // au-delà, on demande d'appeler : un formulaire ne doit pas pouvoir inonder la boîte d'Alexis

export async function ajouterDemandeDuMembre(membreId: string, d: Pick<DemandeSoutien, "ouverteLe" | "sujet" | "details">): Promise<"ok" | "trop"> {
  const c = await clientDuMembre(membreId);
  if (!c) throw new Error("Ce compte n'est pas client");
  if ((await demandesDuMembre(membreId)).filter((x) => x.ouverteLe === d.ouverteLe).length >= DEMANDES_PAR_JOUR) return "trop";
  if (moteur() === "supabase") {
    ok(await sb()!.from("soutien").insert({ client_id: c.id, ouverte_le: d.ouverteLe, sujet: d.sujet, details: d.details, par_client: true }));
    return "ok";
  }
  await ecrire((b) => {
    (b.soutien ??= []).push({ id: randomUUID(), clientId: c.id, ...d, parClient: true, regleeLe: null, creeLe: maintenant() });
  });
  return "ok";
}

export type NouvelleFacture = Omit<Facture, "id" | "creeLe" | "clientId" | "payeeLe">;

// Une facture de l'abonnement (periode) ne s'inscrit qu'une fois par mois : la base le refuse aussi (factures_periode).
export async function adminAjouterFacture(clientId: string, d: NouvelleFacture): Promise<Facture | "mois-deja-facture"> {
  if (moteur() === "supabase") {
    const r = await sb()!.from("factures").insert({
      client_id: clientId, numero: d.numero, envoyee_le: d.envoyeeLe, echeance: d.echeance, montant: d.montant, lien: d.lien, notes: d.notes,
      periode: d.periode,
    }).select("*").single();
    if (r.error?.code === "23505") return "mois-deja-facture";
    return factureDe(ok(r) as Ligne);
  }
  return ecrire((b) => {
    if (!(b.clients ?? []).some((c) => c.id === clientId)) throw new Error("Client introuvable");
    b.factures ??= [];
    if (d.periode && b.factures.some((f) => f.clientId === clientId && f.periode === d.periode)) return "mois-deja-facture" as const;
    const f: Facture = { id: randomUUID(), clientId, ...d, payeeLe: null, creeLe: maintenant() };
    b.factures.push(f);
    return f;
  });
}

export async function adminMajFacture(id: string, d: { payeeLe?: string | null; lien?: string; notes?: string }): Promise<boolean> {
  if (moteur() === "supabase") {
    const ligne: Ligne = {};
    if (d.payeeLe !== undefined) ligne.payee_le = d.payeeLe;
    if (d.lien !== undefined) ligne.lien = d.lien;
    if (d.notes !== undefined) ligne.notes = d.notes;
    const r = ok(await sb()!.from("factures").update(ligne).eq("id", id).select("id"));
    return (r as unknown[]).length > 0;
  }
  return ecrire((b) => {
    const f = (b.factures ?? []).find((x) => x.id === id);
    if (!f) return false;
    if (d.payeeLe !== undefined) f.payeeLe = d.payeeLe;
    if (d.lien !== undefined) f.lien = d.lien;
    if (d.notes !== undefined) f.notes = d.notes;
    return true;
  });
}

export async function adminSupprimerFacture(id: string): Promise<boolean> {
  if (moteur() === "supabase") {
    const r = ok(await sb()!.from("factures").delete().eq("id", id).select("id"));
    return (r as unknown[]).length > 0;
  }
  return ecrire((b) => {
    const avant = (b.factures ?? []).length;
    b.factures = (b.factures ?? []).filter((f) => f.id !== id);
    return b.factures.length < avant;
  });
}

export async function adminAjouterEtape(clientId: string, d: { quand: string; quoi: string }): Promise<EtapeClient> {
  if (moteur() === "supabase") {
    return etapeDe(ok(await sb()!.from("etapes_client").insert({ client_id: clientId, quand: d.quand, quoi: d.quoi }).select("*").single()) as Ligne);
  }
  return ecrire((b) => {
    if (!(b.clients ?? []).some((c) => c.id === clientId)) throw new Error("Client introuvable");
    b.etapesClients ??= [];
    const e: EtapeClient = { id: randomUUID(), clientId, ...d, faite: false, faiteLe: null, creeLe: maintenant() };
    b.etapesClients.push(e);
    return e;
  });
}

export async function adminMajEtape(id: string, faite: boolean, aujourdhui: string): Promise<boolean> {
  if (moteur() === "supabase") {
    const r = ok(await sb()!.from("etapes_client").update({ faite, faite_le: faite ? aujourdhui : null }).eq("id", id).select("id"));
    return (r as unknown[]).length > 0;
  }
  return ecrire((b) => {
    const e = (b.etapesClients ?? []).find((x) => x.id === id);
    if (!e) return false;
    e.faite = faite;
    e.faiteLe = faite ? aujourdhui : null;
    return true;
  });
}

export async function adminSupprimerEtape(id: string): Promise<boolean> {
  if (moteur() === "supabase") {
    const r = ok(await sb()!.from("etapes_client").delete().eq("id", id).select("id"));
    return (r as unknown[]).length > 0;
  }
  return ecrire((b) => {
    const avant = (b.etapesClients ?? []).length;
    b.etapesClients = (b.etapesClients ?? []).filter((e) => e.id !== id);
    return b.etapesClients.length < avant;
  });
}

// ---------- L'utilisation de Kairos (après exigerAdmin() seulement, 27 déc. 2026) ----------

// Relier un client à son entreprise dans Kairos, ou le délier. Les chiffres de l'ancienne entreprise partent : on ne mélange rien.
export async function adminRelierKairos(clientId: string, kairosId: string | null): Promise<"ok" | "introuvable" | "deja-pris"> {
  if (moteur() === "supabase") {
    const r = await sb()!.from("clients").update({ kairos_id: kairosId, kairos_etat: null, kairos_lu_le: null }).eq("id", clientId).select("id");
    if (r.error?.code === "23505") return "deja-pris";
    if (!(ok(r) as unknown[]).length) return "introuvable";
    ok(await sb()!.from("kairos_semaines").delete().eq("client_id", clientId));
    return "ok";
  }
  return ecrire((b) => {
    const c = (b.clients ?? []).find((x) => x.id === clientId);
    if (!c) return "introuvable" as const;
    if (kairosId && b.clients!.some((x) => x.id !== clientId && x.kairosId === kairosId)) return "deja-pris" as const;
    Object.assign(c, { kairosId, kairosEtat: null, kairosLuLe: null });
    b.kairosSemaines = (b.kairosSemaines ?? []).filter((s) => s.clientId !== clientId);
    return "ok" as const;
  });
}

const plusGrand = (a: SemaineKairos | undefined, b: SemaineKairos): SemaineKairos => ({
  debut: b.debut, demandes: Math.max(a?.demandes ?? 0, b.demandes),
  devisCrees: Math.max(a?.devisCrees ?? 0, b.devisCrees), devisEnvoyes: Math.max(a?.devisEnvoyes ?? 0, b.devisEnvoyes),
});

// Garder une lecture. Pour chaque semaine, le plus grand nombre reste : Kairos efface les vieux dossiers, pas la console.
export async function adminGarderKairos(clientId: string, u: UsageKairos, luLe: string): Promise<void> {
  const avant = new Map((await adminSemainesKairos(clientId)).map((s) => [s.debut, s]));
  const semaines = u.semaines.map((s) => plusGrand(avant.get(s.debut), s));
  if (moteur() === "supabase") {
    ok(await sb()!.from("kairos_semaines").upsert(semaines.map((s) => ({
      client_id: clientId, debut: s.debut, demandes: s.demandes, devis_crees: s.devisCrees, devis_envoyes: s.devisEnvoyes,
    })), { onConflict: "client_id,debut" }));
    ok(await sb()!.from("clients").update({ kairos_etat: u, kairos_lu_le: luLe }).eq("id", clientId));
    return;
  }
  await ecrire((b) => {
    const c = (b.clients ?? []).find((x) => x.id === clientId);
    if (!c) return;
    Object.assign(c, { kairosEtat: u, kairosLuLe: luLe });
    const jours = new Set(semaines.map((s) => s.debut));
    b.kairosSemaines = [...(b.kairosSemaines ?? []).filter((s) => s.clientId !== clientId || !jours.has(s.debut)), ...semaines.map((s) => ({ clientId, ...s }))];
  });
}

// Les semaines gardées, la plus récente en premier (2 ans au plus).
export async function adminSemainesKairos(clientId: string): Promise<SemaineKairos[]> {
  if (moteur() === "supabase") {
    const r = ok(await sb()!.from("kairos_semaines").select("*").eq("client_id", clientId).order("debut", { ascending: false }).limit(104)) as Ligne[];
    return r.map((x) => ({ debut: x.debut as string, demandes: x.demandes as number, devisCrees: x.devis_crees as number, devisEnvoyes: x.devis_envoyes as number }));
  }
  const b = await lire();
  return (b.kairosSemaines ?? []).filter((s) => s.clientId === clientId).map(({ clientId: _, ...s }) => s).sort((x, y) => y.debut.localeCompare(x.debut));
}

// ---------- Avis et soutien (après exigerAdmin() seulement, 27 déc. 2026) ----------

// Inscrire un avis reçu règle aussi le rappel « demander un avis » de ce client.
export async function adminAjouterAvis(clientId: string, d: Pick<Avis, "recuLe" | "note" | "texte" | "publiable" | "aRegler">): Promise<void> {
  if (moteur() === "supabase") {
    ok(await sb()!.from("avis").insert({ client_id: clientId, recu_le: d.recuLe, note: d.note, texte: d.texte, publiable: d.publiable, a_regler: d.aRegler }));
    ok(await sb()!.from("clients").update({ avis_prevu: null }).eq("id", clientId));
    return;
  }
  await ecrire((b) => {
    const c = (b.clients ?? []).find((x) => x.id === clientId);
    if (!c) throw new Error("Client introuvable");
    c.avisPrevu = null;
    (b.avis ??= []).push({ id: randomUUID(), clientId, ...d, publie: false, creeLe: maintenant() });
  });
}

// Retirer l'autorisation retire aussi l'avis du site. Publier sans autorisation est refusé.
export async function adminMajAvis(id: string, d: { publiable?: boolean; publie?: boolean; aRegler?: boolean }): Promise<"ok" | "introuvable" | "pas-autorise" | "vide" | "prix"> {
  const a = (await adminCRM()).avis.find((x) => x.id === id);
  if (!a) return "introuvable";
  const n = { publiable: d.publiable ?? a.publiable, publie: d.publie ?? a.publie, aRegler: d.aRegler ?? a.aRegler };
  if (!n.publiable) {
    if (d.publie) return "pas-autorise";
    n.publie = false;
  }
  if (d.publie && !a.texte.trim()) return "vide";
  if (d.publie && /\$|dollar|piastre/i.test(a.texte)) return "prix"; // aucun prix sur le site, jamais
  if (moteur() === "supabase") {
    const r = ok(await sb()!.from("avis").update({ publiable: n.publiable, publie: n.publie, a_regler: n.aRegler }).eq("id", id).select("id")) as unknown[];
    return r.length ? "ok" : "introuvable";
  }
  return ecrire((b) => {
    const x = (b.avis ?? []).find((y) => y.id === id);
    if (!x) return "introuvable" as const;
    Object.assign(x, n);
    return "ok" as const;
  });
}

// Les avis montrés sur www.agencejutras.com : publics. Seulement ce qui s'affiche, rien d'autre de la fiche du client.
export type AvisPublic = { note: number; texte: string; contact: string; entreprise: string };
export async function avisPublies(): Promise<AvisPublic[]> {
  if (moteur() === "supabase") {
    const r = ok(await sb()!.from("avis").select("note, texte, clients!inner(contact, entreprise)")
      .eq("publie", true).eq("publiable", true).order("recu_le", { ascending: false }).order("id").limit(30)) as unknown as
      { note: number; texte: string; clients: { contact: string; entreprise: string } }[];
    return r.map((x) => ({ note: x.note, texte: x.texte, contact: x.clients.contact, entreprise: x.clients.entreprise }));
  }
  const b = await lire();
  return (b.avis ?? []).filter((x) => x.publie && x.publiable).sort((x, y) => y.recuLe.localeCompare(x.recuLe)).flatMap((x) => {
    const c = (b.clients ?? []).find((y) => y.id === x.clientId);
    return c ? [{ note: x.note, texte: x.texte, contact: c.contact, entreprise: c.entreprise }] : [];
  });
}

export async function adminAjouterSoutien(clientId: string, d: Pick<DemandeSoutien, "ouverteLe" | "sujet" | "details">): Promise<void> {
  if (moteur() === "supabase") {
    ok(await sb()!.from("soutien").insert({ client_id: clientId, ouverte_le: d.ouverteLe, sujet: d.sujet, details: d.details }));
    return;
  }
  await ecrire((b) => {
    if (!(b.clients ?? []).some((c) => c.id === clientId)) throw new Error("Client introuvable");
    (b.soutien ??= []).push({ id: randomUUID(), clientId, ...d, regleeLe: null, creeLe: maintenant() });
  });
}

export async function adminMajSoutien(id: string, regleeLe: string | null): Promise<boolean> {
  if (moteur() === "supabase") {
    return (ok(await sb()!.from("soutien").update({ reglee_le: regleeLe }).eq("id", id).select("id")) as unknown[]).length > 0;
  }
  return ecrire((b) => {
    const d = (b.soutien ?? []).find((x) => x.id === id);
    if (!d) return false;
    d.regleeLe = regleeLe;
    return true;
  });
}

export async function adminSupprimerSuivi(table: "avis" | "soutien", id: string): Promise<boolean> {
  if (moteur() === "supabase") {
    return (ok(await sb()!.from(table).delete().eq("id", id).select("id")) as unknown[]).length > 0;
  }
  return ecrire((b) => {
    const liste: { id: string }[] = b[table] ?? [];
    const i = liste.findIndex((x) => x.id === id);
    if (i < 0) return false;
    liste.splice(i, 1);
    return true;
  });
}

// ---------- Boîte locale des courriels (ordinateur, sans SendGrid) : toujours un fichier ----------

const BOITE = path.join(DOSSIER, "courriels.json");

export async function garderCourrielLocal(c: Omit<CourrielLocal, "le">): Promise<void> {
  const liste = await courrielsLocaux();
  liste.unshift({ ...c, le: maintenant() });
  await fs.mkdir(DOSSIER, { recursive: true });
  await fs.writeFile(BOITE, JSON.stringify(liste.slice(0, 50), null, 2));
}

export async function courrielsLocaux(): Promise<CourrielLocal[]> {
  try {
    return JSON.parse(await fs.readFile(BOITE, "utf8"));
  } catch {
    return [];
  }
}
