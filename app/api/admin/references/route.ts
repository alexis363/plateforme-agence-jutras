import { z } from "zod";
import { membreConnecte } from "@/lib/session.ts";
import { adminCreerProspect } from "@/lib/depot.ts";
import { champSite } from "@/lib/siteweb.ts";

const Schema = z.object({
  prenom: z.string().trim().min(1).max(40),
  nom: z.string().trim().max(40),
  entreprise: z.string().trim().min(2).max(80),
  cellulaire: z.union([z.literal(""), z.string().trim().regex(/^[\d\s().+-]{10,20}$/)]),
  courriel: z.union([z.literal(""), z.email().max(120)]),
  siteWeb: champSite.default(""),
  casseTete: z.string().trim().max(600),
  notes: z.string().max(2000),
  etape: z.number().int().min(1).max(5),
});

// Créer un prospect à la main, sans ambassadeur (demande d'Alexis du 12 déc. 2026). La console seulement.
export async function POST(req: Request) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const d = Schema.safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ erreur: "Le prénom et l'entreprise sont requis ; vérifiez le cellulaire, le courriel et le site web s'ils sont remplis." }, { status: 400 });
  const { prenom, nom, ...reste } = d.data;
  const r = await adminCreerProspect({ ...reste, contact: `${prenom} ${nom}`.trim() });
  return Response.json({ ok: true, id: r.id });
}
