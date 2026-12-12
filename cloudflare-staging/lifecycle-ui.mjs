const names={quotes:'Devis',production:'Production',inventory:'Inventaire',customers:'Clients',suppliers:'Fournisseurs',orders:'Commandes',invoices:'Factures',deliveries:'Remises et livraisons',sales:'Ventes',expenses:'Dépenses',payments:'Encaissements',accounting:'Comptabilité',documents:'Émission et vérification des documents',personnel:'Personnel',invitations:'Invitations',permissions:'Gestion des autorisations'};
const verbs={send:'Émettre le devis',convert:'Convertir en commande',draft:'Créer un brouillon',edit:'Modifier le brouillon',post:'Valider et comptabiliser',delete:'Supprimer le brouillon',cancel:'Annuler',rectify:'Rectifier',reverse:'Contrepasser',archive:'Archiver',restore:'Restaurer',credit:'Émettre un avoir',issue:'Émettre le document',revoke:'Révoquer',suspend:'Suspendre',set:'Gérer les autorisations'};
const labels={until:'Valable jusqu’au',valid_until:'Date limite',id:'Référence',status:'État',day:'Date',name:'Nom',contact:'Contact',active_hens:'Poules actives',eggs:'Œufs',rejected:'Rejets',feed_grams:'Aliments (g)',debit:'Compte débité',credit:'Compte crédité',amount:'Montant (centimes HTG)',price:'Prix unitaire (centimes HTG)',evidence:'Référence du justificatif',months:'Validité en mois (1, 3, 6, 9 ou 18)',pdf:'PDF approuvé (1,5 Mo maximum)',display_name:'Nom',role:'Fonction',source_ref:'Source',eggs_delta:'Variation du stock',invoice_id:'Facture',order_id:'Commande',customer_id:'Client',total_centimes:'Total (centimes HTG)',unit_price_centimes:'Prix unitaire (centimes HTG)',recipient:'Destinataire',proof_ref:'Preuve',outstanding_centimes:'Solde (centimes HTG)',category:'Libellé',amount_centimes:'Montant (centimes HTG)',external_ref:'Justificatif',document_kind:'Type',record_id:'Source',document_sha256:'Empreinte SHA-256',document_number:'Numéro',allocated_at:'Émission UTC',validity_months:'Validité (mois)',verification_ref:'Référence de vérification'};
const states={converted:'Converti',draft:'Brouillon',posted:'Validé',cancelled:'Annulé',active:'Actif',archived:'Archivé',approved:'Approuvé',issued:'Émis',revoked:'Révoqué',confirmed:'Confirmé',sales:'Ventes',production:'Production',accountant:'Comptabilité',auditor:'Audit',administrator:'Administration',invoice:'Facture',payment:'Reçu',delivery:'Livraison',pickup:'Retrait'};
const el=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n};
function button(title,fn){
 const b=el('button',title);b.type='button';b.addEventListener('click',fn);return b;
}
function prepareForm(module,row,action,options,submit){
 const form=el('form'),fields={},feedback=el('p');
 form.className='operation';feedback.setAttribute('role','alert');
 form.append(el('h3',verbs[action]+' · '+names[module]),el('p',row.display_name||row.name||row.id||''));
 const editable=['draft','edit','rectify'].includes(action);
 const keys=action==='issue'?['months','pdf']:action==='credit'?['amount','evidence']:!editable?[]:
 module==='quotes'?['customer_id','eggs','price','until']:
 module==='production'?['day','active_hens','eggs','rejected','feed_grams']:
 module==='accounting'?['day','debit','credit','amount']:module==='orders'?['eggs','price']:['name','contact'];
 for(const key of keys){
  const label=el('label',labels[key]),input=el('input');input.name=key;input.required=true;
  if(key==='pdf'){input.type='file';input.accept='application/pdf'}
  else{
   if(key==='until'){input.type='date';input.min=new Date().toISOString().slice(0,10)}
   else if(key==='day'){input.type='date';input.max=new Date().toISOString().slice(0,10);input.readOnly=action==='rectify'}
   else if(!['customer_id','debit','credit','name','contact','evidence'].includes(key)){input.type='number';input.min=['eggs','active_hens','rejected','feed_grams'].includes(key)?0:1;input.step=1}
   input.value=(key==='price'?row.unit_price_centimes??row.price:key==='until'?row.valid_until:row[key])??(key==='day'?input.max:'');
  }
  fields[key]=input;label.append(input);form.append(label);
 }
 if(action==='set'){
  const rights=JSON.parse(row.rights);
  form.append(el('p','Seules les opérations cochées sont déléguées. Les règles de la fonction restent applicables.'));
  for(const module of Object.keys(names)){
   const box=el('fieldset');box.append(el('legend',names[module]));
   for(const right of options.filter(p=>p.startsWith(module+'.'))){
    const input=el('input'),label=el('label',verbs[right.split('.')[1]]);
    input.type='checkbox';input.value=right;input.checked=rights.includes(right);label.prepend(input);box.append(label);
   }
   if(box.children.length>1)form.append(box);
  }
 }
 if(action==='cancel'&&module!=='quotes')form.append(el('p','Une facture et une commande liées seront annulées ensemble. Les réservations correspondantes seront libérées.'));
 if(module==='production'&&action==='cancel')form.lastChild.textContent='La collecte sera annulée et son stock retiré. Une correction restera possible dans ce registre.';
 if(module==='production'&&row.status==='cancelled')form.append(el('p','Rectifier cette collecte la remet en activité avec les quantités saisies.'));
 if(module==='accounting'&&editable)form.append(el('p','Saisir deux comptes distincts hors trésorerie et comptes auxiliaires. Une écriture équilibrée sera générée à la validation.'));
 const label=el('label','Motif obligatoire'),reason=el('textarea');
 reason.required=true;reason.minLength=5;reason.maxLength=500;label.append(reason);
 const save=el('button','Confirmer · '+verbs[action]),close=button('Fermer',()=>form.remove());
 form.append(label,feedback,save,close);
 let pending;
 form.onsubmit=async e=>{
  e.preventDefault();if(save.disabled)return;
  save.disabled=close.disabled=true;
  try{
   const values={};
   for(const [key,input] of Object.entries(fields)){
    if(key==='pdf'){
     const file=input.files[0];if(!file||file.size>1500000){feedback.textContent='PDF de 1,5 Mo maximum requis.';return}
     const bytes=new Uint8Array(await file.arrayBuffer());let binary='';
     for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
     values.pdf=btoa(binary);
    }else values[key]=input.type==='number'?input.valueAsNumber:input.value.trim();
   }
   if(action==='set')values.rights=Array.from(form.querySelectorAll(':checked'),input=>input.value);
   const fingerprint=JSON.stringify([values,reason.value]);
   if(!pending||pending.fingerprint!==fingerprint)pending={fingerprint,id:crypto.randomUUID()};
   feedback.textContent=await submit({requestId:pending.id,id:row.id??pending.id,action,values,reason:reason.value.trim(),revision:row.revision??0,version:row.version});
  }catch{feedback.textContent='Confirmation indisponible. Réessayez avec les mêmes valeurs.'}
  finally{save.disabled=close.disabled=false}
 };
 return form;
}
export async function renderLifecycle(root,modules,initial,getWriteHeaders){
 const menu=el('select'),label=el('label','Registre'),body=el('div'),status=el('p');
 status.setAttribute('role','status');
 for(const key of modules){
  const option=el('option',names[key]);option.value=key;menu.append(option);
 }
 menu.value=initial??modules[0];label.append(menu);
 root.replaceChildren(el('h2','Gestion des enregistrements'),label,status,body);
 let serial=0;
 async function load(offset=0,notice=''){
  const ticket=++serial,module=menu.value,url='/api/admin/lifecycle?module='+encodeURIComponent(module);
  status.textContent='Chargement…';body.replaceChildren();
  try{
   const res=await fetch(url+'&offset='+offset,{credentials:'same-origin',cache:'no-store'}),data=await res.json();
   if(ticket!==serial)return;
   if(!res.ok||!data.success){status.textContent=data.message||'Accès refusé.';return}
   const editor=el('div'),list=el('div');list.className='records';
   function open(row,action){
    const form=prepareForm(module,row,action,data.options,async command=>{
     const headers=await getWriteHeaders();
     const result=await fetch(url,{method:'POST',credentials:'same-origin',headers:{...headers,'content-type':'application/json'},body:JSON.stringify(command)});
     const response=await result.json();
     if(!result.ok||!response.success)return response.message||'Enregistrement refusé.';
     if(ticket===serial)await load(offset,response.message);
     return '';
    });
    editor.replaceChildren(form);form.querySelector('input,textarea').focus();
   }
   status.textContent=notice;
   if(data.draft)body.append(button(verbs.draft,()=>open({},'draft')));
   body.append(editor,list);
   if(!data.rows.length)list.append(el('p','Aucun enregistrement.'));
   for(const row of data.rows){
    const card=el('article'),dl=el('dl');card.append(dl);list.append(card);
    for(const [key,value] of Object.entries(row)){
     if(!labels[key]||value==null)continue;
     dl.append(el('dt',labels[key]),el('dd',['status','role','document_kind'].includes(key)?states[value]??value:value));
    }
    if(module==='documents'&&row.status==='issued'){
     const link=el('a','Télécharger le PDF émis');link.href=url+'&file='+encodeURIComponent(row.id);card.append(link);
    }
    for(const action of row.actions)card.append(button(verbs[action],()=>open(row,action)));
   }
   if(offset)body.append(button('Précédent',()=>load(offset-50)));
   if(data.more)body.append(button('Suivant',()=>load(offset+50)));
  }catch{if(ticket===serial)status.textContent='Registre indisponible. Vérifiez votre connexion.'}
 }
 menu.onchange=()=>load();await load();
}
