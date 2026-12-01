# Revue produit — La Donne (1er décembre 2026)

Faite avec la compétence `etabli-revue-produit`, en local (app servie telle quelle sur http://127.0.0.1:8807, site sur
http://127.0.0.1:8808), à l’ordinateur (1280 px) et au téléphone (375 px). Rien n’a été modifié dans l’application.
Version revue : `main` (`9a69cfb`).

> **Mise à jour (1er décembre 2026)** : le P0 et les constats 3 à 5 sont déjà réglés sur la branche
> `claude/site-ladonne-ad749f` (9 commits, pas encore fusionnée dans `main` ni publiée) : règles et « Maxence, tranche ça »
> sans compte, maquettes (rouge `#89111E`, haut de site couleur nuit, carte de Maxence), app selon l’appareil (onglets Parties,
> Jeux, Soirées, Compte), phrase sur l’écran d’accueil. Vérifié dans le navigateur au téléphone. La fusion dans `main` se fait
> sans conflit; elle publiera l’app en ligne (GitHub Pages) au prochain envoi.

## En bref

Le cœur de La Donne est très réussi : une fiche par jeu, une animation pas à pas, des sections courtes, et « Maxence, tranche ça »
pour régler les disputes de table. Mais **personne ne peut le voir sans compte** : à la première visite, l’app envoie tout de
suite à la page de connexion, puis affiche une barrière « Bienvenue… connectez-vous », alors que le site et l’app promettent
« Les règles sont ouvertes à tous, sans compte ». L’app n’a pas encore reçu les changements communs du 28 au 30 novembre
(résultat d’abord, maquettes, app selon l’appareil). L’idée la plus prometteuse : **le lien d’une fiche de jeu à partager**
avant la soirée (« voici les règles de Azul, 2 minutes »), qui amène les amis dans l’app.

## Ce qui accroche

| # | Écran | Problème | Gravité | Preuve |
|---|---|---|---|---|
| 1 | App, première visite | Envoi automatique vers la page de connexion du compte commun; au retour, barrière de Philippe sans autre choix que « Continuer ». Les règles ne sont **pas** ouvertes sans compte | **P0** | Vu au téléphone. `app.js` ligne ~583 : `HoldingAI.demarrer({ obligatoire: true })`, commentaire « compte obligatoire dans toutes les apps » (ancienne norme, remplacée par « résultat d’abord » le 29 novembre) |
| 2 | Site | Promesse contredite par l’app : « Les règles sont ouvertes à tous, sans compte » | P0 (lié au 1) | Texte du site |
| 3 | Site et app | Pas encore au style des maquettes : site blanc et bleu, sans haut de page couleur nuit, sans « Fait à L’Établi », sans carte de Maxence; app en vert feutre au lieu du rouge de marque `#89111E` | P1 | Vu; comparer avec `maquettes-letabli/LISEZMOI.md` |
| 4 | Site | La phrase sur l’écran d’accueil manque (« Sur téléphone et ordinateur ») : la règle du 28 novembre demande de dire qu’on l’ajoute à l’écran d’accueil sur téléphone | P2 | Texte du site |
| 5 | Écran de connexion | Le bouton dit « Continuer avec L’Établi » (la règle : « Continuer ») | P2 | `app.js` ligne 198 |
| 6 | Ton | Le site et l’app tutoient (« tu invites tes amis »), les autres apps vouvoient | P2 (choix à confirmer) | Vu |

Ce qui va bien (fiche Uno vue en masquant la barrière pour l’inspection) : animation claire, onglets de sections faciles au pouce,
rien ne déborde en largeur; carnet de points sur l’appareil; « Maxence, tranche ça » préparé d’avance, sans IA, qui marche hors
ligne : rien ne peut inventer une règle.

## Nouvelles fonctions

| Idée | Pour qui | Valeur | Effort | Comment vérifier |
|---|---|---|---|---|
| **Règles ouvertes sans compte** (le compte seulement pour le groupe et les soirées) | Tous les visiteurs | Très haute | Petit (retirer `obligatoire`, comme les autres apps) | Visiteurs qui ouvrent une fiche |
| **Partager une fiche de jeu** par lien ou texto, avant la soirée | Organisateurs | Haute, et fait connaître l’app | Petit | Ouvertures de fiches venues d’un partage |
| **« Quel jeu ce soir? »** : nombre de joueurs + durée + jeux qu’on a → 3 suggestions | Groupes | Haute | Petit (les filtres existent) | Utilisation du filtre |
| **Mode table** : écran qui reste allumé, gros caractères, minuterie de tour | À la table | Moyenne | Petit | — |
| **Plus de « tranche ça »** (Rami, Five Crowns, Skip-Bo, déjà prévu) | Joueurs | Moyenne | Petit | Questions ouvertes |

## Donner envie de revenir

**Idées saines** :
- **La prochaine soirée** en haut de l’app, avec qui vient et les jeux prévus.
- **Carnet de la soirée** : les points et le gagnant gardés, « revanche le mois prochain? » proposé à l’organisateur.
- **Nouveau jeu du mois** ajouté aux fiches (contenu frais, sans notification obligatoire).
- **Inviter ses amis** : c’est l’organisateur qui envoie le texto depuis son téléphone (comme aujourd’hui).

**Idées écartées** :
- Notifications à chaque réponse d’un ami : en rafale; préférer un résumé quand tout le monde a répondu.
- Classements publics entre amis avec séries de victoires : peut créer de la pression et des chicanes.
- Textos envoyés par l’app aux amis sans que l’organisateur les envoie lui-même : loi anti-pourriel.

## Priorités

- **P0** : règles ouvertes sans compte (résultat d’abord).
- **P1** : passer aux maquettes et à « l’app selon l’appareil »; partager une fiche de jeu; « Quel jeu ce soir? ».
- **P2** : phrase de l’écran d’accueil; bouton « Continuer »; tutoiement à confirmer; mode table.

**Décisions pour François** : (1) garder le tutoiement pour La Donne (app de jeux entre amis) ou vouvoyer comme les autres?
(2) Les fiches nomment des jeux de marque (Uno, Azul, Five Crowns, Yahtzee) : à faire valider (les règles expliquées dans nos
mots sont en général permises, les noms et les images restent aux éditeurs).

## Limites

- **Vu** : site (ordinateur, téléphone), redirection vers la connexion, barrière de bienvenue, liste des jeux et fiche Uno
  (barrière masquée seulement dans mon navigateur, pour l’inspection).
- **Pas vu** : groupe, soirées, invitations par texto, ajout d’un jeu (compte requis), tablette.
- Données d’essai : aucune. Aucun compte créé.
