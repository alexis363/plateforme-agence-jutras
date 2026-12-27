import type { CRM } from "./depot.ts";
import type { Membre, Reference } from "./types.ts";
import { argent, jour } from "./crm.ts";
import { ETAPES } from "./regles.ts";

export type Trouve = { genre: string; titre: string; detail: string; href: string };

// Sans accents ni majuscules : « emondage » trouve « Émondage ».
const simple = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// La recherche de la console (27 déc. 2026) : clients, factures, prospects, ambassadeurs, soutien et avis.
// Tous les mots doivent être là ; un numéro de téléphone se trouve avec ou sans tirets.
export function chercher(q: string, d: { membres: Membre[]; references: Reference[]; crm: CRM }, max = 12): Trouve[] {
  const mots = simple(q).split(/\s+/).filter(Boolean);
  const chiffres = q.replace(/\D/g, "");
  if (!mots.length) return [];
  const a = (textes: string[], cellulaire = "") =>
    mots.every((m) => simple(textes.join(" ")).includes(m)) || (chiffres.length >= 4 && /^[\d\s().+-]+$/.test(q.trim()) && cellulaire.replace(/\D/g, "").includes(chiffres));
  const nom = (id: string) => d.crm.clients.find((c) => c.id === id)?.entreprise ?? "?";

  return [
    ...d.crm.clients.filter((c) => a([c.entreprise, c.contact, c.courriel, c.siteWeb, c.notes], c.cellulaire))
      .map((c) => ({ genre: "Client", titre: c.entreprise, detail: c.contact || c.produit, href: `/admin/clients/${c.id}` })),
    ...d.crm.factures.filter((f) => a([f.numero, f.notes, nom(f.clientId)]))
      .map((f) => ({ genre: "Facture", titre: f.numero, detail: `${nom(f.clientId)} · ${argent(f.montant)} · ${jour(f.envoyeeLe)}`, href: `/admin/clients/${f.clientId}` })),
    ...d.references.filter((r) => a([r.entreprise, r.contact, r.courriel, r.siteWeb, r.notes], r.cellulaire))
      .map((r) => ({ genre: "Prospect", titre: r.entreprise, detail: `${r.contact} · ${r.fermee ? "fermé" : ETAPES[r.etape - 1]}`, href: `/admin/references/${r.id}` })),
    ...d.membres.filter((m) => m.role === "membre" && a([m.prenom, m.nom, m.courriel, m.slug], m.cellulaire))
      .map((m) => ({ genre: "Ambassadeur", titre: `${m.prenom} ${m.nom}`, detail: m.courriel, href: "/admin/membres" })),
    ...d.crm.soutien.filter((s) => a([s.sujet, s.details, nom(s.clientId)]))
      .map((s) => ({ genre: "Soutien", titre: s.sujet, detail: `${nom(s.clientId)} · ${s.regleeLe ? "réglée" : "ouverte"}`, href: `/admin/clients/${s.clientId}` })),
    ...d.crm.avis.filter((v) => a([v.texte, nom(v.clientId)]))
      .map((v) => ({ genre: "Avis", titre: `${v.note} sur 5`, detail: nom(v.clientId), href: `/admin/clients/${v.clientId}` })),
  ].slice(0, max);
}
