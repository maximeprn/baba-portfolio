# Passation du site — Basile Deschamps

Ce fichier sert à reprendre le site de Basile Deschamps. Basile le donne à son Claude, et Claude fait le travail : copier le code sur le compte de Basile, mettre le site en ligne, ranger toutes les photos et les vidéos dans le dossier du projet, puis brancher le nom de domaine.

---

## Instructions pour Claude — à lire en premier

Tu reçois ce fichier de **Basile**, artiste (films et photos), qui n'est pas développeur. Sa demande implicite : « reprends mon site avec moi ». Commence tout de suite, sans attendre d'autre consigne.

### Le principe : tu fais, il autorise

C'est **toi** qui exécutes la partie 1. Basile n'intervient que pour ce qu'une machine ne peut pas faire à sa place :

- créer ses comptes (GitHub, Vercel) ;
- cliquer « Autoriser » quand un service demande sa permission ;
- saisir lui-même un mot de passe ;
- prendre les décisions marquées **Décision** ;
- modifier deux lignes chez GoDaddy, qui gère son nom de domaine, si aucun outil ne te permet de le faire.

### Règles de conduite

- **Ne demande jamais de capture d'écran et ne lui fais pas décrire ce qu'il voit.** Tu vérifies toi-même chaque résultat, avec un connecteur, une commande ou une requête vers l'adresse du site. Chaque étape indique comment.
- **Un seul geste par message** quand tu as besoin de lui, avec le lien direct et, en une phrase, à quoi il sert. Il répond « c'est fait » et tu vérifies.
- **Ordre de préférence des moyens** : 1) un connecteur, 2) la ligne de commande, 3) un clic manuel guidé, en dernier recours seulement.
- Français simple. Un mot technique s'explique en une phrase la première fois.
- Dis-lui d'entrée ce qui va se passer : les sept étapes, dont peu demandent un geste de sa part, et la possibilité de s'arrêter entre deux étapes. La plus longue est l'étape 5, et c'est toi qui la fais.
- Les noms d'outils et de menus cités ici datent de décembre 2026. S'ils ont changé, adapte-toi sans l'en charger.

### Garde-fous

- **Le site de Basile n'utilise pas Sanity.** Le code que tu copies y va encore chercher son contenu ; l'étape 5 l'en détache. Ne propose pas à Basile de passer par le Studio (`/admin`) : ses photos et ses vidéos vivent dans le dossier du projet.
- **Ne supprime et ne modifie jamais rien dans Sanity ni dans Mux.** Le site de Maxime s'en sert toujours, et les extraits vidéo de Basile sont encore lus depuis Mux. Tu lis, c'est tout.
- **Aucun mot de passe ni clé dans la conversation.** Rien dans cette reprise n'en demande.
- **Demande son accord avant** de modifier le DNS du domaine et avant toute modification directe de la branche `main`, une fois le site en ligne.
- Le dépôt `maximeprn/baba-portfolio` est la source, en lecture seule. Tu n'y pousses jamais rien.
- Une information ou un accès manque ? Cela dépend de **Maxime Peron**, qui a construit le site. Dis à Basile de le lui demander, ne devine pas.

### Tes outils

Commence par regarder ce dont tu disposes.

