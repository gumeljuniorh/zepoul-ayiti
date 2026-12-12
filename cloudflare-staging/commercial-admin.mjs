const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
export async function renderCommercial(root,kind,{getWriteHeaders,canEdit=true}={}){
 const customer=kind==='customers',columns=customer?[['id','Référence'],['name','Client'],['contact','Contact']]:[['day','Date'],['customer_id','Client'],['kind','Type'],['reference','Référence'],['status','Statut'],['amount_centimes','Montant']];
 const heading=el('h2',customer?'Clients':'Historique commercial'),status=el('p'),body=el('div'),controls=el('div'),prev=el('button','Précédent'),next=el('button','Suivant');
 status.setAttribute('role','status');prev.type=next.type='button';controls.append(prev,next);root.replaceChildren(heading,status,body,controls);
 let offset=0,editCustomer=null;
 if(customer&&typeof getWriteHeaders==='function'){
 const form=el('form'),name=el('input'),contact=el('input'),submit=el('button','Enregistrer le client'),cancel=el('button','Annuler la modification'),feedback=el('p');
 const reason=el('input'),why=el('label','Motif de modification');
 why.append(reason);why.hidden=true;reason.minLength=5;reason.maxLength=500;
 let editing=null;cancel.type='button';cancel.hidden=true;
 cancel.addEventListener('click',()=>{if(submit.disabled)return;editing=null;why.hidden=true;reason.required=false;form.reset();cancel.hidden=true;submit.textContent='Enregistrer le client';feedback.textContent='';});
 editCustomer=row=>{if(submit.disabled)return;editing=row;why.hidden=false;reason.required=true;name.value=row.name;contact.value=row.contact||'';submit.textContent='Enregistrer la modification';cancel.hidden=false;feedback.textContent='Modification du client sélectionné.';name.focus();};
 name.required=true;name.maxLength=200;contact.maxLength=300;submit.type='submit';feedback.setAttribute('role','status');
 const nl=el('label','Nom du client'),cl=el('label','Contact (facultatif)');nl.append(name);cl.append(contact);form.append(nl,cl,why,submit,cancel,feedback);root.insertBefore(form,status);
 let pending=null;
 form.addEventListener('submit',async event=>{event.preventDefault();if(submit.disabled)return;const values={name:name.value.trim(),contact:contact.value.trim()};if(!values.name)return;if(editing)values.reason=reason.value.trim();const fingerprint=JSON.stringify({values,editing:editing?.id,revision:editing?.revision});if(!pending||pending.fingerprint!==fingerprint)pending={fingerprint,id:crypto.randomUUID()};submit.disabled=cancel.disabled=name.disabled=contact.disabled=true;feedback.textContent='Enregistrement…';try{const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const response=await fetch('/api/admin/customers',{method:editing?'PATCH':'POST',credentials:'same-origin',headers,body:JSON.stringify(editing?{...values,id:editing.id,revision:editing.revision,changeId:pending.id}:{...values,id:pending.id})});const result=await response.json();if(!response.ok||result.success!==true){if(response.status===409){feedback.textContent='La fiche a changé. Rechargez la liste avant de modifier à nouveau.';await load(offset);return;}throw Error();}pending=null;editing=null;why.hidden=true;reason.required=false;cancel.hidden=true;submit.textContent='Enregistrer le client';form.reset();feedback.textContent='Client enregistré.';await load(0)}catch{feedback.textContent='Enregistrement non confirmé. Réessayez sans modifier les champs pour conserver la référence.'}finally{submit.disabled=cancel.disabled=name.disabled=contact.disabled=false}});
 }
 async function load(n){prev.disabled=next.disabled=true;status.textContent='Chargement…';body.replaceChildren();
 try{const response=await fetch('/api/admin/'+(customer?'customers':'history')+'?offset='+n,{credentials:'same-origin',cache:'no-store'});if(!response.ok)throw Error();const data=await response.json();if(data.success!==true||!Array.isArray(data.rows))throw Error();
 const table=el('table'),head=el('thead'),tr=el('tr'),tbody=el('tbody');for(const [,label] of columns){const th=el('th',label);th.scope='col';tr.append(th)}if(editCustomer&&canEdit){const th=el('th','Actions');th.scope='col';tr.append(th);}head.append(tr);table.append(head,tbody);
 for(const row of data.rows){const tr=el('tr');for(const [key] of columns){const v=row[key];tr.append(el('td',key==='amount_centimes'&&Number.isSafeInteger(v)?new Intl.NumberFormat('fr-HT',{style:'currency',currency:'HTG'}).format(v/100):String(v??'—')))}if(editCustomer&&canEdit){const cell=el('td'),edit=el('button','Modifier');edit.type='button';edit.addEventListener('click',()=>editCustomer(row));cell.append(edit);tr.append(cell);}tbody.append(tr)}
 body.append(table);offset=n;status.textContent=data.rows.length?'Résultats '+(n+1)+'–'+(n+data.rows.length):'Aucun enregistrement.';prev.disabled=n===0;next.disabled=data.nextOffset!==n+100;
 }catch{status.textContent='Données indisponibles ou accès non autorisé.';prev.disabled=n===0}}
 prev.addEventListener('click',()=>load(Math.max(0,offset-100)));next.addEventListener('click',()=>load(offset+100));await load(0);
}
