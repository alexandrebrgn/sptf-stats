# Stats d'écoute : contexte du projet

Site qui transforme l'historique Spotify de n'importe qui en statistiques. La personne dépose les fichiers JSON fournis par Spotify, attend le calcul, puis explore son propre rendu. Je suis le premier utilisateur, mais **rien ne doit être écrit en dur pour moi** : ni mes artistes, ni mes années, ni mes appareils. Interface et réponses en français.

Le nom du site reste à choisir. Éviter « Spotify » dans le nom.

Une première version existe déjà en JavaScript simple : https://claude.ai/artifact/XNrZis34pScaPbb9zZibRy. On garde ses idées et ses règles de calcul, on refait l'interface en React et on revoit le design.

## 1. Décisions prises

| Sujet | Choix | Raison |
|---|---|---|
| Framework | Next.js, App Router, TypeScript strict | Compatible avec shadcn/ui, Magic UI et React Bits, facile à mettre sur Vercel |
| Style | Tailwind CSS v4 et shadcn/ui | Prérequis des deux bibliothèques |
| Animations | Magic UI et React Bits, versions gratuites | Ne jamais installer React Bits Pro (payant) |
| Graphiques | Composants `chart` de shadcn (Recharts), canvas pour le disque | |
| Calculs | Toujours dans le navigateur, dans un Web Worker, pour les deux modes | Rapide, gratuit, et le serveur ne lit jamais les écoutes |
| Stockage | Aucun en mode invité ; Supabase gratuit en mode compte | Section 2 |
| État | Zustand pour les filtres, période dans l'URL | Liens partageables et retour arrière fonctionnel |
| Tests | Vitest pour les calculs, Playwright pour les parcours | |

Prends les dernières versions stables au moment de l'installation et vérifie la documentation officielle avant d'utiliser une API : ces outils changent vite.

### Installation

```bash
# la racine du projet est le dossier qui contient ce CLAUDE.md
npx create-next-app@latest /tmp/stats-ecoute --typescript --tailwind --eslint --app --src-dir --use-npm --skip-install --disable-git
# copier ensuite son contenu ici SANS remplacer ce CLAUDE.md, puis :
git init   # si le dossier n'est pas déjà un dépôt
npm install
npx shadcn@latest init
npx shadcn@latest add button card dialog select tabs input table chart tooltip sonner progress command
npm i idb zustand fflate @supabase/supabase-js @supabase/ssr
npm i -D vitest @playwright/test

# exemples pour les deux bibliothèques
npx shadcn@latest add @magicui/number-ticker
npx shadcn@latest add @react-bits/TiltedCard-TS-TW
# si le nom court n'est pas reconnu pour React Bits
npx shadcn@latest add https://reactbits.dev/r/TiltedCard-TS-TW
```

Pour React Bits, prends toujours la variante `TS-TW`. Serveurs MCP utiles, facultatifs :

```bash
npx shadcn@latest mcp init --client claude
npx @magicuidesign/cli@latest install claude
```

Beaucoup de ces composants utilisent le navigateur : ajoute `"use client"`, et charge ceux qui utilisent WebGL avec `dynamic(..., { ssr: false })` depuis un composant client.

## 2. Deux modes d'utilisation

L'écran d'accueil propose les deux, avec le mode invité en premier.

| | Sans compte (invité) | Avec compte |
|---|---|---|
| 1 | Déposer les fichiers | Se connecter |
| 2 | Attendre le calcul | Déposer les fichiers |
| 3 | Voir ses stats | Attendre le calcul |
| 4 | Actualiser la page : tout recommencer | Voir ses stats |
| 5 | | Actualiser la page : tout est encore là |

### Mode invité
- Données gardées **en mémoire seulement** : ni serveur, ni IndexedDB, ni localStorage.
- Prévenir avant de quitter ou d'actualiser la page (`beforeunload`), et afficher discrètement « Rien n'est enregistré ».
- Doit fonctionner même si Supabase est en panne, en pause ou non configuré.
- Bouton « Enregistrer mes stats » pour passer au mode compte **sans redéposer les fichiers**. La connexion recharge la page : garder alors l'historique dans IndexedDB le temps de la redirection, en le disant, puis l'effacer dès le retour, même si la connexion échoue ou est annulée.

### Mode compte
- Connexion avec Google, via Supabase Auth. Pas de lien par email au départ : l'envoi d'emails par défaut de Supabase ne sert que les membres du projet, il faudrait configurer un SMTP.
- Ne pas utiliser Spotify pour se connecter au site : une application personnelle est limitée à son propriétaire et cinq personnes. Spotify sert seulement au bouton de playlist (section 5 bis).
- Afficher les stats dès la fin du calcul et enregistrer en arrière-plan. Un échec d'enregistrement ne bloque rien : le signaler et proposer de réessayer.
- Copie locale dans IndexedDB, pour qu'actualiser ne retélécharge rien. Comparer seulement la date de mise à jour. Effacer cette copie à la déconnexion.
- Un nouvel import **complète** l'historique enregistré.
- « Supprimer mes données » et « Supprimer mon compte », avec effet immédiat, plus « Télécharger mes données ».

### Ce qu'on enregistre
Jamais les JSON d'origine. Un seul fichier compressé par personne, dans Supabase Storage :

