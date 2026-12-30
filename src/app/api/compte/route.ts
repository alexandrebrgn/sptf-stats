import { createClient } from "@supabase/supabase-js";

const SEAU = "historiques";
const refuser = (status: number) => Response.json({ ok: false }, { status });

/** Seul endroit du site qui utilise la clé secrète : supprimer son propre compte. */
export async function DELETE(requete: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secrete = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secrete) return refuser(503);
  const jeton = /^Bearer (.+)$/.exec(requete.headers.get("authorization") ?? "")?.[1];
  if (!jeton) return refuser(401);

  const admin = createClient(url, secrete, { auth: { persistSession: false, autoRefreshToken: false } });
  // L'identité vient du jeton vérifié par Supabase, jamais du contenu de la requête.
  const { data, error } = await admin.auth.getUser(jeton);
  if (error || !data.user) return refuser(401);
  const id = data.user.id;

  const seau = admin.storage.from(SEAU);
  const { data: fichiers, error: liste } = await seau.list(id);
  if (liste) return refuser(502);
  if (fichiers.length && (await seau.remove(fichiers.map((f) => `${id}/${f.name}`))).error) return refuser(502);
  // Le profil disparaît avec le compte (on delete cascade).
  if ((await admin.auth.admin.deleteUser(id)).error) return refuser(502);
  return Response.json({ ok: true });
}
