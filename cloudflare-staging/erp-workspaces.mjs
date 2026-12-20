// Shared lightweight navigation metadata; no DOM or feature-module imports.
export const workspaces={
 policy:['Droits par fonction','staff.manage','staff.manage'],
 'individual-policy':['Droits individuels','staff.manage','staff.manage'],
 suppliers:['Fournisseurs','procurement.read','procurement.write'],
 orders:['Gestion des commandes et facturation','commercial.read','commercial.write'],
 movements:['Mouvements de stock','stock.read','stock.write'],
 sales:['Ventes','finance.read','finance.write'],
 expenses:['Dépenses réglées','finance.read','finance.write'],
 payments:['Trésorerie · Encaissements','finance.read','payment.approve'],
 ledger:['Journal comptable','finance.read'],
 documents:['Validation de documents','documents.read','documents.write']
};
