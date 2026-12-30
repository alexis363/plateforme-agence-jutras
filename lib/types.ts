export type Role = "membre" | "admin";

export type Membre = {
  id: string;
  prenom: string;
  nom: string;
  cellulaire: string;
  courriel: string; // aussi le courriel des virements Interac
  slug: string; // agencejutras.com/r/<slug>
  motDePasse: string | null; // haché (lib/motdepasse.ts) ; ne quitte jamais le serveur
  role: Role;
  confirme: boolean; // le lien ne s'active qu'une fois le courriel confirmé
  accepteRegles: string | null; // date d'acceptation des règles
  prenomVisible: boolean; // « Sophie vous recommande » sur la page du lien
  creeLe: string;
};

export type Evenement = { le: string; quoi: string };

export type Reference = {
  id: string;
  membreId: string | null; // l'ambassadeur ; null pour un prospect venu par le site web
  siteWeb: string; // le site web de l'entreprise du prospect, s'il en a un (13 déc. 2026)
  source: "lien" | "site" | "manuel"; // d'où vient le prospect : lien d'un ambassadeur, site web, ou ajouté à la main dans la console (12 déc. 2026)
  entreprise: string;
  contact: string;
  metier: string;
  cellulaire: string;
  courriel: string;
  casseTete: string;
  moment: string; // le rendez-vous en texte (« lundi 23 novembre à 19 h »), ou ce qui en tient lieu
  rendezVous: string | null; // début du rendez-vous de 15 min pris dans l'agenda Google d'Alexis
  evenementId: string | null; // l'événement correspondant dans Google Agenda
  creeLe: string;
  etape: number; // 1 à 6, voir ETAPES
  fermee: string | null; // raison, si la référence ne mène nulle part
  notes: string; // privées : la console seulement, jamais montrées au membre
  historique: Evenement[];
};

// Les réglages de l'agenda, modifiables dans la console (page Réglages, demande d'Alexis du 18 nov. 2026).
// disponibilites : 0 = dimanche … 6 = samedi, des plages « HH:MM » en heure de Québec.
export type ReglagesAgenda = {
  duree: number; // durée d'un rendez-vous, en minutes
  pause: number; // temps libre gardé avant et après chaque rendez-vous, en minutes
  disponibilites: Record<string, [string, string][]>;
};

export type Visite = { membreId: string; le: string };

// Deux rencontres possibles sur le site web (décision d'Alexis du 30 déc. 2026) : 15 minutes pour parler de Kairos
// (la durée des réglages), ou la consultation gratuite d'une heure. Les pages de référence prennent toujours « kairos ».
export type TypeRencontre = "kairos" | "consultation";
export const DUREE_CONSULTATION = 60;
// Le « moment » enregistré d'une consultation commence toujours par ces mots : c'est ce qui la distingue dans la base.
export const CONSULTATION = "Consultation d'une heure";
export const estConsultation = (moment: string | null) => !!moment?.startsWith(CONSULTATION);

// Un rendez-vous pris sur le site web (agencejutras.com), sans lien de référence.
export type RdvSite = {
  id: string;
  entreprise: string;
  contact: string;
  metier: string;
  cellulaire: string;
  courriel: string;
  casseTete: string;
  moment: string; // en texte, ou ce qui en tient lieu
  rendezVous: string | null;
  evenementId: string | null;
  creeLe: string;
};

export type Jeton = {
  hash: string;
  membreId: string;
  but: "confirmer" | "reinitialiser";
  expire: string;
  utilise: boolean;
};

// kairos : courriel du programme ambassadeur, envoyé avec l'en-tête Kairos (20 nov. 2026).
export type CourrielLocal = { a: string; sujet: string; texte: string; lien: string | null; le: string; kairos?: boolean };

