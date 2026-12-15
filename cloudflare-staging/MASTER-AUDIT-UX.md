# Master audit ergonomique — GL ZEPOUL PEYI
Date : 15 décembre 2026 · Environnement : Staging uniquement.
Référence initiale : c41b919032064779036d64efd44aeb2ad3002429.

## Contrat de modification
UX/UI uniquement : hiérarchie, lisibilité, navigation existante, présentation, responsive et libellés. Aucune mutation de D1, aucun changement de calcul, règles métier, autorisations, automatisations, API, authentification ou PDF. Pas de nouvelle écriture pour tester sur la base réelle de staging. Les tests d'écriture se font sur fixtures isolées. La Direction valide visuellement avant toute préparation Production.

## Registre de constats et corrections
| Domaine | Constat dans le code examiné | Correction / étape | Statut |
|---|---|---|---|
| Navigation | Modules regroupés dans la barre latérale ; raccourcis stock et cheptel existants | Conserver les routes et droits ; vérifier chaque rôle et mobile | Base inspectée, validation visuelle restante |
| Tableau de bord | Rentabilité, activité commerciale et graphiques développés dès l'ouverture, en plus des quatre KPI | Quatre KPI en tête, contrôles et anomalies visibles, analyses détaillées repliables | Correction candidate |
| Production | Collecte ouverte, alimentation derrière Suivi de l'élevage, historique et dépôt exposés simultanément | Vue du jour avec 4 chiffres/états ; collecte et alimentation accessibles par actions visibles ; kg affichés, distinction zéro/non saisi ; historique à la demande | Correction candidate |
| Cheptel | Actions auparavant enfouies dans un formulaire unique | Boutons directs sur l'écran existant ; conserve les contraintes lot/poulailler | Déployé dans la tranche précédente, validation visuelle restante |
| Stock / inventaire | Stock actuel sous le bilan filtré, table intrants large | Disponible en tête, filtres locaux, sections distinctes | Déployé dans la tranche précédente, validation visuelle restante |
| Devis | Recherche et liste peu structurées, actions dispersées | Bouton principal, barre de recherche, fiches et pagination identifiées | Correction candidate |
| Commandes | Dossier avec détails repliables mais nombreux éléments historiques et actions dans un même écran | Audit des étapes devis → paiement → remise ; examiner priorisation de l'action existante sans retirer les contrôles | Code inspecté, correction ciblée à définir |
| Factures / paiements | Liste avec état d'authentification et actions PDF ; historique de paiement lié au dossier | Examiner lecture de l'état, solde, pièce actualisée, aperçu et cas d'échec | Code inspecté, audit de parcours restant |
| Caisse | Plusieurs voies d'accès (registre, caisse individuelle, recherche facture) | Distinguer statut de caisse, solde, prochaine action, exceptions et clôture | Audit de parcours restant |
| Comptabilité | Onglets et mode simplifié/comptable existants ; filtres et soldes multiples | Conserver modes, rapprocher les filtres de leur contexte, vérifier la priorité des anomalies | Code inspecté, correction ciblée à définir |
| Approvisionnement / fournisseurs | Plusieurs sous-onglets, formulaires repliables et historiques | Examiner accès achat, réception, dette ; conserver enchaînements et calcul automatique | Audit de parcours restant |
| Paramètres / personnel | Formulaires de configuration et délégation existants | Prioriser consultation, modification explicite, confirmation et erreurs | Code inspecté, audit de parcours restant |
| Rapports / Verify / documents | Impression et PDF doivent rester classiques | Vérifier lisibilité écran, aperçu, accès au document, sans modifier la composition PDF | Audit restant |
| Responsive | CSS commun avec règles existantes selon modules | Ajustements écran seulement ; tests desktop, tablette, mobile et clavier | Correction candidate ; rendu réel à valider |

## Critères de recette
- Au premier écran : 3–5 indicateurs pertinents lorsque possible ; action principale immédiatement visible ; détails repliables et nommés.
- Toutes les alertes critiques et erreurs restent explicites ; aucun état inconnu présenté comme zéro.
- Aucune fonction supprimée, aucun champ obligatoire masqué dans un formulaire actif, aucun accès ajouté.
- Vérifier au minimum les rôles Direction, production, ventes, comptabilité, consultation ; résolution 390 / 768 / 1280 px.
- Parcours synthétiques : collecte multiple, alimentation (lot déduit, rapprochement sans double déduction, exception), entrée/mortalité, stock, devis → facture → paiement → remise, caisse, achats, clôture, consultation PDF.
- Contrôler le diff backend à zéro, tester la syntaxe des assets et les régressions existantes, vérifier la version staging cible. Aucun script de migration ou d'écriture D1 pendant le déploiement.
- Clôture du master audit seulement après recette de tous les parcours et validation visuelle Direction. La première tranche ne constitue pas la clôture du master audit.

