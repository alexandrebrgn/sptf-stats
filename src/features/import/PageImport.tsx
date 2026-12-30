"use client";

import dynamic from "next/dynamic";
import { Fragment, useRef, useState } from "react";
import { Bouton } from "@/components/Bouton";
import { useEtat } from "@/features/etat";
import { usePetitEcran } from "@/features/calme";
import { pluriel } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { VueFichier } from "@/workers/protocole";
import { BilanImport } from "./BilanImport";
import { fichiersDeposes } from "./deposer";
import { texteFichier } from "./textes";
import { Verification } from "./Verification";

// Ses couleurs sont lues avec un canvas : impossible pendant le rendu serveur.
const Folder = dynamic(() => import("@/components/ui/Folder"), { ssr: false });

const ETAPES = { lecture: "Lecture des fichiers", nettoyage: "Nettoyage", calcul: "Calcul de tes stats" } as const;
const ETATS = {
  valide: ["Valide", "text-[#7fd99a]"],
  ignore: ["Ignoré", "text-muted-foreground"],
  refuse: ["À vérifier", "text-highlight"],
} as const;

function Aide() {
  return (
    <details className="rounded-xl border bg-card">
      <summary className="cursor-pointer px-5 py-4 font-semibold">Je n’ai pas encore mes fichiers</summary>
      <ol className="grid list-decimal gap-2 px-5 pb-5 pl-10 text-muted-foreground">
        <li>
          Ouvre la page{" "}
          <a className="text-foreground underline" href="https://www.spotify.com/account/privacy/" target="_blank" rel="noopener noreferrer">
            Confidentialité de ton compte Spotify
          </a>
          .
        </li>
        <li>Coche « Historique de streaming étendu » et décoche le reste, puis confirme la demande par email.</li>
        <li>Attends l’email de téléchargement. Il peut mettre plusieurs jours à arriver. Dépose ensuite le .zip ici.</li>
      </ol>
    </details>
  );
}

/** « 2023 » avant « 2023_1 », et « _2 » avant « _10 ». */
const comparerNoms = (a: string, b: string) => {
  const sansFin = (s: string) => s.replace(/\.json$/i, "");
  return sansFin(a).localeCompare(sansFin(b), "fr", { numeric: true });
};

function Fichier({ f }: { f: VueFichier }) {
  const retirer = useEtat((s) => s.retirer);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-b py-2.5">
      <div className="min-w-0">
        <p className="font-semibold [overflow-wrap:anywhere]">
          {f.nom.split("_").map((morceau, i) => (
            <Fragment key={i}>
              {i > 0 && <>_<wbr /></>}
              {morceau}
            </Fragment>
          ))}
        </p>
        <p className="text-[15px] text-muted-foreground">
          <span className={cn("font-semibold", ETATS[f.etat][1])}>{ETATS[f.etat][0]}</span> · {texteFichier(f)}
        </p>
      </div>
      <button type="button" aria-label={`Retirer ${f.nom}`} onClick={() => void retirer(f.cle)} className="min-h-11 rounded-lg px-3 text-[15px] text-muted-foreground underline hover:text-foreground">
        Retirer
      </button>
    </li>
  );
}

function Liste({ fichiers, enLecture }: { fichiers: VueFichier[]; enLecture: string[] }) {
  const parNom = (a: VueFichier, b: VueFichier) => Number(b.etat === "refuse") - Number(a.etat === "refuse") || comparerNoms(a.nom, b.nom);
  const ignores = fichiers.filter((f) => f.etat === "ignore").sort(parNom);
  return (
    <ul aria-label="Fichiers déposés" className="grid">
      {fichiers.filter((f) => f.etat !== "ignore").sort(parNom).map((f) => (
        <Fichier key={f.cle} f={f} />
      ))}
      {enLecture.map((nom, i) => (
        <li key={`${nom}${i}`} className="border-b py-2.5">
          <p className="font-semibold [overflow-wrap:anywhere]">{nom}</p>
          <p className="text-[15px] text-muted-foreground">Lecture…</p>
        </li>
      ))}
      {ignores.length > 0 && (
        <li>
          <details>
            <summary className="cursor-pointer py-3 text-muted-foreground">
              {pluriel(ignores.length, "fichier ignoré", "fichiers ignorés")}, sans conséquence sur tes stats
            </summary>
            <ul>
              {ignores.map((f) => (
                <Fichier key={f.cle} f={f} />
              ))}
            </ul>
          </details>
        </li>
      )}
    </ul>
  );
}

