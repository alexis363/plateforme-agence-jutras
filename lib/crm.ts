// Petits outils du CRM des clients (12 déc. 2026) : la date du jour à Québec, le statut d'une facture, les montants.
import type { Facture } from "./types.ts";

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

export function statutFacture(f: Facture, ajd = aujourdhui()): StatutFacture {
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