## Tranche 2 — Commerce, caisse, comptabilité et fournisseurs
La tranche 1 a passé les tests et le déploiement isolé Staging (run 49569237613, version 217358e9-1cc0-45cc-8a79-beda025b06c1).
| Module | Constat | Correction candidate |
|---|---|---|
| Commandes | Montant, avance et solde apparaissent tard dans le dossier | Trois montants immédiatement sous l'identité du client ; inconnus non assimilés à zéro ; actions existantes mises en évidence |
| Caisse | État de la caisse et montants mêlés à l'historique filtré | État et solde en tête, comptage distinct, actions existantes visibles, historique bancaire séparé ; blocages préservés |
| Comptabilité | Graphiques et comparaisons occupent la vue d'ensemble | Quatre KPI et avertissement comptable en tête, soldes détaillés et graphiques repliables |
| Fournisseurs | Recherche et filtres après la liste | Recherche et filtres avant la liste ; aucune modification des données ou des actions |
Tests candidats : cas de caisse ouverte, fermée, non ouverte et clôture manquante ; zéro distingué d'une donnée absente ; montants de commande affichés sans inventer un solde. Les parcours avec authentification réelle, le rendu visuel par rôle, les documents/administration et l'ensemble des workflows restent à valider. Ne pas déclarer le master audit achevé.

## Tranche 3 — Administration, vérification et rapports
Tranche 2 validée et déployée sur Staging (run 49570247787, version 97895a1b-bafc-427c-b51e-2bc6ac64d503).
| Module | Constat | Correction candidate |
|---|---|---|
| Personnel | Invitation et formulaires de droits ouverts pour tous les comptes | Fiches avec nom, fonction, état ; invitation et modification explicites, protections du compte courant inchangées |
| Paramètres | Règles et formulaires multiples visibles simultanément ; ancien texte fixe sur les devis | Configuration réellement retournée en tête, sections de modification distinctes, suppression du libellé fixe non fiable (aucune règle modifiée) |
| Verify | Recherche, comparaison et révocation mélangées ; registre immédiatement visible | Recherche prioritaire, outils de comparaison et révocation séparés, registre accessible sur demande, mêmes contrôles et endpoints |
| Rapports | Tables larges et exports dispersés | Conteneurs adaptés aux petits écrans, actions d'export groupées ; génération PDF inchangée |
Recette candidate : contrôles synthétiques des droits existants et de la présentation des paramètres. Aucun changement d'API, de données, de PDF ou de permission. Restent à vérifier : parcours réels dans le navigateur, rendu mobile, documents et états d'erreur, exhaustivité des écrans. Ne pas clôturer l'audit sans validation visuelle.

## Tranche 4 — contrôle de cohérence et recette navigateur
Tranche 3 déployée (run 49571454021, version abc84a73-d43a-4f8c-9df3-274563fdd08d). Comparaison depuis le début de l'audit : les fichiers runtime backend sont inchangés, seuls les workflows d'infrastructure ont été ajoutés.
- Production : conserver en vue du jour les exceptions alimentation et les historiques non rapprochés ; ne pas les dissimuler dans les détails.
- Encaissements : présentation des filtres, soldes et avertissements sur la cohérence des factures.
- Tests : Chromium sur données fictives, trois largeurs (390, 768, 1280 px), cinq écrans (Production, Caisse, Personnel, Verify, Encaissements). Aucun appel vers le vrai ERP. Les tests ne remplacent pas la recette des parcours complets sur la session authentifiée.
- Test de collecte et suivi quotidien : sélection du formulaire par champ alimentation, plutôt que sa position dans l'ancien écran.
Statut : corrections candidates et recette technique à exécuter. Validation Direction et recette visuelle intégrale toujours nécessaires.

## Tranche 5 — continuité de navigation et recette étendue
Tranche 4 validée et déployée sur Staging (run 49572992619, version 5de2451b-af44-4dc3-aae6-43c7c8dd22fb). Résultats : 9 + 12 tests frontend, dont Chromium sur cinq écrans et trois largeurs, et 226 tests backend ; 247 réussis, 0 échec, 0 ignoré.
Constat complémentaire : les raccourcis de stock et du cheptel étaient ajoutés dans le conteneur que le module reconstruit après une opération. Le déplacement de cette barre dans son parent visuel conserve les mêmes routes et permissions lors du rafraîchissement. Aucun changement de traitement de collecte ou de données.
Recette candidate : 15 configurations d'écran (dont la navigation ERP complète) à trois largeurs, soit 45 configurations ; contrôle des alertes, de l'absence de débordement horizontal et du maintien des raccourcis après une collecte simulée, sans connexion au vrai ERP. La validation manuelle Direction dans une session authentifiée reste distincte.