```ts
type HistoriqueV1 = {
  v: 1;
  t: number[];    // secondes UTC, écart avec l'écoute précédente
  i: number[];    // position dans `titres`
  ms: number[];
  p: number[];    // position dans `plateformes`
  c: number[];    // position dans `pays`
  titres: [idSpotify: string, titre: string, artiste: string, album: string][];
  plateformes: string[];
  pays: string[];
};
```

- Compression gzip avec `CompressionStream`, sans bibliothèque.
- Garder aussi les écoutes de moins de 30 s : la page Redécouverte s'en sert.
- On enregistre les écoutes, pas les résultats : si une règle de calcul change, tout se recalcule.
- **Mesuré sur mon export :** 58,7 Mo d'origine, 0,86 Mo compressé, pour 5 ans et 74 953 lignes.

### Tenir dans l'offre gratuite de Supabase
Limites relevées le 29 décembre 2026, à revérifier : 1 Go de fichiers, 500 Mo de base, 5 Go de trafic sortant par mois, 50 000 utilisateurs actifs par mois.

| Règle | Valeur |
|---|---|
| Taille maximale par personne | 5 Mo, imposée par le bucket |
| Nombre maximal de comptes | 150, imposé côté serveur |
| Pire cas | 750 Mo sur 1 Go |
| Cas courant, à 0,86 Mo | environ 130 Mo |

- Au-delà de 150 comptes, l'inscription se ferme et le mode invité reste proposé. Ces deux valeurs sont des réglages, pas des constantes dispersées.
- Un projet gratuit est mis en pause après une semaine sans activité. Le site doit alors dire « Les comptes sont momentanément indisponibles » et laisser le mode invité fonctionner.

### Base et sécurité
- Bucket privé `historiques`, un fichier par personne : `{user_id}/historique.v1.<id>.json.gz`, désigné par `profils.fichier` (détail dans `docs/supabase.md`).
- Table `profils` : `user_id`, `reglages` (jsonb : appareils, fuseau, genres corrigés, choix de Redécouverte), `imports` (jsonb : liste des fichiers déjà importés, trous confirmés), `taille_octets`, `version_format`, `maj_le`.
- RLS activé partout : chacun lit, écrit et supprime **uniquement** ses lignes et son dossier.
- Écrire un test avec deux comptes qui prouve que A ne peut ni lire, ni modifier, ni supprimer les données de B.
- La clé `service_role` reste côté serveur, jamais dans le navigateur ni dans Git. Elle sert seulement à la suppression de compte.
- Migrations SQL versionnées dans `supabase/migrations`.
- Traiter tous les textes importés comme non fiables : pas de `dangerouslySetInnerHTML`.

## 2 bis. Import des fichiers

- Expliquer en trois étapes comment demander son « historique de streaming étendu » à Spotify, et que l'attente peut durer plusieurs jours. Si la personne dépose l'export court (`StreamingHistory_music_*.json`), le reconnaître et lui dire lequel demander.
- Bouton « Voir un exemple », avec des données **inventées**, pour découvrir le site sans fichiers.
- Accepter plusieurs fichiers à la fois, un dossier entier, ou le `.zip` de Spotify (décompression avec `fflate`).
- Le nombre et le nom des fichiers varient d'une personne à l'autre (`2024`, `2024_1`, `2024_2`…). **Tout se décide sur le contenu et les dates. Le nom n'est qu'un indice.**
- Ignorer les fichiers `Streaming_History_Video_*`, qui dans mon export ne contiennent que des aperçus de quelques secondes, et les PDF.
- Écran d'attente avec une vraie progression : lecture, nettoyage, calcul. Mon export contient 75 624 lignes ; viser aussi 300 000 lignes sans figer la page.
- Réimporter les mêmes fichiers ne doit rien changer.
- Avant tout calcul, passer par le contrôle de la section 2 ter.
- Un fichier illisible ne bloque pas les autres.

### Choix des plateformes : une étape à part entière

Parcours complet, dans les deux modes : dépôt, contrôle, analyse, **choix des plateformes**, découverte des stats. Cet écran apparaît toujours juste avant les stats lors du premier import.

- Liste à cocher construite à partir des plateformes **réellement trouvées** dans les fichiers, jamais une liste fixe. Trier de la plus à la moins utilisée.
- Pour chacune : nom clair, nombre d'écoutes, période d'utilisation, barre de proportion.
- **Tout est coché par défaut**, la personne décoche ce qu'elle ne veut pas. Le total d'écoutes et d'heures gardées se met à jour à chaque clic.
- Bouton « Découvrir mes stats », désactivé si tout est décoché.
- Expliquer le cast : « Enceintes et télés connectées, parfois utilisées par d'autres personnes ».
- Le choix filtre **toutes** les pages. Seule exception : la dernière écoute de la page Redécouverte (section 5), vérifiée sur toutes les plateformes. L'indiquer dans l'aide de cette page.
- Modifiable à tout moment depuis un bouton « Plateformes » du menu. Le recalcul est immédiat, sans redéposer les fichiers : les écoutes décochées sont **filtrées, jamais supprimées** de l'historique.
- Mode compte : le choix est enregistré et repris au prochain import. Si une nouvelle plateforme apparaît, réafficher l'écran en la signalant. Mode invité : gardé jusqu'à l'actualisation.
- Regrouper les textes bruts de Spotify, sans tenir compte des majuscules : `android`, `Android OS…` et `Android-tablet OS…` vont dans « Android » (certains téléphones sont notés « tablet », ne pas les séparer) ; `windows` et `Windows 10…` dans « Windows ». Prévoir aussi iPhone et iPad, Mac, Linux, navigateur, cast, consoles et télés. Un texte non reconnu garde sa propre ligne, il n'est jamais perdu en silence.

