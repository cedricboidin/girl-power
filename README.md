# Girl Power

## Pourquoi ce jeu

Tout est parti d'une leçon de cartes avec ma fille. Au moment d'expliquer la  
valeur des figures, je me suis senti mal à l'aise : le roi bat la dame, et c'est le  
cas dans presque tous les jeux de cartes. Difficile de le justifier autrement que  
par notre histoire, celle d'une société patriarcale qui a toujours placé l'homme  
au-dessus de la femme, ce qu'on essaie de combattre dans notre éducation !  

J'ai donc décidé d'y remédier en créant un jeu inversé, pour proposer une autre
vision. Dans **Girl Power**, la carte la plus forte est une reine.

## Les honneurs : **R**eines, **D**ucs et **V**alettes

![Les douze figures du jeu Girl Power](docs/images/honneurs.png)

## L'imprimer

Le jeu complet (52 cartes, 2 jokers, verso et boîte) est prêt à être imprimé
chez [meinspiel.de](https://www.meinspiel.de) : cartes à jouer au format
59 × 91 mm et boîte « Spielkarten-Box 1 ».

Sur le site, la page **Imprimer** prépare un zip avec les 54 faces, le verso et la
boîte (600 dpi, sRGB, avec le fond perdu), et explique comment passer la commande.

## Créer votre propre jeu

Le jeu Girl Power est fait avec un atelier en ligne, que chacun peut utiliser pour
créer un autre jeu : [**ouvrir l'atelier**](https://cedricboidin.github.io/girl-power/).

Vous pouvez imprimer votre jeu sur [meinspiel.de](https://www.meinspiel.de) de la même manière que le jeu Girl Power.

## Pour les développeurs

### Développer

```sh
npm install
npm run dev          # le site sur http://localhost:5173
npm run build        # le site statique dans dist/
npm test             # tests (logique, rendu comparé aux images de référence)
npm run test:browser # le site dans Chrome et WebKit (Playwright)
npm run print -- girlpower   # les fichiers d'impression dans print/girlpower/
```

