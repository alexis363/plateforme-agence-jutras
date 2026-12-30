-- À exécuter UNE fois, dans le projet de la plateforme (lhwvrlkodudpzuteksol), jamais Kairos.
-- Le client écrit lui-même ses demandes de soutien (30 déc. 2026). Il voit seulement celles-là : une demande inscrite
-- par Alexis dans la console peut contenir des notes privées.
alter table soutien add column if not exists par_client boolean not null default false;
