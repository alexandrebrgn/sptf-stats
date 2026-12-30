"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PAGES } from "@/lib/site";

export function Navigation() {
  const chemin = usePathname();
  return (
    <nav aria-label="Pages" className="sticky top-0 z-40 border-b bg-background">
      <div className="conteneur flex h-14 items-stretch gap-5 overflow-x-auto [scrollbar-width:none]">
        {PAGES.map((p) => (
          <Link
            key={p.href}
            href={p.href}
            aria-current={chemin === p.href ? "page" : undefined}
            className="flex shrink-0 items-center border-b-3 border-transparent px-1 pt-[3px] font-semibold text-muted-foreground aria-[current]:border-highlight aria-[current]:text-foreground"
          >
            {p.titre}
          </Link>
        ))}
      </div>
    </nav>
  );
}
