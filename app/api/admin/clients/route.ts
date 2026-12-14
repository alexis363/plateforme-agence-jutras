import { z } from "zod";
import { membreConnecte } from "@/lib/session.ts";
import { adminCreerClient } from "@/lib/depot.ts";
import { champSite } from "@/lib/siteweb.ts";

const date = z.union([z.literal(""), z.iso.date()]);
const Schema = z.object({
  refId: z.string().uuid().nullable(),
  entreprise: z.string().trim().min(2).max(80),
  contact: z.string().trim().max(80),
  courriel: z.union([z.literal(""), z.email().max(120)]),
  cellulaire: z.string().trim().max(20),
  siteWeb: champSite.default(""),
  produit: z.string().trim().min(1).max(40),
  debut: date,
  notes: z.string().max(4000),
});

// Créer une fiche client (12 déc. 2026). La console seulement.
export async function POST(req: Request) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const d = Schema.safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ erreur: "L'entreprise est requise ; vérifiez le courriel, le site web et la date de début." }, { status: 400 });
  const c = await adminCreerClient({ ...d.data, debut: d.data.debut || null });
  return Response.json({ ok: true, id: c.id });
}
