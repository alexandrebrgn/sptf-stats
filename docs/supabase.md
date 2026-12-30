# Mettre les comptes en service

Sans ces réglages, le site fonctionne en mode invité et la page Compte est absente du menu.

## 1. Projet Supabase
1. Créer un projet gratuit, de préférence dans une région de l'Union européenne.
2. Envoyer la base, depuis la racine du dépôt :
   ```bash
   npx supabase login
   npx supabase link --project-ref REF_DU_PROJET
   npx supabase db push
   ```
   Ne pas lancer `supabase config push` : la configuration du dépôt est celle du développement local.
3. Authentication > Providers : activer Google (étape 2) et **désactiver Email**.
4. Authentication > URL Configuration : mettre l'adresse du site, et autoriser `http://127.0.0.1:3000/**` ainsi que `https://ADRESSE_DU_SITE/**`.

## 2. Connexion Google
Dans Google Cloud, créer un client OAuth de type « Web application » :
- origines JavaScript : `http://127.0.0.1:3000` et l'adresse du site ;
- URI de redirection : `https://REF_DU_PROJET.supabase.co/auth/v1/callback`.

Copier l'identifiant et le secret dans la page Google de Supabase.

## 3. Clés du site
Copier `.env.example` en `.env.local`, le remplir, puis ouvrir `http://127.0.0.1:3000` (pas `localhost`).
`SUPABASE_SECRET_KEY` reste côté serveur : elle sert seulement à supprimer un compte.

## Travailler en local, sans projet en ligne
```bash
npx supabase start          # nécessite Docker
npx vitest run              # comprend le test à deux comptes
npm run test:comptes        # build puis parcours complets dans Chrome
npm run dev:comptes         # le site, relié au Supabase local
npx supabase stop
```

## Changer les limites
Taille par personne : réglage du bucket `historiques`. Nombre de comptes, dans l'éditeur SQL :
```sql
update public.reglages_site set comptes_max = 150;
```

## Choix technique à connaître
Chaque enregistrement crée un nouveau fichier `{user_id}/historique.v1.<id>.json.gz`, et `profils.fichier` désigne celui en vigueur. L'ancien n'est supprimé qu'une fois le nouveau envoyé et relu : une coupure ne peut donc pas l'abîmer.
