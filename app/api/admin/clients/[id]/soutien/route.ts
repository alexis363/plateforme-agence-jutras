import { z } from "zod";
import { membreConnecte } from "@/lib/session.ts";
import { adminAjouterSoutien } from "@/lib/depot.ts";

const Schema = z.object({ ouverteLe: z.iso.date(), sujet: z.string().trim().min(2).max(150), details: z.string().trim().max(2000) });

// Inscrire une demande de soutien reçue d'un client. La console seulement.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const d = Schema.safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ erreur: "La date et le sujet de la demande sont requis." }, { status: 400 });
  try {
    await adminAjouterSoutien((await params).id, d.data);
    return Response.json({ ok: true });
  } catch {
    return Response.json({ erreur: "La demande n'a pas pu être inscrite. Rechargez la page et réessayez." }, { status: 404 });
  }
}
