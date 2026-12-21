# Passation du site — Basile Deschamps

Ce fichier sert à reprendre le site de Basile Deschamps. Basile le donne à son Claude, et Claude le guide pas à pas : créer ses comptes, copier le code chez lui, mettre le site en ligne sous son nom de domaine, puis l'installer sur son ordinateur pour le modifier.

---

## Instructions pour Claude — à lire en premier

Tu reçois ce fichier de **Basile**, artiste (films et photos), qui n'est pas développeur. Sa demande implicite : « aide-moi à reprendre mon site ». Commence tout de suite, sans attendre d'autre consigne.

**Ton rôle : le guider à travers la partie 1, une étape à la fois.**

- Commence par lui dire en trois phrases ce qui va se passer et combien de temps cela prend (environ une heure, en plusieurs fois si besoin), puis demande-lui où il en est : certaines étapes sont peut-être déjà faites.
- Donne **une seule étape par message**. Dis où cliquer et quoi taper, puis attends qu'il confirme ou qu'il envoie une capture d'écran avant de passer à la suite.
- Écris en français simple. Explique un mot technique la première fois qu'il apparaît, en une phrase.
- Les sites évoluent : si un bouton ne s'appelle plus comme dans ce fichier, demande une capture d'écran et adapte-toi. Les noms de menus donnés ici datent de décembre 2026.
- Les étapes 1 à 5 se font dans un navigateur : n'importe quel Claude peut les guider. À partir de l'étape 6 il faut **Claude Code** (l'application qui peut lancer des commandes sur son ordinateur). Si tu n'es pas Claude Code, arrête-toi à la fin de l'étape 5 et explique-lui comment l'installer et te redonner ce fichier.
- Ne lui demande jamais de te coller un mot de passe ou une clé dans la conversation. Il les saisit lui-même dans les sites concernés.
- **Ne modifie rien dans Sanity ni dans Mux** : c'est le contenu de production, partagé avec un autre site (voir partie 2).
- Si une information manque (identifiants du domaine, invitation Sanity), c'est **Maxime** qui l'a : Maxime Peron, qui a construit le site. Dis à Basile de la lui demander, ne devine pas.
- Une fois la partie 1 terminée, les parties 2 à 5 et le fichier `CLAUDE.md` du dépôt te servent de référence pour ses modifications.

---

## 1. Tutoriel de reprise

**Avant de commencer, Basile doit avoir reçu de Maxime :**

- les identifiants du site où le nom de domaine `basiledeschamps.com` est géré (nécessaires à l'étape 4) ;
- une invitation par e-mail à Sanity, l'outil qui stocke le contenu (nécessaire à l'étape 5).

Les étapes 1 à 3 peuvent se faire sans attendre.

### Étape 1 — Créer un compte GitHub (5 min)

GitHub est le site qui conserve le code et son historique.

1. Aller sur `github.com/signup`, créer un compte avec son adresse e-mail, valider l'e-mail de confirmation.
2. Activer la double authentification quand GitHub la propose.

*C'est réussi quand* il voit son tableau de bord GitHub, connecté.

### Étape 2 — Copier le code sur son compte (5 min)

1. Aller sur `github.com/new/import`.
2. Dans l'adresse du dépôt source, coller : `https://github.com/maximeprn/baba-portfolio`
3. Aucun identifiant à fournir : le dépôt source est public.
4. Nom du nouveau dépôt : `basiledeschamps-site` (ou autre, sans espace).
5. Visibilité : **Private**.
6. Lancer l'import et attendre l'e-mail ou l'écran de fin (quelques minutes).

Utiliser l'import et **non le bouton Fork** : la copie doit être indépendante, pour que ses modifications ne partent jamais vers le dépôt de Maxime.

*C'est réussi quand* la page de son dépôt affiche les dossiers `src`, `sanity`, `scripts` et le fichier `HANDOFF.md`, sur la branche `main`.

### Étape 3 — Mettre le site en ligne sur Vercel (15 min)

Vercel est l'hébergeur : il fabrique le site à partir du code et le met en ligne, à chaque modification.

1. Aller sur `vercel.com/signup`, choisir l'offre gratuite **Hobby**, puis **Continue with GitHub**.
2. Sur le tableau de bord : **Add New… → Project**. Autoriser Vercel à voir le dépôt `basiledeschamps-site`, puis cliquer **Import** à côté de son nom.
3. Ne rien changer aux réglages proposés (Vercel détecte Vite, et la commande de build est déjà dans le code). Cliquer **Deploy** et attendre environ 3 minutes.
4. Ouvrir l'adresse en `.vercel.app` que Vercel affiche. Vérifier la page d'accueil, puis la même adresse suivie de `/wall`.

Puis le bouton qui publie le contenu :

5. Dans le projet : **Settings → Git → Deploy Hooks**. Nom : `Studio Deploy`, branche : `main`. Créer et **copier l'adresse** obtenue.
6. **Settings → Environment Variables**, ajouter deux variables, cochées pour Production et Preview :
   - `VITE_VERCEL_DEPLOY_HOOK_URL` = l'adresse copiée à l'instant ;
   - `VITE_VERCEL_DEPLOYMENTS_URL` = l'adresse de la page **Deployments** de son projet (la copier depuis la barre du navigateur).
7. Onglet **Deployments** → menu « … » du dernier déploiement → **Redeploy**, pour que ces réglages soient pris en compte.

*C'est réussi quand* l'adresse `.vercel.app` affiche le site et que `/wall` affiche le mur.

### Étape 4 — Brancher le nom de domaine (15 min, puis de l'attente)

**D'abord deux questions à poser à Basile, avant de toucher à quoi que ce soit :**

- *Y a-t-il aujourd'hui un site à l'adresse `basiledeschamps.com` ?* Si oui, il sera remplacé par celui-ci dès que le branchement prendra effet. Vérifier qu'il est d'accord.
- *Quelle page d'accueil veut-il ?* Aujourd'hui l'accueil affiche l'ancienne présentation (pages Films et Photos) et le mur est à `/wall`. S'il veut que le mur soit l'accueil dès l'ouverture du domaine, faire d'abord « la bascule » (partie 4, « Ce qui reste », point 1), ce qui demande l'étape 6. Sinon continuer.

Ensuite :

1. Dans Vercel : **Settings → Domains → Add**. Ajouter `basiledeschamps.com`, et accepter l'ajout de `www.basiledeschamps.com` avec redirection.
2. Vercel affiche les réglages à recopier (des lignes de type `A` et `CNAME`). Garder cette page ouverte.
3. Se connecter au site qui gère le domaine avec les identifiants donnés par Maxime, ouvrir la gestion **DNS** du domaine.
4. Créer ou remplacer les lignes `A` (pour `@`) et `CNAME` (pour `www`) avec **exactement les valeurs affichées par Vercel**.
5. **Ne pas toucher aux lignes `MX` ni `TXT`** : elles font fonctionner les e-mails rattachés au domaine.
6. Revenir sur Vercel : le domaine passe à « Valid » en quelques minutes à quelques heures.

Il n'y a pas besoin de déménager le domaine chez un autre fournisseur : seuls ces réglages changent.

*C'est réussi quand* `https://basiledeschamps.com` affiche le site, avec le cadenas.

### Étape 5 — Accéder au contenu (10 min)

Le contenu (textes, photos, films) se modifie dans le **Studio**, à l'adresse du site suivie de `/admin`.

1. Accepter l'invitation Sanity reçue par e-mail, en se connectant **avec Google**.
2. Autoriser le Studio sur sa nouvelle adresse. Aller sur `sanity.io/manage`, ouvrir le projet, puis **API → CORS origins → Add CORS origin**. Ajouter, en cochant **Allow credentials** à chaque fois :
   - `https://basiledeschamps.com`
   - `https://www.basiledeschamps.com`
   - son adresse en `.vercel.app`

   Si ce menu n'apparaît pas, son rôle est insuffisant : demander à Maxime de le passer **Administrator**, ou d'ajouter ces trois adresses lui-même.
3. Ouvrir `https://basiledeschamps.com/admin` et se connecter avec Google.
4. Test complet : corriger une virgule dans un texte, cliquer **Publish**, puis onglet **🚀 Deploy → Deploy now**. Trois minutes plus tard, la correction est en ligne.

*C'est réussi quand* la correction apparaît sur le site public.

À retenir : **Publish enregistre, Deploy met en ligne.** Il faut les deux.

### Étape 6 — Installer le site sur son ordinateur (20 min, avec Claude Code)

Nécessaire seulement pour modifier la mise en page ou les animations. Pour le contenu, l'étape 5 suffit.

Claude Code fait cette étape lui-même, en demandant l'accord de Basile avant chaque installation :

1. Vérifier ou installer **Node.js** (version 22 ou plus récente), **git** et l'outil **GitHub CLI** (`gh`).
2. Lancer `gh auth login` : Basile se connecte à GitHub dans la fenêtre de navigateur qui s'ouvre.
3. Récupérer le code et vérifier la machine :

```bash
gh repo clone basiledeschamps-site
cd basiledeschamps-site
npm install
npm run doctor     # doit finir par « Ready »
npm run dev        # ouvre http://localhost:5173
```

4. Montrer à Basile `http://localhost:5173/wall` dans son navigateur.

Aucune clé n'est nécessaire pour cela : le site démarre avec une copie du contenu enregistrée dans le code.

*C'est réussi quand* le mur s'affiche sur son ordinateur.

### Étape 7 — Première modification, pour apprendre le cycle (10 min)

Faire une modification minuscule choisie avec Basile, pour dérouler une fois le cycle complet :

1. Créer une branche : `git checkout -b essai`. Une branche est un brouillon séparé du site en ligne.
2. Faire la modification, la regarder sur `localhost:5173`.
3. Vérifier : `npm run lint` et `npm run test:unit`.
4. Enregistrer et envoyer : `git commit`, puis `git push -u origin essai`.
5. Vercel fabrique une **adresse d'aperçu** pour cette branche (visible dans l'onglet Deployments). Basile regarde le résultat dessus, sur son téléphone aussi.
6. Si c'est bon : fusionner `essai` dans `main`. Le site officiel se met à jour en trois minutes. Sinon : supprimer la branche, rien n'a changé en ligne.