Valeurs de référence, sur mon export :

| Plateforme | Écoutes | Période | Mon choix |
|---|---|---|---|
| Android | 31 166 | décembre 2021 à octobre 2026 | gardée |
| Cast | 12 288 | janvier 2023 à décembre 2026 | **décochée** |
| Windows | 5 799 | février 2022 à novembre 2026 | gardée |
| Linux | 21 | mars à août 2022 | décochée |
| Inconnu | 20 | juillet 2023 | décochée |

Total : 49 294. Android et Windows : 36 965. Tester aussi que décocher puis recocher une plateforme redonne exactement les mêmes résultats.

### Autre réglage
- **Fuseau horaire :** celui du navigateur, modifiable, accessible en permanence.

## 2 ter. Contrôle des fichiers (l'étape la plus importante du site)

Deux objectifs : **aucun doublon** dans les résultats, et **le moins d'oublis possible**. Valable dans les deux modes. En mode compte, la personne se connecte d'abord, et rien n'est enregistré avant la fin du contrôle.

### Déroulé
1. **Dépôt.** Chaque fichier apparaît dans une liste avec son état : lecture, valide, ignoré, à vérifier. On peut en retirer ou en ajouter à tout moment.
2. **Contrôle automatique** de chaque fichier, puis des fichiers entre eux.
3. **Écran de vérification** : une frise des mois couverts et toutes les questions regroupées. Pas de fenêtres qui s'enchaînent.
4. **Lancement** du calcul par un bouton, puis bilan.

Principe : si le contenu donne la réponse, le site décide seul et l'indique. Il ne pose une question que s'il ne peut pas savoir.

### Contrôle de chaque fichier

| Cas | Réaction |
|---|---|
| JSON illisible ou coupé | Refuser, proposer de le retélécharger |
| Fichier vide | Ignorer, le dire |
| Vidéo, playlists, bibliothèque, PDF | Ignorer sans inquiéter |
| Export court (`StreamingHistory_music_*`) | Refuser, expliquer quel export demander |
| Export étendu renommé (`musique.json`) | Accepter |
| Quelques lignes invalides | Les écarter, les compter, garder le reste |
| Dates impossibles (avant 2006 ou dans le futur) | Écarter ces lignes, le signaler |
| Zip dans un zip, archive ou fichier anormalement gros | Refuser au-delà d'une limite réglable |

### Doublons entre fichiers

Nom de base : retirer les ajouts du système, comme ` (1)`, `(2)`, ` - Copie`, ` copy`. **Ne pas retirer `_1`** : c'est la numérotation de Spotify, donc une vraie suite.

Comparer l'empreinte SHA-256 des fichiers, puis les écoutes qu'ils contiennent :

| Situation | Réaction |
|---|---|
| Contenu identique, quel que soit le nom | Garder un seul fichier et le dire : « `2023 (1).json` est une copie de `2023.json`, je l'ai ignorée » |
| Toutes les écoutes de A sont dans B | Garder B, le plus complet, et le dire |
| Même nom de base, une partie en commun | Probablement deux exports de dates différentes. Réunir sans doublon et le dire |
| Même nom de base, rien en commun | **Demander** : « Ces deux fichiers portent le même nom mais n'ont pas le même contenu. » Montrer dates et nombre d'écoutes de chacun. Choix : garder les deux, seulement le premier, seulement le second |
| Noms différents, une partie en commun | Réunir sans doublon |

Deux fichiers de même nom ne sont donc jamais ajoutés en silence.

**Filet de sécurité obligatoire :** quel que soit le choix de la personne, la règle 2 de la section 3 retire les lignes identiques sur l'ensemble réuni. Une mauvaise réponse ne peut pas compter deux fois la même écoute. Elle peut encore fausser les résultats autrement (fichier utile écarté, deux personnes mélangées), d'où les autres questions.

**Ce qu'est une ligne identique :** même titre (`spotify_track_uri`), même fin d'écoute à la seconde près (`ts`) **et** même durée à la milliseconde près (`ms_played`). Les trois à la fois, sinon on garde.

| Titre | Fin de l'écoute | Durée | Résultat |
|---|---|---|---|
| Tandem | 3 juin, 14:02:10 | 192 000 ms | Gardée |
| Tandem | 3 juin, 14:05:22 | 192 000 ms | Gardée : l'heure est différente |
| Tandem | 3 juin, 14:02:10 | 192 000 ms | Retirée : même écoute que la première ligne |

**Ne jamais dédoublonner par titre, par jour ou par durée seule.** Réécouter un titre en boucle est normal et chaque écoute compte : mon record est de 26 écoutes de « Lovely Day » (Bill Withers) le 15 novembre 2022.

Dans l'interface, parler de « la même écoute enregistrée deux fois », pas de « lignes identiques » ni de « titres en double », pour ne pas laisser croire que des réécoutes sont supprimées.

**Ne pas alerter quand les périodes de deux fichiers se chevauchent un peu.** C'est normal : dans mon export, `2024` commence le 25 décembre 2023 et `2026` le 15 décembre 2025, sans aucune ligne en commun avec le fichier précédent.

### Oublis

