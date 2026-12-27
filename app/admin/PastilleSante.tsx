import { LIBELLE_SANTE, type Sante } from "@/lib/crm.ts";

// La santé d'un client : une couleur ET un mot, avec les raisons quand il y en a (27 déc. 2026).
export default function PastilleSante({ sante, raisons = false }: { sante: Sante; raisons?: boolean }) {
  return (
    <span className={`sante sante-${sante.niveau}`}>
      <span className="sante-mot"><i aria-hidden="true" />{LIBELLE_SANTE[sante.niveau]}</span>
      {raisons && sante.raisons.length > 0 && <small>{sante.raisons.join(" · ")}</small>}
    </span>
  );
}
