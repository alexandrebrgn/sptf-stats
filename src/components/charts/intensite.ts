/** Une seule teinte, du foncé au clair. Le premier pas est réservé aux jours sans musique. */
export const PAS = ["#2A2340", "#3F3179", "#5B43BD", "#7C5CFF", "#A693FF", "#E4DDFF"] as const;

/** Échelle calée sur le 97e centile : un jour exceptionnel n'éteint pas tous les autres. */
export function creerIntensite(valeurs: readonly number[]) {
  const tries = valeurs.filter(Boolean).sort((a, b) => a - b);
  const max = tries[Math.floor(tries.length * 0.97)] ?? 1;
  return (v: number) => PAS[v ? Math.min(PAS.length - 1, 1 + Math.floor((v / max) * (PAS.length - 1))) : 0];
}
