// Petits outils du CRM des clients (12 déc. 2026) : la date du jour à Québec, le statut d'une facture, les montants.
import type { Client, Facture, EtapeClient, Avis, DemandeSoutien } from "./types.ts";

const JOUR = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" });

// « AAAA-MM-JJ » d'aujourd'hui, à l'heure de Québec (plus `decalage` jours).
export function aujourdhui(decalage = 0): string {
  return JOUR.format(new Date(Date.now() + decalage * 86400e3));
}

const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juill.", "août", "sept.", "oct.", "nov.", "déc."];

// « 10 déc. 2026 », à partir d'une date « AAAA-MM-JJ » (sans passer par l'heure : pas de décalage d'un jour).
export function jour(d: string | null): string {
  if (!d) return "—";
  const [a, m, j] = d.slice(0, 10).split("-").map(Number);
  return `${j} ${MOIS[m - 1]} ${a}`;
}

export type StatutFacture = "payee" | "retard" | "envoyee";

export function statutFacture(f: Pick<Facture, "payeeLe" | "echeance">, ajd = aujourdhui()): StatutFacture {
  if (f.payeeLe) return "payee";
  if (f.echeance && f.echeance < ajd) return "retard";
  return "envoyee";
}

export const LIBELLE_STATUT: Record<StatutFacture, string> = { payee: "Payée", retard: "En retard", envoyee: "Envoyée" };
export const CLASSE_STATUT: Record<StatutFacture, string> = { payee: "p-ok", retard: "p-alerte", envoyee: "p-cours" };

