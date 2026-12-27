import { z } from "zod";
import { membreConnecte } from "@/lib/session.ts";
import { adminMajClient, adminSupprimerClient } from "@/lib/depot.ts";
import { champSite } from "@/lib/siteweb.ts";

const Schema = z.object({
  entreprise: z.string().trim().min(2).max(80).optional(),
  contact: z.string().trim().max(80).optional(),
  courriel: z.union([z.literal(""), z.email().max(120)]).optional(),
  cellulaire: z.string().trim().max(20).optional(),
  siteWeb: champSite.optional(),
  produit: z.string().trim().min(1).max(40).optional(),
  debut: z.union([z.literal(""), z.iso.date()]).optional(),
  notes: z.string().max(4000).optional(),
  aboMontant: z.number().positive().max(100_000).nullable().optional(),
  aboDebut: z.iso.date().nullable().optional(),
  aboFin: z.iso.date().nullable().optional(),
  avisPrevu: z.iso.date().nullable().optional(),
}).refine((d) => !d.aboMontant || !!d.aboDebut, "Un abonnement a besoin de sa première date")
  .refine((d) => !d.aboFin || !d.aboDebut || d.aboFin >= d.aboDebut, "La fin vient après le début");

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const d = Schema.safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ erreur: "Vérifiez les champs : le courriel, le site web et la date." }, { status: 400 });
  const { debut, ...reste } = d.data;
  const fait = await adminMajClient((await params).id, { ...reste, ...(debut !== undefined ? { debut: debut || null } : {}) });
  return fait ? Response.json({ ok: true }) : Response.json({ erreur: "Introuvable" }, { status: 404 });
}

// Supprimer un client : il faut écrire le nom de l'entreprise (revérifié ici).
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const d = z.object({ confirmation: z.literal("SUPPRIMER") }).safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ erreur: "Écrivez SUPPRIMER pour confirmer." }, { status: 400 });
  const fait = await adminSupprimerClient((await params).id);
  return fait ? Response.json({ ok: true }) : Response.json({ erreur: "Introuvable" }, { status: 404 });
}
