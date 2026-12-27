// Supabase renvoie au plus 1 000 lignes par requête, sans avertir. Ici, on lit page par page jusqu'au total annoncé
// par la base (27 déc. 2026). La requête doit demander { count: "exact" } et finir par un ordre stable (une clé unique).
type Page<T> = { data: T[] | null; error: { message: string } | null; count: number | null };

export async function toutesLesPages<T>(requete: (de: number, a: number) => PromiseLike<Page<T>>, taille = 1000): Promise<T[]> {
  const lignes: T[] = [];
  for (;;) {
    const r = await requete(lignes.length, lignes.length + taille - 1);
    if (r.error) throw new Error(`Base de données : ${r.error.message}`);
    const page = r.data ?? [];
    lignes.push(...page);
    if (!page.length || lignes.length >= (r.count ?? 0)) return lignes;
  }
}
