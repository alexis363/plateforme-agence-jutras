-- À exécuter UNE fois, dans le projet de la plateforme (lhwvrlkodudpzuteksol), jamais Kairos.
-- L'utilisation de Kairos par client, et ses chiffres semaine par semaine (Kairos efface les vieux dossiers après 90 jours).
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
