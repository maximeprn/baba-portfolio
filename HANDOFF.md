# Passation du site — Basile Deschamps

Ce fichier explique tout ce qu'il faut pour reprendre le site : où il vit, quels comptes il utilise, comment l'installer, comment le modifier, et où en est la nouvelle version (le « wall »).

Il est écrit pour deux lecteurs : **Basile**, et **le Claude de Basile**. Le détail technique complet est dans [CLAUDE.md](CLAUDE.md), que Claude Code lit tout seul à l'ouverture du dossier.

> **Ce dépôt GitHub est public.** Aucun mot de passe ni clé ne doit y être écrit. Les secrets vont dans un fichier `.env` sur ta machine (jamais envoyé sur GitHub) et dans les réglages Vercel. Voir la section 4.

---

## 1. Démarrer avec Claude (le plus simple)

1. Installe [Claude Code](https://claude.com/claude-code) et [Node.js](https://nodejs.org) (version 22 ou plus récente).
2. Ouvre Claude Code dans un dossier vide et colle ce message :

```text
Clone le dépôt https://github.com/maximeprn/baba-portfolio et place-toi sur la
branche feat/s4-wall (c'est la version en production). Lis HANDOFF.md et
CLAUDE.md en entier. Lance ensuite `npm install`, puis `npm run doctor`, et
corrige tout ce qui est marqué FAIL. Démarre le site avec `npm run dev` et
dis-moi quand je peux l'ouvrir sur http://localhost:5173/wall.
Avant de modifier quoi que ce soit, crée une nouvelle branche.
```

3. Ensuite, demande tes modifications en français, normalement. Exemples : « rapproche les titres des vignettes sur le wall », « ajoute un champ *lieu* aux projets photo ».

À la main, sans Claude, c'est quatre commandes :

```bash
git clone https://github.com/maximeprn/baba-portfolio && cd baba-portfolio
git checkout feat/s4-wall
npm install
npm run doctor     # vérifie que tout est prêt
npm run dev        # ouvre http://localhost:5173
```

Aucun secret n'est nécessaire pour lancer le site et modifier le code : le contenu vient d'une copie enregistrée dans le dépôt (`src/data/cms.json`).

---

## 2. Deux façons de modifier le site

| Tu veux changer… | Où | Besoin de code ? |
|---|---|---|
| Un texte, une photo, un film, l'ordre des projets, la bio, le contact | Le Studio : `/admin` sur le site | Non |
| La mise en page, les animations, les couleurs, une nouvelle fonction | Le code, avec Claude | Oui |

**Contenu (Studio).** Va sur `https://baba-portfolio-three.vercel.app/admin`, connecte-toi avec Google, modifie, clique **Publish**. Le site public ne change qu'après un clic sur **Deploy now** dans l'onglet 🚀 Deploy du Studio (environ 2 minutes). Attention : ce bouton a besoin d'un réglage qui manque aujourd'hui sur Vercel, voir la section 6.

**Code.** Le cycle est toujours le même :

1. créer une branche (`git checkout -b ma-modif`) ;
2. modifier, regarder le résultat sur `localhost:5173` ;
3. vérifier : `npm run lint`, `npm run test:unit`, `npx playwright test --project=chromium` ;
4. pousser la branche : Vercel fabrique tout seul une adresse d'aperçu pour la regarder ;
5. si c'est bon, fusionner dans la branche de production (section 3).

---

## 3. Où vit le site

| Élément | Valeur |
|---|---|
| Code | GitHub, dépôt public `maximeprn/baba-portfolio` |
| Hébergement | Vercel, projet `baba-portfolio`, équipe `maximeprns-projects` |
| Adresse en ligne | `https://baba-portfolio-three.vercel.app` |
| Nouvelle version | `https://baba-portfolio-three.vercel.app/wall` |
| Studio (contenu) | `https://baba-portfolio-three.vercel.app/admin` |
| Contenu | Sanity, projet `e9pgmdfm`, jeu de données `production` |
| Vidéos d'aperçu | Mux (envoyées depuis le Studio) |
| Films complets | Vimeo (le Studio stocke seulement le lien) |
| Domaine prévu | `basiledeschamps.com` — **pas encore relié à Vercel** |

**Branches, à savoir absolument.** Les dernières mises en production Vercel ont été construites depuis la branche **`feat/s4-wall`**, pas depuis `main`. `main` contient l'ancien site sans le wall et a six mois de retard. Tant que ce n'est pas rangé (section 6), on travaille à partir de `feat/s4-wall`.

---

## 4. Comptes, accès et secrets

### Comptes

| Service | À quoi il sert | Qui possède le compte | Accès de Basile |
|---|---|---|---|
| GitHub | Le code | Maxime (`maximeprn`), dépôt public | Lire et cloner : libre. **Pousser des modifications : Maxime doit l'ajouter comme collaborateur** (Settings → Collaborators). Public ne suffit pas pour écrire. |
| Sanity | Contenu + Studio | Maxime, projet `e9pgmdfm` | Maxime l'invite avec le rôle **Administrator** (sanity.io/manage → projet → Members) |
| Vercel | Mise en ligne | Maxime, équipe `maximeprns-projects` | Pas indispensable : pousser sur GitHub déclenche la mise en ligne. Voir la note ci-dessous. |
| Mux | Vidéos d'aperçu | Maxime | Basile a déjà un accès |
| Vimeo | Films complets | Basile (à confirmer) | — |
| Nom de domaine | `basiledeschamps.com` | — | Maxime transmet les identifiants à Basile, en privé |
| Google Analytics | Statistiques | — | Non utilisé, rien à faire |

**Note Vercel.** Inviter une deuxième personne sur un compte Vercel demande l'offre payante (Pro, facturée par membre) ; l'offre gratuite est prévue pour une seule personne. Deux solutions gratuites :

- **Rester chez Maxime** : Basile travaille uniquement via GitHub. Chaque branche poussée reçoit une adresse d'aperçu, et la branche de production met le site en ligne. Il ne voit pas le tableau de bord Vercel ; en cas de build en échec, c'est Maxime qui lit les journaux.
- **Transférer le projet** sur un compte Vercel gratuit créé par Basile (Vercel → Settings → Transfer Project). Il devient autonome. À faire le jour où Maxime ne veut plus s'en occuper ; il faudra recréer les variables et le Deploy Hook.

### Secrets

Aucun secret n'est dans le dépôt. Chacun se crée dans le service concerné, puis se range à deux endroits possibles : le fichier `.env` local (copie de `.env.example`) et Vercel → Settings → Environment Variables.

| Nom | Sert à | Où le ranger | Où le créer | Obligatoire ? |
|---|---|---|---|---|
| `VITE_VERCEL_DEPLOY_HOOK_URL` | Le bouton Deploy du Studio | Vercel **et** `.env` | Vercel → Settings → Git → Deploy Hooks | Oui pour publier du contenu |
| `VITE_VERCEL_DEPLOYMENTS_URL` | Lien « voir les déploiements » dans le Studio | Vercel et `.env` | C'est une simple adresse, pas un secret | Non |
| `VITE_GA_MEASUREMENT_ID` | Google Analytics | Vercel | analytics.google.com → Admin → Flux de données | Non, pas utilisé |
| `SANITY_WRITE_TOKEN` | Les scripts `npm run cms:*` qui écrivent dans Sanity | `.env` seulement | sanity.io/manage → projet → API → Tokens (droit Editor) | Non, rarement utile |
| `MUX_TOKEN_ID` / `MUX_TOKEN_SECRET` | Un seul script de migration, déjà passé | `.env` seulement | dashboard.mux.com → Settings → Access Tokens | Non |

Deux précisions :

- Envoyer une vidéo depuis le Studio ne demande aucune de ces clés : l'extension Mux du Studio garde la sienne dans Sanity.
- Vercel contient aujourd'hui une seule variable, `GITHUB_TOKEN`. Le code du site ne l'utilise nulle part. Personne ne sait plus à quoi elle sert. Elle ne gêne pas ; on peut la supprimer, et la recréer si quelque chose casse.

Pour transmettre une clé à Basile : gestionnaire de mots de passe ou message privé, jamais dans GitHub.

---

## 5. La nouvelle version : le « wall »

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

Vérifié le 16 décembre 2026 sur cette branche : `npm run lint` sans erreur, 85 tests unitaires sur 85, `npm run build` réussi avec 33 pages projet générées. Les tests navigateur (Playwright) n'ont pas été relancés ce jour-là.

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

## 6. À régler pendant la passation

À cocher par Maxime et Basile. Rien de tout cela n'empêche de travailler en local.

- [ ] **Bouton Deploy du Studio.** `VITE_VERCEL_DEPLOY_HOOK_URL` n'existe pas dans les variables Vercel. Sans elle, le bouton affiche une erreur et le contenu publié dans le Studio n'arrive pas en ligne. Créer le Deploy Hook, ajouter la variable, relancer un déploiement.
- [ ] **Branche de production.** Décider : soit fusionner `feat/s4-wall` dans `main` et remettre `main` comme branche de production, soit garder `feat/s4-wall`. La première option est la plus claire pour la suite.
- [ ] **Domaine.** `basiledeschamps.com` est écrit en dur dans le code (balises de partage, `robots.txt`, plan du site) mais n'est pas relié au projet Vercel. Le relier dans Vercel → Domains, puis ajouter l'adresse dans Sanity → API → CORS origins pour que le Studio fonctionne dessus.
- [ ] **Accès Basile** : collaborateur GitHub, Administrator Sanity, identifiants du domaine. Mux : déjà fait.
- [ ] **Webhook Sanity** : vérifier qu'il est bien désactivé (on publie avec le bouton Deploy). S'il est réactivé un jour, son filtre doit inclure `wall` et `client` (voir CLAUDE.md).
- [ ] **Variable `GITHUB_TOKEN`** sur Vercel : inutilisée par le code, à supprimer.

---

## 7. Pièges à connaître

- **Publier n'est pas mettre en ligne.** Après Publish dans le Studio, il faut Deploy.
- **Ne jamais écrire de clé dans le dépôt**, il est public. Le fichier `.env` est ignoré par git, c'est fait pour.
- **Les scripts `npm run cms:upload-*` écrasent le contenu Sanity** avec d'anciennes données. Ils ont servi à l'import initial. Ne pas les relancer.
- **Le fichier `src/data/cms.json` change à chaque build.** C'est normal. C'est la copie de secours du contenu.
- **Le Studio pèse lourd** (environ 2 Mo compressés). Il est chargé à part : ne jamais importer `sanity` depuis un fichier du site public.
- **Projet en JavaScript**, pas en TypeScript.
- **Tests navigateur** : sur `/` et `/photos`, utiliser `dispatchEvent('click')` et non `.click()` (explication dans CLAUDE.md, partie Gotchas).

---

## 8. Pour le Claude de Basile

- Lis `CLAUDE.md` (architecture, commandes, modèle de contenu) et `project-docs/DECISIONS.md` (pourquoi le wall est fait ainsi) avant de proposer un changement.
- Basile n'est pas développeur. Explique en français simple, montre le résultat dans le navigateur, et propose une adresse d'aperçu Vercel plutôt qu'un diff.
- Travaille toujours sur une branche. Ne pousse jamais directement sur la branche de production.
- Avant de dire qu'un changement est fini : `npm run lint`, `npm run test:unit`, et les tests Playwright concernés.
- N'écris jamais dans Sanity par script sans l'accord explicite de Basile : c'est son contenu de production.
- Si une valeur de la section 4 est marquée « à confirmer », demande-la à Basile au lieu de la deviner.
