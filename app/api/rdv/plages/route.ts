import { plagesLibres } from "@/lib/agenda.ts";
import { reponse, preflight } from "@/lib/cors.ts";

// Les plages libres d'Alexis (cette semaine et les 3 suivantes), pour le formulaire du site web.
// « ?type=consultation » : les plages d'une heure ; sinon, celles de 15 minutes.
// Rien de privé : seulement des heures libres.
export async function GET(req: Request) {
  try {
    const type = new URL(req.url).searchParams.get("type") === "consultation" ? "consultation" : "kairos";
    return reponse(req, { jours: await plagesLibres(type) });
  } catch {
    return reponse(req, { erreur: "L'agenda ne répond pas pour l'instant." }, 502);
  }
}

export const OPTIONS = preflight;
