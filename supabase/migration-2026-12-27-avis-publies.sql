-- À exécuter UNE fois, dans le projet de la plateforme (lhwvrlkodudpzuteksol), jamais Kairos.
-- Un avis publié sur le site doit être autorisé par écrit : la base refuse le contraire.
alter table avis add column if not exists publie boolean not null default false;
alter table avis drop constraint if exists avis_publie_autorise;
alter table avis add constraint avis_publie_autorise check (not publie or publiable);