// Le CRM des clients (bloc 2, demande d'Alexis du 12 déc. 2026) : la fiche, les factures envoyées, les prochaines étapes.
// Les dates sans heure sont des chaînes « AAAA-MM-JJ ». Les montants sont en dollars. La facture elle-même (PDF)
// reste dans le Google Drive de l'Agence : la console garde seulement le suivi et le lien.
export type Client = {
  id: string;
  refId: string | null; // le prospect d'où il vient, s'il y en a un
  membreId: string | null; // son compte sur la plateforme, qui ouvre l'espace client (30 déc. 2026)
  entreprise: string;
  contact: string;
  courriel: string;
  cellulaire: string;
  siteWeb: string; // le site web de l'entreprise (13 déc. 2026)
  produit: string; // « Kairos » pour l'instant
  debut: string | null;
  // L'abonnement mensuel (27 déc. 2026) : le montant, la date de la première facture prévue, la fin s'il y en a une.
  aboMontant: number | null;
  aboDebut: string | null;
  aboFin: string | null;
  avisPrevu: string | null; // quand lui demander son prochain avis
  // Son entreprise dans Kairos (27 déc. 2026) : des nombres et des dates seulement, jamais ses données.
  kairosId: string | null;
  kairosSilence: number; // jours sans activité avant « À surveiller »
  kairosEtat: UsageKairos | null; // la dernière lecture
  kairosLuLe: string | null;
  notes: string; // privées : la console seulement
  creeLe: string;
};

// Ce que le client voit de sa propre fiche (30 déc. 2026) : jamais les notes privées, ni ce que la console sait de plus.
export type ClientVu = Pick<Client, "id" | "entreprise" | "produit" | "debut" | "aboMontant" | "aboDebut" | "aboFin"> & {
  kairos: UsageKairos["statut"] | null;
};
export type FactureVue = Pick<Facture, "id" | "clientId" | "numero" | "envoyeeLe" | "echeance" | "montant" | "payeeLe" | "periode">;
export type DemandeVue = Pick<DemandeSoutien, "id" | "ouverteLe" | "sujet" | "details" | "regleeLe">;

export type Facture = {
  id: string;
  clientId: string;
  numero: string; // AJ-AAAA-NNN
  envoyeeLe: string;
  echeance: string | null;
  montant: number;
  payeeLe: string | null;
  periode: string | null; // la date prévue, quand la facture vient de l'abonnement mensuel
  lien: string; // le PDF dans le Google Drive
  notes: string;
  creeLe: string;
};

export type EtapeClient = {
  id: string;
  clientId: string;
  quand: string;
  quoi: string;
  faite: boolean;
  faiteLe: string | null;
  creeLe: string;
};

export type PeriodeKairos = { demandes: number; devisCrees: number; devisEnvoyes: number };
export type SemaineKairos = PeriodeKairos & { debut: string }; // le lundi
export type UsageKairos = {
  statut: "active" | "suspendue";
  derniereActivite: string | null;
  derniereDemande: string | null;
  jours7: PeriodeKairos;
  jours30: PeriodeKairos;
  canaux30: Record<string, number>;
  devisEnAttente: number;
  demandesOuvertes: number;
  semaines: SemaineKairos[];
  branchements: { meta: boolean; twilio: boolean; courriel: boolean; quickbooks: boolean };
};

// Un avis reçu d'un client. Il reste privé tant que le client n'a pas autorisé par écrit qu'on le publie.
export type Avis = {
  id: string;
  clientId: string;
  recuLe: string;
  note: number; // 1 à 5
  texte: string;
  publiable: boolean; // autorisation écrite reçue
  publie: boolean; // affiché sur www.agencejutras.com (seulement si publiable)
  aRegler: boolean; // l'avis demande une correction de notre part
  creeLe: string;
};

// Une demande de soutien, écrite par le client dans son espace (parClient) ou inscrite par Alexis dans la console.
// Le client voit seulement les siennes : celles d'Alexis peuvent contenir des notes privées (30 déc. 2026).
export type DemandeSoutien = {
  id: string;
  clientId: string;
  ouverteLe: string;
  sujet: string;
  details: string;
  parClient?: boolean;
  regleeLe: string | null;
  creeLe: string;
};

export type Base = {
  membres: Membre[];
  references: Reference[];
  rdvSite: RdvSite[];
  reglagesAgenda?: ReglagesAgenda | null;
  visites: Visite[];
  jetons: Jeton[];
  courriels: CourrielLocal[]; // boîte locale, sur l'ordinateur seulement
  clients?: Client[];
  factures?: Facture[];
  etapesClients?: EtapeClient[];
  avis?: Avis[];
  soutien?: DemandeSoutien[];
  kairosSemaines?: (SemaineKairos & { clientId: string })[];
};
