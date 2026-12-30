import Link from "next/link";
import { LienFiche } from "@/features/fiche/LienFiche";
import { n } from "@/lib/format";
import type { Genre, Ligne } from "@/lib/stats/classement";

function Top({ titre, genre, lignes }: { titre: string; genre: Genre; lignes: Ligne[] }) {
  return (
    <div className="grid content-start gap-4">
      <h2 className="text-[clamp(20px,2vw,26px)]">{titre}</h2>
      <ol>
        {lignes.slice(0, 5).map((l, i) => (
          <li key={l.cle} className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-x-3 border-b py-3">
            <span className="text-muted-foreground tabular-nums">{i + 1}</span>
            <span className="grid leading-snug [overflow-wrap:anywhere]">
              <LienFiche genre={genre} ligne={l} />
              {l.artiste && <span className="text-[15px] text-muted-foreground">{l.artiste}</span>}
            </span>
            <b className="tabular-nums">{n(l.ecoutes)}</b>
            <i aria-hidden="true" className="col-start-2 mt-2 block h-1.5 rounded-r bg-primary" style={{ width: `${(l.ecoutes / lignes[0].ecoutes) * 100}%` }} />
          </li>
        ))}
      </ol>
      <Link href={`/${genre}s`} className="justify-self-start underline">Voir le classement complet</Link>
    </div>
  );
}

export function Tops({ titres, artistes, albums }: { titres: Ligne[]; artistes: Ligne[]; albums: Ligne[] }) {
  return (
    <section className="bg-card">
      <div className="conteneur grid gap-12 py-[clamp(48px,7vw,96px)] md:grid-cols-3">
        <Top titre="Titres" genre="titre" lignes={titres} />
        <Top titre="Artistes" genre="artiste" lignes={artistes} />
        <Top titre="Albums" genre="album" lignes={albums} />
      </div>
    </section>
  );
}
