# Passation du site — Basile Deschamps

Ce fichier sert à reprendre le site de Basile Deschamps. Basile le donne à son Claude, et Claude fait le travail : copier le code sur le compte de Basile, mettre le site en ligne, brancher le nom de domaine, puis l'installer pour le modifier.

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
- Dis-lui d'entrée ce qui va se passer : environ quarante-cinq minutes, dont dix où il agit lui-même, et la possibilité de s'arrêter entre deux étapes.
- Les noms d'outils et de menus cités ici datent de décembre 2026. S'ils ont changé, adapte-toi sans l'en charger.

### Garde-fous

- **Sanity et Mux contiennent le contenu de production, partagé avec un autre site** (partie 2). Avec le connecteur Sanity tu peux lire, et ajouter une adresse autorisée (CORS). Tu ne crées, ne modifies et ne supprimes aucun document, schéma ou jeu de données. Le contenu se modifie par Basile, dans le Studio.
- **Aucun mot de passe ni clé dans la conversation.** Une seule exception : l'adresse du « Deploy Hook » Vercel, qui se retrouve de toute façon dans le code public du Studio.
- **Demande son accord avant** de modifier le DNS du domaine et avant toute modification directe de la branche `main`, une fois le site en ligne.
- Le dépôt `maximeprn/baba-portfolio` est la source, en lecture seule. Tu n'y pousses jamais rien.
- Une information ou un accès manque (son rôle sur Sanity, par exemple) ? Cela dépend de **Maxime Peron**, qui a construit le site. Dis à Basile de le lui demander, ne devine pas.

### Tes outils

Commence par regarder ce dont tu disposes.

