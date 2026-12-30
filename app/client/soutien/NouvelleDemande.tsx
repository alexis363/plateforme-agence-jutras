"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NouvelleDemande() {
  const router = useRouter();
  const [occupe, setOccupe] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texte: string } | null>(null);

  async function envoyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setOccupe(true);
    setMsg(null);
    const rep = await fetch("/api/soutien", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sujet: f.get("sujet"), details: f.get("details") }),
    }).catch(() => null);
    setOccupe(false);
    if (rep?.ok) {
      form.reset();
      setMsg({ ok: true, texte: "✓ Demande envoyée. Alexis la reçoit tout de suite." });
      router.refresh();
    } else setMsg({ ok: false, texte: (await rep?.json().catch(() => null))?.erreur ?? "La demande n'est pas partie. Réessayez, ou appelez au 581-349-1258." });
  }

  return (
    <form onSubmit={envoyer}>
      <label className="champ"><span>Sujet</span><input name="sujet" required minLength={2} maxLength={150} placeholder="La dictée comprend mal un nom de rue" /></label>
      <label className="champ"><span>Ce qui se passe</span><textarea name="details" maxLength={2000} placeholder="Ce que vous faisiez, et ce qui est arrivé" /></label>
      <button className="btn" disabled={occupe}>{occupe ? "Envoi…" : "Envoyer la demande"}</button>
      <p className={msg && !msg.ok ? "erreur" : "ok"} role="status" style={{ marginTop: 10 }}>{msg?.texte}</p>
    </form>
  );
}
