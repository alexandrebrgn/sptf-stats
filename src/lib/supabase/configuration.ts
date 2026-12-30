export const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const cle = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Sans ces deux variables, le site fonctionne en mode invité uniquement. */
export const comptesConfigures = Boolean(url && cle);
