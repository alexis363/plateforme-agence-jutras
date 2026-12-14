-- 13 déc. 2026 : le site web de l'entreprise, sur la fiche d'un prospect et sur la fiche d'un client.
-- À exécuter UNE fois dans Supabase → SQL Editor, dans le projet de la plateforme (lhwvrlkodudpzuteksol), jamais Kairos.
alter table refs add column if not exists site_web text not null default '';
alter table clients add column if not exists site_web text not null default '';
