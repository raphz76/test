# 🎓 Coach Bac

Un site web avec une **IA intégrée** (propulsée par Claude) qui aide les lycéens français à réviser le **baccalauréat** : explications de cours, méthodologie, correction d'exercices, quiz de révision et préparation au Grand Oral.

![filières](https://img.shields.io/badge/fili%C3%A8res-g%C3%A9n%C3%A9rale%20%7C%20techno%20%7C%20pro-6c8cff)

## Fonctionnalités

- 💬 **Chat IA en streaming** — réponses qui s'affichent au fil de l'eau, comme une vraie conversation.
- 🎯 **Réponses adaptées** — sélection du niveau (Seconde / Première / Terminale) et de la matière.
- 📚 **Toutes les matières** — français, philo, maths, physique-chimie, SVT, histoire-géo, SES, langues, spécialités (NSI, HGGSP…), Grand Oral.
- 🧭 **Méthodologie & correction** — plans de dissertation, commentaires, correction d'exercices étape par étape.
- 🧩 **Quiz & fiches** — entraînement actif sur demande.
- 🔒 **Clé API protégée** — l'appel à Claude se fait côté serveur ; la clé n'est jamais exposée au navigateur.

## Architecture

```
Navigateur (public/)  ──fetch /api/chat──►  Serveur Express (server.js)  ──►  API Claude
   index.html / app.js / style.css            proxy SSE + prompt système        claude-opus-4-8
```

Le frontend est statique. Le backend Node/Express ajoute le prompt système pédagogique, injecte le contexte (matière + niveau) et relaie la réponse de Claude en **Server-Sent Events**.

## Installation

Prérequis : **Node.js ≥ 20**.

```bash
# 1. Installer les dépendances
npm install

# 2. Configurer la clé API
cp .env.example .env
#   puis ouvre .env et colle ta clé ANTHROPIC_API_KEY
#   (à créer sur https://console.anthropic.com/)

# 3. Lancer le serveur
npm start
```

Ouvre ensuite **http://localhost:3000**.

En développement, `npm run dev` recharge automatiquement à chaque modification.

## Configuration

| Variable            | Description                                    | Défaut            |
| ------------------- | ---------------------------------------------- | ----------------- |
| `ANTHROPIC_API_KEY` | Clé API Anthropic (obligatoire)                | —                 |
| `PORT`              | Port d'écoute du serveur                        | `3000`            |

Le modèle utilisé est `claude-opus-4-8` (modifiable dans `server.js`, constante `MODEL`).

## Structure du projet

```
.
├── server.js          # Serveur Express + proxy streaming vers l'API Claude
├── package.json
├── .env.example       # Modèle de configuration
└── public/
    ├── index.html     # Interface (chat, sélecteurs, exemples)
    ├── style.css      # Thème sombre, responsive
    └── app.js         # Logique chat + streaming SSE + rendu Markdown
```

## Note pédagogique

Coach Bac est conçu pour **aider à comprendre et à s'entraîner**, pas pour tricher. Le tuteur privilégie l'explication, le guidage par questions et la méthode. Comme toute IA, il peut se tromper : les informations importantes doivent être vérifiées.