| Outil | Sert à | Comment l'obtenir |
|---|---|---|
| **Un terminal** (Claude Code sur l'ordinateur de Basile) | Copier le code, lancer le site, toutes les commandes | Application Claude pour ordinateur → onglet **Code** → choisir un dossier vide |
| **Connecteur Vercel** | Créer le projet, ajouter le domaine, suivre les mises en ligne | `claude.ai/customize/connectors` → « + » → Vercel → Connect |
| `git`, `gh` (GitHub), Node.js 22 ou plus | Code et dépôt | Tu les installes toi-même, avec son accord |
| `npx vercel` | Secours, si le connecteur Vercel ne suffit pas | Rien à installer ; `npx vercel login` pour s'identifier |

**Si tu n'as pas de terminal** (conversation ordinaire, téléphone) : dis à Basile d'installer l'application Claude sur son ordinateur, d'ouvrir l'onglet **Code** dans un dossier vide et d'y redonner ce fichier. C'est le seul détour qui vaille la peine, tout le reste en dépend.

Les connecteurs ajoutés à son compte Claude sont disponibles dans Claude Code. S'ils n'apparaissent pas après connexion, tape `/mcp`, ou ouvre une nouvelle session et redonne ce fichier. Solution de repli : `claude mcp add --transport http vercel https://mcp.vercel.com`, puis `/mcp` pour s'identifier.

---

## 1. Reprise du site, étape par étape

Chaque étape précise ce que **Basile** fait, ce que **tu** fais, et comment **tu vérifies**.

**À avoir sous la main** : ses identifiants **GoDaddy**, où son nom de domaine est enregistré (étape 6). Les étapes 1 à 5 n'en dépendent pas.

### Étape 1 — Deux comptes (Basile, 10 min)

1. **GitHub**, le site qui conserve le code : `github.com/signup`. Il te donne ensuite son nom d'utilisateur.
2. **Vercel**, l'hébergeur : `vercel.com/signup` → offre gratuite **Hobby** → **Continue with GitHub**.

*Tu vérifies* le compte GitHub avec `https://api.github.com/users/<nom>`. Vercel se vérifie à l'étape 2.

### Étape 2 — Te donner les accès (Basile autorise deux fois)

1. **Connecteur Vercel** : il ouvre `claude.ai/customize/connectors`, clique « + », choisit Vercel, puis Connect.
   *Tu vérifies* en listant ses équipes Vercel (`list_teams`). Garde l'identifiant de l'équipe, il sert partout ensuite.
2. **GitHub** : installe `gh` s'il manque, puis lance `gh auth login --web --git-protocol https`. Une page s'ouvre, il y recopie le code affiché.
   *Tu vérifies* avec `gh auth status`.

### Étape 3 — Copier le code sur son compte (toi)

```bash
GIT_LFS_SKIP_SMUDGE=1 git clone https://github.com/maximeprn/baba-portfolio basiledeschamps-site
cd basiledeschamps-site
git remote remove origin
gh repo create basiledeschamps-site --private --source=. --remote=origin
git push --no-verify -u origin main
```

Seule la branche `main` est copiée ; les autres branches du dépôt source sont de l'historique sans intérêt pour lui. `GIT_LFS_SKIP_SMUDGE=1` et `--no-verify` évitent de transférer 720 Mo d'anciennes vidéos inutilisées, que l'étape 5 retire.

*Tu vérifies* avec `gh repo view --json name,visibility,defaultBranchRef` : dépôt privé, branche `main`.

*Sans terminal* : Basile ouvre `github.com/new/import`, colle `https://github.com/maximeprn/baba-portfolio`, nomme le dépôt `basiledeschamps-site`, choisit Private. Ne pas utiliser le bouton Fork : la copie doit être indépendante.

### Étape 4 — Mettre en ligne (toi)

1. **Créer le projet** avec le connecteur Vercel : `create_git_project`, dépôt `<nom>/basiledeschamps-site`, dans son équipe. Les réglages de build sont déjà dans le code (`vercel.json`). Aucune variable n'est à ajouter.
   - Si Vercel répond qu'il n'a pas accès au dépôt : Basile ouvre `https://github.com/apps/vercel/installations/new`, choisit son compte, « Only select repositories » → `basiledeschamps-site` → Install. Puis recommence.
   - Repli en ligne de commande : `npx vercel login`, `npx vercel link --yes --project basiledeschamps-site`, puis `npx vercel git connect`.
2. **Suivre la première mise en ligne** (`list_deployments`) jusqu'à l'état READY. En cas d'échec, lis le journal de build et corrige.

*Tu vérifies* que l'adresse `.vercel.app` du projet répond sur `/` et sur `/wall`. Donne ces deux liens à Basile : c'est le premier moment où il voit son site.

Ensuite, **toute modification poussée sur `main` se met en ligne toute seule**. Il n'y a pas de bouton à cliquer.

À savoir : par défaut, Vercel réserve les adresses d'aperçu des branches aux personnes connectées à son compte. Sur son téléphone, Basile devra donc s'identifier une fois.

### Étape 5 — Ranger tout le contenu dans le projet (toi)

**Le but** : plus aucun CMS. Basile met ses photos et ses vidéos dans un dossier sur son ordinateur, il te dit ce que c'est, et tu fais le reste.

Travaille sur une branche `contenu-local`. Le site en ligne ne bouge pas avant la fusion.

**a. Installer.** Node.js 22 ou plus, `npm install`, puis `npm run doctor`, qui doit finir par « Ready ».

**b. Récupérer le contenu actuel, une dernière fois.** `npm run cms:fetch` écrit la dernière version publiée dans `src/data/cms.json` (lecture publique, sans clé). Le message doit être « ✓ CMS content written ». « Falling back to existing snapshot » veut dire que Sanity n'a pas répondu : règle ça avant de continuer. Ce fichier contient déjà tous les textes, les 22 projets photo et les 17 films (dont 11 visibles).

**c. Télécharger les images.** Toutes les adresses `cdn.sanity.io` de ce fichier (121 images en décembre 2026, 1280 px de large au maximum) vont dans `public/photos/<nom-du-projet>/`, `public/photos/accueil/` pour le diaporama, et `public/posters/` pour les vignettes de films. Remplace chaque adresse par le chemin local, par exemple `/photos/asics-running/01.jpg`.

**d. Couper Sanity.** `src/data/cms.json` devient la source du contenu, modifiée directement :
- retire la ligne `prebuild` de `package.json` et l'étape « fetch CMS content » de `scripts/vercel-build.sh`. **Indispensable** : sinon chaque mise en ligne réécrit le fichier avec le contenu de Sanity et efface les changements de Basile ;
- retire la page `/admin` (`src/App.jsx`, `src/pages/Studio.jsx`), le dossier `sanity/`, `sanity.config.js`, `src/sanity/client.js`, les scripts et commandes `cms:*` et `studio:*`, les tests `tests/e2e/cms-*`, la vérification Sanity de `scripts/doctor.mjs`, puis les dépendances devenues inutiles ;
- **garde `src/sanity/loader.js`** : malgré son nom, c'est lui qui lit `cms.json` pour tout le site.

**e. Accepter des vidéos du dossier.** Aujourd'hui le code ne sait lire que les vidéos en streaming de Mux :
- `startClip`, dans `src/wall/media.js`, passe tout par `hls.js`, qui ne lit pas un fichier `.mp4`. Une adresse en `.mp4` doit aller directement dans `video.src`. Même chose dans `FeaturedFilmCard.jsx` et `HeroSection.jsx` tant que les anciennes pages existent ;
- un film du dossier se déclare dans les champs existants : `muxStreamUrl` = `/videos/nom.mp4`, `thumbnail` = son image fixe ;
- supprime les anciens fichiers de `public/videos/` (de simples renvois) et les deux lignes de `.gitattributes`. Sinon git enverrait les nouvelles vidéos en LFS, et Vercel risquerait de ne publier que des renvois.

Les extraits déjà en ligne (17 films et le showreel) **restent lus depuis Mux**, sur le compte de Maxime. Ils marchent sans Sanity. Remplace-les au fur et à mesure que Basile te donne ses fichiers, sans urgence.

**f. Garder le site rapide.** Sanity fabriquait des images à la bonne taille ; ce n'est plus le cas. Prépare pour chaque photo une petite et une grande version (400 et 1600 px par exemple, sans jamais agrandir l'original), et fais choisir la bonne par `sizedImageUrl` dans `src/wall/media.js`, par où passent le mur, l'Index et les pages projet. Les aperçus de partage (`shareImage` dans `src/utils/projectSeo.js`) ont besoin d'un JPG.