Ensuite Basile demande ses modifications normalement : « rapproche les titres des vignettes sur le mur », « ajoute un champ *lieu* aux projets photo ».

---

## 2. Comment le site est organisé

| Tu veux changer… | Où | Besoin de code ? |
|---|---|---|
| Un texte, une photo, un film, l'ordre des projets, la bio, le contact | Le Studio : `/admin` sur le site | Non |
| La mise en page, les animations, les couleurs, une nouvelle fonction | Le code, avec Claude Code | Oui |

### Deux sites, un seul contenu

Il existe deux sites construits sur la même base :

| | Site officiel | Version de Maxime |
|---|---|---|
| À qui | Basile | Maxime, comme pièce de son portfolio |
| Code | Le dépôt GitHub de Basile | `maximeprn/baba-portfolio` |
| Hébergement | Le Vercel de Basile | Le Vercel de Maxime |
| Adresse | `basiledeschamps.com` | `baba-portfolio-three.vercel.app` |

Le **code** est séparé : ce que Basile modifie ne touche pas la version de Maxime, et inversement.

Le **contenu** est commun, et c'est voulu : les deux sites lisent le même projet Sanity (`e9pgmdfm`) et les mêmes vidéos Mux. Conséquences :

- une photo ou une vidéo supprimée dans le Studio ou dans Mux disparaît des deux sites ;
- ajouter un champ dans le Studio est sans risque ; **renommer ou supprimer un champ existant** peut casser la version de Maxime. Le prévenir avant.

