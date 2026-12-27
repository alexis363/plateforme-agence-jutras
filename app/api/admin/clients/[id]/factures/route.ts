import { z } from "zod";
import { membreConnecte } from "@/lib/session.ts";
import { adminAjouterFacture } from "@/lib/depot.ts";

const Schema = z.object({
  numero: z.string().trim().min(1).max(30),
  envoyeeLe: z.iso.date(),
  echeance: z.union([z.literal(""), z.iso.date()]),
  montant: z.number().min(0).max(1_000_000),
  lien: z.union([z.literal(""), z.url().max(500)]),
  notes: z.string().max(1000),
  periode: z.iso.date().nullable().default(null), // la date prévue, pour une facture de l'abonnement
});

// Suivre une facture envoyée (le PDF reste dans le Google Drive). La console seulement.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const d = Schema.safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ erreur: "Le numéro, la date d'envoi et le montant sont requis ; le lien doit être une adresse web complète." }, { status: 400 });
  try {
    const f = await adminAjouterFacture((await params).id, { ...d.data, echeance: d.data.echeance || null });
    if (f === "mois-deja-facture") return Response.json({ erreur: "La facture de ce mois est déjà inscrite." }, { status: 409 });
    return Response.json({ ok: true, id: f.id });
  } catch {
    return Response.json({ erreur: "Ce client n'existe plus." }, { status: 404 });
  }
}
