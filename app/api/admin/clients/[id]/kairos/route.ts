import { z } from "zod";
import { membreConnecte } from "@/lib/session.ts";
import { adminCRM, adminMajClient, adminRelierKairos } from "@/lib/depot.ts";
import { actualiserKairos } from "@/lib/kairos.ts";

type Contexte = { params: Promise<{ id: string }> };

// Relier le client à son entreprise dans Kairos (ou null pour délier), et le délai avant « À surveiller ».
export async function PUT(req: Request, { params }: Contexte) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const d = z.object({ kairosId: z.uuid().nullable(), silence: z.number().int().min(1).max(365) }).safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ erreur: "Choisissez l'entreprise et un délai de 1 à 365 jours." }, { status: 400 });
  const { id } = await params;
  const c = (await adminCRM()).clients.find((x) => x.id === id);
  if (!c) return Response.json({ erreur: "Introuvable" }, { status: 404 });
  if (d.data.kairosId !== (c.kairosId ?? null)) {
    const r = await adminRelierKairos(id, d.data.kairosId);
    if (r === "deja-pris") return Response.json({ erreur: "Cette entreprise est déjà reliée à un autre client." }, { status: 409 });
  }
  await adminMajClient(id, { kairosSilence: d.data.silence });
  return Response.json({ ok: true });
}

// Relire Kairos tout de suite, sans attendre les 15 minutes.
export async function POST(_req: Request, { params }: Contexte) {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  const { id } = await params;
  const c = (await adminCRM()).clients.find((x) => x.id === id);
  if (!c?.kairosId) return Response.json({ erreur: "Ce client n'est pas relié à Kairos." }, { status: 404 });
  if ((await actualiserKairos(c, true)).panne) return Response.json({ erreur: "Kairos ne répond pas. Les derniers chiffres connus restent affichés." }, { status: 502 });
  return Response.json({ ok: true });
}
