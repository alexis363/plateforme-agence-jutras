import { z } from "zod";
import { membreConnecte } from "@/lib/session.ts";
import { adminCRM, adminCreerClient, adminRelierMembre, adminSupprimerClient, membreParId } from "@/lib/depot.ts";
import { aujourdhui } from "@/lib/crm.ts";

type Contexte = { params: Promise<{ id: string }> };
const Schema = z.union([
  z.object({ clientId: z.uuid() }),
  z.object({ entreprise: z.string().trim().min(2).max(80) }),
]);

// Un compte ambassadeur devient aussi client (demande d'Alexis du 30 déc. 2026) : relié à une fiche existante, ou à une
// nouvelle. Le compte garde son espace ambassadeur.
export async function POST(req: Request, { params }: Contexte) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const d = Schema.safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ erreur: "Choisissez une fiche client, ou écrivez le nom de l'entreprise." }, { status: 400 });
  const m = await membreParId((await params).id);
  if (!m || m.role === "admin") return Response.json({ erreur: "Ce compte n'existe plus." }, { status: 404 });
  const crm = await adminCRM();
  if (crm.tablesManquantes) return Response.json({ erreur: "La base n'est pas à jour. Rien n'a changé." }, { status: 503 });
  if (crm.clients.some((c) => c.membreId === m.id)) return Response.json({ erreur: "Ce compte est déjà client." }, { status: 409 });

  const nouvelle = "entreprise" in d.data ? await adminCreerClient({
    refId: null, entreprise: d.data.entreprise, contact: `${m.prenom} ${m.nom}`, courriel: m.courriel, cellulaire: m.cellulaire,
    siteWeb: "", produit: "Kairos", debut: aujourdhui(), notes: "",
  }) : null;
  const clientId = nouvelle?.id ?? (d.data as { clientId: string }).clientId;
  try {
    const r = await adminRelierMembre(clientId, m.id);
    if (r === "ok") return Response.json({ ok: true, id: clientId });
  } catch (err) {
    console.error(`Espace client : ${(err as Error).message}`);
  }
  if (nouvelle) await adminSupprimerClient(nouvelle.id); // jamais une fiche orpheline
  return Response.json({ erreur: "Cette fiche n'a pas pu être reliée : elle a peut-être déjà un compte. Rien n'a changé." }, { status: 409 });
}

// Fermer l'espace client. La fiche, ses factures et l'espace ambassadeur restent.
export async function DELETE(_req: Request, { params }: Contexte) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const { id } = await params;
  const c = (await adminCRM()).clients.find((x) => x.membreId === id);
  if (!c) return Response.json({ erreur: "Ce compte n'est pas client." }, { status: 404 });
  await adminRelierMembre(c.id, null);
  return Response.json({ ok: true });
}