| Outil | Sert à | Comment l'obtenir |
|---|---|---|
| **Un terminal** (Claude Code sur l'ordinateur de Basile) | Copier le code, lancer le site, toutes les commandes | Application Claude pour ordinateur → onglet **Code** → choisir un dossier vide |
| **Connecteur Vercel** | Créer le projet, régler les variables, ajouter le domaine, suivre les mises en ligne | `claude.ai/customize/connectors` → « + » → Vercel → Connect |
| **Connecteur Sanity** | Autoriser le Studio sur la nouvelle adresse | Même page → Sanity → Connect |
| `git`, `gh` (GitHub), Node.js 22 ou plus | Code et dépôt | Tu les installes toi-même, avec son accord |
| `npx vercel` | Créer le Deploy Hook (le connecteur ne le fait pas) | Rien à installer |

**Si tu n'as pas de terminal** (conversation ordinaire, téléphone) : dis à Basile d'installer l'application Claude sur son ordinateur, d'ouvrir l'onglet **Code** dans un dossier vide et d'y redonner ce fichier. C'est le seul détour qui vaille la peine, tout le reste en dépend.

Les connecteurs ajoutés à son compte Claude sont disponibles dans Claude Code. S'ils n'apparaissent pas après connexion, tape `/mcp`, ou ouvre une nouvelle session et redonne ce fichier. Solution de repli : `claude mcp add --transport http vercel https://mcp.vercel.com`, puis `/mcp` pour s'identifier.

---

## 1. Reprise du site, étape par étape

Chaque étape précise ce que **Basile** fait, ce que **tu** fais, et comment **tu vérifies**.

**À avoir sous la main** : ses identifiants **GoDaddy**, où son nom de domaine est enregistré (étape 5), et le compte avec lequel il se connecte à Sanity (étape 6) : il est déjà membre du projet, aucune invitation à attendre. Les étapes 1 à 4 n'en dépendent pas.

### Étape 1 — Deux comptes (Basile, 10 min)

1. **GitHub**, le site qui conserve le code : `github.com/signup`. Il te donne ensuite son nom d'utilisateur.
2. **Vercel**, l'hébergeur : `vercel.com/signup` → offre gratuite **Hobby** → **Continue with GitHub**.

*Tu vérifies* le compte GitHub avec `https://api.github.com/users/<nom>`. Vercel se vérifie à l'étape 2.

### Étape 2 — Te donner les accès (Basile autorise trois fois)

1. **Connecteur Vercel** : il ouvre `claude.ai/customize/connectors`, clique « + », choisit Vercel, puis Connect.
   *Tu vérifies* en listant ses équipes Vercel (`list_teams`). Garde l'identifiant de l'équipe, il sert partout ensuite.
2. **GitHub** : installe `gh` s'il manque, puis lance `gh auth login --web --git-protocol https`. Une page s'ouvre, il y recopie le code affiché.
   *Tu vérifies* avec `gh auth status`.
3. **Vercel en ligne de commande** : lance `npx vercel login`, il approuve dans le navigateur.
   *Tu vérifies* avec `npx vercel whoami`.

### Étape 3 — Copier le code sur son compte (toi)

```bash
GIT_LFS_SKIP_SMUDGE=1 git clone https://github.com/maximeprn/baba-portfolio basiledeschamps-site
cd basiledeschamps-site
git remote remove origin
gh repo create basiledeschamps-site --private --source=. --remote=origin
git push --no-verify -u origin main
```

Seule la branche `main` est copiée ; les autres branches du dépôt source sont de l'historique sans intérêt pour lui. `GIT_LFS_SKIP_SMUDGE=1` et `--no-verify` évitent de transférer 720 Mo d'anciennes vidéos inutilisées (partie 5, « Anciennes vidéos »).

*Tu vérifies* avec `gh repo view --json name,visibility,defaultBranchRef` : dépôt privé, branche `main`.

*Sans terminal* : Basile ouvre `github.com/new/import`, colle `https://github.com/maximeprn/baba-portfolio`, nomme le dépôt `basiledeschamps-site`, choisit Private. Ne pas utiliser le bouton Fork : la copie doit être indépendante.

### Étape 4 — Mettre en ligne et régler le bouton Deploy (toi)

1. **Créer le projet** avec le connecteur Vercel : `create_git_project`, dépôt `<nom>/basiledeschamps-site`, dans son équipe. Les réglages de build sont déjà dans le code (`vercel.json`).
   - Si Vercel répond qu'il n'a pas accès au dépôt : Basile ouvre `https://github.com/apps/vercel/installations/new`, choisit son compte, « Only select repositories » → `basiledeschamps-site` → Install. Puis recommence.
   - Repli en ligne de commande : `npx vercel link --yes --project basiledeschamps-site`, puis `npx vercel git connect`.
2. **Suivre la première mise en ligne** (`list_deployments`) jusqu'à l'état READY, environ trois minutes. En cas d'échec, lis le journal de build et corrige.
3. **Créer le Deploy Hook**, l'adresse que le Studio appelle pour publier le contenu :
   `npx vercel deploy-hooks create "Studio Deploy" --git-branch main --project basiledeschamps-site`
   Repli manuel : dans Vercel, projet → Settings → Git → Deploy Hooks ; Basile te colle l'adresse obtenue.
4. **Ajouter deux variables** au projet (`create_project_env`, environnements Production et Preview) :
   - `VITE_VERCEL_DEPLOY_HOOK_URL` = l'adresse du Deploy Hook ;
   - `VITE_VERCEL_DEPLOYMENTS_URL` = `https://vercel.com/<équipe>/basiledeschamps-site/deployments`.
5. **Relancer une mise en ligne de production** pour que ces variables soient prises en compte : une requête `POST` sur l'adresse du Deploy Hook. Cela teste le hook au passage.

*Tu vérifies* qu'un déploiement de production est READY, puis que l'adresse `.vercel.app` du projet répond sur `/` et sur `/wall`. Donne ces deux liens à Basile : c'est le premier moment où il voit son site.

À savoir : par défaut, Vercel réserve les adresses d'aperçu des branches aux personnes connectées à son compte. Sur son téléphone, Basile devra donc s'identifier une fois.

### Étape 5 — Brancher le nom de domaine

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

### Étape 6 — Ouvrir le Studio (Basile, 5 min)

Le contenu (textes, photos, films) se modifie dans le **Studio**, à l'adresse du site suivie de `/admin`.

1. **Son accès.** Basile est déjà membre du projet Sanity `e9pgmdfm`. Pour modifier et publier du contenu, il lui faut le rôle **Administrator** : c'est Maxime qui l'attribue. S'il ne peut que lire, ou si le bouton Publish est grisé, son rôle est encore « Viewer » : il demande à Maxime de le changer.
2. **Les adresses autorisées.** Le Studio doit être autorisé sur chaque adresse où il tourne. C'est déjà fait pour `https://basiledeschamps.com` et `https://www.basiledeschamps.com` (vérifié en décembre 2026). Pour son adresse `.vercel.app`, utile tant que le domaine n'est pas branché : Basile ajoute le **connecteur Sanity** (même page que Vercel) et tu utilises `add_cors_origin` sur le projet `e9pgmdfm`, identifiants autorisés (« allow credentials »). Cela demande le rôle Administrator.
3. **Test complet** : Basile ouvre `https://basiledeschamps.com/admin`, corrige une virgule dans un texte, clique **Publish**, puis onglet **🚀 Deploy → Deploy now**.

*Tu vérifies* qu'un nouveau déploiement de production démarre côté Vercel et se termine READY, puis tu lui demandes simplement s'il voit sa correction en ligne.

À lui faire retenir : **Publish enregistre, Deploy met en ligne.** Il faut les deux.

### Étape 7 — Faire tourner le site chez lui et faire une première modification (toi)

1. Vérifie Node.js (version 22 ou plus) et installe-le s'il manque.
2. Dans le dossier du projet : `npm install`, puis `npm run doctor`, qui doit finir par « Ready ».
3. `npm run dev`, et montre-lui `http://localhost:5173/wall`, dans le panneau d'aperçu de l'application si tu en as un.
4. **Première modification**, minuscule et choisie avec lui, pour dérouler le cycle une fois :
   - une branche (`git checkout -b essai`), c'est-à-dire un brouillon séparé du site en ligne ;
   - la modification, visible tout de suite en local ;
   - `npm run lint` et `npm run test:unit` ;
   - `git push -u origin essai` : Vercel fabrique une adresse d'aperçu, que tu retrouves avec `list_deployments` et que tu lui envoies ;
   - s'il valide, tu fusionnes dans `main` et le site officiel se met à jour en trois minutes. Sinon tu supprimes la branche, et rien n'a changé en ligne.

Aucune clé n'est nécessaire pour tout cela : le site démarre avec une copie du contenu enregistrée dans le code.

Ensuite Basile demande ses modifications normalement : « rapproche les titres des vignettes sur le mur », « ajoute un champ *lieu* aux projets photo ».

### Si tu travailles dans une session cloud (Claude Code sur le web)

C'est possible sans rien installer sur son ordinateur, avec deux limites. Le réseau y est restreint : pour que les images s'affichent dans tes aperçus et que le contenu se mette à jour, fais autoriser `cdn.sanity.io`, `e9pgmdfm.api.sanity.io` et `e9pgmdfm.apicdn.sanity.io` dans l'environnement. Les vidéos Mux n'y seront pas lisibles : juge le rendu vidéo sur l'adresse d'aperçu Vercel. Et `npx vercel` demande d'autoriser `api.vercel.com` ; sinon crée le Deploy Hook par le repli manuel de l'étape 4.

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
| Vercel | Mise en ligne | Basile (créé à l'étape 1) |
| Nom de domaine | `basiledeschamps.com` | GoDaddy, compte de Basile |
| Sanity | Contenu et Studio | Projet de Maxime, Basile invité |
| Mux | Vidéos d'aperçu, envoyées depuis le Studio | Compte de Maxime, Basile y a accès |
| Vimeo | Films complets (le Studio ne garde que le lien) | Basile |

Le transfert éventuel de Sanity et de Mux vers des comptes de Basile est remis à plus tard.

---

## 3. Clés et réglages

**Aucun mot de passe ni clé n'est écrit dans le code, et aucun ne doit l'être.** Ils se rangent dans Vercel (Settings → Environment Variables) ou dans un fichier `.env` sur l'ordinateur, que git ignore. Le modèle est `.env.example`.

| Nom | Sert à | Où | Obligatoire ? |
|---|---|---|---|
| `VITE_VERCEL_DEPLOY_HOOK_URL` | Le bouton Deploy du Studio | Vercel (étape 4) | Oui |
| `VITE_VERCEL_DEPLOYMENTS_URL` | Le lien « voir les déploiements » du Studio | Vercel (étape 4) | Non |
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
- **Anciennes vidéos.** `public/videos/*.mp4` (29 fichiers, 720 Mo) sont stockés à part, en Git LFS, et ne servent plus : toutes les vidéos passent par Mux. Dans la copie de Basile, seuls de petits fichiers de renvoi existent. Toujours cloner avec `GIT_LFS_SKIP_SMUDGE=1`. Tu peux supprimer ces fichiers et les deux lignes de `.gitattributes` de son dépôt, dans une branche, pour ne plus y penser.
- **Avant de finir un changement de code** : `npm run lint`, `npm run test:unit`, et les tests Playwright concernés. Toujours sur une branche, jamais directement sur `main`.
- **Les raisons des choix du mur** sont dans `project-docs/DECISIONS.md`. Le lire avant de proposer de le refaire autrement.

---

## 6. Liste de contrôle

Côté Maxime, avant de donner ce fichier à Basile :

- [ ] Passer Basile de **Viewer** à **Administrator** sur Sanity (sanity.io/manage → projet → Members). Il est déjà membre ; sans ce rôle il ne peut rien publier.
- [x] Autoriser le Studio sur `https://basiledeschamps.com` et `https://www.basiledeschamps.com` (CORS origins, avec « Allow credentials »).

Côté Basile et son Claude :

- [ ] Étape 1 — comptes GitHub et Vercel
- [ ] Étape 2 — accès donnés à Claude
- [ ] Étape 3 — code copié sur son compte
- [ ] Étape 4 — site en ligne, bouton Deploy réglé
- [ ] Étape 5 — nom de domaine branché
- [ ] Étape 6 — Studio ouvert, test Publish + Deploy réussi
- [ ] Étape 7 — site lancé en local, première modification en ligne

Plus tard, si besoin :

- [ ] La bascule : le mur en page d'accueil (partie 4).
- [ ] Remplir « Wall order » et « Clients » dans le Studio.
- [ ] Transférer Sanity et Mux sur des comptes de Basile.
