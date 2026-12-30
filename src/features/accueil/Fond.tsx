"use client";

import dynamic from "next/dynamic";
import { useCalme } from "@/features/calme";

const SoftAurora = dynamic(() => import("@/components/ui/SoftAurora"), { ssr: false });

export function Fond() {
  const calme = useCalme();
  return (
    <div aria-hidden="true" className="absolute inset-0 opacity-60">
      {!calme && (
        <SoftAurora color1="#7C5CFF" color2="#FFB347" speed={0.35} brightness={0.75} bandHeight={0.5} spectrum={0} enableMouseInteraction={false} />
      )}
    </div>
  );
}
