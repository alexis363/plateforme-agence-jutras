import { z } from "zod";
import { membreConnecte } from "@/lib/session.ts";
import { adminMajFacture, adminSupprimerFacture } from "@/lib/depot.ts";

const Schema = z.object({
  payeeLe: z.union([z.null(), z.iso.date()]).optional(),
  lien: z.union([z.literal(""), z.url().max(500)]).optional(),
  notes: z.string().max(1000).optional(),
});

// Marquer une facture payée (ou annuler), changer son lien. La console seulement.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const d = Schema.safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ erreur: "Vérifiez la date et le lien." }, { status: 400 });
  const fait = await adminMajFacture((await params).id, d.data);
  return fait ? Response.json({ ok: true }) : Response.json({ erreur: "Introuvable" }, { status: 404 });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const fait = await adminSupprimerFacture((await params).id);
  return fait ? Response.json({ ok: true }) : Response.json({ erreur: "Introuvable" }, { status: 404 });
}