export function PageImport() {
  const { fichiers, enLecture, avancement, erreur, controle, bilan, ajouter } = useEtat();
  const choisirFichiers = useRef<HTMLInputElement>(null);
  const choisirDossier = useRef<HTMLInputElement>(null);
  const [survol, setSurvol] = useState(false);
  const petit = usePetitEcran();
  const vide = !fichiers.length && !enLecture.length;
  const parcourir = () => choisirFichiers.current?.click();
  const recevoir = (e: React.ChangeEvent<HTMLInputElement>) => {
    void ajouter([...(e.target.files ?? [])]);
    // Vider le champ permet de redéposer le même fichier.
    e.target.value = "";
  };

  return (
    <main
      className="conteneur grid gap-14 py-10 md:py-16"
      onDragOver={(e) => {
        e.preventDefault();
        setSurvol(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSurvol(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setSurvol(false);
        void fichiersDeposes(e.dataTransfer).then(ajouter);
      }}
    >
      <input ref={choisirFichiers} type="file" multiple accept=".json,.zip" hidden onChange={recevoir} data-testid="fichiers" />
      <input ref={choisirDossier} type="file" hidden onChange={recevoir} {...{ webkitdirectory: "" }} />

      <section className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
        <div className="grid gap-6">
          <h1 className="text-[clamp(28px,3.8vw,46px)]">Dépose ton historique d’écoute</h1>
          <p className="max-w-[52ch] text-[#d5cee8]">
            Le .zip reçu par email, le dossier ou les fichiers .json. Tout est lu dans ton navigateur : rien n’est envoyé.
          </p>
          <div className="flex flex-wrap gap-3">
            <Bouton onClick={parcourir}>Choisir des fichiers</Bouton>
            <Bouton variante="discret" onClick={() => choisirDossier.current?.click()}>Choisir un dossier</Bouton>
          </div>
          <Aide />
        </div>
        <div
          className={cn(
            "grid min-h-[300px] place-items-center rounded-2xl border-2 border-dashed transition-colors md:min-h-[400px]",
            survol && "border-highlight bg-card",
          )}
        >
          <div inert aria-hidden="true" className="grid place-items-center pt-16">
            <Folder
              label={survol ? "Lâche ici" : "Mon historique"}
              color="#7C5CFF"
              paperColor="#F4F1FF"
              theme="dark"
              size={petit ? 0.8 : 1.1}
              open={survol || !vide}
              items={fichiers.filter((f) => f.etat === "valide").sort((a, b) => comparerNoms(a.nom, b.nom)).slice(-3).map((f) => ({ title: f.nom.replace(/^Streaming_History_Audio_/, "") }))}
            />
          </div>
          <p className="pb-5 text-muted-foreground">ou glisse-les n’importe où sur cette page</p>
        </div>
      </section>

      {erreur && (
        <p role="alert" className="rounded-xl border border-destructive bg-card p-5">
          Quelque chose n’a pas fonctionné : {erreur}. Tes fichiers n’ont pas été modifiés, tu peux réessayer.
        </p>
      )}

      {avancement && (
        <div className="grid gap-3" role="status">
          <p className="font-semibold">{ETAPES[avancement.etape]}…</p>
          <div className="h-2.5 overflow-hidden rounded-full bg-card">
            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.max(3, avancement.part * 100)}%` }} />
          </div>
        </div>
      )}

      {!vide && (
        <div className="grid gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-16">
          <section className="grid content-start gap-4">
            <h2 className="text-2xl md:text-3xl">Tes fichiers</h2>
            <Liste fichiers={fichiers} enLecture={enLecture} />
          </section>
          <div className="max-lg:order-first">
            {bilan ? <BilanImport bilan={bilan} /> : controle && !enLecture.length && <Verification controle={controle} ajouter={parcourir} />}
          </div>
        </div>
      )}
    </main>
  );
}
