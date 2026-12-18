# La Donne (anciennement Le Tapis) (app.ladonne.ai)

Les règles des jeux de cartes, de dominos, de dés et de société, expliquées en deux minutes et en animation. Puis on invite les amis et on fixe la soirée de jeux.

App installable (iPhone, Android, ordinateur), en français. Une app de la famille HoldingAI; personnage : **Mireille** (remplace Maxence depuis le 4 décembre 2026 ; portrait `img/mireille.webp`). « C'est à qui la donne ? » : le moment où la partie commence.

## Fermeture (depuis le 12 décembre 2026)

**L’app est fermée jusqu’à la fin du bêta** (décision de Francois, 12 décembre 2026; marche à suivre commune : `equipe-produit/fermeture-des-apps.md`). app.ladonne.ai montre seulement « La Donne arrive bientôt. On la peaufine avec nos testeurs. » avec un lien vers letabli.ai. Seuls `index.html` (page fermée) et `sw.js` (retire l’ancien cache des téléphones) ont changé, dans le commit « Fermeture de app.ladonne.ai ». Le reste du code, la base, les comptes et le site ladonne.ai sont gardés tels quels.

**Rouvrir** : annuler ce commit et publier (une commande, depuis le dépôt à jour) :

```
git revert --no-edit $(git log --format=%H --grep="^Fermeture de app.ladonne.ai" -1) && git push origin HEAD:main
```

Puis monter `CACHE` dans `sw.js` si on a changé l’app entre-temps.

## Le bêta (en préparation depuis le 14 décembre 2026)

Décision de Francois (14 décembre 2026) : mettre La Donne en bêta le plus vite possible. Plan du PM : `equipe-produit/produits/donne/plan-beta.md`.

- **Base d'essai** : projet Supabase « La Donne bêta » (`yeunemayvjikivhykzjg`, 10 $ par mois, accord de Francois du 14 décembre 2026), à côté de la vraie base « Le Tapis ».
  Même structure que la vraie base (schema.sql + migrations `mes_donnees` et `jeux_a_approuver`, comparée le 14 décembre), aucune donnée.
  **Toute migration se fait dans les deux bases** : d'abord la base d'essai, puis la vraie au moment de « publie ».
  Elle accepte le compte commun (Third-Party Auth > Custom OIDC, émetteur `https://wwakxuzuhmdmweluafiz.supabase.co/auth/v1`, réglé par Francois le 14 décembre 2026).
  Le client OAuth « La Donne » du compte commun accepte le retour sur `https://beta.ladonne.ai/` (accord de Francois, 14 décembre 2026).
