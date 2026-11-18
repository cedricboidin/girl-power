# Idées : laisser les utilisateurs personnaliser leurs cartes

Notes de réflexion. État actuel (novembre 2026) : le site (`npm run dev`) tourne
entièrement dans le navigateur. Le niveau 1 est fait, sauf le point 2 et l'import
de polices : le schéma des réglages (`src/core/theme.ts`), la page « Style » et
les thèmes de départ (Girl Power, Classique, Nuit). La question « site ou
machine locale » est tranchée : un site statique, sans serveur, où chaque jeu
reste dans le navigateur de la personne.

## Niveau 1 : des réglages faciles à modifier

1. **Un schéma des réglages.** Décrire chaque réglage de `DeckConfig` une seule
   fois : type (couleur, nombre avec min/max/pas, liste de choix, police,
   image), libellé en français, groupe, valeur par défaut. Ce schéma sert à
   générer le formulaire, à valider `deck.json` (une faute de frappe est
   aujourd'hui ignorée sans rien dire) et à documenter. Un réglage ajouté au
   code apparaît tout seul dans l'interface.
2. **Sortir les valeurs encore figées dans le code** (`src/core/cards.ts`) :
   boîtes des coins (`RANK_BOX`, `SMALL_SUIT_BOX`, `LARGE_SUIT_BOX`), écarts du
   nom (`NAME_GAP`, `JOKER_NAME_GAP`), forme du motif du dos.
3. **Une page « Style du jeu » dans l'aperçu**, comme l'éditeur du dos :
   formulaire par groupes (couleurs, polices, coins et nom, cadre et liseré,
   bande, pips, jokers), aperçu en direct de quelques cartes représentatives
   (As, 10, figure rouge, figure noire, joker, dos), enregistrement dans
   `deck.json`. Import de polices comme pour les images.
4. **Des thèmes de départ** (« Classique » fond blanc, « Nuit » comme Céleste) :
   on crée un jeu à partir d'un thème puis on ajuste.

## Niveau 2 : la liberté totale, même sur ce qui n'a pas été prévu

Idée principale : ne plus proposer des réglages, mais rendre modifiable la
façon dont la carte est construite.

### Gabarit en calques (recommandé, base de tout le reste)

L'ordre et la position des éléments (fond, liseré, image, pips, cadre, coins,
nom) sont aujourd'hui écrits en TypeScript. Ils deviendraient une description en
données (JSON) : une liste de **calques** (forme, texte, symbole, image) dont la
position, la taille, la couleur, l'opacité et la rotation sont libres, et dont
les valeurs peuvent dépendre de la carte (`{rang}`, `{symbole}`, `{nom}`,
couleur de la couleur, figure ou non…).

- Le générateur ne fait plus que lire et dessiner ce gabarit ; le design actuel
  devient le gabarit « Classique ».
- **Calques conditionnels** (« seulement les figures », « seulement le 7 de
  cœur ») pour les exceptions.
- **Calque SVG libre** (dessin fait dans Illustrator, Inkscape ou Figma) pour
  tout ce que les calques prévus ne savent pas faire.

### Assistant IA par-dessus

L'utilisateur décrit ce qu'il veut (« mets les noms en italique dorée et ajoute
des étoiles dans les coins ») ; Claude, via l'API, modifie le gabarit ; on
valide puis on affiche l'aperçu ; l'utilisateur garde ou annule. Fiable
seulement si le gabarit existe : l'IA modifie alors des données vérifiables, pas
du code.

### Code fourni par l'utilisateur

Un fichier de code par jeu qui modifie la génération : liberté totale, mais à
réserver à des utilisateurs qui lancent le projet sur leur machine. Sur un site,
exécuter le code de quelqu'un d'autre sur le serveur pose un vrai problème de
sécurité.

### Garde-fous indispensables

- Historique des versions et bouton « revenir au thème ».
- Contrôles automatiques : coins lisibles, éléments dans la zone imprimable,
  symbole présent sur chaque carte.
- Deux niveaux d'interface : réglages simples pour la plupart, gabarit pour les
  plus aventureux.

## Le site

Fait : site statique (GitHub Pages), rendu des SVG par le navigateur, jeux
gardés dans IndexedDB, export et import d'un jeu en zip, export pour
l'impression (PNG 600 dpi sRGB avec fond perdu) préparé dans le navigateur.
Pas de comptes ni de stockage en ligne : à envisager seulement si le partage
de jeux entre personnes devient un besoin.

## Ordre conseillé

1. Gabarit en calques, en y transposant fidèlement le design actuel.
2. Brancher le schéma des réglages et la page « Style » sur le gabarit.
3. Assistant IA.

Le code fourni par l'utilisateur tournerait dans son propre navigateur : le
risque pour un serveur disparaît, mais un jeu partagé pourrait contenir du code
malveillant pour celui qui l'ouvre.
