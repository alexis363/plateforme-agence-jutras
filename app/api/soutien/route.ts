import { z } from "zod";
import { membreConnecte } from "@/lib/session.ts";
import { ajouterDemandeDuMembre, clientDuMembre } from "@/lib/depot.ts";
import { adresseApp, courrielAlexis, envoyerCourriel } from "@/lib/courriel.ts";
import { aujourdhui } from "@/lib/crm.ts";

const Schema = z.object({ sujet: z.string().trim().min(2).max(150), details: z.string().trim().max(2000) });

// Le client écrit une demande de soutien (30 déc. 2026). Son entreprise vient de la session, jamais de la requête.
export async function POST(req: Request) {
  const m = await membreConnecte();
  const client = m && (await clientDuMembre(m.id));
  if (!m || !client) return Response.json({ erreur: "Reconnectez-vous à votre espace client." }, { status: m ? 403 : 401 });
  const d = Schema.safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ erreur: "Écrivez un sujet d'au moins 2 caractères." }, { status: 400 });

  if ((await ajouterDemandeDuMembre(m.id, { ...d.data, ouverteLe: aujourdhui() })) !== "ok")
    return Response.json({ erreur: "Vous avez déjà envoyé plusieurs demandes aujourd'hui. Appelez Alexis au 581-349-1258." }, { status: 429 });

  // La demande est gardée, même si le courriel ne part pas : la console l'affiche toujours.
  try {
    await envoyerCourriel({
      a: courrielAlexis(),
      sujet: `Soutien · ${client.entreprise} : ${d.data.sujet}`.replace(/[\r\n]+/g, " "),
      texte: `${m.prenom} ${m.nom} (${client.entreprise}) a écrit une demande de soutien.\n\nSujet : ${d.data.sujet}\n${d.data.details ? `\n${d.data.details}\n` : ""}\nCellulaire : ${m.cellulaire}\nCourriel : ${m.courriel}`,
      lien: `${adresseApp()}/admin/soutien`,
    });
  } catch (err) {
    console.error(`Soutien : la demande est gardée, le courriel n'est pas parti. ${(err as Error).message}`);
  }
  return Response.json({ ok: true });
}
