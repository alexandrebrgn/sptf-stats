import type { Ecoute } from "@/lib/spotify/types";

/** Format enregistré. On garde les écoutes et les textes d'origine, jamais les résultats. */
export type HistoriqueV1 = {
  v: 1;
  /** Secondes UTC, en écart avec l'écoute précédente. */
  t: number[];
  /** Position dans `titres`. */
  i: number[];
  ms: number[];
  /** Position dans `plateformes`. */
  p: number[];
  /** Position dans `pays`. */
  c: number[];
  titres: [idSpotify: string, titre: string, artiste: string, album: string][];
  plateformes: string[];
  pays: string[];
};

/** Bien au-delà d'un vrai historique : protège contre un fichier piégé. */
const OCTETS_MAX = 200 * 1024 ** 2;

export function versFormat(ecoutes: readonly Ecoute[]): HistoriqueV1 {
  const h: HistoriqueV1 = { v: 1, t: [], i: [], ms: [], p: [], c: [], titres: [], plateformes: [], pays: [] };
  const positions = new Map<string, number>();
  const position = <T>(cle: string, liste: T[], valeur: T) => {
    let i = positions.get(cle);
    if (i === undefined) {
      positions.set(cle, (i = liste.length));
      liste.push(valeur);
    }
    return i;
  };
  let avant = 0;
  for (const e of ecoutes.filter((x) => x.titre !== null).sort((a, b) => a.t - b.t)) {
    h.t.push(e.t - avant);
    avant = e.t;
    h.i.push(position(`t\n${e.id}\n${e.titre}\n${e.artiste}\n${e.album}`, h.titres, [e.id, e.titre!, e.artiste, e.album]));
    h.ms.push(e.ms);
    h.p.push(position(`p\n${e.plateforme}`, h.plateformes, e.plateforme));
    h.c.push(position(`c\n${e.pays}`, h.pays, e.pays));
  }
  return h;
}

export function depuisFormat(x: unknown): Ecoute[] {
  const h = x as HistoriqueV1;
  if (h?.v !== 1) throw new Error("Version d’historique inconnue");
  const n = h.t?.length;
  if (![h.t, h.i, h.ms, h.p, h.c].every((l) => Array.isArray(l) && l.length === n)) throw new Error("Historique abîmé");
  let t = 0;
  return h.t.map((ecart, k) => {
    t += ecart;
    const titre = h.titres?.[h.i[k]];
    const plateforme = h.plateformes?.[h.p[k]];
    const pays = h.pays?.[h.c[k]];
    if (!titre || plateforme === undefined || pays === undefined || !Number.isFinite(t) || !Number.isFinite(h.ms[k]))
      throw new Error("Historique abîmé");
    return { t, ms: h.ms[k], id: titre[0], titre: titre[1], artiste: titre[2], album: titre[3], plateforme, pays };
  });
}

export async function compresser(ecoutes: readonly Ecoute[]): Promise<Uint8Array<ArrayBuffer>> {
  const flux = new Blob([JSON.stringify(versFormat(ecoutes))]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(flux).arrayBuffer());
}

export async function decompresser(octets: Uint8Array<ArrayBuffer>): Promise<Ecoute[]> {
  const lecteur = new Blob([octets]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  const decodeur = new TextDecoder();
  let texte = "";
  let total = 0;
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    total += value.byteLength;
    if (total > OCTETS_MAX) {
      await lecteur.cancel();
      throw new Error("Historique anormalement gros");
    }
    texte += decodeur.decode(value, { stream: true });
  }
  return depuisFormat(JSON.parse(texte + decodeur.decode()));
}