Chercher les trous dans l'ensemble des lignes, tous appareils et toutes durées, avant tout filtre.

- **Trou de 60 jours ou plus : demander.** « Aucune écoute entre le 31 décembre 2022 et le 21 septembre 2023. Il manque peut-être un fichier. » Choix : ajouter un fichier, c'est normal, je ne sais pas.
- Adapter le texte : si une année entière manque, la nommer (« Tu as 2021, 2022 et 2024, mais pas 2023 »).
- **Début et fin :** un premier ou un dernier fichier oublié ne crée pas de trou. Toujours afficher « Ton historique va du … au … » et demander si c'est bien complet.
- **Indices par le nom, en complément :** numéro sauté (`2024_2` sans `2024_1`) ou suite sans début (`2024_1` sans `2024`). Certains exports numérotent sur toute la période, avec des noms comme `2023-2024_5` : gérer les deux formes. Un indice seul donne une remarque, pas un blocage.
- Dernière écoute bien plus ancienne que la date des fichiers : le signaler comme simple remarque.
- « C'est normal » est mémorisé en mode compte, pour ne pas reposer la question.

**Vérifié sur mon export :** le plus long trou naturel est de 28 jours. En retirant un fichier du milieu, le trou va de 95 à 366 jours. Le seuil de 60 jours repère donc chacun de ces oublis, sans fausse alerte. Retirer `2021` ou `2026` n'est pas détectable par les trous, d'où la question sur le début et la fin.

### Mélange de deux personnes
On ne peut pas écouter deux titres en même temps toute la journée. Mesurer la part des écoutes valables qui commencent plus de 15 s avant la fin d'une autre.
- Dans chacun de mes fichiers : 1,03 % au maximum. En mélangeant artificiellement deux historiques : 7,2 %.
- **À partir de 4 %, demander :** « Ces fichiers semblent venir de deux comptes différents. »
- En mode compte, faire aussi ce contrôle entre les nouveaux fichiers et l'historique enregistré.
- Ce seuil vient d'un seul historique réel : le garder réglable.

### Bilan et vérification des totaux

Chaque ligne lue doit être expliquée. Si l'égalité est fausse, c'est un bug : ne rien enregistrer et le signaler.

`lignes lues = doublons + invalides + sans titre + moins de 30 s + écoutes retenues`

| Mon export, tous les appareils | Lignes |
|---|---|
| Lues | 75 624 |
| Doublons | 637 |
| Invalides | 0 |
| Sans titre musical (podcasts surtout) | 34 |
| Moins de 30 s | 25 659 |
| **Écoutes retenues** | **49 294** |

Dans mon export, les 637 doublons sont tous à l'intérieur d'un même fichier, d'où l'importance de la règle ligne par ligne. Afficher le bilan en mots simples, avec le détail par fichier dans un volet.

### Ajouts plus tard, en mode compte
- Garder la liste des fichiers déjà importés : nom, empreinte, période, nombre de lignes, date d'ajout. Un fichier déjà connu est reconnu tout de suite.
- Avant d'enregistrer, montrer ce qui change : « + 1 240 écoutes, du 5 décembre 2026 au 3 mars 2027 ».
- Un ajout ne supprime jamais d'écoutes. Si le total devait baisser, arrêter et prévenir.
- Remplacer l'ancienne version seulement quand la nouvelle est entièrement envoyée et relue avec succès. En cas de coupure, l'ancienne reste intacte.
- Si l'historique a changé entre-temps dans un autre onglet, recharger et réunir au lieu d'écraser.
- « Tout remplacer » existe, avec une confirmation claire.

### Tests obligatoires
Avec de petits fichiers inventés, et avec mon export quand il est présent :
1. Même fichier deux fois, puis copie nommée ` (1)` : mêmes résultats qu'une seule fois.
2. Même nom, contenus différents : question posée, et les trois réponses donnent le bon résultat.
3. `2024`, `2024_1` à `2024_4` : tous acceptés, sans question.
4. Fichiers déposés dans le désordre, renommés ou dans un zip : mêmes résultats.
5. Chaque fichier du milieu retiré tour à tour : l'oubli est signalé.
6. Export complet : aucune question sur un trou.
7. Ancien export, puis nouvel export plus complet : mêmes résultats que le nouveau seul.
8. Fichier coupé au milieu : refusé sans bloquer les autres.
9. Deux historiques mélangés : question posée.
10. Coupure réseau pendant l'enregistrement : l'ancien historique est intact.
11. Même titre écouté plusieurs fois de suite, avec la même durée mais des heures différentes : toutes les écoutes sont gardées. Sur mon export : 26 écoutes de « Lovely Day » le 15 novembre 2022.

## 2 quater. Vie privée et format des lignes

### Vie privée
- Les fichiers contiennent des adresses IP. Supprimer `ip_addr` dès la lecture, ne jamais l'enregistrer, l'afficher ni l'envoyer.
- En mode invité, aucune donnée d'écoute ne quitte le navigateur. En mode compte, seul le fichier de la section 2 est envoyé, après accord explicite.
- Page « Confidentialité » courte et claire : ce qui est gardé, où, pourquoi, combien de temps, comment tout supprimer. D'autres personnes me confient leurs données : à relire avec les règles du RGPD avant d'ouvrir le site au public.
- Pas d'outil de mesure d'audience ni de rapport d'erreur qui pourrait contenir des écoutes.
- Mettre `data/`, `*.zip`, `Streaming_History_*.json` et `.env*` dans `.gitignore`. Aucun vrai historique dans Git ni dans les captures publiques.