- **beta.ladonne.ai** : Worker `donne-beta` (`wrangler.beta.jsonc`, `worker-beta.js`), servi depuis la branche **`beta`**, qui contient la vraie app
  (la fermeture d'app.ladonne.ai y est annulée). `config.js` choisit la base d'essai et le retour de connexion selon l'adresse.
  Réservé aux testeurs (code de testeur, console de L'Établi, onglet Comptes). L'**enveloppe bêta commune** (porte, filet, pastille, avis, accueil et missions)
  est servie par enveloppe.letabli.ai (dépôt `letabli-enveloppe`), branchée le 14 décembre 2026 : `worker-beta.js` importe `enveloppe-serveur.js` (copié tel quel). Fiches : `beta-fiche.js` et `beta-programme.js`. Mise en ligne : `bash outils/deployer-beta.sh`.
- **Monde d'essai** (`supabase/beta/20261214_monde_essai.sql`, base d'essai seulement) : `beta_accueillir` donne à chaque testeur « La gang de <prénom> »,
  5 amis fictifs (514-555-01xx) et une soirée proposée à deux dates; `beta_recommencer` (pastille) efface seulement ses essais.
- **Tout changement va d'abord sur `beta`** : faire le changement sur `beta`, l'envoyer, puis `bash outils/deployer-beta.sh`.
  **Attention : tant qu'app.ladonne.ai est fermée, ne jamais fusionner `beta` dans `main`** : la fusion rouvrirait la vraie app. Rouvrir est une décision de Francois.
- Francois est dans `admins` de la base d'essai (14 décembre 2026) : il approuve les jeux partagés par les testeurs. « Recommencer à neuf » ne l'en retire pas.
- Carnet par partie (14 décembre 2026, cahier des charges) : les parties sont gardées sur l'appareil dans `donne.parties` (une entrée par partie, avec son identifiant). Deux tables du même jeu ont chacune leur carnet ; on peut corriger une manche, terminer, faire une revanche, et un champ vide n'est plus compté pour 0. Les anciens carnets `rj-<jeu>` sont repris une seule fois, sans être effacés.
- Accueil des testeurs (essai des proches, du 2 au 9 janvier 2027 ; reporté par Francois le 18 décembre) : concept de Mireille, 3 bénéfices, 3 missions (choisir la date, former les tables, compter la première manche), 3 questions, puis départ dans une app vide (`beta_vider`, `supabase/beta/20261215_depart_vierge.sql`, base d'essai seulement). Pas de visite guidée (Pratique).

## Ce que fait l'app

- **Les règles** : 27 jeux (Rami, Petit train, Dame de pique, Five Crowns, Azul, Heat…), chacun avec une animation pas à pas, les sections de règles, une astuce et un **carnet de points** (gardé sur l'appareil). Ouvert à tous, sans compte.
- **Bêta : comme Le Fanion (16 décembre 2026)** : menu Accueil · Groupe · Soirée · Partie · Pari · Jeu · Réglage (tout au singulier, charte U13). **Accueil** : la bande à mon nom et ses compteurs, la prochaine chose à faire, les nouvelles des N derniers jours, les réponses manquantes (Relancer), les soirées qui attendent ma réponse, les autres sorties. **Groupe** (« Mes joueurs ») : la bande du groupe, À relancer, joueurs numérotés (en rouge sans compte), anciens joueurs. **Partie** (« Mes parties », comme « Ronde ») : mes invitations avec Oui / Non, puis En préparation, En attente de la partie, Terminées. **Pari** : une partie, une soirée ou la saison ; chacun accepte l'invitation et met le montant, l'organisateur déclare le gagnant, « Les comptes » disent qui doit quoi à qui (« Réglé »). Les paris vivent dans `donnees_groupe.data.paris` (aucune table de plus) ; La Donne ne touche jamais à l'argent.
- **Classement (bêta, 16 décembre 2026)** : entrée « Classement » du menu (« Cotes » au téléphone, faute de place). Sur la fiche d'un jeu, « Ta cote » de 1 à 5 étoiles. Trois classements : **Mes jeux** (mes cotes), **Ma gang** (moyenne des membres du groupe, avec leurs prénoms), **Tout le monde** (moyenne de toutes les cotes, sans nom, sans les amis fictifs du bêta). Base : table `cotes` et fonctions `coter`, `classement_groupe`, `classement_tous` (`supabase/migrations/20261216_cotes.sql`, appliquée à la base d'essai seulement ; **à appliquer à la vraie base avant de passer le bêta dans main**). Dans le monde d'essai, les 5 amis fictifs arrivent avec leurs cotes (`supabase/beta/20261216_cotes_monde_essai.sql`).
- **Les parties** : chaque carnet de points qui a des joueurs devient une partie (onglet Parties) : le pointage en grand, « Ajouter une manche », l'historique des manches et le lien vers les règles. De simples additions, aucun calcul par l'IA. À la première visite, « Essayer le pointage » ouvre un exemple : une partie de Rami déjà commencée.
- **L'app selon l'appareil** (gabarit commun de L'Établi) : onglets Accueil · Parties · Jeux · Soirées · Groupes. Ordinateur (1100 px et plus) : menu latéral rouge cœur, espace de travail, historique de la partie à droite. iPad paysage : liste des parties à gauche. iPad (700 à 1099 px) : les onglets dans l'en-tête. Téléphone : une colonne, onglets en bas, « Ajouter une manche » à portée du pouce.
- **La barre du haut** (barre commune de L'Établi) : toujours visible ; à gauche le logo, Mireille, le nom et une phrase ; à droite l'ampoule (« Une idée? »), le point d'interrogation (« Questions et problèmes ») et le rond du compte (initiales). L'ampoule et le point d'interrogation ouvrent une petite fenêtre sur place (`aide.js`, identique dans toutes les apps : ne pas le modifier ici seulement) ; les messages vont dans la table `idees` du compte commun.
- **Mireille, tranche ça** : sur les fiches d'Uno, de Dame de pique, de Yahtzee et d'Azul, un bouton ouvre les questions qui causent des disputes à la table (« Peut-on empiler deux +2 ? »). Mireille répond en une ou deux phrases : la règle officielle, sa source (livret de l'éditeur, ou règle classique pour les jeux traditionnels) et la variante courante s'il y en a une. Réponses préparées d'avance dans `jeux.js` (`TRANCHE`) : pas d'IA, pas de réseau, marche hors ligne.
- **La banque de jeux** (Banque › Jeux, comme la banque de terrains du Fanion) : chaque jeu en carte (photo, descriptif, joueurs, durée, étiquettes). Un organisateur **demande l’ajout d’un nouveau jeu** (nom, site de l’éditeur, photos du livret réduites) : table `jeux_proposes`. L’**équipe** (table `admins`) voit les demandes reçues, écrit les règles (le formulaire « Ajouter un jeu » prérempli) ou refuse ; Mireille prépare ensuite une **fiche** (descriptif et photo avec leur source) par la fonction `fiche-jeu` (Claude Sonnet 5.5, recherche web, environ 0,25 $ US par fiche, réservée à l’équipe, secret `ANTHROPIC_API_KEY`) : elle reste « proposée » jusqu’à ce que l’équipe l’accepte.
- **Ajouter un jeu** : toute personne connectée peut partager les règles d'un jeu. Elles sont visibles par tous; seul l'auteur peut les modifier ou les supprimer.
- **Le groupe** : on crée son groupe, on ajoute ses amis par prénom et cellulaire, puis on leur envoie l'invitation par texto (lien `?joueur=…`). L'ami se connecte avec ce même cellulaire et arrive directement dans le groupe. Le propriétaire peut nommer des organisateurs.
- **La banque de joueurs** (Banque › Joueurs, comme Le Fanion) : statut de chacun (« Confirmé » quand son compte est créé, « En attente » sinon), texto d'invitation, importation d'un fichier Excel ou CSV (nom et cellulaire), doublons signalés, retrait en lot. Un joueur retiré va dans les **anciens joueurs** (gardés dans `donnees_groupe.data.anciens` : nom, cellulaire, date) : le propriétaire peut le remettre ou l'oublier.
- **Les soirées** : on propose une ou plusieurs dates, un lieu, un nombre de places et les jeux au programme. Chacun répond oui, peut-être ou non pour chaque date; l'organisateur choisit la date. Relance par texto de ceux qui n'ont pas répondu, partage de l'invitation, ajout au calendrier (.ics), jeux possibles selon le nombre de « oui ». Les réponses arrivent en direct. Comme les Parties du Fanion : une **date limite pour répondre** (`data.limite` ; après, « Réponses fermées »), un **rappel** groupé à ceux qui n'ont pas répondu, et **« Former les tables »** : les « oui » de la date retenue sont répartis au hasard en tables selon le nombre de joueurs du jeu choisi (`data.tables`), chacun peut être déplacé à la main, et **« Jouer »** ouvre le carnet de points de la table.

## Comment c'est bâti

| Morceau | Où | Remarque |
|---|---|---|
| App (fichiers à la racine) | GitHub Pages, domaine `app.ladonne.ai` (`CNAME`; anciennement app.letapis.ai) | aucune étape de compilation; pousser sur `main` met en ligne |
| Règles et animations | `jeux.js` | `G` = fiches, `SCN` = étapes d'animation |
| Base de données | Supabase, projet **Le Tapis** (`uwfnwnreohdyaxainvna`) | tables `groupes`, `joueurs`, `telephones`, `liens`, `soirees`, `jeux`; règles RLS + fonctions `creer_groupe`, `relier_joueur`, `mes_groupes`, `soiree_maj`…; structure complète dans `supabase/schema.sql` |
| Comptes | Supabase, projet **HoldingAI Compte** (`wwakxuzuhmdmweluafiz`), client OAuth « Le Tapis » | `holdingai.js` (identique dans toutes les apps); Le Tapis accepte ses jetons (Third-Party Auth > Custom OIDC) |

Un joueur est reconnu par le cellulaire de son compte HoldingAI : `mes_groupes()` trouve les groupes où ce numéro est inscrit, `relier_joueur()` l'y relie.

## Mise en ligne

1. **Domaine** : `ladonne.ai` (Cloudflare, acheté le 2026-11-26) : enregistrement DNS `CNAME app → francoisgaouette-source.github.io`, en « DNS only » (nuage gris) pour que GitHub émette le certificat.
2. **GitHub** : dépôt `la-donne` (autrefois `le-tapis`) > Settings > Pages > Source : `main`, dossier `/` (racine). Le domaine personnalisé `app.ladonne.ai` vient du fichier `CNAME`. Cocher « Enforce HTTPS » quand GitHub l'offre.
3. **Le site** (`ladonne.ai`) : la page de présentation est dans `site/`, au gabarit commun des sites de L'Établi. Elle se publie à part sur Cloudflare avec `npx wrangler deploy -c wrangler.site.jsonc` (www renvoie vers ladonne.ai).
4. Installer sur le téléphone : Safari > Partager > **Sur l'écran d'accueil** (iPhone); Chrome > ⋮ > **Installer l'application** (Android). « Résultat d'abord » (règle commune de L'Établi) : les règles, les animations, « Mireille, tranche ça » et le carnet de points s'ouvrent tout de suite, dans le navigateur, sans compte ni installation. Le compte se demande quand on veut garder quelque chose (groupe, soirées, règles partagées) et la connexion se fait dans le navigateur : aucune app n'oblige plus à s'installer (règle commune du 10 décembre 2026). Les étapes pour ajouter La Donne à l'écran d'accueil sont dans les Réglages, après « Se déconnecter » (`reglages.js`, caché si l'app est déjà installée). `installer.js` et `reglages.js` sont identiques dans toutes les apps de L'Établi. L'ami invité par texto (`?joueur=`) va droit à la connexion. Sur ordinateur, l'app s'ouvre dans le navigateur.

## À faire ensuite

- **Après l'essai des proches (9 janvier 2027) : l'annulation efface vraiment les données** (décision de Francois, 18 décembre ; charte U4). Fonction serveur d'effacement (security definer, limitée à `auth.jwt()->>'sub'`), tout de suite au gratuit, à la fin de la période payée au payant (pg_cron ou vérification au retour), branchée dans `o.effacer({ apres })` du Réglage commun (référence : `maquettes-letabli/commun/reglages.js`). Règle commune (charte U4, comme Le Commis) : seul dans sa gang, tout est effacé ; gang partagée, la personne la quitte et les autres gardent tout (soirées, parties, points, paris) ; au payant, colonne `effacer_le` et tâche de nuit. La propriété de la gang passe au membre le plus ancien (décidé par Francois, 18 décembre). Son oui reste à demander avant la mise en ligne. Essai dans une transaction annulée, puis le oui de Francois avant la mise en ligne.
- Notifications quand une soirée est proposée ou qu'une date est choisie.
- « Mireille, tranche ça » : ajouter des questions pour d'autres jeux (Rami, 5 Crowns, Skip-Bo…).
