import { avisPublies } from "@/lib/depot.ts";
import { reponse, preflight } from "@/lib/cors.ts";

// Les avis publiés, pour la section « Avis des clients » de www.agencejutras.com (27 déc. 2026).
// Public : seulement les avis autorisés par écrit ET publiés par Alexis dans la console.
export async function GET(req: Request) {
  try {
    return reponse(req, { avis: await avisPublies() });
  } catch {
    return reponse(req, { erreur: "Les avis ne répondent pas pour l'instant." }, 502);
  }
}

export const OPTIONS = preflight;
