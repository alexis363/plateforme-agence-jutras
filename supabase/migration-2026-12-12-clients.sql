-- 12 déc. 2026 : le CRM des clients (Mes clients, Factures, Suivis).
-- À exécuter UNE fois dans Supabase → SQL Editor, dans le projet de la plateforme (lhwvrlkodudpzuteksol), jamais Kairos.
-- Le CRM des clients (12 déc. 2026) : la fiche client, les factures envoyées (le PDF reste dans le Google Drive),
-- et les prochaines étapes. La console seulement.
create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  ref_id uuid references refs(id) on delete set null,
  entreprise text not null,
  contact text not null default '',
  courriel text not null default '',
  cellulaire text not null default '',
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

alter table clients enable row level security;
alter table factures enable row level security;
alter table etapes_client enable row level security;
revoke all on clients, factures, etapes_client from anon, authenticated;
grant all on clients, factures, etapes_client to service_role;