Mon export est ici : `~/Downloads/my_spotify_data/Spotify Extended Streaming History/`. Lecture seule, il sert aux tests locaux.

### Champs utiles

```ts
type LigneSpotify = {
  ts: string;               // fin de l'écoute, en UTC
  platform: string;
  ms_played: number;
  conn_country: string;
  master_metadata_track_name: string | null;
  master_metadata_album_artist_name: string | null;
  master_metadata_album_album_name: string | null;
  spotify_track_uri: string | null;
  reason_start: string; reason_end: string;
  shuffle: boolean; skipped: boolean; offline: boolean;
};
```

## 3. Règles de calcul (à respecter à la lettre)

1. **Écoute valable :** `ms_played >= 30000` et `master_metadata_track_name` non nul (les podcasts sont exclus).
2. **Doublons :** retirer les lignes qui ont **à la fois** les mêmes `ts`, `spotify_track_uri` et `ms_played`. Les réécoutes d'un même titre à un autre moment sont toujours gardées (détail en section 2 ter).
3. **Dates :** jour, heure et mois calculés dans le fuseau choisi, changements d'heure compris. Pour mes tests : `Europe/Paris`.
4. **Appareils :** le calcul reçoit la liste des appareils choisis. Tout est compté par défaut. **Mon réglage personnel :** seulement les plateformes qui commencent par `android` ou `windows`, sans tenir compte des majuscules (`Android-tablet OS…` et `Windows 10…` en font partie), jamais le `cast`. Il est enregistré dans mon compte, pas dans le code. Le bouton « Plateformes » du menu permet de changer ce choix.
5. **Classement :** nombre d'écoutes, puis nombre de jours d'écoute, puis écoute la plus récente. Tri par temps d'écoute en option.
6. **Fusion des versions :** deux lignes sont le même titre si elles ont le même `spotify_track_uri`, **ou** le même titre nettoyé et le même artiste (union-find).
   - Nettoyage : retirer en fin de titre, après ` - ` ou entre parenthèses, les mentions Remaster, Radio Edit, Single Version, Album Version, Original Mix, Mono, Stereo, avec ou sans année.
   - Garder séparés : Live, Acoustic, Remix, Instrumental, Slowed, Demo, « 2022 mix ».
   - Afficher le titre nettoyé et l'orthographe les plus fréquents. Le lien Spotify est celui de la version la plus écoutée.
   - Alias connus, dans un fichier de données `alias.json` : 楊振宇 et 杨振宇 sont le même artiste, et « Let's just be friends » est son titre 我們還是做朋友吧.
7. **Albums :** retirer les parenthèses contenant « remaster » en fin de nom, puis regrouper par nom et artiste.

> **Piège déjà rencontré :** ne jamais normaliser un titre en supprimant les caractères non latins. L'ancien tableur le faisait : tous les titres japonais ou chinois d'un même artiste étaient additionnés comme un seul. Utiliser `normalize("NFKC").toLowerCase()`, rien de plus. Écrire un test dédié.

### Valeurs de référence

Avec mon réglage et le fuseau de Paris, mon export (du 27 décembre 2021 au 4 décembre 2026) doit donner exactement ceci. En faire des tests, ignorés quand les fichiers sont absents.

| Mesure | Android et Windows | Tous les appareils |
|---|---|---|
| Écoutes | 36 965 | 49 294 |
| Heures | 1 806,9 | 2 534,4 |
| Titres différents | 5 445 | 7 651 |
| Jours avec musique | 1 209 | 1 360 |
| 2021 | 97 | 97 |
| 2022 | 5 789 | 5 810 |
| 2023 | 12 800 | 14 188 |
| 2024 | 12 519 | 13 022 |
| 2025 | 5 379 | 6 520 |
| 2026 | 381 | 9 657 |

- Lignes brutes : 75 624. Sans doublons : 74 987.
- Artistes n° 1 à 3 (Android et Windows) : BENEE 3 056, Pink Floyd 1 052, Joji 992.
- Titres n° 1 à 3 (Android et Windows) : One of These Nights 219, Wounds Will H.eal 170, Comfortably Numb 160.
- Mois record : février 2024, 1 932 écoutes. Heure record : 17 h.
- やさしさに包まれたなら en mai 2026 : 3 écoutes, pas 17.

## 4. Pages

| Page | Contenu |
|---|---|
| Accueil | Disque vinyle, chiffres clés, courbe des écoutes par mois, n° 1 de chaque année, aperçu des tops |
| Titres, Artistes, Albums | 100 par page ; par mois, par année ou depuis le début ; recherche ; tri par écoutes ou par temps ; évolution du rang par rapport à la période précédente |
| Évolution | Écoutes et heures par mois et par année, titres nouveaux ou déjà connus, comparaison de 5 artistes maximum, n° 1 de chaque mois |
| **Redécouverte** | Titres disparus de mes écoutes (section 5) |
| Genres | Roue des styles à droite, titres du style choisi à gauche (détail plus bas) |
| Moments | Carte jour et heure, calendrier jour par jour, records, pays d'écoute |
| Import | Dépôt, contrôle, questions, bilan, fuseau |
| Plateformes | Liste à cocher, juste avant les stats, puis accessible depuis le menu |
| Compte | Connexion, données enregistrées, téléchargement, suppression |
| Confidentialité | Section 2 quater |

