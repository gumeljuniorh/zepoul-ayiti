const names={balance:"Bilan comptable",income:"Compte de résultat",trial:"Balance générale"};
const labels={assets_centimes:"Actif",liabilities_centimes:"Passif",equity_including_result_centimes:"Capitaux propres, résultat inclus",revenue_centimes:"Produits",expense_centimes:"Charges",result_centimes:"Résultat",code:"Compte",name:"Libellé",kind:"Nature",debit_centimes:"Débit",credit_centimes:"Crédit"};
const money=new Intl.NumberFormat("fr-HT",{style:"currency",currency:"HTG"});
export async function renderStatement(container,report){
 if(!Object.hasOwn(names,report))throw Error("invalid report");
 container.replaceChildren();
 const heading=document.createElement("h2");heading.textContent=names[report];container.append(heading);
 const status=document.createElement("p");status.textContent="GL Zepoul Peyi — Cumul historique, état provisoire non certifié.";container.append(status);
 const endpoint="/api/admin/statements?report="+encodeURIComponent(report);
 try{
 const response=await fetch(endpoint,{credentials:"same-origin",cache:"no-store"});
 if(!response.ok)throw Error("unavailable");
 const data=await response.json();
 if(data.success!==true||data.currency!=="HTG"||!Array.isArray(data.rows))throw Error("invalid report");
 const columns=Object.keys(data.rows[0]||{}),table=document.createElement("table"),head=table.createTHead().insertRow();
 for(const key of columns){const th=document.createElement("th");th.scope="col";th.textContent=labels[key]||key;head.append(th);}
 const body=table.createTBody();
 for(const row of data.rows){const tr=body.insertRow();for(const key of columns){const v=row[key];tr.insertCell().textContent=v==null?"Non disponible":key.endsWith("_centimes")&&typeof v==="number"?money.format(v/100):String(v);}}
 container.append(table);
 const csv=document.createElement("a");csv.href=endpoint+"&format=csv";csv.textContent="Exporter CSV";container.append(csv);
 const print=document.createElement("button");print.type="button";print.textContent="Imprimer / Enregistrer en PDF";print.addEventListener("click",()=>window.print());container.append(print);
 }catch{status.textContent="Rapport indisponible ou accès non autorisé.";}
}
