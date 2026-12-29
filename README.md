# Girl Power

## Pourquoi ce jeu

Tout a commencé lorsque j'ai voulu apprendre à ma fille de 5 ans à jouer aux cartes. Quand il a fallu lui expliquer la
valeur des figures, je me suis senti mal à l'aise : le roi est le plus fort, plus fort que la dame... parce que c'est normal ! 😳

Difficile de le justifier autrement que par notre société patriarcale, qui a depuis longtemps placé l'homme au-dessus de la femme, ce que nous essayons justement de combattre dans notre éducation familiale !

J'ai donc décidé de proposer un jeu de cartes alternatif, où le genre de toutes les figures est inversé. Il remet en cause la hiérarchie existante et montre qu'une alternative existe !

## Les honneurs : **R**eines, **D**ucs et **V**alettes

Pour ne pas perdre les adultes et les plus vieilles générations, j'ai décidé de garder les symboles actuels: le **R** pour la **R**eine, le **D** pour le **D**uc, le **V** pour la **V**alette (et oui, pourquoi ne pas féminiser certains noms 😄). Vous verrez qu'appeler une Reine une Reine et un Duc un Duc est déjà un exercice difficile. 😅

![Les douze figures du jeu Girl Power](docs/images/honneurs.png)

Et merci aux nouvelles technos d'IA qui m'ont permis de générer ces figures quasi-telles que je les imaginais !

## L'imprimer

Le jeu complet (52 cartes, 2 jokers, verso et boîte) est prêt à être imprimé
chez [meinspiel.de](https://www.meinspiel.de) : cartes à jouer au format
59 × 91 mm.

Sur le site de [**l'atelier**](https://cedricboidin.github.io/girl-power/), la page **Imprimer** prépare un zip avec les 54 faces, le verso et la boîte (600 dpi, sRGB, avec le fond perdu), et explique comment passer la commande (c'est un peu compliqué car en allemand, je pourrais faire un tutoriel détaillé si besoin).

## Créer votre propre jeu

Le jeu Girl Power a été réalisé avec un atelier en ligne, que chacun peut utiliser pour créer un autre jeu : [**ouvrir l'atelier**](https://cedricboidin.github.io/girl-power/).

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

