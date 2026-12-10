const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
export async function renderCommercial(root,kind){
 const customer=kind==='customers',columns=customer?[['id','Référence'],['name','Client'],['contact','Contact']]:[['day','Date'],['customer_id','Client'],['kind','Type'],['reference','Référence'],['status','Statut'],['amount_centimes','Montant']];
 const heading=el('h2',customer?'Clients':'Historique commercial'),status=el('p'),body=el('div'),controls=el('div'),prev=el('button','Précédent'),next=el('button','Suivant');
 status.setAttribute('role','status');prev.type=next.type='button';controls.append(prev,next);root.replaceChildren(heading,status,body,controls);
 let offset=0;
 async function load(n){prev.disabled=next.disabled=true;status.textContent='Chargement…';body.replaceChildren();
 try{const response=await fetch('/api/admin/'+(customer?'customers':'history')+'?offset='+n,{credentials:'same-origin',cache:'no-store'});if(!response.ok)throw Error();const data=await response.json();if(data.success!==true||!Array.isArray(data.rows))throw Error();
 const table=el('table'),head=el('thead'),tr=el('tr'),tbody=el('tbody');for(const [,label] of columns){const th=el('th',label);th.scope='col';tr.append(th)}head.append(tr);table.append(head,tbody);
 for(const row of data.rows){const tr=el('tr');for(const [key] of columns){const v=row[key];tr.append(el('td',key==='amount_centimes'&&Number.isSafeInteger(v)?new Intl.NumberFormat('fr-HT',{style:'currency',currency:'HTG'}).format(v/100):String(v??'—')))}tbody.append(tr)}
 body.append(table);offset=n;status.textContent=data.rows.length?'Résultats '+(n+1)+'–'+(n+data.rows.length):'Aucun enregistrement.';prev.disabled=n===0;next.disabled=data.nextOffset!==n+100;
 }catch{status.textContent='Données indisponibles ou accès non autorisé.';prev.disabled=n===0}}
 prev.addEventListener('click',()=>load(Math.max(0,offset-100)));next.addEventListener('click',()=>load(offset+100));await load(0);
}
