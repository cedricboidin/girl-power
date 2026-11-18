# Girl Power

Le jeu de cartes **Girl Power** (52 cartes, 2 jokers, verso et boîte), et
l'atelier qui le fabrique : un site où chacun peut changer les couleurs, mettre
ses propres images et télécharger les fichiers prêts pour l'impression chez
[meinspiel.de](https://www.meinspiel.de) (cartes 59 × 91 mm, boîte
« Spielkarten-Box 1 »).

Le site fonctionne entièrement dans le navigateur : les images et les réglages
restent sur l'ordinateur de la personne, rien n'est envoyé sur un serveur.

## Le site

- **Le jeu** : les 54 cartes et le verso, telles qu'elles seront une fois découpées.
- **Style** : thèmes de départ (Girl Power, Classique, Nuit) et tous les réglages :
  couleur de chaque enseigne, fond, cadre, bandeau des figures, prénoms, jokers…
- **Figures** : l'image de chaque figure et des jokers, la bande qui sépare les deux
  moitiés, le prénom, le zoom.
- **Verso** : une image (avec placement automatique du motif et d'une marge) ou un
  motif simple.
- **Boîte** : une image toute prête du couvercle (gabarit téléchargeable) ou un
  couvercle composé automatiquement.
- **Imprimer** : vérifie la résolution des images et prépare un zip avec les 54 faces,
  le verso et la boîte, à 600 dpi, sRGB, avec le fond perdu.
- **Mon jeu** : export et import du jeu complet (.zip), jeu vierge, retour au jeu
  Girl Power.

## Développer

```sh
npm install
npm run dev          # le site sur http://localhost:5173
npm run build        # le site statique dans dist/
npm test             # tests (logique, rendu comparé aux images de référence)
npm run test:browser # le site dans Chrome et WebKit (Playwright)
npm run print -- girlpower   # les fichiers d'impression dans print/girlpower/
```

En développement, la page **Mon jeu** propose aussi « Enregistrer dans le dépôt » :
le jeu modifié dans le site est écrit dans `public/decks/girlpower/`.

Les tests de rendu comparent les cartes à des images de référence
(`tests/references/`). Après un changement voulu de l'apparence :
`UPDATE_REFERENCES=1 npm test`.

### Organisation

- `src/core/` : la logique commune, sans Node ni navigateur. Les cartes, le verso et
  la boîte y sont dessinés en SVG (`cards.ts`, `box.ts`), à partir des réglages
  (`config.ts`, décrits pour l'interface dans `theme.ts`) et des figures.
- `src/node/` : le rendu avec sharp et l'export d'impression en ligne de commande.
- `src/web/` : le site (Preact), qui dessine les mêmes SVG dans le navigateur.
- `public/` : les polices et le jeu Girl Power, servis tels quels par le site.

## Publier sur GitHub Pages

`npm run build` produit un site statique dans `dist/`, qui fonctionne depuis
n'importe quel dossier. Le workflow `.github/workflows/pages.yml` le publie à chaque
push sur `main`, une fois GitHub Pages activé dans les réglages du dépôt
(Settings › Pages › Source : GitHub Actions).

## Licence

Code sous licence MIT (voir `LICENSE`). Polices : Bitstream Charter et DejaVu Sans,
voir leurs licences dans `public/fonts/`. Les images du jeu Girl Power ont été
créées pour ce projet.
