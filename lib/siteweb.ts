import { z } from "zod";

// Le site web d'un prospect ou d'un client (13 déc. 2026). « exemple.com » ou « www.exemple.com » devient
// « https://exemple.com… » ; une chaîne vide efface le site. Refuse ce qui n'est pas une adresse web.
export function normaliserSite(brut: string): string | null {
  const s = brut.trim();
  if (!s) return "";
  const avecProtocole = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(avecProtocole);
    if (!u.hostname.includes(".")) return null;
    return u.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

export const champSite = z.string().max(300).transform((s, ctx) => {
  const n = normaliserSite(s);
  if (n === null) { ctx.addIssue({ code: "custom", message: "Adresse web invalide" }); return z.NEVER; }
  return n;
});

// Le texte affiché : sans « https:// » ni « www. ».
export const siteAffiche = (u: string) => u.replace(/^https?:\/\//i, "").replace(/^www\./i, "");
