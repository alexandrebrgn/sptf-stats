import { Bouton } from "./Bouton";

export function Pagination({ page, pages, changer }: { page: number; pages: number; changer: (p: number) => void }) {
  if (pages < 2) return null;
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center gap-4">
      <Bouton variante="discret" disabled={page <= 1} onClick={() => changer(page - 1)}>Précédent</Bouton>
      <span className="tabular-nums">Page {page} sur {pages}</span>
      <Bouton variante="discret" disabled={page >= pages} onClick={() => changer(page + 1)}>Suivant</Bouton>
    </nav>
  );
}
