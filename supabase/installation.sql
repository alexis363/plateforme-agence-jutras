-- Base de la plateforme de l'Agence Jutras (programme de référence et console).
-- À exécuter UNE fois, dans Supabase → SQL Editor, sur le projet de la plateforme (jamais celui de Kairos).
--
-- Sécurité : seul le serveur de l'application lit et écrit, avec la clé secrète (qui passe outre la sécurité
-- par ligne). La sécurité par ligne est activée partout SANS aucune politique : la clé publique (anon) et les
-- comptes Supabase Auth ne voient rien. L'isolation entre membres est faite par lib/depot.ts.

create table if not exists membres (
  id uuid primary key default gen_random_uuid(),
  prenom text not null,
  nom text not null,
  cellulaire text not null,
  courriel text not null unique,
  slug text not null unique,
  mot_de_passe text,
  role text not null default 'membre' check (role in ('membre', 'client', 'admin')),
  confirme boolean not null default false,
  accepte_regles timestamptz,
  prenom_visible boolean not null default true,
  cree_le timestamptz not null default now()
);

-- « refs » : le mot « references » est réservé en SQL.
create table if not exists refs (
  id uuid primary key default gen_random_uuid(),
  membre_id uuid references membres(id) on delete cascade, -- null : prospect venu par le site web
  source text not null default 'lien', -- « lien » (ambassadeur), « site » (19 nov. 2026) ou « manuel »
  site_web text not null default '', -- le site web de l'entreprise (13 déc. 2026)
  entreprise text not null,
  contact text not null,
  metier text not null,
  cellulaire text not null,
  cellulaire_norm text not null, -- chiffres seulement : sert au « premier qui réfère gagne »
  courriel text not null default '',
  casse_tete text not null default '',
  moment text not null,
  rendez_vous timestamptz, -- rendez-vous de 15 min pris dans l'agenda Google d'Alexis
  evenement_id text, -- l'événement Google Agenda correspondant
  cree_le timestamptz not null default now(),
  etape smallint not null default 1 check (etape between 1 and 6),
  fermee text,
  notes text not null default '',
  historique jsonb not null default '[]'
);
create index if not exists refs_membre on refs (membre_id, cree_le desc);
create index if not exists refs_cellulaire on refs (cellulaire_norm, cree_le desc);

create table if not exists visites (
  id bigint generated always as identity primary key,
  membre_id uuid not null references membres(id) on delete cascade,
  le timestamptz not null default now()
);
create index if not exists visites_membre on visites (membre_id, le);

-- Liens envoyés par courriel (confirmation, mot de passe oublié). Gardés hachés, à usage unique.
create table if not exists jetons (
  hash text primary key,
  membre_id uuid not null references membres(id) on delete cascade,
  but text not null check (but in ('confirmer', 'reinitialiser')),
  expire timestamptz not null,
  utilise boolean not null default false
);

-- Essais de connexion ratés : 5 essais, puis 15 minutes de blocage.
create table if not exists tentatives (
  courriel text primary key,
  n integer not null default 0,
  jusqua timestamptz not null
);

-- Rendez-vous de 15 minutes pris sur le site web (agencejutras.com), sans lien de référence.
create table if not exists rdv_site (
  id uuid primary key default gen_random_uuid(),
  entreprise text not null,
  contact text not null,
  metier text not null,
  cellulaire text not null,
  courriel text not null default '',
  casse_tete text not null default '',
  moment text not null,
  rendez_vous timestamptz,
  evenement_id text,
  cree_le timestamptz not null default now()
);
create index if not exists rdv_site_rendez_vous on rdv_site (rendez_vous);

-- Réglages modifiables dans la console (page Réglages) : une ligne par sujet, ex. « agenda ».
create table if not exists reglages (
  cle text primary key,
  valeur jsonb not null,
  maj_le timestamptz not null default now()
);

-- Le CRM des clients (12 déc. 2026) : la fiche client, les factures envoyées (le PDF reste dans le Google Drive),
-- et les prochaines étapes. La console seulement.
create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  ref_id uuid references refs(id) on delete set null,
  entreprise text not null,
  contact text not null default '',
  courriel text not null default '',
  cellulaire text not null default '',
  site_web text not null default '', -- le site web de l'entreprise (13 déc. 2026)
  produit text not null default 'Kairos',
  debut date,
  notes text not null default '',
  cree_le timestamptz not null default now()
);

