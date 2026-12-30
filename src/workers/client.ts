import type { Action, Avancement, Demandes, Reponse } from "./protocole";

type Attente = { ok: (x: unknown) => void; ko: (e: Error) => void; avancer?: (a: Avancement) => void };

let worker: Worker | null = null;
let compteur = 0;
const attentes = new Map<number, Attente>();

function ouvrir() {
  if (worker) return worker;
  worker = new Worker(new URL("./analyse.worker.ts", import.meta.url), { type: "module" });
  worker.addEventListener("message", ({ data }: MessageEvent<Reponse>) => {
    const a = attentes.get(data.id);
    if (!a) return;
    if ("avancement" in data) return a.avancer?.(data.avancement);
    attentes.delete(data.id);
    if ("erreur" in data) a.ko(new Error(data.erreur));
    else a.ok(data.sortie);
  });
  worker.addEventListener("error", () => {
    for (const a of attentes.values()) a.ko(new Error("Le calcul s’est arrêté"));
    attentes.clear();
  });
  return worker;
}

export function demander<A extends Action>(
  action: A,
  entree: Demandes[A]["entree"],
  avancer?: (a: Avancement) => void,
): Promise<Demandes[A]["sortie"]> {
  return new Promise((ok, ko) => {
    const id = compteur++;
    attentes.set(id, { ok: ok as (x: unknown) => void, ko, avancer });
    ouvrir().postMessage({ id, action, entree });
  });
}
