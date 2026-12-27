import { z } from "zod";
import { membreConnecte } from "@/lib/session.ts";
import { adminMajAvis, adminSupprimerSuivi } from "@/lib/depot.ts";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const d = z.object({ publiable: z.boolean().optional(), publie: z.boolean().optional(), aRegler: z.boolean().optional() })
    .refine((x) => x.publiable !== undefined || x.publie !== undefined || x.aRegler !== undefined).safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ erreur: "Données invalides" }, { status: 400 });
  const r = await adminMajAvis((await params).id, d.data);
  if (r === "ok") return Response.json({ ok: true });
  if (r === "introuvable") return Response.json({ erreur: "Introuvable" }, { status: 404 });
  return Response.json({ erreur: {
    "pas-autorise": "Le client doit d'abord autoriser la publication par écrit.",
    vide: "Cet avis n'a pas de texte : il n'y a rien à publier.",
    prix: "Cet avis parle d'un montant d'argent. Aucun prix ne va sur le site.",
  }[r] }, { status: 409 });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const fait = await adminSupprimerSuivi("avis", (await params).id);
  return fait ? Response.json({ ok: true }) : Response.json({ erreur: "Introuvable" }, { status: 404 });
}