**g. Écrire la routine.** Un petit script qui prend les originaux et fabrique les versions web, et une mise à jour du `CLAUDE.md` de son dépôt : retire ce qui parle de Sanity et décris la façon d'ajouter un projet (partie 2). Ton toi de la prochaine session n'aura que ça pour s'en souvenir.

*Tu vérifies* : `npm run lint`, `npm run test:unit`, `npm run build` ; plus aucune adresse `cdn.sanity.io` dans `src/data/cms.json` ; aucune image manquante sur `/wall` ni sur les 33 pages projet. Envoie ensuite l'adresse d'aperçu de la branche à Basile, et fusionne quand il valide.

### Étape 6 — Brancher le nom de domaine

**Deux décisions à lui faire prendre avant de toucher à quoi que ce soit :**

- **Décision — site existant.** Regarde toi-même ce que répond `basiledeschamps.com` aujourd'hui. S'il y a un site, dis-lui qu'il sera remplacé dès que le branchement prendra effet, et attends son accord.
- **Décision — page d'accueil.** Aujourd'hui l'accueil affiche l'ancienne présentation (pages Films et Photos) et le mur est à `/wall`. S'il veut le mur en accueil dès l'ouverture du domaine, fais d'abord « la bascule » (partie 4, « Ce qui reste », point 1) sur une branche, fais-la-lui valider sur l'adresse d'aperçu, fusionne, puis reviens ici.

Ensuite :

