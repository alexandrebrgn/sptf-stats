import Link from "next/link";
import { styleBouton } from "@/components/Bouton";

export function SansDonnees() {
  return (
    <main className="conteneur grid justify-items-start gap-6 py-20">
      <h1 className="text-[clamp(28px,3.8vw,46px)]">Il me faut d’abord tes écoutes</h1>
      <p className="max-w-[52ch] text-[#d5cee8]">
        Rien n’est enregistré : après une actualisation, il faut redéposer tes fichiers.
      </p>
      <Link href="/import" className={styleBouton()}>Déposer mes fichiers</Link>
    </main>
  );
}
