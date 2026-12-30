-- À exécuter UNE fois, dans le projet de la plateforme (lhwvrlkodudpzuteksol), jamais Kairos.
-- L'espace client (30 déc. 2026) : un compte ambassadeur relié à une fiche client ouvre aussi l'espace client.
-- Un compte par client, un client par compte. Supprimer le compte garde la fiche.
alter table clients add column if not exists membre_id uuid references membres(id) on delete set null;
create unique index if not exists clients_membre on clients (membre_id) where membre_id is not null;