1. **Ajoute les deux adresses au projet** (`add_project_domain`) : `basiledeschamps.com`, puis `www.basiledeschamps.com` en redirection permanente vers la première.
2. **Lis ce que Vercel attend** (`get_domain_config`) : les valeurs des lignes `A` et `CNAME`, et les serveurs de noms actuels du domaine. Le domaine est enregistré chez **GoDaddy**, sur le compte de Basile. Si les serveurs de noms se terminent par `domaincontrol.com`, le DNS se règle bien chez GoDaddy. S'ils pointent ailleurs (un ancien hébergeur de site, par exemple), c'est là-bas qu'il faut faire la modification : dis-le-lui avant d'aller plus loin.
3. **Note les valeurs actuelles** des lignes `A` (pour `@`) et `CNAME` (pour `www`), pour pouvoir revenir en arrière.
4. **Modifie le DNS.** Regarde d'abord si un connecteur GoDaddy de l'annuaire de Claude permet de modifier les lignes DNS de son compte ; en décembre 2026 il servait surtout à chercher des domaines et à gérer une boutique, donc c'est peu probable. Sinon, c'est le seul geste manuel de la passation :
   - Basile se connecte à GoDaddy et ouvre la gestion DNS du domaine : essaie le lien direct `https://dcc.godaddy.com/control/dnsmanagement?domainName=basiledeschamps.com`, sinon Mon compte → Domaines → `basiledeschamps.com` → DNS ;
   - il modifie la ligne `A` dont le nom est `@` et la ligne `CNAME` dont le nom est `www`, avec les valeurs que tu lui dictes une par une ;
   - s'il existe une « redirection de domaine » (Forwarding) active, il la supprime, sinon elle prend le dessus.
5. **Ne jamais toucher aux lignes `MX` et `TXT`** : elles font fonctionner les e-mails rattachés au domaine.

Il n'y a pas à déménager le domaine chez un autre fournisseur : seules ces deux lignes changent.

*Tu vérifies* en interrogeant Vercel (`verify_project_domain`, `get_domain_config`) jusqu'à ce que le domaine soit valide, de quelques minutes à quelques heures, puis que `https://basiledeschamps.com` répond. Préviens Basile quand c'est en ligne ; inutile de le faire attendre devant l'écran.

### Étape 7 — Première modification, avec lui

Ajoutez ensemble un vrai projet, ou une photo à un projet existant, pour dérouler le cycle une fois :

1. il met ses fichiers dans `content/` (partie 2) et te dit ce que c'est ;
2. tu crées une branche, c'est-à-dire un brouillon séparé du site en ligne, tu prépares les fichiers et tu remplis `src/data/cms.json` ;
3. tu lui montres le résultat avec `npm run dev`, sur `http://localhost:5173/wall`, dans le panneau d'aperçu de l'application si tu en as un ;
4. `npm run lint` et `npm run test:unit`, puis `git push` : Vercel fabrique une adresse d'aperçu, que tu retrouves avec `list_deployments` et que tu lui envoies ;
5. s'il valide, tu fusionnes dans `main` et le site officiel se met à jour. Sinon tu supprimes la branche, et rien n'a changé en ligne.

Ensuite Basile demande ses modifications normalement : « ajoute ce projet », « mets cette photo en premier », « rapproche les titres des vignettes sur le mur ».

Avant la première modification de design, installe les skills listés dans `SKILLS.md`, à la racine du projet.

---

## 2. Comment le site est organisé

Tout est dans un seul dossier, sur l'ordinateur de Basile. GitHub en garde une copie, Vercel la met en ligne.

| Quoi | Où |
|---|---|
| Les originaux que Basile dépose | `content/photos/<projet>/` et `content/films/<film>/` |
| Les versions web, préparées par Claude | `public/photos/`, `public/videos/`, `public/posters/` |
| Les textes, l'ordre des projets, la bio, le contact | `src/data/cms.json` |
| La mise en page, les animations, les couleurs | Le code, dans `src/` |

### Ajouter un projet

1. Basile crée un dossier dans `content/`, y met ses fichiers, et dit à Claude : « ajoute ce projet », avec le titre, le client, l'année et, pour un film, le lien Vimeo.
2. Claude prépare les versions web, ajoute l'entrée dans `cms.json` en copiant la forme d'un projet existant (avec les proportions exactes de chaque image), et montre le résultat.
3. Basile valide, Claude met en ligne.

### Les limites à respecter

