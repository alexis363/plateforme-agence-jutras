import { z } from "zod";
import { membreConnecte } from "@/lib/session.ts";
import { adminAjouterAvis } from "@/lib/depot.ts";

const Schema = z.object({
  recuLe: z.iso.date(),
  note: z.number().int().min(1).max(5),
  texte: z.string().trim().max(2000),
  publiable: z.boolean(),
  aRegler: z.boolean(),
});

// Inscrire l'avis d'un client. La console seulement.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const d = Schema.safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ erreur: "La date et la note de 1 à 5 sont requises." }, { status: 400 });
  try {
    await adminAjouterAvis((await params).id, d.data);
    return Response.json({ ok: true });
  } catch {
    return Response.json({ erreur: "L'avis n'a pas pu être inscrit. Rechargez la page et réessayez." }, { status: 404 });
  }
}