export const argent = (n: number) => n.toLocaleString("fr-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " $";

// Le prochain numéro de facture, sur le modèle AJ-AAAA-NNN (le plus grand de l'année, plus un).
export function prochainNumero(factures: Facture[], annee = aujourdhui().slice(0, 4)): string {
  const n = factures
    .map((f) => f.numero.match(new RegExp(`^AJ-${annee}-(\\d+)$`))?.[1])
    .filter(Boolean)
    .map(Number);
  return `AJ-${annee}-${String((n.length ? Math.max(...n) : 0) + 1).padStart(3, "0")}`;
}

// ---------- Factures mensuelles prévues d'avance (27 déc. 2026) ----------

// Une facture prévue entre dans « À faire » ce nombre de jours avant sa date.
export const PREAVIS_FACTURE = 7;

// La même date, n mois plus tard. Le 31 devient le dernier jour des mois plus courts.
export function plusMois(d: string, n: number): string {
  const [a, m, j] = d.split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  const an = Math.floor(total / 12), mois = total % 12;
  const dernier = new Date(Date.UTC(an, mois + 1, 0)).getUTCDate();
  return `${an}-${String(mois + 1).padStart(2, "0")}-${String(Math.min(j, dernier)).padStart(2, "0")}`;
}

export type FacturePrevue = { clientId: string; date: string; montant: number };

// Les factures de l'abonnement pas encore envoyées : toutes celles dont la date est d'ici `jusqua`, et au moins la
// prochaine. Un mois est réglé dès qu'une facture de ce client porte cette période.
export function facturesPrevues(c: Pick<Client, "id" | "aboMontant" | "aboDebut" | "aboFin">, factures: Pick<Facture, "clientId" | "periode">[], jusqua: string): FacturePrevue[] {
  if (!c.aboMontant || !c.aboDebut) return [];
  const faits = new Set(factures.filter((f) => f.clientId === c.id && f.periode).map((f) => f.periode!.slice(0, 7)));
  const prevues: FacturePrevue[] = [];
  for (let n = 0; n < 600; n++) {
    const date = plusMois(c.aboDebut, n);
    if (c.aboFin && date > c.aboFin) break;
    if (date > jusqua && prevues.length) break;
    if (!faits.has(date.slice(0, 7))) prevues.push({ clientId: c.id, date, montant: c.aboMontant });
  }
  return prevues;
}

// ---------- La santé d'un client, en couleur (27 déc. 2026) ----------

export type Sante = { niveau: "bien" | "surveiller" | "agir"; raisons: string[] };
export const LIBELLE_SANTE: Record<Sante["niveau"], string> = { bien: "Tout va bien", surveiller: "À surveiller", agir: "Urgent" };

const jours = (de: string, a: string) => Math.round((Date.parse(a) - Date.parse(de)) / 86400e3);
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;
export const SANS_CONTACT = 30; // jours sans nouvelles avant de passer « À surveiller »

// Rouge : facture en retard, demande ouverte depuis 7 jours, avis à régler. Jaune : étape en retard, demande ouverte,
// facture prévue pas envoyée, aucun contact depuis 30 jours, Kairos pas utilisé (kairosSilence, réglable par client).
export function sante(c: Client, crm: { factures: Facture[]; etapes: EtapeClient[]; avis: Avis[]; soutien: DemandeSoutien[] }, ajd = aujourdhui()): Sante {
  const a = <T extends { clientId: string }>(l: T[]) => l.filter((x) => x.clientId === c.id);
  const [factures, etapes, avis, soutien] = [a(crm.factures), a(crm.etapes), a(crm.avis), a(crm.soutien)];
  const agir: string[] = [], surveiller: string[] = [];

  const retard = factures.filter((f) => statutFacture(f, ajd) === "retard").length;
  if (retard) agir.push(`${pluriel(retard, "facture")} en retard`);
  for (const d of soutien.filter((x) => !x.regleeLe)) {
    const n = jours(d.ouverteLe, ajd);
    (n >= 7 ? agir : surveiller).push(`demande « ${d.sujet} » ouverte ${n > 0 ? `depuis ${pluriel(n, "jour")}` : "aujourd'hui"}`);
  }
  const aRegler = avis.filter((x) => x.aRegler).length;
  if (aRegler) agir.push(`${aRegler} avis à régler`);
  const etapesRetard = etapes.filter((e) => !e.faite && e.quand < ajd).length;
  if (etapesRetard) surveiller.push(`${pluriel(etapesRetard, "étape")} en retard`);
  const nonEnvoyees = facturesPrevues(c, factures, ajd).filter((p) => p.date < ajd).length;
  if (nonEnvoyees) surveiller.push(`${pluriel(nonEnvoyees, "facture")} à envoyer`);
  const dernier = [c.debut ?? c.creeLe.slice(0, 10), ...etapes.map((e) => e.faiteLe), ...avis.map((x) => x.recuLe), ...soutien.flatMap((x) => [x.ouverteLe, x.regleeLe])]
    .filter((x): x is string => !!x).sort().at(-1)!;
  const silence = jours(dernier, ajd);
  if (silence > SANS_CONTACT) surveiller.push(`aucun contact depuis ${silence} jours`);

  surveiller.push(...alertesKairos(c, ajd));

  return { niveau: agir.length ? "agir" : surveiller.length ? "surveiller" : "bien", raisons: [...agir, ...surveiller] };
}

// Ce que l'utilisation de Kairos signale. Une lecture de plus de 24 h ne compte pas : une panne n'est pas un client silencieux.
export function alertesKairos(c: Client, ajd = aujourdhui(), maintenant = Date.now()): string[] {
  const u = c.kairosEtat;
  if (!c.kairosId || !u || !c.kairosLuLe || maintenant - Date.parse(c.kairosLuLe) > 86400e3) return [];
  if (u.statut === "suspendue") return ["accès à Kairos suspendu"];
  const alertes: string[] = [];
  const silence = u.derniereActivite ? jours(JOUR.format(new Date(u.derniereActivite)), ajd) : null;
  if (silence === null) alertes.push("Kairos jamais utilisé");
  else if (silence >= c.kairosSilence) alertes.push(`Kairos pas utilisé depuis ${pluriel(silence, "jour")}`);
  const deux = u.semaines.slice(-2);
  const total = (k: "demandes" | "devisCrees" | "devisEnvoyes") => deux.reduce((s, x) => s + x[k], 0);
  if (total("demandes") >= 3 && !total("devisCrees") && !total("devisEnvoyes")) alertes.push(`${total("demandes")} demandes reçues sans aucun devis`);
  return alertes;
}
