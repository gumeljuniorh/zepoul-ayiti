# ZEPOUL AYITI — Convention de dates

- Toute date visible ou saisie par un utilisateur doit être au format jour/mois/année, avec deux chiffres pour le jour et le mois et quatre pour l'année : **JJ/MM/AAAA** (14/12/2026). Ceci s'applique à l'ERP, au site, aux interfaces publiques, aux devis, factures, reçus, lettres, rapports, exports destinés à la lecture humaine et pages de vérification.
- Les champs de saisie ne doivent pas dépendre de l'ordre des dates de la langue du navigateur ou du système d'exploitation. Valider les dates calendaires et les convertir avant soumission.
- Conserver les dates internes, API et SQL en ISO 8601 (AAAA-MM-JJ), les horodatages techniques et les valeurs canoniques nécessaires aux signatures et empreintes. Afficher les dates/heures métier dans le fuseau America/Port-au-Prince lorsque pertinent. Ne jamais modifier des documents signés ou leur empreinte pour reformater une date.
- Appliquer la convention à toute nouvelle fonctionnalité et corriger progressivement les affichages existants avec tests des dates ambiguës (03/04/2026), années bissextiles, limites de période et compatibilité des API.
- Déployer selon le processus Staging → Tests → Validation Direction → Production. Cette convention ne constitue pas une certification de conformité de toutes les interfaces existantes.
