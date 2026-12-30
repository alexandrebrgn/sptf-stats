import { PAS } from "./intensite";

export function Legende() {
  return (
    <p className="flex items-center gap-2 text-[15px] text-muted-foreground">
      Moins
      {PAS.map((c) => <i key={c} aria-hidden="true" className="size-4 rounded-sm" style={{ background: c }} />)}
      Plus
    </p>
  );
}