**Fiche** (titre, artiste ou album), ouverte en cliquant sur un nom : total, rang, durée, première et dernière écoute, meilleur mois, courbe mensuelle, titres et albums liés.

**Le disque de l'accueil :** un anneau par année, la première au bord et la dernière au centre. Il doit rester beau avec 1 comme avec 15 années. Une case par jour, plus claire quand j'ai écouté plus de musique. La date et le nombre d'écoutes s'affichent au survol. C'est la signature du site, à garder.

**Genres :** Spotify ne les donne pas. Le fichier joint `genres-artistes.json` associe 557 artistes à 30 styles et couvre 85 % de mes écoutes sur Android et Windows. **Il est calé sur mes goûts et couvrira moins bien les autres personnes.** Sous 50 %, prévenir clairement que la page est partielle. Afficher ce pourcentage, laisser les autres en « non classé », et permettre de corriger le genre d'un artiste depuis sa fiche.

**Page Genres :** à droite, le composant Option Wheel avec tous les styles présents dans l'historique, du plus au moins écouté, « À classer » en dernier. À gauche, pour le style choisi : écoutes, part du total, artistes principaux, mois record, puis les titres classés selon la règle 5, avec pagination. Sur téléphone, la roue passe au-dessus de la liste. Le style choisi est dans l'URL. La roue capte la molette : garder assez de place autour pour faire défiler la page, et proposer aussi une liste déroulante classique.

**Courbe de l'accueil :** composant Activity Ribbon avec le nombre total d'écoutes par mois, positionné au départ sur le mois record. Elle suit le choix des plateformes, comme toutes les pages. Le composant affiche des textes en anglais (écart en pourcentage, échelle) : les masquer ou les traduire. Un mois incomplet, comme le dernier de l'export, doit être signalé. Valeur de référence : 1 932 écoutes en février 2024 sur Android et Windows.

**Mois vides :** avec mon réglage, beaucoup de mois sont presque vides depuis juin 2025, car j'écoute surtout via le cast. Quand un filtre vide une période, le dire clairement et proposer d'ouvrir le choix des plateformes au lieu d'afficher un graphique vide.

## 5. Page Redécouverte

**But :** retrouver les titres que j'ai écoutés en boucle pendant quelques semaines, puis qui ont disparu presque du jour au lendemain, sans jamais devenir de grands classiques. Le calcul porte sur **tous** les titres de l'historique, pas sur les tops.

### Méthode, testée sur mes données

Pour chaque titre, à partir des écoutes valables sur les appareils choisis :

| Mesure | Définition |
|---|---|
| `total` | Nombre d'écoutes |
| `pic` | Plus grand nombre d'écoutes sur 30 jours calendaires glissants ; à égalité, la première période |
| `joursPic` | Jours différents avec écoute pendant ce pic |
| `concentration` | `pic / total` |
| `reste` | Écoutes après la fin du pic, divisées par `pic` |
| `silence` | Jours entre la dernière écoute, **tous appareils**, et la fin de l'historique |
| `silenceActif` | Nombre d'écoutes sur les appareils choisis, tous titres confondus, depuis cette dernière écoute |

Un titre est retenu si :

```ts
const borner = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));

// n = écoutes sur les appareils choisis
// p95 = nombre d'écoutes du titre situé au 95e centile
const SEUILS = {
  picMin: 6, joursPicMin: 3,
  concentrationMin: 0.6, resteMax: 0.25,
  silenceMin: 180,
  totalMax: borner(p95, 15, 40),
  silenceActifMin: borner(Math.round(n * 0.04), 150, 1500),
};

const score =
  Math.sqrt(pic) * concentration * (1 - reste) * Math.min(1, joursPic / 6);
```

Les deux derniers seuils s'adaptent au volume d'écoute de chacun. Sur mon export, ils valent 40 et 1 479, et donnent les mêmes 31 titres que les seuils fixes d'origine. Vérifié aussi sur des portions de mon historique : 7 titres pour 2022 seul, 11 pour 2023 seul.

Avec un petit historique, la liste peut être vide : l'expliquer et proposer le réglage « Large ».

Deux points essentiels :
- **`silenceActif` évite les fausses disparitions.** Depuis juin 2025, je n'ai presque plus d'écoutes sur Android et Windows. Sans cette mesure, tout ce que j'écoutais au printemps 2025 semblerait abandonné.
- **La dernière écoute se vérifie sur tous les appareils**, même quand le filtre en exclut certains. Un titre encore joué en cast n'a pas disparu. Cette vérification fait passer la liste de 40 à 31 titres.

**Résultat attendu sur mon export : 31 titres.** Les cinq premiers :
1. 'BIMMER', Passing Currents : 26 écoutes, dont 22 en 30 jours (juin-juillet 2024)
2. Tandem, Bigflo & Oli : 28, dont 22 (juin 2024)
3. Fukashigi no Carte, madeust : 14, dont 13 (mai-juin 2022)
4. Constipation Blues, Screamin' Jay Hawkins : 9, dont 9 (mai-juin 2023)
5. Wayeh, THEODORT : 9, dont 9 (mai-juin 2024)

Les titres 4 et 5 ont le même score. Départager par pic, puis par nombre total, puis par dernière écoute la plus ancienne.

