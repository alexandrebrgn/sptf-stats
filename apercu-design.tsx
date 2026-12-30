import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import SoftAurora from './rb/Backgrounds/SoftAurora/SoftAurora';
import BlurText from './rb/TextAnimations/BlurText/BlurText';
import CountUp from './rb/TextAnimations/CountUp/CountUp';
import ScrollVelocity from './rb/TextAnimations/ScrollVelocity/ScrollVelocity';
import TiltedCard, { TiltedCardLayer } from './rb/Components/TiltedCard/TiltedCard';
import Stack from './rb/Components/Stack/Stack';
import Folder from './rb/Components/Folder/Folder';
import OptionWheel from './rb/Components/OptionWheel/OptionWheel';
import ActivityRibbon from './rb/Micro/ActivityRibbon/ActivityRibbon';
import SpringCheck from './rb/Micro/SpringCheck/SpringCheck';
import D from './data.json';

const nf = new Intl.NumberFormat('fr-FR');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const E0 = Date.UTC(2021, 11, 1), DAY = 864e5, dOf = (d: number) => new Date(E0 + d * DAY);
const date = (d: number, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) => dOf(d).toLocaleDateString('fr-FR', { timeZone: 'UTC', ...o });
const RAMP = ['#2A2340', '#3F3179', '#5B43BD', '#7C5CFF', '#A693FF', '#E4DDFF'];
const YRS = D.yrs.map(y => y.y);

