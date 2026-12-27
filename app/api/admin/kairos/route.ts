import { membreConnecte } from "@/lib/session.ts";
import { entreprisesKairos, kairosBranche } from "@/lib/kairos.ts";

// Les entreprises de Kairos, pour relier un client à la sienne. La console seulement.
export async function GET() {
  const admin = await membreConnecte();
  if (admin?.role !== "admin") return Response.json({ erreur: "Réservé à la console" }, { status: 403 });
  if (!kairosBranche()) return Response.json({ erreur: "La clé de Kairos n'est pas encore dans les réglages de Vercel." }, { status: 503 });
  try {
    return Response.json({ entreprises: await entreprisesKairos() });
  } catch {
    return Response.json({ erreur: "Kairos ne répond pas. Réessayez dans un instant." }, { status: 502 });
  }
}
