# GL ZEPOUL PEYI · Règles de présentation

Tout nouveau document ERP doit conserver la référence métier de sa source, les montants en centimes et la distinction entre zéro et absence de donnée. Réserver les données synthétiques aux essais. Toute modification vise les créations futures. Lire les archives telles quelles et contrôler leur empreinte.

## Papier et composition

US Letter 612 × 792 pt. Marges courantes de 58 pt pour les rapports. Sur les actes commerciaux, garder le retrait du modèle approuvé de 70 pt. Logo jaune de 48 à 55 pt à gauche, raison sociale et marque, coordonnées officielles à droite. Filet marine fin avec un accent or. Sur les pages suivantes des rapports, rappeler seulement l’émetteur, la période et le titre. Pied de page discret avec lieu, pagination et statut approprié.

Helvetica ou Arial. Titres 16 à 18 pt, sections 11 à 13 pt, corps 10 à 11 pt, tableaux 9 à 10 pt, mentions 8 à 9 pt. Marine #102849, anthracite #212630, gris #4D5C70, or #C8A12F, blanc. Les filets séparent les lignes. Aligner les nombres à droite, grouper les milliers par espaces, utiliser la virgule et indiquer HTG. Afficher les dates en français. Le jour commercial suit America/Port-au-Prince.

## Circuits

- Rapports via reportPdf dans statements.mjs. Composer le rapport de direction par thème. Répéter les colonnes, garder les lignes entières et les totaux avec les dernières données. Les états provisoires restent explicitement non certifiés.
- Devis via /api/admin/quotes. Utiliser la référence serveur DEV-JJMMAA-NNN. Pour les archives, préserver la référence historique. Ne jamais utiliser le formulaire public pour produire le devis ERP.
- Factures, reçus et remises via native-document-source.mjs. Respecter les unités et la source comptable. Correspondance via document-compose.mjs. Préserver le corps original et réserver la zone de validation.
- En cas d’autorisation, signature à gauche, cachet adjacent, QR et lien du registre à droite. Aucune marque de substitution. Les aperçus utilisent verification/pdf-preview.mjs. Contrôler le fichier archivé, son téléchargement et la source imprimable.

## Interface et recette

erp-shell.css définit la présentation commune. Navigation structurée, tableaux à filets fins, boutons de 36 px et 44 px sur écran étroit, rayons de 2 px, focus visible. Préserver les erreurs et les contrôles de droits. Avant livraison, vérifier Chromium sur écran étroit et large, Poppler, les dates, les changements de jour, les données manquantes, le QR et les empreintes. Refuser la mise en service publique sans validation du registre.
