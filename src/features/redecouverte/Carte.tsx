import { moisCourt } from "@/lib/format";
import { moisDe } from "@/lib/spotify/dates";
import type { Retrouve } from "@/lib/stats/redecouverte";
import { raison } from "./phrases";

/** Une colonne par mois, le pic en couleur d'accent. */
export function MiniCourbe({ r }: { r: Retrouve }) {
  const max = Math.max(...r.mois.map((m) => m.ecoutes));
  const [debut, fin] = [moisDe(r.debutPic), moisDe(r.finPic)];
  return (
    <div aria-hidden="true" className="grid gap-1">
      <div className="flex h-20 items-end gap-px">
        {r.mois.map((m) => (
          <i
            key={m.mois}
            className={`max-w-6 flex-1 rounded-t-sm ${m.mois >= debut && m.mois <= fin ? "bg-highlight" : "bg-primary"}`}
            style={{ height: m.ecoutes ? `${Math.max(5, (m.ecoutes / max) * 100)}%` : 1 }}
          />
        ))}
      </div>
      <div className="flex justify-between text-[13px] text-muted-foreground">
        <span>{moisCourt(r.mois[0].mois)}</span>
        {r.mois.length > 1 && <span>{moisCourt(r.mois[r.mois.length - 1].mois)}</span>}
      </div>
    </div>
  );
}

export function Carte({ r, favori }: { r: Retrouve; favori: boolean }) {
  return (
    <div className="flex h-full flex-col justify-between gap-3 bg-card p-6 select-none">
      <div className="grid gap-1">
        <p className="line-clamp-3 font-heading text-xl leading-tight font-bold [overflow-wrap:anywhere]">{r.nom}</p>
        <p className="line-clamp-1 text-muted-foreground">{r.artiste}</p>
      </div>
      <p className="text-[16px]">{raison(r, favori)}{r.zappe && !favori && <span className="text-highlight"> Tu le zappais.</span>}</p>
      <MiniCourbe r={r} />
    </div>
  );
}
