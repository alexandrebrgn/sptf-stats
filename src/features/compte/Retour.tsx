"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { terminerConnexion } from "./session";

export function Retour() {
  const router = useRouter();
  useEffect(() => {
    void terminerConnexion(new URLSearchParams(location.search)).then((page) => router.replace(page));
  }, [router]);
  return (
    <main className="conteneur py-20" role="status">
      <h1 className="text-[clamp(28px,3.8vw,46px)]">Connexion en cours…</h1>
    </main>
  );
}
