# Checklist PWA (Android)

Cette application est une **PWA** (Progressive Web App) : elle s'ouvre dans Chrome/Edge, puis peut être **installée** sur Android via *Menu ⋮ → Installer l'application* / *Ajouter à l'écran d'accueil*.

## Déploiement (obligatoire)
Les Service Workers (mode hors ligne) nécessitent **HTTPS** (sauf sur localhost).

Solutions simples :
- GitHub Pages (gratuit)
- Netlify / Vercel (gratuit)
- SharePoint/Teams (selon configuration) via page statique

## Contenu de la checklist
Par défaut, `data.sample.json` contient des éléments d'exemple.

Dans l'app : bouton **Importer** → collez votre JSON → **Charger**.

Format :
- `appTitle` (string)
- `sections` : tableau de sections `{ id, title, description?, items[] }`

## Sauvegarde
- Les coches sont sauvegardées en local (localStorage), sans serveur.

