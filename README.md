# CHROMARIFT — prototype

Prototype jouable dans le navigateur : Phaser 3 + TypeScript + Vite, assets 100 % procéduraux
(formes vectorielles, particules, shaders GLSL, audio Web Audio synthétisé — aucun fichier média).

## Lancer

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # typecheck + build de production dans dist/
```

Machine sans GPU (rendu logiciel) : ouvrir `http://localhost:5173/?nofx` pour désactiver les
post-effets (désaturation, bloom) et retrouver un framerate jouable.

## Contrôles

| Touche | Action |
| --- | --- |
| ← → (ou A / D) | déplacer |
| Espace / W / ↑ | sauter (coyote time + jump buffer) |
| E ou simple contact | absorber une source de couleur |
| Clic gauche | projeter la couleur active vers le curseur |
| Q | mélanger les couleurs stockées |
| R | se vider de toute couleur (mode Gris : traverse les membranes, vulnérable) |
| 1 · 2 · 3 | sélectionner un slot |
| M | couper / rétablir le son |

## Mécaniques implémentées

- **Absorption / projection** : rouge = plateforme qui s'enflamme et monte, bleu = créature figée
  qui se liquéfie, vert = liane qui pousse en escalier.
- **Mélange chromatique** : rouge+bleu → violet (téléportation), rouge+jaune → orange (souffle),
  jaune+bleu → vert (croissance), les 3 primaires → blanc (invincibilité), vidage → gris.
- **Chrono-dégradation** : chaque couleur perd sa saturation (anneau autour d'Iris + slots du HUD),
  les mélanges et le blanc se dégradent plus vite.
- **Réflexion / réfraction** : prismes qui dévient les faisceaux vers les serrures chromatiques.
- **Contamination du Gris** : front de désaturation qui avance en temps réel (shader), drain une
  couleur au contact, game over quand Iris n'a plus rien à perdre.

## Architecture

```
src/
  main.ts                 config Phaser (WebGL, Arcade physics)
  scenes/                 Boot, Menu, Transition, Game
  entities/               Iris, GrayCreature, ColorGuardian, GrayFront
  mechanics/              ColorSystem, ChromoTimer, ProjectionSystem, RefractionSystem, GrayContamination
  world/                  DomainLoader + domains/*.json (scarlet, amber, sapphire)
  shaders/                desaturate / glow / refraction (GLSL) + pipelines Phaser
  narrative/              StoryManager + story_data.json
  ui/                     Hud
  utils/                  ColorMath, Textures (génération procédurale), ParticlePool, AudioEngine
```

Ajouter un domaine = ajouter un JSON dans `src/world/domains/` et le référencer dans `DomainLoader`.
