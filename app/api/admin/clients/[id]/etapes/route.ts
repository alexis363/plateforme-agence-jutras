import { z } from "zod";
import { membreConnecte } from "@/lib/session.ts";
import { adminAjouterEtape } from "@/lib/depot.ts";

const Schema = z.object({ quand: z.iso.date(), quoi: z.string().trim().min(2).max(200) });

// Ajouter une prochaine étape à un client. La console seulement.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const d = Schema.safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ erreur: "La date et ce qu'il faut faire sont requis." }, { status: 400 });
  try {
    const e = await adminAjouterEtape((await params).id, d.data);
    return Response.json({ ok: true, id: e.id });
  } catch {
    return Response.json({ erreur: "Ce client n'existe plus." }, { status: 404 });
  }
}
