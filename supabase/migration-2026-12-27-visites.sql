-- À exécuter UNE fois, dans le projet de la plateforme (lhwvrlkodudpzuteksol), jamais Kairos.
-- Le nombre de visites par ambassadeur, compté par la base : la console n'a plus à lire chaque visite (27 déc. 2026).
create or replace view visites_par_membre with (security_invoker = true) as
  select membre_id, count(*)::int as nombre from visites group by membre_id;
revoke all on visites_par_membre from anon, authenticated;
grant select on visites_par_membre to service_role;
