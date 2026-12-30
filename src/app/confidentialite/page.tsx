import type { Metadata } from "next";

export const metadata: Metadata = { title: "Confidentialité" };

const SECTIONS: [string, string[]][] = [
  ["Sans compte", [
    "Tes fichiers sont lus dans ton navigateur et n’en sortent pas. Rien n’est écrit sur ton appareil : actualiser la page efface tout.",
    "Si tu choisis de te connecter pour enregistrer tes stats, elles sont mises de côté dans ton navigateur le temps de la connexion, puis effacées dès ton retour.",
  ]],
  ["Avec un compte", [
    "Sont gardés en ligne : la liste de tes écoutes (titre, date, durée, type d’appareil, pays), tes réglages, le nom et la période des fichiers importés, et l’adresse email de ton compte Google.",
    "Une copie de tes écoutes est gardée dans ton navigateur pour ouvrir le site plus vite. Elle est effacée quand tu te déconnectes.",
    "Ces données servent uniquement à afficher tes stats. Elles ne sont ni vendues, ni partagées, ni utilisées pour de la publicité. Le calcul se fait dans ton navigateur.",
  ]],
  ["Ce qui n’est jamais gardé", [
    "Ton adresse IP, présente dans les fichiers de Spotify, est ignorée dès la lecture. Tes fichiers d’origine ne sont jamais envoyés.",
    "Le site n’utilise aucun outil de mesure d’audience.",
  ]],
  ["Où, et combien de temps", [
    "Les données des comptes sont hébergées par Supabase et la connexion passe par Google. Elles sont gardées jusqu’à ce que tu les supprimes.",
  ]],
  ["Tout récupérer ou tout supprimer", [
    "La page Compte permet de télécharger tes données, de les supprimer, ou de supprimer ton compte. L’effet est immédiat.",
  ]],
];

export default function Page() {
  return (
    <main className="conteneur grid gap-10 py-10 md:py-16">
      <h1 className="text-[clamp(28px,3.8vw,46px)]">Confidentialité</h1>
      {SECTIONS.map(([titre, textes]) => (
        <section key={titre} className="grid max-w-[70ch] gap-3">
          <h2 className="text-xl">{titre}</h2>
          {textes.map((t) => (
            <p key={t} className="text-[#d5cee8]">{t}</p>
          ))}
        </section>
      ))}
    </main>
  );
}
