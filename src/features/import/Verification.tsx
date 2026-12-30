"use client";

import { useState } from "react";
import { Bouton } from "@/components/Bouton";
import { useEtat } from "@/features/etat";
import { date, nomMois, pluriel } from "@/lib/format";
import type { Controle, Question, ResumeFichier } from "@/lib/spotify/controle";
import { texteConstat, texteTrou } from "./textes";

/** Une barre par mois : un trou se voit tout de suite. */
function Frise({ frise }: { frise: Controle["frise"] }) {
  const [choisi, setChoisi] = useState<number | null>(null);
  const max = Math.max(...frise.map((m) => m.lignes));
  const annees = [...new Set(frise.map((m) => m.mois.slice(0, 4)))];
  const vu = choisi === null ? null : frise[choisi];
  return (
    <figure className="grid gap-2">
      <div className="flex h-24 items-end gap-px" role="img" aria-label="Mois couverts par tes fichiers" onPointerLeave={() => setChoisi(null)}>
        {frise.map((m, i) => (
          <div key={m.mois} className="flex h-full min-w-0 flex-1 items-end" onPointerEnter={() => setChoisi(i)}>
            <span
              className="w-full rounded-t-[3px]"
              style={{
                height: m.lignes ? `${Math.max(6, Math.sqrt(m.lignes / max) * 100)}%` : "3px",
                background: m.lignes ? "var(--chart-1)" : "var(--highlight)",
              }}
            />
          </div>
        ))}
      </div>
      <figcaption className="flex justify-between text-[15px] text-muted-foreground">
        <span>{annees[0]}</span>
        <span>{vu ? `${nomMois(vu.mois)} : ${vu.lignes ? pluriel(vu.lignes, "ligne") : "aucune écoute"}` : ""}</span>
        <span>{annees.length > 1 && annees.at(-1)}</span>
      </figcaption>
    </figure>
  );
}

const resume = (f: ResumeFichier) => `${f.nom} : ${pluriel(f.ecoutes, "écoute")}, du ${date(f.debut)} au ${date(f.fin)}`;

function Carte({ q, ajouter }: { q: Question; ajouter: () => void }) {
  const reponse = useEtat((s) => s.reponses[q.id]);
  const repondre = useEtat((s) => s.repondre);
  const [texte, options]: [React.ReactNode, [string, string][]] =
    q.type === "meme-nom"
      ? [
          <>
            <p className="font-semibold">Ces deux fichiers portent le même nom mais n’ont pas le même contenu.</p>
            <ul className="text-muted-foreground">
              <li>{resume(q.a)}</li>
              <li>{resume(q.b)}</li>
            </ul>
          </>,
          [["deux", "Garder les deux"], ["premier", "Seulement le premier"], ["second", "Seulement le second"]],
        ]
      : q.type === "trou"
        ? [<p key="t" className="font-semibold">{texteTrou(q)}</p>, [["normal", "C’est normal"], ["inconnu", "Je ne sais pas"]]]
        : [
            <>
              <p className="font-semibold">Ces fichiers semblent venir de deux comptes différents.</p>
              <p className="text-muted-foreground">
                {(q.part * 100).toFixed(1).replace(".", ",")} % des écoutes se chevauchent. Si un fichier n’est pas à toi, retire-le de la liste.
              </p>
            </>,
            [["normal", "Ce sont bien les miens"]],
          ];
  return (
    <li className="grid gap-4 rounded-xl border bg-card p-5">
      <div className="grid gap-2">{texte}</div>
      <div className="flex flex-wrap gap-3">
        {q.type === "trou" && (
          <Bouton variante="discret" onClick={ajouter}>
            Ajouter un fichier
          </Bouton>
        )}
        {options.map(([valeur, nom]) => (
          <Bouton
            key={valeur}
            variante="discret"
            aria-pressed={reponse === valeur}
            className="aria-pressed:border-primary aria-pressed:bg-primary"
            onClick={() => void repondre(q.id, valeur)}
          >
            {nom}
          </Bouton>
        ))}
      </div>
    </li>
  );
}

export function Verification({ controle, ajouter }: { controle: Controle; ajouter: () => void }) {
  const { analyser, avancement } = useEtat();
  const reponses = useEtat((s) => s.reponses);
  const enregistre = useEtat((s) => Boolean(s.profil?.fichier));
  const { remplacer, choisirRemplacer } = useEtat();
  const restantes = controle.questions.filter((q) => !(q.id in reponses)).length;
  return (
    <section aria-labelledby="verif" className="grid gap-6">
      <div className="grid gap-2">
        <h2 id="verif" className="text-2xl md:text-3xl">Ton historique est-il complet ?</h2>
        <p className="text-muted-foreground">
          Il va du <strong className="text-foreground">{date(controle.debut)}</strong> au{" "}
          <strong className="text-foreground">{date(controle.fin)}</strong>. S’il devrait commencer plus tôt ou finir plus tard, il manque un fichier.
        </p>
      </div>
      <Frise frise={controle.frise} />
      {controle.constats.length > 0 && (
        <ul className="grid gap-2 text-muted-foreground">
          {controle.constats.map((k, i) => (
            <li key={i}>{texteConstat(k)}</li>
          ))}
        </ul>
      )}
      {controle.questions.length > 0 && (
        <ul className="grid gap-4">
          {controle.questions.map((q) => (
            <Carte key={q.id} q={q} ajouter={ajouter} />
          ))}
        </ul>
      )}
      {enregistre && (
        <label className="flex items-start gap-3 rounded-xl border bg-card p-5">
          <input type="checkbox" checked={remplacer} onChange={(e) => void choisirRemplacer(e.target.checked)} className="mt-1 size-5 accent-primary" />
          <span>
            <strong>Tout remplacer</strong>
            <span className="block text-muted-foreground">
              Ces fichiers prennent la place de l’historique enregistré, au lieu de le compléter. Les écoutes absentes de ces fichiers seront perdues.
            </span>
          </span>
        </label>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <Bouton disabled={!controle.pret || !!avancement} onClick={() => void analyser()}>
          {restantes ? `Encore ${pluriel(restantes, "question")}` : "C’est complet, analyser"}
        </Bouton>
        <Bouton variante="discret" onClick={ajouter}>Ajouter un fichier</Bouton>
      </div>
    </section>
  );
}
