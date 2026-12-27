import { z } from "zod";
import { membreConnecte } from "@/lib/session.ts";
import { adminTout, adminCRM } from "@/lib/depot.ts";
import { chercher } from "@/lib/recherche.ts";

// La recherche de la console. En POST : ce qu'on cherche (un nom, un numéro) ne reste pas dans l'adresse ni les journaux.
export async function POST(req: Request) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const d = z.object({ q: z.string().max(100) }).safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ erreur: "Recherche invalide" }, { status: 400 });
  const [tout, crm] = await Promise.all([adminTout(), adminCRM()]);
  return Response.json({ trouves: chercher(d.data.q, { ...tout, crm }) });
}
