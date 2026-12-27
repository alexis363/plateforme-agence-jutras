// Appeler une route de la console. Renvoie null si tout va bien, sinon le message à montrer.
export async function appel(url: string, methode: string, corps?: object): Promise<string | null> {
  try {
    const rep = await fetch(url, { method: methode, headers: { "Content-Type": "application/json" }, body: corps ? JSON.stringify(corps) : undefined });
    if (rep.ok) return null;
    return (await rep.json().catch(() => ({}))).erreur ?? "Une erreur est survenue. Rien n'a changé.";
  } catch {
    return "Pas de connexion. Rien n'a changé.";
  }
}
