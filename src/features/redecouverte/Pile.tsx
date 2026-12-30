"use client";

import dynamic from "next/dynamic";
import { useCalme, usePetitEcran } from "@/features/calme";
import type { Retrouve } from "@/lib/stats/redecouverte";
import { Carte } from "./Carte";

const Stack = dynamic(() => import("@/components/ui/Stack"), { ssr: false });

/** Cartes à faire glisser. `depart` est la carte du dessus. */
export function Pile({ liste, favori, depart, changer }: { liste: Retrouve[]; favori: boolean; depart: number; changer: (i: number) => void }) {
  const calme = useCalme();
  const petit = usePetitEcran();
  const ordre = [...liste.slice(depart), ...liste.slice(0, depart)];
  return (
    // Les cartes en éventail dépassent un peu : la page, elle, ne doit pas déborder.
    <div className="-mx-4 overflow-x-clip px-4 py-6">
    <div className="mx-auto h-[400px] w-full max-w-[340px]">
      <Stack
        key={`${depart}/${liste.map((r) => r.id).join()}`}
        cards={ordre.map((r) => <Carte key={r.cle} r={r} favori={favori} />)}
        layout="fan"
        visible={petit ? 3 : 4}
        spread={0.45}
        radius={20}
        tilt={calme ? 0 : 14}
        onChange={(i) => changer((i + depart) % liste.length)}
      />
    </div>
    </div>
  );
}