### Résultat de recette technique — 15 décembre 2026
Premier run 49590574230 bloqué par une attente erronée du test : le compte stock seul ne doit pas voir Approvisionnement. Le test a été corrigé sans modifier la permission.
Run 49591188860 : succès intégral, version Staging c9c54f92-be18-4fd0-a045-6dc6f66b8bd8 ; frontend déployé d52fbaa727418631d2972aa62aff1b44ed322240 ; infrastructure adb9c17eae2fae02f4e2bb0bbd4eaaa3f46c384f.
261 tests réussis (9 + 26 frontend, 226 backend), aucun échec ni test ignoré. Les 45 configurations Chromium sur 15 écrans et trois largeurs sont incluses dans la suite frontend. Test de continuité des raccourcis après collecte simulée, contrôle des permissions, MFA, session et impression réussis. Aucun déploiement Production ni mutation D1.
**Statut : recette technique validée. Recette utilisateur authentifiée et validation Direction encore requises.** La couverture des fixtures n'établit pas à elle seule la qualité visuelle de tous les écrans avec les données réelles.
Checklist Direction : vérifier les actions principales et les alertes de chaque module ; ouvrir les détails ; contrôler la saisie quotidienne de l'alimentation, les mouvements du cheptel, la disponibilité du stock, le dossier commercial et l'aperçu de facture, la caisse, les rapports et les paramètres sur desktop et mobile. Ne pas créer de transactions fictives dans les registres opérationnels. Aucun passage Production sans validation explicite.

## Tranche 6 — Réduction des textes et simplification de la saisie dans tout le Master ERP
Demande Direction : réduire la charge de lecture et faciliter l'entrée des données, pas seulement le tableau de bord. Charte permanente : intitulés courts ; informations essentielles au premier plan ; champs facultatifs sur demande ; confirmations, alertes, erreurs et contrôles obligatoires conservés. Ne jamais inventer une donnée, supprimer une preuve nécessaire ni changer un calcul pour simplifier.
Corrections candidates : textes condensés dans Production, Stocks/Approvisionnement, Devis/Caisse, Clients, Commandes/Factures, Finance, Comptabilité, Verify, Paramètres, Marques officielles, Dashboard, Coûts et Rapprochement bancaire. Devis : coordonnées facultatives dans un volet fermé initialement ; client, quantité, prix et total prioritaires. Clients : volet de création fermé par défaut ; édition ouverte automatiquement sur demande ; informations facultatives toujours disponibles. Formulaires : rythme commun, champs en lecture seule identifiés, présentation mobile. Les données, endpoints, traitements, règles de validation, unités et PDF ne sont pas modifiés. Vérification navigateur étendue aux volets de saisie clients et devis, sans écriture réelle. Recette technique à exécuter, validation utilisateur authentifiée encore requise. La simplification de chaque écran non encore vérifié reste ouverte.

## Tranche 7 — simplification structurelle, à valider visuellement
Retour Direction : le visuel reste trop complexe malgré la réduction des textes. Tranche 6 déployée avec succès (run 49592998186, version 04ed32a6-ba36-4937-8f69-6ca8ef796a72 ; 261 tests réussis).
Constat : Accueil et Tableau de bord utilisaient la même composition (rapport + actions + alertes + détails). Le groupe Ventes mêlait vente, caisse, factures et remises.
Correction candidate : accueil orienté tâches, quatre actions rapides maximum, autres actions dans un volet ; file des tâches et avertissements conservés ; tableau de bord séparé, accessible depuis Accueil et Rapports. Caisse séparée de Ventes ; intitulés de navigation courts ; mêmes routes et droits. Interface sobre avec espace central et grille d'actions simple. Aucune écriture, migration, modification des API ou du traitement métier. Tests Chromium : vérifier l'Accueil distinct, les actions limitées, la présence des tâches et du lien Tableau de bord. Ne pas prétendre que tous les formulaires sont désormais validés visuellement : une recette utilisateur des écrans réels reste nécessaire avant Production.

## Tranche 8 — concentration sur une opération
Tranche 7 déployée et validée techniquement (run 49595524815, version 0ff6b6ee-6afc-4042-9053-98649766e3f2 ; 261/261 tests).
Corrections candidates : Production et Approvisionnement, volets de saisie mutuellement exclusifs par groupe natif, sans destruction des champs ni modification des traitements. Le bilan historique du cheptel est séparé du suivi quotidien ; les alertes alimentation restent visibles. Commandes : paiements et remises passés regroupés dans un historique repliable, sans retirer les accès aux pièces ni les avertissements d'authenticité. Moins de bordures autour des formulaires. Tests Chromium : bascule entre collecte et alimentation, conservation des quantités saisies et visibilité des alertes aux trois largeurs. Les vérifications réelles en session Direction restent nécessaires. Aucune migration, modification métier ou publication Production.

