import { z } from "zod";
import type { Client, UsageKairos } from "./types.ts";
import { adminGarderKairos } from "./depot.ts";

// La lecture de Kairos (27 déc. 2026), de serveur à serveur : KAIROS_URL et KAIROS_CLE_CONSOLE (la même valeur dans les deux
// projets Vercel). Kairos ne donne que des nombres et des dates. Tout ce qui n'est pas prévu ici est jeté.

const FRAIS = 15 * 60_000; // une lecture sert 15 minutes : ouvrir dix pages ne relit pas Kairos dix fois
const ATTENTE = 5000; // Kairos lent ou en panne ne bloque jamais la console

const nombre = z.number().int().min(0).max(1_000_000);
const quand = z.iso.datetime().nullable();
const Periode = z.object({ demandes: nombre, devisCrees: nombre, devisEnvoyes: nombre });
const Usage = z.object({
  statut: z.enum(["active", "suspendue"]), derniereActivite: quand, derniereDemande: quand, jours7: Periode, jours30: Periode,
  canaux30: z.object({ messenger: nombre.optional(), courriel: nombre.optional(), telephone: nombre.optional(), meta: nombre.optional() }),
  devisEnAttente: nombre, demandesOuvertes: nombre, semaines: z.array(Periode.extend({ debut: z.iso.date() })).max(60),
  branchements: z.object({ meta: z.boolean(), twilio: z.boolean(), courriel: z.boolean(), quickbooks: z.boolean() }),
});
const Liste = z.object({ entreprises: z.array(z.object({ id: z.uuid(), nom: z.string().max(200), statut: z.string(), demo: z.boolean() })) });
export type EntrepriseKairos = z.infer<typeof Liste>["entreprises"][number];

export const kairosBranche = () => !!process.env.KAIROS_URL?.trim() && !!process.env.KAIROS_CLE_CONSOLE?.trim();

async function demander(chemin: string): Promise<unknown> {
  const rep = await fetch(`${process.env.KAIROS_URL!.trim().replace(/\/+$/, "")}/api/agence/usage${chemin}`, {
    headers: { Authorization: `Bearer ${process.env.KAIROS_CLE_CONSOLE!.trim()}` }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(ATTENTE),
  });
  if (!rep.ok) throw new Error(`Kairos a répondu ${rep.status}`);
  return rep.json();
}

export async function entreprisesKairos(): Promise<EntrepriseKairos[]> {
  return Liste.parse(await demander("")).entreprises;
}

// Le client avec ses chiffres à jour. Si Kairos ne répond pas, les derniers chiffres connus restent, et `panne` le dit.
export async function actualiserKairos(c: Client, force = false): Promise<Client & { panne?: boolean }> {
  if (!c.kairosId || !kairosBranche()) return c;
  if (!force && c.kairosLuLe && Date.now() - Date.parse(c.kairosLuLe) < FRAIS) return c;
  try {
    const u: UsageKairos = Usage.parse(await demander(`/${c.kairosId}`));
    const luLe = new Date().toISOString();
    await adminGarderKairos(c.id, u, luLe);
    return { ...c, kairosEtat: u, kairosLuLe: luLe };
  } catch (e) {
    console.error(`Lecture de Kairos : ${e instanceof z.ZodError ? "réponse inattendue" : (e as Error).message}`);
    return { ...c, panne: true };
  }
}
