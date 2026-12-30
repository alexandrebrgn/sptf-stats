-- Comptes : un profil et un fichier d'historique par personne.
-- Chacun n'accède qu'à ses propres données. Le serveur ne lit jamais les écoutes.

-- Réglages modifiables depuis l'éditeur SQL, jamais depuis le site.
create table public.reglages_site (
  id boolean primary key default true check (id),
  comptes_max integer not null default 150 check (comptes_max >= 0)
);
insert into public.reglages_site default values;

create table public.profils (
  user_id uuid primary key references auth.users (id) on delete cascade,
  reglages jsonb not null default '{}' check (jsonb_typeof(reglages) = 'object' and pg_column_size(reglages) < 200000),
  imports jsonb not null default '{}' check (jsonb_typeof(imports) = 'object' and pg_column_size(imports) < 200000),
  -- Fichier en vigueur dans le bucket « historiques », ou null si rien n'est enregistré.
  fichier text,
  taille_octets integer not null default 0,
  version_format smallint not null default 1,
  maj_le timestamptz not null default clock_timestamp()
);

alter table public.reglages_site enable row level security;
alter table public.profils enable row level security;
revoke all on public.reglages_site, public.profils from anon, authenticated;

-- Le fichier et la date ne changent que par les fonctions plus bas.
grant select on public.profils to authenticated;
grant update (reglages) on public.profils to authenticated;

create policy "Lire son profil" on public.profils
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Modifier ses réglages" on public.profils
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Crée le profil s'il reste une place. Renvoie false quand le site est complet.
create function public.ouvrir_profil() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  moi uuid := auth.uid();
begin
  if moi is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  if exists (select 1 from public.profils where user_id = moi) then return true; end if;
  -- Une inscription à la fois, sinon deux personnes prendraient la dernière place.
  perform pg_advisory_xact_lock(hashtext('ouvrir_profil'));
  if (select count(*) from public.profils) >= (select comptes_max from public.reglages_site) then
    return false;
  end if;
  insert into public.profils (user_id) values (moi) on conflict do nothing;
  return true;
end $$;

-- Met en vigueur un fichier déjà envoyé. Renvoie null si l'historique a changé
-- depuis `attendu` : le site recharge alors et réunit, au lieu d'écraser.
create function public.publier_historique(nouveau text, attendu timestamptz, nouveaux_imports jsonb)
returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  moi uuid := auth.uid();
  taille integer;
  resultat timestamptz;
begin
  if moi is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  select (metadata ->> 'size')::integer into taille
    from storage.objects
    where bucket_id = 'historiques' and name = nouveau and (storage.foldername(name))[1] = moi::text;
  if not found then raise exception 'Fichier introuvable' using errcode = 'P0002'; end if;
  update public.profils
    set fichier = nouveau, taille_octets = coalesce(taille, 0), imports = nouveaux_imports, maj_le = clock_timestamp()
    where user_id = moi and maj_le = attendu
    returning maj_le into resultat;
  return resultat;
end $$;

-- Oublie l'historique et les réglages. Les fichiers sont ensuite supprimables.
create function public.oublier_historique() returns timestamptz
language sql security definer set search_path = '' as $$
  update public.profils
    set fichier = null, taille_octets = 0, imports = '{}', reglages = '{}', maj_le = clock_timestamp()
    where user_id = auth.uid()
    returning maj_le;
$$;

-- Fonctions d'aide des règles du bucket. Hors du schéma public : non appelables par l'API.
create schema if not exists prive;
revoke all on schema prive from public;
grant usage on schema prive to authenticated;

-- Un fichier en vigueur, plus un en cours d'envoi : jamais davantage.
create function prive.peut_envoyer() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profils where user_id = auth.uid())
    and (select count(*) from storage.objects
         where bucket_id = 'historiques' and (storage.foldername(name))[1] = auth.uid()::text) < 2;
$$;

create function prive.en_vigueur(chemin text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profils where user_id = auth.uid() and fichier = chemin);
$$;

revoke execute on all functions in schema prive from public, anon;
revoke execute on function public.ouvrir_profil(), public.oublier_historique(),
  public.publier_historique(text, timestamptz, jsonb) from public, anon;
grant execute on all functions in schema prive to authenticated;
grant execute on function public.ouvrir_profil(), public.oublier_historique(),
  public.publier_historique(text, timestamptz, jsonb) to authenticated;

-- 5 Mo par fichier, imposés par le stockage lui-même.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('historiques', 'historiques', false, 5242880, array['application/gzip']);

create policy "Lire son historique" on storage.objects
  for select to authenticated
  using (bucket_id = 'historiques' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Envoyer son historique" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'historiques'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select prive.peut_envoyer())
  );
-- Pas de règle de modification : un fichier envoyé ne change plus.
-- Celui en vigueur ne peut pas être supprimé, même par un autre onglet.
create policy "Supprimer ses anciens fichiers" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'historiques'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not prive.en_vigueur(name)
  );
