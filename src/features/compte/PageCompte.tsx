"use client";

import Link from "next/link";
import { useState } from "react";
import { Bouton, styleBouton } from "@/components/Bouton";
import { useEtat } from "@/features/etat";
import { date, pluriel } from "@/lib/format";
import { comptesConfigures } from "@/lib/supabase/configuration";
import { enregistrer, seConnecter, seDeconnecter, supprimerCompte, supprimerDonnees, telechargerDonnees } from "./session";

const H1 = "text-[clamp(28px,3.8vw,46px)]";
const jourDe = (s: number) => Math.floor(s / 86_400);

function Invite() {
  const stats = useEtat((s) => s.plateformes.length > 0 && s.nonEnregistre);
  const message = useEtat((s) => s.messageSauvegarde);
  const partance = useEtat((s) => s.enPartance);
  return (
    <div className="grid justify-items-start gap-6">
      <h1 className={H1}>{stats ? "Enregistre tes stats" : "Retrouve tes stats à chaque visite"}</h1>
      {message && <p role="alert" className="font-semibold text-highlight">{message} Tu peux réessayer.</p>}
      <p className="max-w-[60ch] text-[#d5cee8]">
        Avec un compte, ton historique d’écoute est envoyé et gardé en ligne, dans un espace que toi seul peux lire depuis le site.
        Tes fichiers d’origine et ton adresse IP ne sont jamais envoyés.
      </p>
      {stats && (
        <p className="max-w-[60ch] text-[#d5cee8]">
          La connexion recharge la page. Tes stats sont donc mises de côté dans ce navigateur, puis effacées dès ton retour.
        </p>
      )}
      <Bouton disabled={partance} onClick={() => void seConnecter()}>
        {partance ? "Ouverture de Google…" : stats ? "Se connecter avec Google et enregistrer" : "Se connecter avec Google"}
      </Bouton>
      <p className="text-muted-foreground">
        Le compte est facultatif. <Link href="/confidentialite" className="underline">Ce qui est gardé, et comment tout supprimer</Link>
      </p>
    </div>
  );
}

function Suppression({ titre, texte, action }: { titre: string; texte: string; action: () => Promise<void> }) {
  const [etape, setEtape] = useState<"repos" | "confirmer" | "en-cours" | "echec">("repos");
  return (
    <div className="grid justify-items-start gap-3 border-t py-6">
      <h3 className="text-lg">{titre}</h3>
      <p className="max-w-[60ch] text-muted-foreground">{texte}</p>
      {etape === "echec" && <p role="alert" className="text-destructive">La suppression n’a pas abouti. Réessaie dans un instant.</p>}
      {etape === "repos" || etape === "echec" ? (
        <Bouton variante="discret" onClick={() => setEtape("confirmer")}>{titre}</Bouton>
      ) : (
        <div className="flex flex-wrap gap-3">
          <Bouton
            disabled={etape === "en-cours"}
            className="border-destructive bg-destructive text-background hover:bg-destructive/90"
            onClick={() => {
              setEtape("en-cours");
              action().then(() => setEtape("repos"), () => setEtape("echec"));
            }}
          >
            {etape === "en-cours" ? "Suppression…" : "Oui, supprimer définitivement"}
          </Bouton>
          <Bouton variante="discret" disabled={etape === "en-cours"} onClick={() => setEtape("repos")}>Annuler</Bouton>
        </div>
      )}
    </div>
  );
}

function Connecte({ email }: { email: string }) {
  const { profil, nonEnregistre, plateformes, sauvegarde, messageSauvegarde, bilan, fichiers: deposes } = useEtat();
  const fichiers = profil?.imports.fichiers ?? [];
  return (
    <div className="grid gap-12">
      <div className="grid justify-items-start gap-5">
        <h1 className={H1}>Ton compte</h1>
        <p className="text-[#d5cee8] [overflow-wrap:anywhere]">Connecté avec {email}</p>
        {nonEnregistre && !bilan && deposes.length > 0 && <Link href="/import" className={styleBouton()}>Terminer l’import</Link>}
        {nonEnregistre && bilan && plateformes.length > 0 && (
          <Bouton disabled={sauvegarde === "en-cours"} onClick={() => void enregistrer()}>
            {sauvegarde === "en-cours" ? "Enregistrement…" : "Enregistrer mes stats"}
          </Bouton>
        )}
        {sauvegarde === "echec" && <p role="alert" className="text-highlight">Enregistrement impossible : {messageSauvegarde}. L’ancienne version est intacte.</p>}
        <Bouton variante="discret" onClick={() => void seDeconnecter()}>Se déconnecter</Bouton>
      </div>
      <section className="grid gap-4">
        <h2 className="text-2xl">Données enregistrées</h2>
        {profil?.fichier ? (
          <>
            <p className="text-muted-foreground">
              {(profil.taille / 1024 ** 2).toFixed(2).replace(".", ",")} Mo, mis à jour le {new Date(profil.majLe).toLocaleDateString("fr-FR", { dateStyle: "long" })}.
            </p>
            {fichiers.length > 0 && (
              <ul className="grid">
                {fichiers.map((f) => (
                  <li key={f.empreinte} className="border-b py-3">
                    <p className="font-semibold [overflow-wrap:anywhere]">{f.nom}</p>
                    <p className="text-[15px] text-muted-foreground">
                      {pluriel(f.lignes, "ligne")}, du {date(jourDe(f.debut))} au {date(jourDe(f.fin))}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-3">
              <Link href="/import" className={styleBouton("discret")}>Ajouter des fichiers</Link>
              <Bouton variante="discret" onClick={() => void telechargerDonnees()}>Télécharger mes données</Bouton>
            </div>
          </>
        ) : (
          <>
            <p className="text-muted-foreground">Rien pour l’instant.</p>
            <Link href="/import" className={styleBouton("discret", "justify-self-start")}>Déposer mes fichiers</Link>
          </>
        )}
      </section>
      <section>
        {profil?.fichier && (
          <Suppression titre="Supprimer mes données" texte="Efface ton historique et tes réglages. Ton compte reste ouvert, vide." action={supprimerDonnees} />
        )}
        <Suppression titre="Supprimer mon compte" texte="Efface ton historique, tes réglages et ton compte, tout de suite et sans retour possible." action={supprimerCompte} />
      </section>
    </div>
  );
}

export function PageCompte() {
  const compte = useEtat((s) => s.compte);
  const contenu = !comptesConfigures ? (
    <p>Les comptes ne sont pas encore ouverts. Tout le site fonctionne sans.</p>
  ) : compte.etat === "inconnu" ? (
    <p role="status">Vérification de ta session…</p>
  ) : compte.etat === "connecte" ? (
    <Connecte email={compte.email} />
  ) : compte.etat === "aucun" ? (
    <Invite />
  ) : (
    <div className="grid justify-items-start gap-5">
      <h1 className={H1}>
        {compte.etat === "complet" ? "Toutes les places sont prises" : "Les comptes sont momentanément indisponibles"}
      </h1>
      <p className="max-w-[60ch] text-[#d5cee8]">
        {compte.etat === "complet"
          ? "Le nombre de comptes est limité. Le site reste entièrement utilisable sans compte."
          : "Tu peux continuer sans compte. Réessaie plus tard pour enregistrer tes stats."}
      </p>
      <Link href="/import" className={styleBouton()}>Continuer sans compte</Link>
    </div>
  );
  return <main className="conteneur py-10 md:py-16">{contenu}</main>;
}
