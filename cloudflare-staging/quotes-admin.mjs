import {openPdfPreview} from '../verification/pdf-preview.mjs';
const el=(tag,text='')=>{const e=document.createElement(tag);e.textContent=text;return e};
const api='/api/admin/quotes',money=c=>new Intl.NumberFormat('fr-HT',{style:'currency',currency:'HTG',currencyDisplay:'code'}).format(c/100);
const dateLabel=value=>{const d=new Date(value);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('fr-FR',{day:'2-digit',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'America/Port-au-Prince'}).format(d):'—'};
const labels={draft:'Brouillon',approved:'Approuvé',accepted:'Accepté',rejected:'Refusé',cancelled:'Annulé',converted:'Converti'};
const button=text=>{const b=el('button',text);b.type='button';return b};
const label=(text,input)=>{const l=el('label',text);l.append(input);return l};
const cents=s=>{const m=/^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(s.trim());return m?Number(m[1])*100+Number((m[2]||'').padEnd(2,'0')):NaN};
export async function renderQuotes(root,{onConverted,initialReference="",initialCaisses=null,getWriteHeaders,canWrite=false,isDirector=false}={}){
 const status=el('p'),records=el('div'),editor=el('div'),search=el('input'),find=button('Rechercher les devis'),prev=button('Précédent'),next=button('Suivant');search.type='search';search.maxLength=200;status.setAttribute('role','status');
 root.replaceChildren(el('h2','Devis'),el('p','STAGING — devis de test, sans valeur commerciale. Validité des devis émis : 48 heures. L’émission commerciale authentifie automatiquement le PDF.'),status,editor,label('Client ou référence du devis',search),find,records,prev,next);
 search.value=initialReference;let offset=0,query=initialReference,seq=0,defaultPrice=null;
 const showPreview=(id,name,expected)=>openPdfPreview(root,async()=>{const r=await fetch(api+'?pdf='+encodeURIComponent(id),{credentials:'same-origin',cache:'no-store'});if(!r.ok||!r.headers.get('content-type')?.startsWith('application/pdf'))throw Error('PDF indisponible');const bytes=await r.arrayBuffer();
 if(expected){
  const sum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(sum!==expected)throw Error('Empreinte du devis incorrecte');
 }
 return bytes},name+'.pdf',{title:'Aperçu du devis',allowPrint:true});
 const preview=(id,name,expected)=>{const b=button('Aperçu du devis');b.onclick=()=>showPreview(id,name,expected);return b};
 async function post(data){const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const r=await fetch(api,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify(data)});const d=await r.json();if(!r.ok||!d.success)throw Error(d.error==='configured_price_required'?'Le tarif a changé. Actualisez le module avant de recommencer.':d.error==='price_not_configured'?'Tarif par caisse non configuré. Contactez la Direction.':d.error==='customer_archived'?'Client archivé. Restaurez le client après vérification avant de poursuivre.':d.error==='quote_expired'?'Devis expiré. Émettez un nouveau devis sans modifier l’original.':d.error==='quote_original_invalid'?'Original révoqué ou expiré. Vérifiez le devis avant conversion.':d.error==='conversion_not_confirmed'?'Commande non confirmée. Actualisez le devis pour vérifier le dossier existant.':d.error==='marks_not_configured'?'Signature et cachet requis. Validez la version privée dans Paramètres.':r.status===403?'Autorisation refusée.':r.status===409?'Devis expiré, modifié ou opération incompatible. Actualisez avant de réessayer.':'Vérifiez les données. Enregistrement non confirmé.');return d}
 function change(row,action,title,reasonRequired){const b=button(title);b.dataset.quoteAction=action;b.onclick=()=>{const form=el('form'),reason=el('input'),save=el('button','Confirmer'),close=button('Fermer'),message=el('p');save.type='submit';reason.required=reasonRequired;reason.maxLength=128;form.append(el('h3',title),el('p',row.display_reference||row.reference));if(reasonRequired)form.append(label('Motif / preuve de décision',reason));if(action==='authenticate')form.append(el('p','Le PDF final est généré par le serveur avec la version privée approuvée de la signature et du cachet. L’original est enregistré une seule fois dans Verify. Aucun envoi externe.'));if(action==='convert'||(isDirector&&action==='accept'))form.append(el('p','Retrait sans frais. Si le stock est disponible, la facture et la réservation seront créées ensemble. Sinon, la commande restera en attente. Aucune vente comptabilisée avant remise.'));form.append(save,close,message);editor.replaceChildren(form);close.onclick=()=>editor.replaceChildren();const requestId=crypto.randomUUID();form.onsubmit=async e=>{e.preventDefault();if(save.disabled||reasonRequired&&!reason.value.trim())return;save.disabled=true;try{const saved=await post({id:row.id,action,revision:row.revision,requestId,...((action==='convert'||(action==='accept'&&isDirector))?{prepare:true}:{}),...(reasonRequired?{reason:reason.value.trim()}:{})});if((action==='convert'||(isDirector&&action==='accept'))&&onConverted){if(!saved.order_id)throw Error('La commande n’a pas été confirmée. Actualisez le devis.');await onConverted(saved.order_id,({stock_insufficient:'Commande créée · stock insuffisant pour réserver.',period_locked:'Commande créée · période verrouillée.',invoice_required:'Commande créée · facture à préparer.'})[saved.preparation_status]||'Commande créée · poursuivre le dossier.');return}editor.replaceChildren();status.textContent='Opération enregistrée.';await load(offset);if(action==='issue')await issuedContinuation(row.id,row.display_reference||row.reference,saved.sha256);else if(action==='authenticate'&&records.isConnected&&records.parentNode===root)await showPreview(row.id,row.display_reference||row.reference,saved.sha256)}catch(e){message.textContent=e.message}finally{save.disabled=false}}};return b}
 async function load(n){const run=++seq;prev.disabled=next.disabled=true;records.replaceChildren(el('p','Chargement…'));try{const r=await fetch(api+'?'+new URLSearchParams({q:query,offset:String(n)}),{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(!r.ok||!d.success||!Array.isArray(d.rows))throw Error();if(run!==seq)return;records.replaceChildren();offset=n;defaultPrice=Number.isSafeInteger(d.defaultPriceCentimes)&&d.defaultPriceCentimes>0?d.defaultPriceCentimes:null;for(const row of d.rows){const card=el('article'),expired=!Number.isFinite(Date.parse(row.valid_until))||Date.parse(row.valid_until)<=Date.now();card.dataset.quoteId=row.id;card.append(el('h3',row.display_reference||row.reference),el('p',row.customer_name+' · '+row.caisses+' caisse(s) · '+money(row.price_centimes)+' / caisse · '+money(row.total_centimes)),el('p',(labels[row.status]||row.status)+' · Date : '+dateLabel(row.created_at)+' · Validité : '+dateLabel(row.valid_until)+(expired?' · Expiré':'')));if(row.verification_state)card.append(el('p','Zepoul Verify : '+(row.verification_state==='revoked'?'Révoqué':Date.parse(row.verification_expires_at)<=Date.now()?'Expiré':'Valide')));const pdf=el('a',row.verification_state?'Télécharger l’original enregistré':'Télécharger le devis de test');pdf.href=api+'?pdf='+encodeURIComponent(row.id);card.append(preview(row.id,row.display_reference||row.reference,row.verification_sha256),pdf);if(canWrite){if(isDirector&&!expired&&!row.verification_state&&['approved','accepted','converted'].includes(row.status))card.append(change(row,'authenticate','Authentifier dans Zepoul Verify',false));if(row.status==='draft')card.append(change(row,'issue','Émettre le devis authentifié',false));if(row.status==='approved'&&!expired)card.append(change(row,'accept',isDirector?'Accepter et préparer la commande':'Enregistrer l’acceptation',false),change(row,'reject','Enregistrer le refus',true));if(row.status==='accepted'&&isDirector&&!expired)card.append(change(row,'convert','Convertir en commande',false));if(['draft','approved','accepted'].includes(row.status))card.append(change(row,'cancel','Annuler le devis',true))}if(row.order_id){card.append(el('p','Commande : '+(row.order_reference||row.order_id)));if(onConverted){const go=button('Ouvrir la commande existante');go.onclick=()=>onConverted(row.order_id,'Reprise du dossier commercial.');card.append(go)}}records.append(card)}if(!d.rows.length)records.append(el('p','Aucun devis.'));prev.disabled=n===0;next.disabled=d.nextOffset!==n+100;}catch{if(run===seq)records.replaceChildren(el('p','Devis indisponibles.'))}}
 async function issuedContinuation(id,reference,sha){
  query='';search.value='';await load(0);
  const next=()=>{if(!root.isConnected)return;const card=[...records.querySelectorAll('[data-quote-id]')].find(c=>c.dataset.quoteId===id);const accept=card?.querySelector('[data-quote-action="accept"]');if(accept){accept.scrollIntoView?.({block:'center'});accept.focus();accept.click();}else card?.scrollIntoView?.({block:'center'});};
  if(records.isConnected&&records.parentNode===root){
   const promise=showPreview(id,reference||'devis',sha);const dialog=root.querySelector('dialog.erp-pdf-preview');
   if(dialog){dialog.addEventListener('close',next,{once:true});const go=button('Continuer vers l’acceptation du devis');go.onclick=()=>dialog.close();dialog.querySelector('header')?.append(go);}
   else next();await promise;
  }
 }
 find.onclick=()=>{query=search.value.trim();load(0)};prev.onclick=()=>load(Math.max(0,offset-100));next.onclick=()=>load(offset+100);
 await load(0);
 if(canWrite){const create=button('Nouveau devis');root.insertBefore(create,editor);create.onclick=()=>{if(!Number.isSafeInteger(defaultPrice)||defaultPrice<=0){status.textContent='Tarif par caisse non configuré ou indisponible. Contactez la Direction.';return;}const form=el('form'),q=el('input'),findCustomer=button('Rechercher le client'),customer=el('select'),qty=el('input'),price=el('input'),total=el('p'),message=el('p'),save=el('button','Émettre le devis authentifié'),close=button('Fermer');q.type='search';q.maxLength=200;q.name='customer_search';q.placeholder='Nom ou téléphone';customer.required=true;customer.disabled=true;customer.name='customer_id';qty.type='number';price.type='text';price.inputMode='decimal';price.maxLength=10;qty.name='caisses';price.name='price';qty.min='1';qty.max='10000000';qty.step='1';if(Number.isSafeInteger(initialCaisses)&&initialCaisses>0&&initialCaisses<=10000000)qty.value=String(initialCaisses);price.readOnly=true;if(defaultPrice!==null)price.value=(defaultPrice/100).toFixed(2);qty.required=price.required=true;save.type='submit';let run=0,pending=null,timer=null;
 const optional=el('fieldset'),details={};optional.append(el('legend','Coordonnées et livraison (facultatif)'));for(const [name,title,type,max] of [['email','Courriel','email',254],['phone','Téléphone','tel',40],['zone','Zone de livraison','text',120],['frequency','Fréquence','text',80]]){const input=el('input');input.name=name;input.type=type;input.maxLength=max;details[name]=input;optional.append(label(title,input))}optional.append(el('p','Seuls les champs renseignés seront imprimés sur le devis.'));
 async function customers(){clearTimeout(timer);const n=++run;customer.disabled=true;save.disabled=true;customer.replaceChildren();message.textContent='Recherche des clients…';try{const r=await fetch('/api/admin/customers?'+new URLSearchParams({q:q.value.trim(),offset:'0'}),{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(!r.ok||!d.success||!Array.isArray(d.rows))throw Error();if(n!==run)return;const empty=el('option','Choisir un client');empty.value='';empty.disabled=true;empty.selected=true;customer.append(empty);for(const row of d.rows){const contact=row.profile?.phone||row.profile?.whatsapp||row.contact;const o=el('option',row.name+(contact?' · '+contact:''));o.value=row.id;customer.append(o)}customer.disabled=false;if(q.value.trim()&&d.rows.length===1&&d.nextOffset==null)customer.value=d.rows[0].id;save.disabled=false;message.textContent=!d.rows.length?'Aucun client trouvé.':d.nextOffset!=null?'Affinez la recherche pour voir les autres clients.':customer.value?'Client sélectionné : '+customer.selectedOptions[0].textContent:''}catch{if(n===run){message.textContent='Liste des clients indisponible.';save.disabled=false}}}
 q.oninput=()=>{clearTimeout(timer);++run;customer.disabled=true;save.disabled=true;customer.replaceChildren();timer=setTimeout(customers,250)};findCustomer.onclick=customers;q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();customers()}};customer.onchange=()=>{message.textContent=customer.value?'Client sélectionné : '+customer.selectedOptions[0].textContent:'Sélectionnez un client.'};
 const amounts=()=>{const n=Number(qty.value),p=cents(price.value);return Number.isSafeInteger(n)&&n>0&&n<=10000000&&Number.isSafeInteger(p)&&p>0&&n*p<=1e12?{caisses:n,price_centimes:p}:null};
 const refresh=()=>{const a=amounts();total.textContent=a?'Total : '+money(a.caisses*a.price_centimes):'Indiquez une quantité entière et un prix positif (2 décimales maximum).'};qty.oninput=price.oninput=refresh;
 form.append(el('h3','Nouveau devis'),label('Rechercher un client par nom ou téléphone',q),findCustomer,label('Client',customer),optional,label('Quantité de caisses',qty),label('Prix par caisse (HTG)',price),total,save,close,message);editor.replaceChildren(form);close.onclick=()=>{clearTimeout(timer);++run;editor.replaceChildren()};customers();refresh();
 form.onsubmit=async e=>{e.preventDefault();const a=amounts();if(save.disabled)return;if(customer.disabled||!customer.value){message.textContent='Sélectionnez un client dans les résultats de recherche.';return}if(!a){message.textContent='Quantité ou prix invalide : entrez un nombre entier de caisses et un prix positif en HTG (2 décimales maximum).';return}const data={action:'create',revision:0,customer_id:customer.value,...a,...Object.fromEntries(Object.entries(details).filter(([,input])=>input.value.trim()).map(([name,input])=>[name,input.value.trim()]))},fingerprint=JSON.stringify(data);if(pending?.fingerprint!==fingerprint)pending={fingerprint,id:crypto.randomUUID(),issueId:crypto.randomUUID()};save.disabled=true;try{const created=await post({...data,id:pending.id,requestId:pending.id});const issued=await post({id:created.id||pending.id,requestId:pending.issueId,revision:0,action:'issue'});editor.replaceChildren();status.textContent='Devis émis et authentifié.';const link=el('a','Télécharger le devis PDF');link.href=api+'?pdf='+encodeURIComponent(created.id||pending.id);status.append(document.createTextNode(' '),preview(created.id||pending.id,'devis'),link);await issuedContinuation(created.id||pending.id,created.display_reference,issued.sha256)}catch(e){message.textContent=e.message}finally{save.disabled=false}}
 }}
}

// Simulation only: does not call a write endpoint or allocate any reference.
export async function renderPriceCalculator(root,{onQuote,onDirectOrder}={}){
 const section=el('section'),title=el('h2','Calculer un prix'),form=el('form'),qty=el('input'),price=el('p','Tarif en cours de lecture…'),result=el('p'),status=el('p'),simulate=el('button','Calculer'),quote=button('Créer un devis'),order=button('Créer une commande directe');
 qty.type='number';qty.min='1';qty.max='10000000';qty.step='1';qty.required=true;qty.name='simulation_caisses';
 simulate.type='submit';quote.disabled=order.disabled=true;status.setAttribute('role','status');result.setAttribute('aria-live','polite');
 form.append(label('Quantité de caisses (30 œufs)',qty),price,simulate,result,status);
 if(onQuote)form.append(quote);if(onDirectOrder)form.append(order);
 section.append(title,el('p','Consultation sans engagement. Aucun client, devis, numéro ni réservation créé. Total marchandises uniquement ; livraison à déterminer séparément.'),form);
 root.replaceChildren(section);let latest=null,serial=0;
 const clear=()=>{++serial;latest=null;quote.disabled=order.disabled=true;result.textContent='';status.textContent='';};
 qty.oninput=clear;
 form.onsubmit=async e=>{e.preventDefault();clear();const run=serial,n=Number(qty.value);if(!Number.isSafeInteger(n)||n<1||n>10000000){status.textContent='Quantité entière requise.';return}
 simulate.disabled=true;try{
 const r=await fetch(api+'?simulate='+encodeURIComponent(String(n)),{credentials:'same-origin',cache:'no-store'}),d=await r.json();
 if(run!==serial)return;if(!r.ok||!d.success||!Number.isSafeInteger(d.total_centimes)||d.caisses!==n)throw Error();
 price.textContent='Tarif configuré : '+money(d.price_centimes)+' / caisse';
 result.textContent=d.eggs+' œufs · Marchandises : '+money(d.subtotal_centimes)+' · TCA exonérée : '+money(d.tca_centimes)+' · Total hors livraison : '+money(d.total_centimes);
 latest=d;quote.disabled=!onQuote;order.disabled=!onDirectOrder;
 }catch{if(run===serial){price.textContent='Tarif indisponible';status.textContent='Calcul impossible. Vérifiez les paramètres.'}}finally{simulate.disabled=false}};
 quote.onclick=()=>{if(latest&&onQuote)onQuote(latest.caisses)};order.onclick=()=>{if(latest&&onDirectOrder)onDirectOrder(latest.caisses)};
}

// Reuse the existing order dossier and settlement implementation; no duplicate POS.
export function renderInvoiceLookup(root,{openFolder}={}){
 const form=el('form'),ref=el('input'),submit=el('button','Rechercher la facture'),result=el('div'),status=el('p');
 ref.type='search';ref.name='invoice_lookup';ref.required=true;ref.maxLength=128;submit.type='submit';status.setAttribute('role','status');
 form.append(label('Numéro exact de la facture',ref),submit,status);root.replaceChildren(el('h2','Caisse · Recherche de facture'),el('p','Rechercher le dossier existant sans ressaisir les produits ni le client.'),form,result);
 let run=0;ref.oninput=()=>{++run;result.replaceChildren();status.textContent='';};
 form.onsubmit=async e=>{e.preventDefault();const n=++run,key=ref.value.trim();result.replaceChildren();submit.disabled=true;status.textContent='Recherche…';try{
 const r=await fetch('/api/admin/order-cash?invoice='+encodeURIComponent(key),{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(n!==run)return;
 if(!r.ok||!d.success){status.textContent=r.status===404?'Aucune facture correspondante.':r.status===409?'Facture non admissible ou authentification en attente. Consultez le service commercial.':'Recherche indisponible.';return}
 const row=d.order;status.textContent='Facture trouvée.';result.append(el('h3',row.invoice_reference),el('p',row.customer_name+' · Total : '+money(row.total_centimes)+' · Encaissé : '+money(row.advance_centimes)+' · Reste dû : '+money(row.balance_due)));
 const b=button('Ouvrir le dossier de règlement');b.disabled=!openFolder;b.onclick=()=>openFolder(row.id);result.append(b);
 }catch{if(n===run)status.textContent='Recherche indisponible.'}finally{submit.disabled=false}};
}

export async function renderCashRegister(root,{getWriteHeaders}={}){
 const title=el('h2','Caisse · Ouverture et dépôts'),status=el('p'),summary=el('div'),editor=el('div'),history=el('div'),filter=el('form'),from=el('input'),to=el('input'),apply=el('button','Afficher la période'),prev=button('Précédent'),next=button('Suivant'),refresh=button('Actualiser');
 from.type=to.type='date';apply.type='submit';status.setAttribute('role','status');
 filter.append(label('Du',from),label('Au',to),apply);root.replaceChildren(title,status,summary,editor,filter,history,prev,next,refresh);
 const api='/api/admin/cash-register';let generation=0,data=null,offset=0;
 const input=(name,type='text',value='')=>{const n=el('input');n.name=name;n.type=type;n.value=value;n.required=true;return n};
 function command(action,row=null){
  if(!data||typeof getWriteHeaders!=='function')return;
  const form=el('form'),msg=el('p'),confirm=input('confirmed','checkbox'),save=el('button','Confirmer'),cancel=button('Fermer');
  const names={open:'Ouverture de caisse',close:'Clôture de caisse','withdraw-bank':'Retrait vers banque','confirm-bank':'Confirmer le crédit bancaire'};
  form.append(el('h3',names[action]),el('p','Date de gestion : '+data.day));
  const counted=input('counted','text'),reason=input('reason'),amount=input('amount','text'),destination=input('destination'),proof=input('evidence_ref');
  counted.inputMode=amount.inputMode='decimal';reason.required=false;reason.maxLength=200;destination.maxLength=100;proof.maxLength=128;
  if(action==='open'||action==='close'){form.append(el('p','Solde comptable : '+money(data.book_centimes)),label('Montant réellement compté (HTG)',counted),label('Motif si écart constaté',reason));}
  if(action==='withdraw-bank')form.append(label('Montant effectivement retiré (HTG)',amount),label('Banque / compte masqué',destination),label('Justificatif de sortie de caisse',proof));
  if(action==='confirm-bank')form.append(el('p',row.destination+' · '+money(row.amount_centimes)),label('Référence du crédit bancaire confirmé',proof));
  form.append(label('Je confirme avoir constaté cet événement réel.',confirm),save,cancel,msg);save.type='submit';editor.replaceChildren(form);cancel.onclick=()=>editor.replaceChildren();
  let pending=null;form.onsubmit=async e=>{e.preventDefault();if(save.disabled||!confirm.checked)return;
   const payload={action,day:data.day,confirmed:true};
   if(action==='open'||action==='close'){payload.expected_centimes=data.book_centimes;payload.counted_centimes=cents(counted.value);payload.reason=reason.value.trim();if(!Number.isSafeInteger(payload.counted_centimes)||payload.counted_centimes<0||payload.counted_centimes!==payload.expected_centimes&&!payload.reason){msg.textContent='Vérifiez le montant et justifiez tout écart.';return}}
   if(action==='withdraw-bank'){payload.amount_centimes=cents(amount.value);payload.destination=destination.value.trim();payload.evidence_ref=proof.value.trim();if(!Number.isSafeInteger(payload.amount_centimes)||payload.amount_centimes<=0){msg.textContent='Montant positif requis.';return}}
   if(action==='confirm-bank'){payload.transfer_id=row.id;payload.evidence_ref=proof.value.trim();}
   const fingerprint=JSON.stringify(payload);if(pending?.fingerprint!==fingerprint)pending={fingerprint,requestId:crypto.randomUUID()};save.disabled=true;cancel.disabled=true;
   try{const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const r=await fetch(api,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...payload,requestId:pending.requestId})}),d=await r.json();if(!r.ok||!d.success)throw Error(r.status===409?'Opération en conflit : solde modifié, caisse non ouverte, doublon ou preuve non admissible. Actualisez avant de poursuivre.':'Opération non confirmée.');editor.replaceChildren();await load(offset);}
   catch(error){msg.textContent=error.message||'Confirmation indisponible. Réessayez avec les mêmes valeurs.'}finally{save.disabled=cancel.disabled=false}
  };
 }
 async function load(n=0){
  const run=++generation;status.textContent='Chargement…';prev.disabled=next.disabled=true;data=null;
  const p=new URLSearchParams({offset:String(n)});if(from.value)p.set('from',from.value);if(to.value)p.set('to',to.value);
  try{const r=await fetch(api+'?'+p,{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(run!==generation)return;if(!r.ok||!d.success)throw Error();
   data=d;offset=n;from.value||=d.day.slice(0,7)+'-01';to.value||=d.day;status.textContent='Journée : '+d.day+' · Haïti';
   summary.replaceChildren(el('p','Solde comptable caisse : '+money(d.book_centimes)),el('p',d.open?'Ouverture : '+money(d.open.counted_centimes)+(d.close?' · Clôturée : '+money(d.close.counted_centimes):' · Espèces attendues : '+money(d.expected_physical_centimes)):'Caisse non ouverte'));
   if(d.previousClose)summary.append(el('p','Dernière clôture : '+d.previousClose.day+' · Compté '+money(d.previousClose.counted_centimes)));
   if(d.unclosedDay)summary.append(el('p','Clôture précédente manquante ('+d.unclosedDay+'). Intervention comptable requise.'));
   const controls=el('div');if(typeof getWriteHeaders==='function'){if(!d.open&&!d.unclosedDay){const b=button('Ouvrir la caisse');b.onclick=()=>command('open');controls.append(b)}if(d.open&&!d.close){for(const [name,op] of [['Clôturer la caisse','close'],['Retrait de caisse — dépôt bancaire','withdraw-bank']]){const b=button(name);b.onclick=()=>command(op);controls.append(b)}}}summary.append(controls);
   history.replaceChildren(el('h3','Dépôts et fonds en transit'),el('p','Retraits : '+money(d.summary.withdrawn)+' · Dépôts confirmés : '+money(d.summary.deposited)+' · Transit en fin de période : '+money(d.summary.in_transit)));
   for(const row of d.rows){const card=el('article');card.append(el('p',row.day+' · '+row.destination+' · '+money(row.amount_centimes)+' · '+(row.state==='confirmed'?'Crédit confirmé '+row.confirmation_day:'En transit')),el('p','Justificatif : '+row.evidence_ref));if(row.state==='in_transit'&&typeof getWriteHeaders==='function'){const b=button('Confirmer le dépôt bancaire');b.onclick=()=>command('confirm-bank',row);card.append(b)}history.append(card)}
   if(!d.rows.length)history.append(el('p','Aucun dépôt pour cette période.'));
   prev.disabled=n===0;next.disabled=d.nextOffset==null;
  }catch{if(run===generation){status.textContent='Situation de caisse indisponible. Aucune opération confirmée.';summary.replaceChildren();history.replaceChildren();}}
 }
 filter.onsubmit=e=>{e.preventDefault();editor.replaceChildren();load(0)};prev.onclick=()=>load(Math.max(0,offset-50));next.onclick=()=>load(offset+50);refresh.onclick=()=>{editor.replaceChildren();load(offset)};await load();
}

export async function renderWebRequests(root,{getWriteHeaders}={}){
 const status=el('p'),summary=el('div'),list=el('div'),filter=el('select'),prev=button('Précédent'),next=button('Suivant'),refresh=button('Actualiser');
 status.setAttribute('role','status');
 const states={all:'Toutes les demandes',unanswered:'Sans réponse client confirmée',answered:'Réponse client confirmée',closed:'Clôturées'};
 for(const [key,title] of Object.entries(states)){const o=el('option',title);o.value=key;filter.append(o)}
 root.replaceChildren(el('h2','Demandes du site'),el('p','STAGING — données de test uniquement. Une notification interne ne constitue pas une réponse au client.'),status,summary,label('Filtrer',filter),list,prev,next,refresh);
 let generation=0,offset=0;
 async function load(n=0){
  const run=++generation;prev.disabled=next.disabled=true;status.textContent='Chargement…';summary.replaceChildren();list.replaceChildren();
  try{
   const r=await fetch('/api/admin/web-requests?'+new URLSearchParams({state:filter.value,offset:String(n)}),{credentials:'same-origin',cache:'no-store'}),d=await r.json();
   if(run!==generation)return;if(!r.ok||!d.success)throw Error();
   offset=n;status.textContent='Source du site public non connectée. Les chiffres ci-dessous concernent exclusivement le registre de test.';
   summary.append(el('p','Demandes de test : '+d.summary.total+' · Sans réponse confirmée : '+d.summary.unanswered+' · Réponses confirmées : '+d.summary.answered+' · Clôturées : '+d.summary.closed));
   for(const row of d.rows){
    const card=el('article');card.append(el('h3',row.source_reference),el('p',dateLabel(row.received_at)+' · '+row.customer_name+' · '+row.caisses+' cartons'),el('p',row.phone||'Téléphone non renseigné'),el('p',row.email||'Email non renseigné'),el('p',row.locality||'Localité non renseignée'),el('p',row.closed_at?'Clôturée':row.response_at?'Réponse client confirmée le '+dateLabel(row.response_at):'Sans réponse client confirmée'));
    if(Number.isSafeInteger(row.age_hours)&&!row.closed_at&&!row.response_at)card.append(el('p','Sans réponse attestée depuis '+row.age_hours+' h'+(row.age_hours>=24?' · À traiter en priorité':'')));
    if(row.response_channel)card.append(el('p','Dernier canal : '+({email:'Courriel',whatsapp:'WhatsApp',phone:'Téléphone',in_person:'En personne'}[row.response_channel]||'Non renseigné')));
    if(getWriteHeaders&&!row.closed_at&&Number.isSafeInteger(row.revision)){
     const actions=el('div');card.append(actions);
     for(const [action,title] of [['respond','Attester une réponse réelle'],['close','Clôturer la demande']]){
      const open=button(title);actions.append(open);open.onclick=()=>{
       actions.replaceChildren();const form=el('form'),channel=el('select'),evidence=el('input'),check=el('input'),submit=el('button','Confirmer'),cancel=button('Annuler'),note=el('p');note.setAttribute('role','alert');submit.type='submit';check.type='checkbox';check.required=true;evidence.required=true;evidence.maxLength=200;
       if(action==='respond'){for(const [v,t] of [['email','Courriel'],['whatsapp','WhatsApp'],['phone','Téléphone'],['in_person','En personne']]){const option=el('option',t);option.value=v;channel.append(option)}form.append(label('Canal réellement utilisé',channel));}
       form.append(label(action==='respond'?'Référence de la preuve de réponse':'Motif / preuve de clôture',evidence),label(action==='respond'?'Je confirme qu’une réponse réelle a été transmise au client.':'Je confirme la décision réelle de clôture.',check),el('p','Cette opération enregistre une attestation interne. Aucun message ne sera envoyé.'),submit,cancel,note);actions.append(form);cancel.onclick=()=>load(offset);
       let pending;form.onsubmit=async ev=>{ev.preventDefault();if(!check.checked||!evidence.value.trim())return;
        const body={source_id:row.source_id,revision:row.revision,action,confirmed:true,evidence:evidence.value.trim(),...(action==='respond'?{channel:channel.value}:{})};const key=JSON.stringify(body);if(!pending||pending.key!==key)pending={key,id:crypto.randomUUID()};submit.disabled=true;
        try{const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const r=await fetch('/api/admin/web-requests',{method:'POST',credentials:'same-origin',cache:'no-store',headers,body:JSON.stringify({...body,requestId:pending.id})});const result=await r.json();if(!r.ok||!result.success||result.sent!==false)throw Error();await load(offset);}
        catch{note.textContent='Enregistrement non confirmé. Vérifiez l’historique ou réessayez avec les mêmes données.';submit.disabled=false;}
       };
      };
     }
    }
    list.append(card);
   }
   if(!d.rows.length)list.append(el('p','Aucune demande dans le registre de test pour ce filtre.'));
   prev.disabled=n===0;next.disabled=d.nextOffset==null;
  }catch{if(run===generation)status.textContent='Demandes indisponibles. Aucun total réel ne peut être confirmé.';}
 }
 filter.onchange=()=>load(0);prev.onclick=()=>load(Math.max(0,offset-50));next.onclick=()=>load(offset+50);refresh.onclick=()=>load(offset);await load();
}