function Disc() {
  const ref = useRef<HTMLCanvasElement>(null), [tip, setTip] = useState('Survole un jour sur le disque');
  const geo = useRef({ w: 0, R: 0, gp: 0 });
  useEffect(() => {
    const c = ref.current!, sorted = D.days.filter(Boolean).sort((a, b) => a - b), max = sorted[Math.floor(sorted.length * .97)];
    const paint = () => {
      const w = c.clientWidth, dp = devicePixelRatio || 1; if (!w) return;
      c.width = c.height = w * dp; const g = c.getContext('2d')!; g.scale(dp, dp); g.translate(w / 2, w / 2);
      const R = w / 2 - 4, gp = R * .7 / YRS.length; geo.current = { w, R, gp };
      g.fillStyle = '#0D0A15'; g.beginPath(); g.arc(0, 0, R + 3, 0, 7); g.fill();
      YRS.forEach((y, i) => {
        const a0 = (Date.UTC(y, 0, 1) - E0) / DAY, N = (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / DAY;
        for (let k = 0; k < N; k++) {
          const v = D.days[a0 + k], a = k / N * 2 * Math.PI - Math.PI / 2, r = R - i * gp - gp * .5 - 2;
          g.strokeStyle = v == null ? '#171322' : v ? RAMP[Math.min(5, 1 + Math.floor(5 * Math.sqrt(v / max) * .999))] : RAMP[0];
          g.lineWidth = gp * .8; g.beginPath(); g.arc(0, 0, r, a, a + 2 * Math.PI / N * .86); g.stroke();
        }
        g.font = '700 13px Figtree,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        const r = R - i * gp - gp * .5 - 2; g.fillStyle = '#0D0A15'; g.beginPath(); g.roundRect(-20, -r - 9, 40, 18, 9); g.fill(); g.fillStyle = '#F4F1FF'; g.fillText(String(y), 0, -r + 1);
      });
      const L = R * .25; g.fillStyle = '#FFB347'; g.beginPath(); g.arc(0, 0, L, 0, 7); g.fill(); g.fillStyle = '#15121F'; g.beginPath(); g.arc(0, 0, L * .1, 0, 7); g.fill();
      g.font = `700 ${L * .3}px Unbounded,sans-serif`; g.fillText('5 ans', 0, -L * .45);
      g.font = `600 ${Math.max(12, L * .18)}px Figtree,sans-serif`; g.fillText('de musique', 0, L * .45);
    };
    const ro = new ResizeObserver(paint); ro.observe(c); document.fonts.ready.then(paint); return () => ro.disconnect();
  }, []);
  const move = (e: React.PointerEvent) => {
    const b = ref.current!.getBoundingClientRect(), { w, R, gp } = geo.current, x = e.clientX - b.left - w / 2, y = e.clientY - b.top - w / 2;
    const i = Math.floor((R - 2 - Math.hypot(x, y)) / gp); if (i < 0 || i >= YRS.length) return;
    const a = (Math.atan2(y, x) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI) / (2 * Math.PI), s = (Date.UTC(YRS[i], 0, 1) - E0) / DAY, N = (Date.UTC(YRS[i] + 1, 0, 1) - Date.UTC(YRS[i], 0, 1)) / DAY, d = s + Math.floor(a * N);
    if (D.days[d] != null) setTip(`${date(d)} : ${D.days[d]} écoute${D.days[d] > 1 ? 's' : ''}`);
  };
  return <figure className="disc"><canvas ref={ref} onPointerMove={move} onPointerDown={move} role="img" aria-label="Disque vinyle : un anneau par année, une case par jour, plus claire quand il y a plus d'écoutes" /><figcaption>{tip}</figcaption></figure>;
}

const CARDS = [['#7C5CFF', '#fff'], ['#FFB347', '#15121F'], ['#2B6CB8', '#fff'], ['#B93A78', '#fff'], ['#F4F1FF', '#15121F']];
const Year = ({ y, i }: { y: typeof D.yrs[0]; i: number }) => <TiltedCard containerHeight="330px" containerWidth="100%" imageWidth="100%" imageHeight="320px" rotateAmplitude={calm ? 0 : 13} scaleOnHover={1.04} showTooltip={false} glare={.35} radius={20} intro={!calm} introDelay={i * .08} altText={String(y.y)}>
  <div className="year" style={{ background: CARDS[i][0], color: CARDS[i][1] }}>
    <svg viewBox="0 0 200 200" aria-hidden="true">{[96, 82, 68, 54, 40].map(r => <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="currentColor" strokeWidth="5" opacity=".22" />)}<circle cx="100" cy="100" r="22" fill="currentColor" opacity=".3" /></svg>
    <TiltedCardLayer depth={26} className="yt"><b>{y.y}</b></TiltedCardLayer>
    <TiltedCardLayer depth={14} className="yb"><p><strong>{y.t}</strong><br />{y.ta}, {y.tn} écoutes</p><p>Artiste n° 1 : {y.a}</p></TiltedCardLayer>
  </div>
</TiltedCard>;

const TONES = ['#2D2154', '#4A2C12', '#123A5C', '#54203B', '#1E4029'];
const Red = ({ r, i }: { r: typeof D.red[0]; i: number }) => {
  const m = Math.max(...r.w);
  return <article className="red" style={{ background: TONES[i % 5] }}>
    <div><h3>{r.t}</h3><p>{r.a}</p></div>
    <div className="bars" role="img" aria-label="Écoutes par semaine, avant et après le pic">{r.w.map((v, k) => <i key={k} style={{ height: `${v ? Math.max(8, v / m * 100) : 2}%`, background: v ? '#FFB347' : '#ffffff40' }} />)}</div>
    <p className="why">{r.pic} écoutes en un mois, autour de {date(r.ps, { month: 'long', year: 'numeric' })}. Puis {r.n - r.pic ? `seulement ${r.n - r.pic} en tout depuis` : 'plus rien'}.</p>
    <a href={`https://open.spotify.com/track/${r.u}`} target="_blank" rel="noopener" onPointerDown={e => e.stopPropagation()}>Réécouter sur Spotify</a>
  </article>;
};
const redCards = D.red.map((r, i) => <Red key={r.u} r={r} i={i} />);

const Num = ({ to, l, s = '' }: { to: number; l: string; s?: string }) => <div><b><CountUp to={to} separator={'\u202f'} suffix={s} duration={calm ? 0.01 : 1.6} /></b><span>{l}</span></div>;
const Used = ({ children }: { children: string }) => <p className="used">React Bits : {children}</p>;

const MO = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const mois = (k: string) => `${MO[+k.slice(5) - 1]} ${k.slice(0, 4)}`;
const MOIS = D.mois as [string, number, number][], best = MOIS.reduce((m, x, i) => x[2] > MOIS[m][2] ? i : m, 0);
const SERIE = MOIS.map(x => ({ label: mois(x[0]), value: x[2] }));
const fr = (v: number) => nf.format(v);
function Ribbon() {
  return <section className="w"><h2>{mois(MOIS[best][0]).replace(/^./, c => c.toUpperCase())}, ton mois record</h2>
    <p className="lead">Tes écoutes sur Android et Windows, mois par mois. Fais glisser le curseur sur la courbe.</p>
    <ActivityRibbon data={SERIE} label="Musiques écoutées par mois" unit="écoutes" defaultIndex={best} formatValue={fr} color="#A693FF" height={innerWidth < 760 ? 170 : 250} showDelta={false} className="rib" />
    <Used>Activity Ribbon</Used></section>;
}

const G = D.g as { g: string; n: number; nt: number; na: number; a: string[]; m: [string, number]; t: [string, string, number, string][] }[], NAMES = G.map(g => g.g);
function Genres() {
  const [i, setI] = useState(0), [all, setAll] = useState(false), g = G[i], small = innerWidth < 760, rest = g.g === 'À classer', list = g.t.slice(0, all ? 100 : 25);
  return <main className="w gen">
    <div className="wheel"><OptionWheel items={NAMES} defaultSelected={0} onChange={k => { setI(k); setAll(false); }} side="right" loop fontSize={small ? 1.35 : 1.85} spacing={small ? 1.55 : 1.7} tilt={small ? 5 : 6} curve={.9} blur={calm ? 0 : .7} fade={.17} minOpacity={0} inset={small ? 44 : 110} smoothing={calm ? 1 : 170} textColor="#B5AECB" activeColor="#FFB347" /><Used>Option Wheel : molette, glisser ou flèches du clavier</Used></div>
    <div className="gl" key={g.g}>
      <h1>{g.g}</h1>
      <p className="lead">{rest ? 'Les artistes dont je n’ai pas pu déterminer le style avec assez de certitude.' : `Surtout ${g.a.join(', ')}. Ton pic : ${mois(g.m[0])}, avec ${fr(g.m[1])} écoutes.`}</p>
      <div className="nums three"><div><b>{fr(g.n)}</b><span>écoutes</span></div><div><b>{(g.n / D.n * 100).toFixed(1).replace('.', ',')} %</b><span>du total</span></div><div><b>{fr(g.nt)}</b><span>titres</span></div></div>
      <ol>{list.map((t, k) => <li key={t[3]}><span className="rk">{k + 1}</span><a href={`https://open.spotify.com/track/${t[3]}`} target="_blank" rel="noopener"><strong>{t[0]}</strong><span>{t[1]}</span></a><span className="n"><i style={{ width: `${t[2] / g.t[0][2] * 100}%` }} /></span><b>{fr(t[2])}</b></li>)}</ol>
      {!all && g.t.length > 25 && <button type="button" onClick={() => setAll(true)}>Afficher les {Math.min(100, g.t.length)} premiers</button>}
      <p className="used">Spotify ne fournit pas les styles. Ils ont été attribués artiste par artiste, donc de façon approximative, et couvrent {D.cov} % des écoutes sur Android et Windows.</p>
    </div>
  </main>;
}

const PLAT = D.plat as [string, number, number, string, string][];
const HINT: Record<string, string> = { Android: 'Téléphones et tablettes', Cast: 'Enceintes et télés connectées, parfois utilisées par d’autres personnes', Windows: 'Ordinateur', Linux: 'Ordinateur', Inconnu: 'Spotify n’a pas indiqué l’appareil' };
function Platforms() {
  const [on, setOn] = useState(() => PLAT.map(() => true)), sum = (k: 1 | 2) => PLAT.reduce((a, p, i) => a + (on[i] ? p[k] : 0), 0), tot = PLAT.reduce((a, p) => a + p[1], 0), n = sum(1);
  return <main className="w plat">
    <div className="pt"><h1>Quelles écoutes veux-tu garder ?</h1><p className="lead">Tes fichiers sont analysés. Décoche les plateformes à exclure avant de découvrir tes stats. Tu pourras changer d’avis à tout moment.</p>
      <div className="tot" aria-live="polite"><b>{fr(n)}</b><span>écoutes gardées sur {fr(tot)}, soit {fr(sum(2))} h de musique</span></div>
      <button type="button" className="go" disabled={!n} onClick={() => { location.hash = 'accueil'; }}>{n ? 'Découvrir mes stats' : 'Garde au moins une plateforme'}</button>
      <p className="used">Dans cet aperçu, ce choix ne modifie pas encore les autres pages : elles gardent Android et Windows.</p></div>
    <ul>{PLAT.map((p, i) => <li key={p[0]} data-off={on[i] ? undefined : ''}><SpringCheck checked={on[i]} onChange={v => setOn(o => o.map((x, k) => k === i ? v : x))} strike="none" doneOpacity={1} color="#F4F1FF" fillColor="#7C5CFF" checkColor="#ffffff" boxSize={30} fontSize={21} label={p[0]} ariaLabel={`${p[0]}, ${fr(p[1])} écoutes`} /><b>{fr(p[1])}</b><p>{HINT[p[0]]}. {p[3] === p[4] ? `En ${mois(p[3])}` : `De ${mois(p[3])} à ${mois(p[4])}`}.</p><span className="n"><i style={{ width: `${Math.max(.6, p[1] / tot * 100)}%` }} /></span></li>)}<li className="fin"><Used>Spring Check</Used></li></ul>
  </main>;
}

function App() {
  const read = () => ['genres', 'plateformes'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'accueil', [page, setPage] = useState(read);
  useEffect(() => { const f = () => { setPage(read()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return <><nav className="nav" aria-label="Pages"><div className="w">{[['plateformes', 'Plateformes'], ['accueil', 'Accueil'], ['genres', 'Genres']].map(([k, t]) => <a key={k} href={`#${k}`} aria-current={page === k ? 'page' : undefined}>{t}</a>)}</div></nav>{page === 'genres' ? <Genres /> : page === 'plateformes' ? <Platforms /> : <Home />}</>;
}

function Home() {
  const [top, setTop] = useState(0);
  return <>
    <header className="hero">
      <div className="bg" aria-hidden="true">{!calm && <SoftAurora color1="#7C5CFF" color2="#FFB347" speed={.35} brightness={.75} bandHeight={.5} spectrum={0} enableMouseInteraction={false} />}</div>
      <div className="w grid">
        <div>
          <h1>{calm ? 'Cinq ans d’écoute, BENEE en tête' : <BlurText text="Cinq ans d’écoute, BENEE en tête" animateBy="words" delay={90} />}</h1>
          <p className="lead">Chaque anneau est une année, chaque case un jour. Plus elle est claire, plus tu as écouté de musique.</p>
          <div className="nums"><Num to={D.n} l="écoutes" /><Num to={D.h} s=" h" l="de musique" /><Num to={D.titres} l="titres différents" /><Num to={D.jours} l="jours avec musique" /></div>
          <Used>Soft Aurora, Blur Text, Count Up</Used>
        </div>
        <Disc />
      </div>
    </header>
    <section className="mq" aria-label="Tes artistes les plus écoutés"><ScrollVelocity texts={[D.art.slice(0, 14).join('   ·   ') + '   ·   ', D.art.slice(14).join('   ·   ') + '   ·   ']} velocity={calm ? 0 : 28} numCopies={4} pauseOnHover outlineAlternate className="mqt" /><div className="w"><Used>Scroll Velocity, il accélère quand tu fais défiler la page</Used></div></section>
    <Ribbon />
    <section className="w yr"><h2>Ton titre n° 1, année par année</h2><div className="years">{D.yrs.map((y, i) => <Year key={y.y} y={y} i={i} />)}</div><Used>Tilted Card, à survoler ou à incliner sur téléphone</Used></section>
    <section className="band"><div className="w grid">
      <div><h2>Tu les écoutais en boucle, puis plus rien</h2><p className="lead">Voici les {D.red.length} premiers des 31 titres retrouvés. Fais glisser la carte pour voir la suivante. Les barres montrent tes écoutes, semaine par semaine.</p><p className="lead" aria-live="polite">Carte {top + 1} sur {D.red.length} : <strong>{D.red[top].t}</strong></p><Used>Stack</Used></div>
      <div className="stackbox"><Stack cards={redCards} layout="fan" visible={4} spread={.55} radius={22} tilt={24} onChange={setTop} /></div>
    </div></section>
    <section className="w grid imp"><div className="fold"><Folder label="Mon historique" color="#7C5CFF" paperColor="#F4F1FF" size={innerWidth < 760 ? .8 : 1.15} theme="dark" items={['2024.json', '2025.json', '2026.json'].map(t => ({ title: t }))} defaultOpen /></div>
      <div><h2>Dépose ton dossier Spotify</h2><p className="lead">Voici à quoi pourrait ressembler l’écran d’import. Clique sur le dossier pour le fermer et l’ouvrir.</p><p className="lead">Dans cet aperçu, l’import ne fonctionne pas encore.</p><Used>Folder</Used></div></section>
    <footer className="w">Aperçu de design avec tes données, écoutes sur Android et Windows. Composants React Bits de David Haz, licence MIT + Commons Clause.</footer>
  </>;
}
createRoot(document.getElementById('root')!).render(<App />);

/* ---------- CSS de l'aperçu ----------
*{box-sizing:border-box;min-width:0}html{background:#15121F}
body{margin:0;background:#15121F;color:#F4F1FF;color-scheme:dark;font:17px/1.55 Figtree,system-ui,sans-serif;overflow-x:clip}
h1,h2,h3{font-family:Unbounded,Figtree,system-ui,sans-serif;line-height:1.12;margin:0;text-wrap:balance}
h1{font-size:clamp(31px,4.8vw,56px)}h2{font-size:clamp(23px,3vw,36px)}p{margin:0}
.w{max-width:1240px;margin:auto;padding-inline:max(16px,4vw);width:100%}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(28px,5vw,72px);align-items:center}.grid>div{display:grid;gap:20px}
.lead{color:#D5CEE8;max-width:52ch}.used{font-size:14px;color:#B5AECB}
.hero{position:relative;padding-block:clamp(32px,5vw,70px);overflow:hidden}.bg{position:absolute;inset:0;opacity:.6}.hero .w{position:relative}
.nums{display:grid;grid-template-columns:1fr 1fr;gap:18px 26px}.nums b{display:block;font:700 clamp(24px,3vw,38px)/1.15 Unbounded,sans-serif;white-space:nowrap}.nums span{color:#D5CEE8}.nums b span{color:inherit}
.disc{margin:0;display:grid;gap:12px;text-align:center}.disc canvas{width:100%;aspect-ratio:1;touch-action:pan-y}
.mq{padding-block:26px;border-block:1px solid #3A3350;overflow:hidden;display:grid;gap:16px}.mqt{font:700 clamp(24px,3.4vw,42px)/1.35 Unbounded,sans-serif;white-space:pre}
section.w{padding-block:clamp(48px,7vw,96px)}section.w:not(.grid){display:grid;gap:24px}
.years{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:18px}
.year .yt,.year .yb{position:absolute;inset:0;padding:22px;display:flex;flex-direction:column}.year .yb{justify-content:flex-end}.year{position:absolute;inset:0;font-size:15px;overflow:hidden}.year b{font:700 34px/1 Unbounded,sans-serif}.year p+p{margin-top:8px}.year strong{font-size:18px;line-height:1.25;overflow-wrap:anywhere}.year svg{position:absolute;width:230px;right:-90px;top:-30px}
.band{background:#211C31;padding-block:clamp(56px,8vw,110px);overflow:hidden}
.stackbox{height:430px;width:min(330px,78%);margin:20px auto}
.red{height:100%;padding:26px;display:grid;grid-template-rows:auto 1fr auto auto;gap:18px;color:#F4F1FF}.red h3{font-size:22px;overflow-wrap:anywhere}.red a{display:grid;place-items:center;min-height:46px;border-radius:12px;background:#F4F1FF;color:#15121F;font-weight:700;text-decoration:none}
.bars{display:flex;align-items:flex-end;gap:3px;min-height:90px}.bars i{flex:1;border-radius:3px 3px 0 0}
.fold{place-items:center;min-height:380px}footer{color:#B5AECB;font-size:14px;padding-block:24px 48px}
:focus-visible{outline:3px solid #FFB347;outline-offset:3px}
@media(max-width:760px){.grid{grid-template-columns:minmax(0,1fr)}.years{grid-template-columns:1fr 1fr;gap:12px}.year .yt,.year .yb{padding:16px}.years>:last-child:nth-child(odd){grid-column:1/-1}.year strong{font-size:16px}.fold{min-height:300px}}
.nav{position:sticky;top:0;z-index:9;background:#15121F;border-bottom:1px solid #3A3350}.nav a{display:inline-block;padding:14px 4px 11px;margin-right:24px;color:#B5AECB;font-weight:600;text-decoration:none;border-bottom:3px solid transparent}.nav a[aria-current]{color:#F4F1FF;border-color:#FFB347}
button{font:600 15px Figtree,sans-serif;color:#F4F1FF;background:#211C31;border:1px solid #3A3350;border-radius:12px;min-height:46px;padding:0 18px;cursor:pointer}.seg{display:flex;flex-wrap:wrap;gap:8px}.seg button[aria-pressed=true]{background:#7C5CFF;border-color:#7C5CFF;color:#fff}
.activity-ribbon.rib{width:100%!important;--ac-base:#211C31;--ac-muted:#B5AECB;font-size:15px;padding:26px}.rib .activity-ribbon__number{font:700 clamp(34px,5vw,54px)/1.15 Unbounded,sans-serif;letter-spacing:-.02em}.rib .activity-ribbon__label,.rib .activity-ribbon__unit{font-size:16px}.rib .activity-ribbon__chart{font-size:13px}.rib .activity-ribbon__scale{display:none}
.yr{padding-top:0!important}
.gen{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:clamp(24px,4vw,64px);padding-block:clamp(28px,4vw,56px) 72px;align-items:start}.gl{display:grid;gap:22px;grid-column:1;grid-row:1}.wheel{grid-column:2;grid-row:1;position:sticky;top:76px;display:grid;gap:10px;text-align:right}.wheel .option-wheel{height:min(620px,calc(100vh - 150px));-webkit-mask-image:linear-gradient(transparent,#000 18%,#000 82%,transparent);mask-image:linear-gradient(transparent,#000 18%,#000 82%,transparent)}.option-wheel__item{font-family:Unbounded,sans-serif}.option-wheel__item--selected{font-weight:700}
.three{grid-template-columns:repeat(3,auto);justify-content:start;gap:18px 36px}.gl h1{font-size:clamp(28px,4vw,46px)}
ol{list-style:none;margin:0;padding:0}li{display:grid;grid-template-columns:30px minmax(0,1fr) minmax(0,.45fr) 40px;gap:14px;align-items:center;padding:9px 0;border-bottom:1px solid #2F2943}li a{color:inherit;text-decoration:none;display:grid;line-height:1.35;overflow-wrap:anywhere}li a:hover strong{text-decoration:underline}li a span,.rk{color:#B5AECB;font-size:15px}li b{text-align:right;font-variant-numeric:tabular-nums}.n i{display:block;height:9px;border-radius:0 4px 4px 0;background:#7C5CFF}
@media(max-width:760px){.gen{grid-template-columns:minmax(0,1fr);padding-top:0}.gl,.wheel{grid-column:1;grid-row:auto}.wheel{position:relative;top:0}.wheel .option-wheel{height:290px}.three{gap:14px 22px}.three b{font-size:21px}li{grid-template-columns:26px minmax(0,1fr) 34px;gap:10px}.n{display:none}.activity-ribbon.rib{padding:20px}}
.plat{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(28px,5vw,80px);padding-block:clamp(32px,5vw,72px);align-items:start}.pt{display:grid;gap:24px}.plat h1{font-size:clamp(28px,3.8vw,46px)}.tot b{display:block;font:700 clamp(38px,5.4vw,66px)/1.1 Unbounded,sans-serif;color:#FFB347;font-variant-numeric:tabular-nums}.go{justify-self:start;min-height:54px;font-size:17px;background:#7C5CFF;border-color:#7C5CFF;color:#fff;padding-inline:26px}.go:disabled{background:#211C31;border-color:#3A3350;color:#B5AECB;cursor:not-allowed}
.plat ul{list-style:none;margin:0;padding:0}.plat li{grid-template-columns:minmax(0,1fr) auto;gap:4px 14px;padding:18px 0}.plat li p{grid-column:1/-1;padding-left:42px;color:#B5AECB;font-size:15px}.plat li .n{display:block;grid-column:1/-1;margin:8px 0 0 42px}.plat li b{font-size:20px}.plat li[data-off] b,.plat li[data-off] .n{opacity:.35}.plat .fin{border:0;display:block}.plat .fin p{padding:0}.spring-check__box *{box-sizing:border-box}
@media(max-width:760px){.plat{grid-template-columns:minmax(0,1fr)}.plat .pt{display:contents}.plat ul{order:1}.plat .tot{order:2}.plat .go{order:3;justify-self:stretch}.plat .pt .used{order:4}.nav a{margin-right:16px}}
*/
