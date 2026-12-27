import { z } from "zod";
import { membreConnecte } from "@/lib/session.ts";
import { adminMajSoutien, adminSupprimerSuivi } from "@/lib/depot.ts";
import { aujourdhui } from "@/lib/crm.ts";

// Régler une demande, ou la rouvrir. La console seulement.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const d = z.object({ reglee: z.boolean() }).safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ erreur: "Données invalides" }, { status: 400 });
  const fait = await adminMajSoutien((await params).id, d.data.reglee ? aujourdhui() : null);
  return fait ? Response.json({ ok: true }) : Response.json({ erreur: "Introuvable" }, { status: 404 });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const fait = await adminSupprimerSuivi("soutien", (await params).id);
  return fait ? Response.json({ ok: true }) : Response.json({ erreur: "Introuvable" }, { status: 404 });
}