### À ajouter
- **Lassitude :** compter les passages de moins de 30 s dans les 60 jours après le pic. S'il y en a beaucoup, afficher « tu le zappais » et baisser le score. Calibré sur mon export : au moins 4 passages **et** au moins 40 % du pic, soit 6 titres sur 31 ; le score est alors multiplié par 0,8. L'ordre des cinq premiers ci-dessus est celui du score **avant** lassitude.
- **Réglage simple :** « Strict », « Équilibré » (les seuils ci-dessus), « Large » (`concentrationMin: 0.5`, `resteMax: 0.5`, soit 55 titres).
- **Second rayon, « Grands favoris oubliés » :** plus de `totalMax` écoutes, avec les mêmes conditions de silence. Résultat attendu : 34 titres, dont All The Time (114 écoutes) en tête.

### Affichage
- Des cartes à faire défiler une par une, avec une vue liste.
- Chaque carte explique pourquoi elle est là, par exemple : « 22 écoutes en trois semaines en juin 2024, puis presque plus rien ». Mini-courbe avec le pic mis en évidence.
- Actions : écouter sur Spotify, « à réécouter », « ne plus proposer ». Choix gardés dans le compte ; en mode invité, perdus à l'actualisation.
- Filtres par année du pic et par artiste, bouton « Surprends-moi ».
- Playlist en un bouton, ou « Copier les liens » (section 5 bis).

## 5 bis. Créer une playlist en un bouton

Bouton « Créer la playlist » sur la page Redécouverte : il crée une **nouvelle** playlist dans la bibliothèque Spotify de la personne, avec tous les titres retrouvés affichés (31 chez moi), moins ceux marqués « ne plus proposer ». Il suit les filtres et le réglage Strict, Équilibré ou Large.

### Déroulé
1. Premier clic : fenêtre d'autorisation Spotify. La personne se connecte et accepte elle-même.
2. Aperçu : nom modifiable (« Titres retrouvés, décembre 2026 »), nombre de titres, playlist **privée** par défaut.
3. Création, puis ajout des titres dans l'ordre du score.
4. Confirmation avec un lien « Ouvrir dans Spotify ».

### Technique
- Points d'entrée, vérifiés le 30 décembre 2026 : `POST /v1/me/playlists`, puis `POST /v1/playlists/{id}/items`, 100 titres par requête au maximum. Les anciens chemins `/users/{id}/playlists` et `/playlists/{id}/tracks` ont été supprimés en février 2026 : beaucoup d'exemples en ligne sont périmés.
- Autorisation avec PKCE, sans secret côté navigateur. Demander le minimum : `playlist-modify-private`, et `playlist-modify-public` seulement si la personne veut une playlist publique.
- Ouvrir l'autorisation dans une **fenêtre séparée** : une redirection de la page effacerait les stats en mode invité.
- Jeton gardé en mémoire uniquement, jamais dans Supabase.
- Adresse de retour : `localhost` est refusé par Spotify. En local, utiliser `http://127.0.0.1:3000/spotify/retour`, et ouvrir le site à la même adresse. En ligne, HTTPS obligatoire.
- Identifiant client dans `NEXT_PUBLIC_SPOTIFY_CLIENT_ID`. S'il est absent, le bouton est masqué et tout le reste fonctionne.
- Des développeurs ont signalé des erreurs 403 et 405 sur ces points d'entrée. **Faire d'abord un essai minimal avec un seul titre**, avant de construire l'interface.

### Garde-fous
- Un seul envoi par clic : bouton désactivé pendant la création.
- Aucun titre en double dans la playlist.
- Si l'ajout échoue après la création, proposer de reprendre dans la **même** playlist, sans en créer une seconde.
- Titre indisponible : le passer, continuer, et le lister à la fin.
- Quota dépassé (429) : attendre le délai indiqué par Spotify.
- Ne jamais modifier ni supprimer une playlist existante.

### Limite de Spotify et solution pour tous
Une application du palier « Personal » accepte **son propriétaire, qui doit avoir Spotify Premium, et cinq autres personnes** ajoutées à la main. Le palier supérieur demande une entreprise enregistrée. Le bouton ne peut donc pas marcher pour tous les visiteurs.

- **« Copier les liens »** est toujours proposé, sans connexion : un lien `https://open.spotify.com/track/ID` par ligne, à coller dans une playlist vide de l'application Spotify sur ordinateur. À tester avant de rédiger l'explication.
- Bouton direct réservé aux personnes autorisées. Si Spotify refuse l'accès, l'expliquer simplement et mettre « Copier les liens » en avant.
- Indiquer ces règles sur la page Confidentialité : les titres choisis sont envoyés à Spotify, à la demande de la personne.

## 6. Design

Le point de départ est l'aperçu `docs/apercu-design.tsx` (code et CSS), fait avec de vrais composants React Bits. Reprendre son style et ses composants, pas son code tel quel : les textes et les données y sont écrits en dur, et il n'y a que l'accueil, la page Genres et le choix des plateformes. Je n'ai pas encore validé chaque détail, d'où la pause de l'étape 3.

Composants utilisés dans l'aperçu : Soft Aurora, Blur Text, Count Up, Scroll Velocity, Tilted Card, Stack, Folder, Activity Ribbon, Option Wheel, Spring Check. En cas de différence avec le tableau plus bas, l'aperçu l'emporte. Polices : Unbounded pour les titres, Figtree pour le texte.