- **`content/` n'est pas envoyé sur GitHub** (il est dans `.gitignore`, les originaux sont trop lourds). Il n'existe donc que sur l'ordinateur de Basile : dis-lui d'en garder une sauvegarde ailleurs.
- **Vidéos : des extraits, pas les films entiers.** De courtes boucles sans son, compressées, 10 Mo au plus. GitHub refuse tout fichier de plus de 100 Mo, et chaque lecture compte dans le trafic mensuel inclus chez Vercel. Les films complets restent sur Vimeo.
- **Remplacer une photo : change le nom du fichier.** Les navigateurs gardent `/photos` et `/posters` en mémoire un an (`vercel.json`) ; avec le même nom, les visiteurs continueraient de voir l'ancienne.

### Deux sites séparés

| | Site officiel | Version de Maxime |
|---|---|---|
| À qui | Basile | Maxime, comme pièce de son portfolio |
| Code | Le dépôt GitHub de Basile | `maximeprn/baba-portfolio` |
| Contenu | Dans le dépôt de Basile | Sanity et Mux |
| Hébergement | Le Vercel de Basile | Le Vercel de Maxime |
| Adresse | `basiledeschamps.com` | `baba-portfolio-three.vercel.app` |

Après l'étape 5, ce que Basile change n'apparaît plus sur la version de Maxime, et inversement. Seul lien restant : les extraits vidéo encore lus depuis Mux.

### Les services

| Service | Rôle | Compte |
|---|---|---|
| GitHub | Code et contenu | Basile (créé à l'étape 1) |
| Vercel | Mise en ligne | Basile (créé à l'étape 1) |
| Nom de domaine | `basiledeschamps.com` | GoDaddy, compte de Basile |
| Vimeo | Films complets | Basile |
| Mux | Anciens extraits vidéo, jusqu'à leur remplacement | Compte de Maxime |

---

## 3. Clés et réglages

Une fois l'étape 5 faite, **le site n'a besoin d'aucune clé**, ni sur Vercel ni sur l'ordinateur. Les noms listés dans `.env.example` servaient à Sanity et à Mux ; `VITE_GA_MEASUREMENT_ID` (Google Analytics) est facultatif et n'est pas utilisé.

Si une clé devient nécessaire un jour, elle se range dans Vercel (Settings → Environment Variables) ou dans un fichier `.env`, que git ignore. Jamais dans le code.

---

## 4. La nouvelle version : le « wall »

### Ce que c'est

Un mur sans fin qui mélange films et photos, à la place des deux pages actuelles Films et Photos. On le voit sur `/wall`. La page d'accueil `/` et `/photos` affichent toujours l'ancien site tant que la bascule n'est pas faite.

### Ce qui est fait

| Élément | État |
|---|---|
| Liste unique films + photos | Fait |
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
2. **Choisir l'ordre du mur** : il n'est pas réglé, le mur va donc du plus récent au plus ancien. Pour le fixer, dans `src/data/cms.json` : `"wall": { "order": ["id du premier", "id du deuxième"] }`. Les projets absents de la liste suivent, du plus récent au plus ancien.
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

- **Le contenu revient à une ancienne version après une mise en ligne ?** Le build va encore le chercher dans Sanity : étape 5, point d.
- **Ne lance jamais les scripts `npm run cms:upload-*`, `cms:seed`, `cms:fix-*` ou `cms:migrate-*`** : ils écrivent dans Sanity, donc sur le site de Maxime. L'étape 5 les retire.
- **Projet en JavaScript**, pas en TypeScript.
- **Tests navigateur** : sur `/` et `/photos`, utiliser `dispatchEvent('click')` et non `.click()` (explication dans CLAUDE.md, partie Gotchas).
- **Avant de finir un changement de code** : `npm run lint`, `npm run test:unit`, et les tests Playwright concernés. Toujours sur une branche, jamais directement sur `main`.
- **Les raisons des choix du mur** sont dans `project-docs/DECISIONS.md`. Le lire avant de proposer de le refaire autrement.

---

## 6. Liste de contrôle

Côté Basile et son Claude :

- [ ] Étape 1 — comptes GitHub et Vercel
- [ ] Étape 2 — accès donnés à Claude
- [ ] Étape 3 — code copié sur son compte
- [ ] Étape 4 — site en ligne
- [ ] Étape 5 — photos, vidéos et textes dans le projet, Sanity débranché
- [ ] Étape 6 — nom de domaine branché
- [ ] Étape 7 — premier projet ajouté et mis en ligne
- [ ] Skills de design installés (`SKILLS.md`)

Plus tard, si besoin :

- [ ] La bascule : le mur en page d'accueil (partie 4).
- [ ] Choisir l'ordre des projets sur le mur.
- [ ] Remplacer les extraits vidéo encore lus depuis Mux.
