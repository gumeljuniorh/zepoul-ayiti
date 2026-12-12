const capabilities={'commercial.write':'Clients, fournisseurs et commandes','finance.write':'Ventes et dépenses','payment.approve':'Encaissements','stock.write':'Production et pertes','handover.write':'Remises','documents.write':'Approbation de documents'};
const roles={sales:'Ventes',accountant:'Comptabilité',production:'Production',administrator:'Administration'};
export const workspaces={
 policy:['Droits par fonction','staff.manage','staff.manage'],
 'individual-policy':['Droits individuels','staff.manage','staff.manage'],
 suppliers:['Fournisseurs','commercial.read','commercial.write'],
 orders:['Suivi et facturation','commercial.read','commercial.write'],
 movements:['Mouvements de stock','stock.read','stock.write'],
 sales:['Ventes','finance.read','finance.write'],
 expenses:['Dépenses réglées','finance.read','finance.write'],
 payments:['Trésorerie · Encaissements','finance.read','payment.approve'],
 ledger:['Journal comptable','finance.read'],
 documents:['Validation de documents','documents.read','documents.write']
};
const labels={role:'Fonction',display_name:'Collaborateur',disabled:'Droits suspendus',role_disabled:'Suspensions par fonction',effective_disabled:'Suspensions effectives',reason:'Motif (obligatoire)',id:'Référence',name:'Nom',contact:'Contact',revision:'Version',archived:'Archivé',customer_id:'Client',day:'Date',status:'État',eggs:'Œufs',price:'Prix unitaire (centimes)',unit_price_centimes:'Prix unitaire',invoice_id:'Facture',handover_mode:'Remise',delivery_fee_centimes:'Livraison',total_centimes:'Total',approved_at:'Validation',balance:'Solde',amount_centimes:'Montant',category:'Libellé',source_ref:'Justificatif',account_code:'Compte',debit:'Débit',credit:'Crédit',kind:'Type',eggs_delta:'Variation',document_kind:'Type',record_id:'Source',document_sha256:'Empreinte SHA-256',cash:'Trésorerie',amount:'Montant (centimes HTG)',account:'Compte de charge',reference:'Référence unique',hash:'Document PDF'};
const translations={confirmed:'Confirmée',fulfilled:'Livrée',draft:'Brouillon',pickup:'Retrait',delivery:'Livraison',sale:'Vente',loss:'Perte',return:'Retour',adjustment:'Correction',invoice:'Facture',payment:'Paiement',production:'Production'};
const choices={cash:{101:'Caisse',102:'Banque HTG'},account:{520:'Transport',521:'Administration',522:'Sécurité',523:'Énergie et eau',524:'Entretien',525:'Télécommunications',526:'Services professionnels',527:'Frais bancaires',529:'Intérêts'},kind:{invoice:'Facture',payment:'Paiement',pickup:'Retrait',delivery:'Livraison'}};
const money=new Intl.NumberFormat('fr-FR',{style:'currency',currency:'HTG'});
function element(tag,text=''){const node=document.createElement(tag);node.textContent=text;return node}
function value(key,v){
 if(key==='role')return roles[v];
 if(['disabled','role_disabled','effective_disabled'].includes(key))return Array.isArray(v)?v.map(p=>capabilities[p]||p).join(', ')||'Aucun':'Non disponible';
 if(v==null)return '—';
 if(key==='archived')return v?'Oui':'Non';
 if(key.endsWith('_centimes')||['balance','debit','credit'].includes(key))return money.format(v/100);
 return ['kind','document_kind','status','handover_mode'].includes(key)&&Object.hasOwn(translations,v)?translations[v]:String(v);
}
const url=action=>'/api/admin/operations?action='+action;
export async function renderWorkspace(root,key,permissions,getWriteHeaders,notice=''){
 const [title,,right]=workspaces[key];
 const writable=permissions.has(right)&&typeof getWriteHeaders==='function';
 const status=element('p',notice),editor=element('div'),list=element('div');
 status.setAttribute('role','status');list.className='records';
 root.replaceChildren(element('h2',title),status,editor,list);
 const res=await fetch(url(key),{credentials:'same-origin',cache:'no-store'});
 const data=await res.json();
 if(!res.ok||!data.success){status.textContent=data.message||'Accès refusé. Vérifiez votre session.';return}
 function action(parent,title,op,fields=[],row={}){
  if(!writable)return;
  const open=element('button',title);open.type='button';parent.append(open);
  open.onclick=()=>{
   const form=element('form'),inputs={},error=element('p');
   form.className='operation';error.setAttribute('role','alert');
   form.append(element('h3',title),element('p',row.id||''));
   const requestId=crypto.randomUUID();
   for(const field of fields){
    const label=element('label',labels[field]),input=element(choices[field]?'select':'input');
    inputs[field]=input;input.name=field;input.required=true;
    if(choices[field]){
     for(const [code,text] of Object.entries(choices[field])){
      const option=element('option',text);option.value=code;input.append(option);
     }
    }else if(['eggs','price','amount'].includes(field)){
     input.type='number';input.min='1';input.step='1';input.value=(field==='price'?row.unit_price_centimes:row[field])??'';
     if(field==='amount'&&row.balance)input.max=row.balance;
    }else if(field==='hash'){input.type='file';input.accept='application/pdf'}
    else{input.maxLength=128;input.value=row[field]??''}
    label.append(input);form.append(label);
   }
   if(['configure','configure-individual'].includes(op)){
    form.append(element('p',roles[row.role]+(op==='configure'?' · Cochez les droits autorisés pour tous les membres de cette fonction.':' · Cochez les droits non suspendus individuellement. Les restrictions de la fonction restent applicables.')));
    for(const permission of row.available){
     const label=element('label',capabilities[permission]),check=element('input');
     check.type='checkbox';check.checked=!row.disabled.includes(permission);check.value=permission;
     label.append(check);form.append(label);
    }
   }
   const save=element('button','Confirmer'),close=element('button','Fermer');
   close.type='button';close.onclick=()=>editor.replaceChildren();
   form.append(error,save,close);editor.replaceChildren(form);
   form.querySelector('input,select,button').focus();
   form.onsubmit=async event=>{
    event.preventDefault();if(save.disabled)return;
    save.disabled=close.disabled=true;error.textContent='';
    const body={requestId,revision:row.revision??0,id:row.id??requestId};
    if(['configure','configure-individual'].includes(op))Object.assign(body,{role:row.role,disabled:Array.from(form.querySelectorAll('input[type=checkbox]:not(:checked)'),input=>input.value)});
    if(['archive','restore'].includes(op))Object.assign(body,{name:row.name,contact:row.contact});
    if(op==='delete-draft')body.snapshot=Object.fromEntries(['customer_id','day','eggs','unit_price_centimes','handover_mode','delivery_fee_centimes'].map(k=>[k,row[k]]));
    if(op==='cancel')Object.assign(body,{status:row.status,invoice_id:row.invoice_id});
    try{
     for(const [name,input] of Object.entries(inputs)){
      if(name==='hash'){
       const file=input.files[0];
       if(file.size>20_000_000||await file.slice(0,5).text()!=='%PDF-'){error.textContent='PDF valide de 20 Mo maximum requis.';return}
       const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
       body.hash=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
      }else body[name]=input.type==='number'?input.valueAsNumber:input.value.trim();
     }
     const headers=await getWriteHeaders();
     const response=await fetch(op==='confirm'?'/api/admin/orders/confirm':url(op),{method:'POST',credentials:'same-origin',headers:{...headers,'content-type':'application/json'},body:JSON.stringify(body)});
     const result=await response.json();
     if(!response.ok||!result.success){error.textContent=result.message||(response.status===403?'Autorisation refusée.':'Opération refusée. Vérifiez le stock et la facture.');return}
     await renderWorkspace(root,key,permissions,getWriteHeaders,'Enregistré · '+(result.id||body.id));
    }catch{error.textContent='Confirmation indisponible. Réessayez sans changer les valeurs.'}
    finally{save.disabled=close.disabled=false}
   };
  };
 }
 if(key==='suppliers')action(root,'Ajouter un fournisseur','save',['name','contact']);
 if(key==='expenses')action(root,'Saisir une dépense réglée','spend',['category','reference','account','cash','amount']);
 if(key==='movements')action(root,'Déclarer une perte','loss',['reference','eggs']);
 if(key==='documents')action(root,'Approuver une empreinte PDF','approve',['kind','id','hash']);
 root.append(editor,list);
 if(!data.rows.length)list.append(element('p','Aucun enregistrement.'));
 for(const row of data.rows){
  const card=element('article'),details=element('dl');card.append(details);list.append(card);
  for(const [field,v] of Object.entries(row)){
   if(labels[field])details.append(element('dt',labels[field]),element('dd',value(field,v)));
  }
  if(key==='policy')action(card,'Configurer','configure',[],row);
  if(key==='individual-policy')action(card,'Configurer les droits','configure-individual',['reason'],row);
  if(key==='suppliers'&&!row.archived){
   action(card,'Modifier','save',['name','contact'],row);
   action(card,'Archiver','archive',[],row);
  }
  if(key==='suppliers'&&row.archived)action(card,'Restaurer','restore',[],row);
  if(key==='orders'){
   if(row.status==='draft'&&!row.invoice_id){
    action(card,'Modifier','edit',['eggs','price'],row);
    action(card,'Émettre la facture','issue',[],row);
    if(permissions.has('staff.manage'))action(card,'Supprimer le brouillon','delete-draft',['reason'],row);
   }else if(row.status==='draft')action(card,'Confirmer la commande','confirm',[],row);
   action(card,'Annuler la commande','cancel',[],row);
  }
  if(key==='sales'&&!row.approved_at&&row.status==='fulfilled')action(card,'Comptabiliser la vente','recognize',[],row);
  if(key==='payments')action(card,'Encaisser','collect',['reference','amount','cash'],row);
 }
}