## Benchmark externe — fermes de pondeuses, 15 décembre 2026
Sources publiques (présentations des éditeurs, pas audit de leurs backends privés) :
- FarmLedger : https://www.sakiin.net/products/farmledger-poultry — saisie quotidienne par poulailler, œufs, pertes, aliments ; stock, vente, caisse et comptabilité intégrés.
- Flockera : https://flockera.com/en/solutions/layer — production par lot, indicateurs automatiques, vente par plateau liée au stock.
- PoultryPlan OptiLayers : https://www.poultryplan.com/solutions/optilayers — enregistrement technique séparé du pilotage et des rapports.
- LayerFlow : https://getlayerflow.com/ — saisie mobile au poulailler.
- Poultrya : https://poultrya.com/features/layer — données quotidiennes par bâtiment et calcul des indicateurs.
Priorité ergonomique : s'inspirer de la saisie quotidienne orientée métier de FarmLedger, sans importer des fonctions étrangères inutiles. Une vue Production du jour regroupe les actions existantes collecte, alimentation, mortalité ; chaque opération conserve son endpoint, sa confirmation et son état indépendant, notamment la collecte multiple, le suivi alimentation unique et le lot réel en cas de mortalité. Ne jamais rendre une déclaration groupée atomique par simple juxtaposition de POST ; ne pas répéter une opération confirmée. Étudier saisie kg avec conversion exacte en grammes et tests limites, sans modifier les unités internes. Réserver rapprochement, valorisation, identifiants techniques et paramètres aux vues spécialisées et rôles existants ; laisser les alertes et confirmations nécessaires visibles au moment de l'opération. Commerce : suivre le dossier existant depuis devis jusqu'à facture, paiement et remise ; ne pas créer de deuxième flux. Éviter d'ajouter classement des œufs, courbes de race, capteurs ou autres options non demandées. Recette réelle Direction requise.
Ce benchmark constitue une orientation de conception, non une preuve que ces modifications ont été implémentées ou que chaque interface concurrente a été testée en session authentifiée.

## Tranche 9 — application du benchmark pondeuses
Tranche 8 validée et déployée : run 49597820809, version 7f371e82-b4d6-4d5a-a96e-219962107565, 261/261 tests. 
Corrections candidates : Production regroupe collecte, alimentation et cheptel sous les opérations du jour. Saisie de l'aliment et des allocations par lot en kg (3 décimales maximum), conversion exacte en grammes entiers avant l'appel API inchangé. Indication calculée en g/poule ; aucune consommation inventée ; choix de lot et rapprochement obligatoires selon le cas. Les déclarations conservent leurs validations et confirmations séparées. Commande directe : formulaire de création prioritaire et historique filtrable dans un volet distinct pour les opérateurs autorisés à écrire ; consultation inchangée pour les lecteurs. 
Tests : limites de conversion, absence de double collecte, quantité et allocation réellement transmises, interface kg sur les trois largeurs. Aucune mutation de données ni changement des calculs internes, règles métier, PDF ou sécurité. L'extension du principe aux autres parcours et la recette réelle restent ouvertes.

## Tranche 10 — règle permanente : saisie en premier
Tranche 9 déployée (run 49599305688, version 130f87f5-3eb8-4473-a2fa-08d56f2863f1 ; 263/263 tests).
Demande Direction : les textes indicatifs et blocs de consultation ne doivent jamais repousser la saisie sous la ligne de flottaison. Ordre cible : titre court, alerte bloquante éventuelle, action/formulaire, résultat et validation, puis situation, historique, aide. Les écrans purement consultatifs conservent leurs indicateurs et filtres. 
Corrections candidates : Production, opérations au-dessus de la situation quotidienne ; alertes alimentation visibles. Achats de poules, réception placée avant bilan, lots et contrôles de préouverture ; ouverture automatique sur entrée Cheptel autorisée. Dépôt, opérations avant inventaire ; soldes comptables consultables en dessous ; propositions d'approvisionnement repliables. Raccourcis vers achat et paiement révèlent le vrai formulaire. Caisse, boutons puis formulaire au-dessus des soldes et de l'historique ; blocages de régularisation visibles. Devis, détails de validité et authentification dans un volet d'aide. Tests navigateur d'ordre DOM et accès direct aux champs prix et quantité, sans écriture réelle.
Pas de changement des permissions, validations, automatisations, données, API, backend ou imprimés. Les autres parcours doivent être revus selon cette règle, notamment les écrans comptables et administratifs en session réelle. Recette Direction toujours requise.
