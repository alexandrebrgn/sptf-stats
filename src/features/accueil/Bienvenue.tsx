import Link from "next/link";
import { styleBouton } from "@/components/Bouton";
import { comptesConfigures } from "@/lib/supabase/configuration";
import { VoirExemple } from "@/features/exemple/Exemple";
import { Fond } from "./Fond";

const ETAPES = [
  ["Dépose tes fichiers", "Le .zip envoyé par Spotify, tel quel. Je repère les copies et les fichiers oubliés."],
  ["Choisis tes appareils", "Téléphone, ordinateur, enceinte partagée : garde seulement ce qui te ressemble."],
  ["Explore", "Toutes tes années d’écoute, jour par jour, sur un seul disque."],
];

export function Bienvenue() {
  return (
    <main>
      <header className="relative overflow-hidden border-b">
        <Fond />
        <div className="conteneur relative grid justify-items-start gap-7 py-20 md:py-32">
          <h1 className="max-w-[18ch] text-[clamp(31px,4.8vw,56px)]">Toute ta musique, année après année</h1>
          <p className="max-w-[52ch] text-[#d5cee8]">
            Transforme ton historique Spotify en statistiques. Sans compte, tes écoutes ne quittent pas ton navigateur.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/import" className={styleBouton("principal", "min-h-14 text-lg")}>Déposer mes fichiers</Link>
            <VoirExemple />
            {comptesConfigures && (
              <Link href="/compte" className={styleBouton("discret", "min-h-14 text-lg")}>Se connecter</Link>
            )}
          </div>
        </div>
      </header>
      <ol className="conteneur grid gap-10 py-16 md:grid-cols-3">
        {ETAPES.map(([titre, texte], i) => (
          <li key={titre} className="grid content-start gap-3">
            <span className="font-heading text-3xl font-bold text-highlight">{i + 1}</span>
            <h2 className="text-xl">{titre}</h2>
            <p className="text-muted-foreground">{texte}</p>
          </li>
        ))}
      </ol>
    </main>
  );
}
