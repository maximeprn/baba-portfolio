# Skills de design pour le site de Basile

Fichier pour Claude Code. Un **skill** est un mode d'emploi que Claude lit avant de travailler : ceux-ci lui donnent un meilleur œil pour la mise en page, la typographie et les animations.

Claude : installe ce qui manque, vérifie, puis dis à Basile en deux phrases ce qu'il peut te demander maintenant. À faire une fois le site copié sur son ordinateur (`HANDOFF.md`, étape 3 ou après).

## 1. Installer

| Skill | Sert à | État |
|---|---|---|
| **frontend-design** (Anthropic) | Dessiner une nouvelle page ou un nouveau bloc sans tomber dans le style « fait par une IA » | Déjà dans le projet (`.claude/skills/`), rien à faire |
| **emil** (Emil Kowalski, 23 skills) | Les animations, les gestes, la fluidité | À installer |
| **impeccable** (Paul Bakaus) | Critiquer, corriger et polir une page existante | À installer |

Dans le terminal, après avoir prévenu Basile que tu installes deux extensions gratuites :

```bash
claude plugin marketplace add emilkowalski/skills
claude plugin install emil@emilkowalski

claude plugin marketplace add pbakaus/impeccable
claude plugin install impeccable@impeccable
```

Si la commande `claude` n'existe pas dans le terminal, Basile tape les mêmes lignes dans la conversation, en remplaçant `claude plugin` par `/plugin`.

Ensuite Basile tape `/reload-plugins`, ou ouvre une nouvelle session.

*Tu vérifies* avec `claude plugin list` : `emil` et `impeccable` y sont, activés.

À savoir : Impeccable ajoute aussi un contrôle automatique après chaque modification d'interface, et demandera une fois s'il peut envoyer des statistiques anonymes. C'est Basile qui répond.

## 2. Lequel utiliser

Claude choisit le plus souvent tout seul. Dans la liste des commandes, les noms commencent par `emil:` ou `impeccable:`.

| Basile dit… | Skill |
|---|---|
| « Fais une page À propos » | `frontend-design` |
| « Cette page fait brouillon » | `impeccable`, commande `critique`, puis `polish` |
| « Les textes sont mal calés » | `impeccable`, commandes `layout` ou `typeset` |
| « Anime l'ouverture de ce projet » | `emil:animate` ; `emil:choreograph` si plusieurs éléments bougent ensemble |
| « Ça saccade » | `emil:animation-performance` |
| « C'est bizarre sur téléphone » | `emil:mobile-native`, `emil:gestures` |

Quatre skills ne démarrent que si Basile les tape lui-même :

- `/emil:prototype` : plusieurs versions d'une même idée, à comparer à l'écran ;
- `/emil:review-animations` : une relecture sévère des animations ;
- `/emil:learn-taste` : en fin de session, retient ses corrections pour ne pas refaire la même erreur ;
- `/emil:ask-emil` : « je ne sais pas lequel prendre ».

## 3. Une fois, avant le premier gros changement de design

Lance `impeccable` avec `init`, puis `document`. Il lit le site et écrit `PRODUCT.md` (à qui il s'adresse) et `DESIGN.md` (polices, couleurs, espacements). Les sessions suivantes partent de là au lieu de réinventer un style. Fais-les relire à Basile.

## 4. Ce qui passe avant les skills

1. **Le goût de Basile.** C'est son portfolio : un skill propose, il décide.
2. **Les choix déjà faits pour le mur**, dans `project-docs/DECISIONS.md`. Certains vont contre l'avis habituel des skills (le titre change sans fondu, par exemple) et c'est voulu.
3. **Les photos et les films d'abord.** L'interface reste discrète autour.
4. **Le mur reste en JavaScript simple**, sans React ni bibliothèque d'animation ajoutée.
5. **Un skill à la fois** sur une même demande. Ils se contredisent parfois, et n'en installer que trois évite de brouiller le style.

Chaque changement se fait sur une branche et se regarde sur ordinateur et sur téléphone avant la mise en ligne.
