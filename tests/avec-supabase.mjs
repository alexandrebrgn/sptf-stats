/** Lance une commande avec les clés du Supabase local. Exemple : node tests/avec-supabase.mjs npm run build */
import { execFileSync, spawnSync } from "node:child_process";

const s = JSON.parse(execFileSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
const [commande, ...args] = process.argv.slice(2);
const { status } = spawnSync(commande, args, {
  stdio: "inherit",
  env: {
    ...process.env,
    COMPTES: "1",
    NEXT_PUBLIC_SUPABASE_URL: s.API_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: s.PUBLISHABLE_KEY ?? s.ANON_KEY,
    SUPABASE_SECRET_KEY: s.SECRET_KEY ?? s.SERVICE_ROLE_KEY,
  },
});
process.exit(status ?? 1);