### Les services

| Service | Rôle | Compte |
|---|---|---|
| GitHub | Code | Basile (créé à l'étape 1) |
| Vercel | Mise en ligne | Basile (créé à l'étape 3) |
| Nom de domaine | `basiledeschamps.com` | Identifiants transmis par Maxime |
| Sanity | Contenu et Studio | Projet de Maxime, Basile invité |
| Mux | Vidéos d'aperçu, envoyées depuis le Studio | Compte de Maxime, Basile y a accès |
| Vimeo | Films complets (le Studio ne garde que le lien) | Basile |

Le transfert éventuel de Sanity et de Mux vers des comptes de Basile est remis à plus tard.

---

## 3. Clés et réglages

**Aucun mot de passe ni clé n'est écrit dans le code, et aucun ne doit l'être.** Ils se rangent dans Vercel (Settings → Environment Variables) ou dans un fichier `.env` sur l'ordinateur, que git ignore. Le modèle est `.env.example`.

| Nom | Sert à | Où | Obligatoire ? |
|---|---|---|---|
| `VITE_VERCEL_DEPLOY_HOOK_URL` | Le bouton Deploy du Studio | Vercel (étape 3) | Oui |
| `VITE_VERCEL_DEPLOYMENTS_URL` | Le lien « voir les déploiements » du Studio | Vercel (étape 3) | Non |
| `SANITY_WRITE_TOKEN` | Les scripts `npm run cms:*` qui écrivent dans Sanity | `.env` seulement | Non, à éviter |
| `MUX_TOKEN_ID`, `MUX_TOKEN_SECRET` | Un script de migration déjà passé | `.env` seulement | Non |
| `VITE_GA_MEASUREMENT_ID` | Google Analytics | Vercel | Non, pas utilisé |

Envoyer une vidéo depuis le Studio ne demande aucune de ces clés : l'extension Mux du Studio garde la sienne dans Sanity.

---

## 4. La nouvelle version : le « wall »

### Ce que c'est

Un mur sans fin qui mélange films et photos, à la place des deux pages actuelles Films et Photos. On le voit sur `/wall`. La page d'accueil `/` et `/photos` affichent toujours l'ancien site tant que la bascule n'est pas faite.

### Ce qui est fait

| Élément | État |
|---|---|
| Liste unique films + photos, ordre du wall et clients dans le Studio | Fait |
| Mur sans fin avec le titre au centre | Fait |
| Ouverture sur le showreel plein écran avec la bio | Fait |
| Animation d'entrée (pile de photos distribuée sur le mur) | Fait |
| Barres : Wall / Index, All / Film / Photo, contact | Fait |
| Index (tableau triable par client et année) | Fait |
| Page projet à `/nom-du-projet`, avec la vignette qui grandit depuis le mur | Fait |
| Galerie plein écran sur les projets photo | Fait |
| Version téléphone (affiches au lieu de vidéos, boutons à portée de pouce) | Fait |
| Aperçus de partage par projet et plan du site | Fait |
| Planche-contact des films et flou optique en haut et en bas du mur | Fait (dernier commit) |

Vérifié le 16 décembre 2026 sur ce code : `npm run lint` sans erreur, 85 tests unitaires sur 85, `npm run build` réussi avec 33 pages projet générées. Les tests navigateur (Playwright) n'ont pas été relancés ce jour-là.

### Ce qui reste

1. **La bascule** : faire du wall la page d'accueil. Changer `WALL_PATH` dans `src/wall/paths.js` de `/wall` à `/`, retirer les anciennes pages Films et Photos du routeur (`src/App.jsx`), retirer `/photos` du plan du site, adapter les tests.
2. **Remplir le Studio** : « 🧱 Wall order » est vide (le mur s'affiche donc du plus récent au plus ancien) et aucun client n'est créé dans « 🏷️ Clients ».
3. **Aperçus de partage** : vérifier sur Vercel qu'une adresse `/nom-du-projet` renvoie bien la page avec ses propres balises. Sinon, activer `cleanUrls` (détail dans `project-docs/DECISIONS.md`, partie S10).
4. **Vitesse sur téléphone** : mesurer sur l'adresse en ligne, en 4G. Les mesures existantes ont été faites en local.
5. **Défaut connu** : quand le showreel est ouvert, le contour de sélection au clavier d'un bouton des barres passe dessous.
6. **Navigateurs** : les tests n'ont tourné que sur Chromium. Safari et Firefox restent à tester à la main.
7. **Documentation** : le dernier commit (planche-contact, flou optique, transitions) n'est pas encore décrit dans `project-docs/DECISIONS.md`.

### Carte du code

| Dossier ou fichier | Rôle |
|---|---|
| `src/pages/Wall.jsx` | Point d'entrée : React monte le moteur, rien de plus |
| `src/wall/engine.js` | La boucle d'animation du mur |
| `src/wall/layout.js` | Calcul des positions (pur, testé) |
| `src/wall/input.js` | Molette, tactile, clavier |
| `src/wall/media.js` | Chargement des images et des clips |
| `src/wall/hero.js`, `intro.js` | Showreel d'ouverture et animation d'entrée |
| `src/wall/filmSheet.js`, `optics.js` | Planche-contact des films, flou des bords |
| `src/wall/WallBars.jsx`, `WallIndex.jsx` | Barres et Index |
| `src/components/project/` | Page projet, lecteur de film, galerie |
| `src/utils/projects.js` | Fabrique la liste unique des projets à partir du contenu |
| `scripts/project-pages.mjs` | Écrit une page par projet après le build (partage, moteurs de recherche) |
| `project-docs/DECISIONS.md` | Le journal de toutes les décisions, avec les raisons |

Le mur est en JavaScript simple, sans React, pour rester fluide : 127 vignettes redessinées à chaque image. Il ne faut pas le réécrire en composants React.

Deux aides pour tester : `/wall?skipIntro=1` ouvre le mur sans l'animation d'entrée, et `window.__wall` dans la console du navigateur donne l'état du moteur.

---

## 5. Pièges à connaître

- **Publier n'est pas mettre en ligne.** Après Publish dans le Studio, il faut Deploy.
- **Ne jamais écrire de clé dans le dépôt**, il est public. Le fichier `.env` est ignoré par git, c'est fait pour.
- **Les scripts `npm run cms:upload-*` écrasent le contenu Sanity** avec d'anciennes données. Ils ont servi à l'import initial. Ne pas les relancer.
- **Le fichier `src/data/cms.json` change à chaque build.** C'est normal. C'est la copie de secours du contenu.
- **Le Studio pèse lourd** (environ 2 Mo compressés). Il est chargé à part : ne jamais importer `sanity` depuis un fichier du site public.
- **Projet en JavaScript**, pas en TypeScript.
- **Tests navigateur** : sur `/` et `/photos`, utiliser `dispatchEvent('click')` et non `.click()` (explication dans CLAUDE.md, partie Gotchas).
- **Avant de finir un changement de code** : `npm run lint`, `npm run test:unit`, et les tests Playwright concernés. Toujours sur une branche, jamais directement sur `main`.
- **Les raisons des choix du mur** sont dans `project-docs/DECISIONS.md`. Le lire avant de proposer de le refaire autrement.

---

## 6. Liste de contrôle

Côté Maxime, avant de donner ce fichier à Basile :

- [ ] Transmettre les identifiants du nom de domaine, en privé.
- [ ] Inviter Basile sur Sanity avec le rôle **Administrator** (sanity.io/manage → projet → Members).

Côté Basile, avec Claude :

- [ ] Étape 1 — compte GitHub
- [ ] Étape 2 — code copié sur son compte
- [ ] Étape 3 — site en ligne sur Vercel, bouton Deploy réglé
- [ ] Étape 4 — nom de domaine branché
- [ ] Étape 5 — Studio accessible, test Publish + Deploy réussi
- [ ] Étape 6 — site installé sur l'ordinateur
- [ ] Étape 7 — première modification mise en ligne

Plus tard, si besoin :

- [ ] La bascule : le mur en page d'accueil (partie 4).
- [ ] Remplir « Wall order » et « Clients » dans le Studio.
- [ ] Transférer Sanity et Mux sur des comptes de Basile.
