import Link from "next/link";

// Passer d'un espace à l'autre, pour un compte à la fois client et ambassadeur (demande d'Alexis du 30 déc. 2026).
export default function Bascule({ actif }: { actif: "client" | "ambassadeur" }) {
  return (
    <nav className="bascule" aria-label="Changer d'espace">
      <Link href="/client" aria-current={actif === "client" ? "true" : undefined}>Espace client</Link>
      <Link href="/compte" aria-current={actif === "ambassadeur" ? "true" : undefined}>Espace ambassadeur</Link>
    </nav>
  );
}