create table if not exists factures (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  numero text not null,
  envoyee_le date not null,
  echeance date,
  montant numeric(10,2) not null,
  payee_le date,
  lien text not null default '',
  notes text not null default '',
  cree_le timestamptz not null default now()
);
create index if not exists factures_client on factures (client_id, envoyee_le desc);

create table if not exists etapes_client (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  quand date not null,
  quoi text not null,
  faite boolean not null default false,
  faite_le date,
  cree_le timestamptz not null default now()
);
create index if not exists etapes_client_quand on etapes_client (faite, quand);

alter table membres enable row level security;
alter table refs enable row level security;
alter table visites enable row level security;
alter table jetons enable row level security;
alter table tentatives enable row level security;
alter table rdv_site enable row level security;
alter table reglages enable row level security;
alter table clients enable row level security;
alter table factures enable row level security;
alter table etapes_client enable row level security;

revoke all on membres, refs, visites, jetons, tentatives, rdv_site, reglages, clients, factures, etapes_client from anon, authenticated;
grant all on membres, refs, visites, jetons, tentatives, rdv_site, reglages, clients, factures, etapes_client to service_role;

-- Le nombre de visites par ambassadeur, compté par la base : la console n'a plus à lire chaque visite (27 déc. 2026).
create or replace view visites_par_membre with (security_invoker = true) as
  select membre_id, count(*)::int as nombre from visites group by membre_id;
revoke all on visites_par_membre from anon, authenticated;
grant select on visites_par_membre to service_role;

-- Abonnement mensuel, avis des clients et demandes de soutien (27 déc. 2026).
alter table clients add column if not exists abo_montant numeric(10,2);
alter table clients add column if not exists abo_debut date;
alter table clients add column if not exists abo_fin date;
alter table clients add column if not exists avis_prevu date;
alter table factures add column if not exists periode date;
create unique index if not exists factures_periode on factures (client_id, periode) where periode is not null;

create table if not exists avis (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  recu_le date not null,
  note smallint not null check (note between 1 and 5),
  texte text not null default '',
  publiable boolean not null default false, -- autorisation écrite du client
  a_regler boolean not null default false,
  cree_le timestamptz not null default now()
);
create index if not exists avis_client on avis (client_id, recu_le desc);

create table if not exists soutien (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  ouverte_le date not null,
  sujet text not null,
  details text not null default '',
  reglee_le date,
  cree_le timestamptz not null default now()
);
create index if not exists soutien_client on soutien (client_id, ouverte_le desc);

alter table avis enable row level security;
alter table soutien enable row level security;
revoke all on avis, soutien from anon, authenticated;
grant all on avis, soutien to service_role;

-- Publier un avis sur le site : jamais sans l'autorisation écrite du client (27 déc. 2026).
alter table avis add column if not exists publie boolean not null default false;
alter table avis drop constraint if exists avis_publie_autorise;
alter table avis add constraint avis_publie_autorise check (not publie or publiable);

-- L'utilisation de Kairos par client : des nombres et des dates seulement (27 déc. 2026).
alter table clients add column if not exists kairos_id uuid;
alter table clients add column if not exists kairos_silence smallint not null default 7;
alter table clients add column if not exists kairos_etat jsonb;
alter table clients add column if not exists kairos_lu_le timestamptz;
create unique index if not exists clients_kairos on clients (kairos_id) where kairos_id is not null;

create table if not exists kairos_semaines (
  client_id uuid not null references clients(id) on delete cascade,
  debut date not null, -- le lundi
  demandes integer not null default 0,
  devis_crees integer not null default 0,
  devis_envoyes integer not null default 0,
  primary key (client_id, debut)
);
alter table kairos_semaines enable row level security;
revoke all on kairos_semaines from anon, authenticated;
grant all on kairos_semaines to service_role;

-- L'espace client : le compte relié à une fiche client (30 déc. 2026).
alter table clients add column if not exists membre_id uuid references membres(id) on delete set null;
create unique index if not exists clients_membre on clients (membre_id) where membre_id is not null;

-- Les demandes de soutien écrites par le client dans son espace (30 déc. 2026).
alter table soutien add column if not exists par_client boolean not null default false;