- Couleurs de départ, à mettre en variables : fond `#15121F`, surface `#211C31`, violet `#7C5CFF`, texte `#F4F1FF`, texte secondaire `#B5AECB`, accent `#FFB347`. Thème sombre uniquement.
- Séries des graphiques, dans cet ordre, contrôlées pour le daltonisme : `#7C5CFF`, `#D98518`, `#4C93E0`, `#E0559B`, `#2E9E4F`.
- Une seule couleur du clair au foncé pour les intensités (disque, calendrier). Jamais deux axes verticaux sur un graphique.
- Les polices doivent bien afficher le japonais, le chinois et le coréen : prévoir Noto Sans JP, SC et KR en secours.
- Ne pas utiliser le logo ni la charte de Spotify.

### Où utiliser les composants

| Endroit | Piste | Source |
|---|---|---|
| Fond de l'accueil | Soft Aurora, très discret | React Bits |
| Titre de l'accueil | Blur Text | React Bits |
| Chiffres clés | Count Up | React Bits |
| N° 1 par année | Tilted Card | React Bits |
| Bandeau d'artistes | Scroll Velocity | React Bits |
| Écran d'import | Folder | React Bits |
| Courbe par mois | Activity Ribbon | React Bits |
| Choix du style | Option Wheel | React Bits |
| Choix des plateformes | Spring Check | React Bits |
| Grille de l'accueil | Bento Grid | Magic UI |
| Redécouverte | Stack | React Bits |
| Pays d'écoute | Globe, avec les pays de la personne | Magic UI |
| Import réussi | Confetti, une seule fois | Magic UI |
| Apparition des sections | Blur Fade | Magic UI |

Garde-fous :
- Un seul effet WebGL visible à la fois, deux effets forts maximum par page.
- Pages de classement sobres : on y vient pour lire.
- Respecter `prefers-reduced-motion` et arrêter les animations hors écran.
- Tout doit fonctionner à 360 px de large, au clavier, et sans survol sur mobile.

## 7. Pochettes d'album (facultatif, à faire en dernier)

- Première piste : une route Next.js qui interroge l'oEmbed de Spotify (`https://open.spotify.com/oembed?url=…`) et renvoie l'adresse de la miniature. Elle éviterait de créer un compte développeur. **À vérifier avant de s'engager**, limites et conditions d'utilisation comprises.
- Sinon, l'API Web de Spotify. Ses conditions d'accès ont changé plusieurs fois en 2026 : lire la documentation à jour.
- Charger seulement les pochettes visibles et les mettre en cache.
- Cette route reçoit des identifiants de titres, donc une partie de ce que la personne écoute. Les pochettes sont désactivées par défaut en mode invité, et la page Confidentialité l'explique.
- Le site doit rester beau et complet sans pochettes.

## 8. Organisation du code

```
src/
  app/                  pages
  components/ui/        shadcn, Magic UI, React Bits
  components/charts/    disque, calendrier, courbes
  features/             import, controle, tops, redecouverte, genres…
  lib/spotify/          lecture, contrôle, nettoyage, fusion (fonctions pures)
  lib/historique/       format enregistré, compression, versions
  lib/supabase/         connexion, enregistrement
  lib/stats/            classements, périodes, records, redécouverte
  workers/              analyse et calculs
  data/                 genres-artistes.json, alias.json, exemple inventé
docs/apercu-design.tsx  référence visuelle, exclue du typage et du lint
supabase/migrations/
tests/
```

- Les calculs sont des fonctions pures, sans React ni accès au navigateur, et testées.
- Une seule interface `Stockage`, avec deux versions : mémoire et Supabase. Les pages ne savent pas laquelle est utilisée.
- La lecture de Spotify passe par un petit adaptateur vers un format commun, pour pouvoir ajouter mon historique YouTube plus tard. Ne pas développer YouTube maintenant.
- Ne pas afficher de liste de plus de 100 lignes sans pagination.

## 9. Étapes

1. Projet, thème, navigation.
2. Mode invité : import, contrôle des fichiers, nettoyage, fusion, choix des plateformes, avec tous les tests des sections 2 ter et 3. **Ne pas continuer tant que les valeurs de référence ne sont pas exactes.**
3. Accueil complet, avec le disque. **Me montrer des captures (ordinateur et téléphone) et attendre mon avis sur le design avant de faire les autres pages.**
4. Titres, Artistes, Albums et fiches.
5. Redécouverte, avec ses tests, et « Copier les liens ». Puis la création de playlist : me demander de créer l'application sur le tableau de bord Spotify et de donner l'identifiant client.
6. Évolution, Genres, Moments.
7. Exemple inventé et tests avec des profils différents : iPhone uniquement, un seul mois, 15 ans, 300 000 lignes. **À ce stade, le site est déjà partageable, sans Supabase.**
8. Mode compte : Supabase, règles d'accès, enregistrement, suppression, page Confidentialité. Me demander avant de créer quoi que ce soit sur mon compte Supabase.
9. Finitions : performances, accessibilité, pochettes.

Une étape est finie quand le typage, le lint, les tests et le build passent, et que la page a été regardée à 1280 px et à 390 px.

## 10. Idées pour plus tard

Ne pas commencer sans mon accord : wrapped animé par année, course en top 20, « ce jour-là tu écoutais », mes époques musicales, galaxie d'artistes, affiche du disque à imprimer, comparaison des goûts entre deux personnes, lien public vers ses stats, blind test, titres zappés, YouTube et Spotify réunis.
