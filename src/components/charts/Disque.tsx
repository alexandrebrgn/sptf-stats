"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { date, pluriel } from "@/lib/format";
import { anneeDe, jourDe } from "@/lib/spotify/dates";

/** Une seule couleur, du foncé au clair : plus d'écoutes, plus clair. */
const PALETTE = ["#2A2340", "#3F3179", "#5B43BD", "#7C5CFF", "#A693FF", "#E4DDFF"];
const HORS_PERIODE = "#171322";
const FOND = "#0D0A15";
/** Ouverture en haut du disque, pour écrire les années sans cacher de jours. */
const OUVERTURE = 0.3;
const TOUR = 2 * Math.PI;

type Props = {
  parJour: number[];
  /** Jour de `parJour[0]` : un 1er janvier. */
  origine: number;
  debut: number;
  fin: number;
  centre: { grand: string; petit: string };
};

export function Disque({ parJour, origine, debut, fin, centre }: Props) {
  const toile = useRef<HTMLCanvasElement>(null);
  const [cote, setCote] = useState(0);
  const [jour, setJour] = useState<number | null>(null);
  const [polices, setPolices] = useState(false);

  const annees = useMemo(() => {
    const liste: { annee: number; premier: number; jours: number }[] = [];
    for (let a = anneeDe(debut); a <= anneeDe(fin); a++) {
      liste.push({ annee: a, premier: jourDe(a), jours: jourDe(a + 1) - jourDe(a) });
    }
    return liste;
  }, [debut, fin]);

  /** Le 97e centile sert de maximum : une journée exceptionnelle n'éteint pas toutes les autres. */
  const max = useMemo(() => {
    const v = parJour.filter(Boolean).sort((a, b) => a - b);
    return v[Math.floor(v.length * 0.97)] ?? 1;
  }, [parJour]);

  const geo = useMemo(() => {
    const R = cote / 2 - 4;
    // Avec peu d'années, les anneaux restent fins et des sillons vides remplissent le disque.
    const pas = Math.min((R * 0.68) / annees.length, R * 0.15);
    return { R, pas, rayon: (i: number) => R - 2 - pas * (i + 0.5) };
  }, [cote, annees.length]);

  useEffect(() => {
    const c = toile.current!;
    const ro = new ResizeObserver(([e]) => setCote(Math.round(e.contentRect.width)));
    ro.observe(c);
    void document.fonts.ready.then(() => setPolices(true));
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const c = toile.current;
    if (!c || !cote) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = c.height = cote * dpr;
    const g = c.getContext("2d")!;
    g.scale(dpr, dpr);
    g.translate(cote / 2, cote / 2);
    const { R, pas, rayon } = geo;
    const police = getComputedStyle(c);
    const texte = police.getPropertyValue("--font-figtree") || "sans-serif";
    const titre = police.getPropertyValue("--font-unbounded") || "sans-serif";
    const cercle = (r: number) => {
      g.beginPath();
      g.arc(0, 0, r, 0, TOUR);
    };
    g.fillStyle = FOND;
    cercle(R + 3);
    g.fill();

    const etiquette = R * 0.25;
    g.strokeStyle = HORS_PERIODE;
    g.lineWidth = 1.5;
    for (let r = R - 2 - pas * annees.length - 6; r > etiquette + 6; r -= 6) {
      cercle(r);
      g.stroke();
    }

    const angle = (part: number) => -Math.PI / 2 + OUVERTURE / 2 + part * (TOUR - OUVERTURE);
    g.lineWidth = pas * 0.8;
    annees.forEach(({ premier, jours }, i) => {
      for (let k = 0; k < jours; k++) {
        const j = premier + k;
        const v = parJour[j - origine] ?? 0;
        g.strokeStyle =
          j === jour ? "#FFB347"
          : j < debut || j > fin ? HORS_PERIODE
          : v ? PALETTE[Math.min(5, 1 + Math.floor(5 * Math.sqrt(v / max) * 0.999))]
          : PALETTE[0];
        g.beginPath();
        g.arc(0, 0, rayon(i), angle(k / jours), angle((k + (j === jour ? 1.6 : 0.86)) / jours));
        g.stroke();
      }
    });

    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#F4F1FF";
    const taille = Math.min(13, Math.max(9, pas * 0.8));
    // Trop d'années pour toutes les écrire : une sur deux, une sur trois…
    const saut = Math.ceil((taille * 1.05) / pas);
    g.font = `700 ${taille}px ${texte}`;
    annees.forEach(({ annee }, i) => {
      if (i % saut) return;
      const r = rayon(i);
      const place = OUVERTURE * r - 4;
      const long = String(annee);
      g.fillText(g.measureText(long).width < place ? long : `’${long.slice(2)}`, 0, -r + 1);
    });

    g.fillStyle = "#FFB347";
    cercle(etiquette);
    g.fill();
    g.fillStyle = "#15121F";
    cercle(etiquette * 0.1);
    g.fill();
    g.font = `700 ${etiquette * 0.28}px ${titre}`;
    g.fillText(centre.grand, 0, -etiquette * 0.45);
    g.font = `600 ${Math.max(11, etiquette * 0.18)}px ${texte}`;
    g.fillText(centre.petit, 0, etiquette * 0.45);
  }, [cote, geo, annees, parJour, origine, debut, fin, max, jour, centre.grand, centre.petit, polices]);

  const viser = (e: React.PointerEvent) => {
    const b = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - b.left - cote / 2;
    const y = e.clientY - b.top - cote / 2;
    const i = Math.floor((geo.R - 2 - Math.hypot(x, y)) / geo.pas);
    const a = (Math.atan2(y, x) + Math.PI / 2 - OUVERTURE / 2 + 2 * TOUR) % TOUR;
    const part = a / (TOUR - OUVERTURE);
    if (i < 0 || i >= annees.length || part >= 1) return;
    const j = annees[i].premier + Math.floor(part * annees[i].jours);
    if (j >= debut && j <= fin) setJour(j);
  };

  const PAS: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -7, ArrowDown: 7, PageUp: -30, PageDown: 30 };
  const auClavier = (e: React.KeyboardEvent) => {
    const pas = PAS[e.key];
    if (!pas && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    if (!pas) return setJour(e.key === "Home" ? debut : fin);
    setJour((j) => Math.min(fin, Math.max(debut, (j ?? debut - pas) + pas)));
  };

  const lu = jour !== null && jour >= debut && jour <= fin ? jour : null;
  const legende =
    lu === null ? "Survole ou touche un jour sur le disque" : `${date(lu)} : ${pluriel(parJour[lu - origine] ?? 0, "écoute")}`;

  return (
    <figure className="grid gap-3 text-center">
      <canvas
        ref={toile}
        role="slider"
        tabIndex={0}
        aria-label="Disque vinyle : un anneau par année, une case par jour, plus claire quand il y a plus d’écoutes"
        aria-valuemin={debut}
        aria-valuemax={fin}
        aria-valuenow={lu ?? debut}
        aria-valuetext={legende}
        className="aspect-square w-full touch-pan-y rounded-full"
        onPointerMove={viser}
        onPointerDown={viser}
        onKeyDown={auClavier}
      />
      <figcaption className="tabular-nums">{legende}</figcaption>
    </figure>
  );
}
