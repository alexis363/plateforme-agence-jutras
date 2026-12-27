-- À exécuter UNE fois, dans le projet de la plateforme (lhwvrlkodudpzuteksol), jamais Kairos.
-- Factures mensuelles prévues d'avance, avis des clients, demandes de soutien.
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
