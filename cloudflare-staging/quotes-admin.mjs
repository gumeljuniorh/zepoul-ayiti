import {mountInlineCustomer} from './commercial-admin.mjs';
import {openPdfPreview} from '../verification/pdf-preview.mjs';
const el=(tag,text='')=>{const e=document.createElement(tag);e.textContent=text;return e};
const api='/api/admin/quotes',money=c=>new Intl.NumberFormat('fr-HT',{style:'currency',currency:'HTG',currencyDisplay:'code'}).format(c/100);
const dateLabel=value=>{const d=new Date(value);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('fr-FR',{day:'2-digit',month:'long',year:'numeric',timeZone:'America/Port-au-Prince'}).format(d)+' à '+new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',hourCycle:'h23',timeZone:'America/Port-au-Prince'}).format(d):'—'};
const labels={draft:'Brouillon',approved:'Approuvé',accepted:'Accepté',rejected:'Refusé',cancelled:'Annulé',converted:'Converti'};
const button=text=>{const b=el('button',text);b.type='button';return b};
const label=(text,input)=>{const l=el('label',text);l.append(input);return l};
const cents=s=>{const m=/^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(s.trim());return m?Number(m[1])*100+Number((m[2]||'').padEnd(2,'0')):NaN};
export async function renderQuotes(root,{onConverted,initialReference="",initialCaisses=null,getWriteHeaders,canWrite=false,isDirector=false,canConvert=isDirector,startOpen=false}={}){
 const registerView=el('div'),draftEditor=el('section'),status=el('p'),records=el('div'),editor=el('div'),search=el('input'),find=button('Rechercher les devis'),prev=button('Précédent'),next=button('Suivant');search.type='search';search.maxLength=200;status.setAttribute('role','status');
 registerView.className='zp-quote-register-view';root.classList.add('zp-quote-workspace');root.classList.remove('zp-quote-editing');draftEditor.className='zp-quote-editor zp-unified-entry';draftEditor.hidden=true;records.className='zp-quote-list';editor.className='zp-quote-editor zp-unified-entry';
 const filters=el('div');filters.className='zp-stock-filters';filters.append(label('Client ou référence du devis',search),find);
 const pagination=el('div');pagination.className='zp-stock-pagination';pagination.append(prev,next);
 const terms=el('details');terms.className='erp-report-detail';terms.append(el('summary','Informations sur les devis'),el('p','Validité : 48 h. PDF authentifié à l’émission. STAGING : sans valeur commerciale.'));const history=el('section');history.className='zp-unified-register';history.append(el('h3','Registre des devis'),filters,records,pagination);registerView.append(el('h2','Devis et commande'),editor,history,terms);root.replaceChildren(status,registerView,draftEditor);
 search.value=initialReference;let offset=0,query=initialReference,seq=0,defaultPrice=null;
 const showPreview=(id,name,expected)=>openPdfPreview(root,async()=>{const r=await fetch(api+'?pdf='+encodeURIComponent(id),{credentials:'same-origin',cache:'no-store'});if(!r.ok||!r.headers.get('content-type')?.startsWith('application/pdf'))throw Error('PDF indisponible');const bytes=await r.arrayBuffer();
 if(expected){
  const sum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(sum!==expected)throw Error('Empreinte du devis incorrecte');
 }
 return bytes},name+'.pdf',{title:'Aperçu du devis',allowPrint:true});
 const preview=(id,name,expected)=>{const b=button('Aperçu du devis');b.onclick=()=>showPreview(id,name,expected);return b};
 async function post(data){const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const r=await fetch(api,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify(data)});const d=await r.json();if(!r.ok||!d.success)throw Error(d.error==='discount_not_exact'?'Le rabais doit pouvoir être réparti exactement sur toutes les caisses (au centime près).':d.error==='invalid_discount'?'Rabais invalide. Vérifiez le montant et le motif.':d.error==='discount_direction_required'?'Rabais réservé à la Direction.':d.error==='configured_price_required'?'Le tarif a changé. Actualisez le module avant de recommencer.':d.error==='price_not_configured'?'Tarif par caisse non configuré. Contactez la Direction.':d.error==='quote_expired'?'Ce devis est expiré. Émettez un nouveau devis.':d.error==='customer_archived'?'Client archivé. Vérifiez sa fiche.':d.error==='quote_original_invalid'?'Original du devis révoqué ou expiré. Contrôle requis.':d.error==='quote_revision_conflict'?'Le devis a changé. Actualisez la liste.':d.error==='quote_conflict'?'La conversion a été refusée par un contrôle de la base. Aucune nouvelle commande confirmée. Actualisez le devis.':d.error==='marks_not_configured'?'Signature et cachet requis. Validez la version privée dans Paramètres.':r.status===403?'Autorisation refusée.':r.status===409?'Devis expiré, modifié ou opération incompatible. Actualisez avant de réessayer.':'Vérifiez les données. Enregistrement non confirmé.');return d}
 function change(row,action,title,reasonRequired){const b=button(title);b.onclick=()=>{const form=el('form'),reason=el('input'),save=el('button','Confirmer'),close=button('Fermer'),message=el('p');save.type='submit';reason.required=reasonRequired;reason.maxLength=128;form.append(el('h3',title),el('p',row.display_reference||row.reference));if(reasonRequired)form.append(label('Motif / preuve de décision',reason));if(action==='authenticate')form.append(el('p','Signature et cachet approuvés. Original archivé une seule fois dans Verify. Aucun envoi externe.'));if(action==='convert'||(canConvert&&action==='accept'))form.append(el('p','Retrait gratuit. Stock disponible : facture et réservation. Sinon : attente. Vente comptabilisée après remise.'));form.append(save,close,message);message.setAttribute('role','alert');editor.replaceChildren(form);form.scrollIntoView?.({block:'center'});save.focus();close.onclick=()=>editor.replaceChildren();const requestId=crypto.randomUUID();form.onsubmit=async e=>{e.preventDefault();if(save.disabled||reasonRequired&&!reason.value.trim())return;save.disabled=true;try{const saved=await post({id:row.id,action,revision:row.revision,requestId,...((action==='convert'||(action==='accept'&&canConvert))?{prepare:true}:{}),...(reasonRequired?{reason:reason.value.trim()}:{})});if((action==='convert'||(canConvert&&action==='accept'))&&onConverted){if(!saved.order_id)throw Error('Commande non confirmée. Actualisez le devis.');await onConverted(saved.order_id,({stock_insufficient:'Commande créée · stock insuffisant pour réserver.',period_locked:'Commande créée · période comptable verrouillée.',preparation_conflict:'Commande créée · préparation de facture à contrôler.',invoice_required:'Commande créée · facture à préparer.'})[saved.preparation_status]||'Commande créée · poursuivre le dossier.');return}editor.replaceChildren();status.textContent='Opération enregistrée.';await load(offset);/* Aperçu sur demande depuis le devis actualisé. */}catch(e){message.textContent=e.message}finally{save.disabled=false}}};return b}
 async function load(n){const run=++seq;prev.disabled=next.disabled=true;records.replaceChildren(el('p','Chargement…'));try{const r=await fetch(api+'?'+new URLSearchParams({q:query,offset:String(n)}),{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(!r.ok||!d.success||!Array.isArray(d.rows))throw Error();if(run!==seq)return;records.replaceChildren();offset=n;defaultPrice=Number.isSafeInteger(d.defaultPriceCentimes)&&d.defaultPriceCentimes>0?d.defaultPriceCentimes:null;for(const row of d.rows){const card=el('article'),expired=Date.parse(row.valid_until)<=Date.now();card.className='zp-quote-card';
 const top=el('header'),person=el('div'),amount=el('div'),state=el('span',labels[row.status]||row.status);top.className='v22-quote-row';state.className='v22-tag';state.dataset.phase=row.status;
 person.append(el('strong',row.customer_name),el('small',dateLabel(row.created_at)));
 amount.append(el('strong',money(row.total_centimes)),el('small',row.caisses+' caisse(s) · '+money(row.price_centimes)+' / caisse'));
 top.append(el('h3',row.display_reference||row.reference),person,amount,state);
 card.append(top,el('p','Validité : '+dateLabel(row.valid_until)+(expired?' · Expiré':'')));if(row.discount)card.append(el('p','Montant brut : '+money(row.discount.gross_centimes)+' · Rabais : −'+money(row.discount.discount_centimes)+' · Net à payer : '+money(row.discount.net_centimes)));if(row.verification_state)card.append(el('p','Zepoul Verify : '+(row.verification_state==='revoked'?'Révoqué':Date.parse(row.verification_expires_at)<=Date.now()?'Expiré':'Valide')));const pdf=el('a',row.verification_state?'Télécharger l’original enregistré':'Télécharger le devis de test');pdf.href=api+'?pdf='+encodeURIComponent(row.id);card.append(preview(row.id,row.display_reference||row.reference,row.verification_sha256),pdf);if(canWrite){if(isDirector&&!expired&&!row.verification_state&&['approved','accepted','converted'].includes(row.status))card.append(change(row,'authenticate','Authentifier dans Zepoul Verify',false));if(row.status==='draft'){card.append(change(row,'issue','Émettre le devis authentifié',false));if(canConvert)card.append(change(row,'accept','Convertir en commande',false));}if(row.status==='approved'&&!expired)card.append(change(row,'accept',canConvert?'Accepter et préparer la commande':'Valider l’accord du client',false),change(row,'reject','Consigner le refus du client',true));if(row.status==='accepted'&&canConvert&&!expired)card.append(change(row,'convert','Convertir en commande',false));if(['draft','approved','accepted'].includes(row.status))card.append(change(row,'cancel','Annuler le devis',true))}if(row.order_id){card.append(el('p','Commande : '+(row.order_reference||row.order_id)));if(onConverted){const go=button('Ouvrir la commande');go.onclick=()=>onConverted(row.order_id,'Dossier commercial existant.');card.append(go)}}records.append(card)}if(!d.rows.length)records.append(el('p','Aucun devis.'));prev.disabled=n===0;next.disabled=d.nextOffset!==n+100;}catch{if(run===seq)records.replaceChildren(el('p','Devis indisponibles.'))}}
 find.onclick=()=>{query=search.value.trim();load(0)};prev.onclick=()=>load(Math.max(0,offset-100));next.onclick=()=>load(offset+100);
 await load(0);
 // Durable preparation is independent from a numbered quote. Never store customer data in localStorage.
 const cache=getWriteHeaders?.recovery,slot='quote';
 let unsynced=false,serial=0;
 let quoteDraft=null,draftRevision=0,draftReady=typeof getWriteHeaders!=='function',draftConflict=false,draftQueue=Promise.resolve();
 const draftApi='/api/admin/quote-draft';
 async function loadDraft(){
  if(!canWrite||typeof getWriteHeaders!=='function')return;
  try{const r=await fetch(draftApi,{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw Error(r.status===401||r.status===403?'Accès au brouillon refusé. Vérifiez votre session et les droits Ventes.':'Brouillon indisponible (HTTP '+r.status+').');const d=await r.json();if(!d.success||!Number.isSafeInteger(d.revision)||d.revision<0)throw Error('Réponse du brouillon invalide.');quoteDraft=d.draft??null;draftRevision=d.revision;
   const saved=await cache?.read(slot).catch(cache.draftFailure);
   if(saved&&saved.revision===d.revision&&!quoteDraft?.pending&&!saved.value.pending){
    quoteDraft=saved.value;unsynced=true;
   }
   draftReady=true;status.textContent='';}
  catch(e){draftReady=false;status.textContent=(e.message||'Brouillon indisponible.')+' Réessayez avant de préparer un devis.';}
 }
 await loadDraft();
 const persistDraft=value=>{
  const version=++serial;
  if(cache&&value&&!value.pending)cache.write(slot,{revision:draftRevision,value}).catch(cache.draftFailure);
  if(typeof getWriteHeaders!=='function')return Promise.resolve();
  const run=draftQueue.then(async()=>{
   if(!draftReady||draftConflict)throw Error('Brouillon indisponible ou modifié ailleurs. Actualisez.');
   if(!unsynced&&JSON.stringify(quoteDraft)===JSON.stringify(value))return;
   const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
   const r=await fetch(draftApi,{method:'POST',credentials:'same-origin',cache:'no-store',headers,body:JSON.stringify({revision:draftRevision,draft:value})}),d=await r.json();
   if(!r.ok||!d.success||!Number.isSafeInteger(d.revision)){if(r.status===409)draftConflict=true;throw Error('Brouillon non enregistré. Actualisez en cas de conflit.');}
   quoteDraft=value;draftRevision=d.revision;
   unsynced=false;
   if(cache&&version===serial)try{cache.clear(slot);}catch{cache.draftFailure();}
  });draftQueue=run.catch(()=>{});return run;
 };
 if(canWrite){const create=button(quoteDraft?'Reprendre le brouillon':'Nouveau devis');create.className='erp-primary';registerView.insertBefore(create,editor);create.disabled=!draftReady;const retry=button('Recharger le brouillon');retry.hidden=draftReady;registerView.insertBefore(retry,editor);retry.onclick=async()=>{retry.disabled=true;try{await loadDraft();create.disabled=!draftReady;retry.hidden=draftReady;create.textContent=quoteDraft?'Reprendre le brouillon':'Nouveau devis';if(draftReady&&startOpen)await openEditor();}finally{retry.disabled=false;}};const returnToRegister=()=>{
  draftEditor.replaceChildren();
  draftEditor.hidden=true;
  registerView.hidden=false;
  root.classList.remove('zp-quote-editing');
  create.focus({preventScroll:true});
  root.scrollIntoView?.({block:'start',behavior:'instant'});
 };
 const openEditor=async()=>{
  if(!root.isConnected||!draftReady||create.disabled||!draftEditor.hidden)return;
 if(!quoteDraft?.pending&&(!Number.isSafeInteger(defaultPrice)||defaultPrice<=0)){create.disabled=true;try{const response=await fetch(api+'?tariff=1',{credentials:'same-origin',cache:'no-store'});if(!response.ok)throw Error(response.status===401||response.status===403?'Accès au tarif refusé. Vérifiez votre session.':'Tarif indisponible (HTTP '+response.status+'). Réessayez.');const data=await response.json();if(data.success!==true||!Number.isSafeInteger(data.defaultPriceCentimes)||data.defaultPriceCentimes<=0)throw Error('Tarif officiel par caisse non configuré. Contactez la Direction.');defaultPrice=data.defaultPriceCentimes;status.textContent='';}catch(e){status.textContent=e.message||'Tarif indisponible. Réessayez.';return;}finally{create.disabled=false;}if(!root.isConnected||!draftEditor.hidden)return;}const form=el('form'),q=el('input'),findCustomer=button('Rechercher le client'),customer=el('select'),qty=el('input'),price=el('input'),total=el('p'),message=el('p'),save=el('button','Émettre le devis authentifié'),convert=el('button','Convertir en commande'),close=button('Fermer');convert.type='submit';convert.hidden=!canConvert;q.type='search';q.maxLength=200;q.name='customer_search';q.placeholder='Nom ou téléphone';customer.required=true;customer.disabled=true;customer.name='customer_id';qty.type='number';price.type='text';price.inputMode='decimal';price.maxLength=10;qty.name='caisses';price.name='price';qty.min='1';qty.max='10000000';qty.step='1';if(Number.isSafeInteger(initialCaisses)&&initialCaisses>0&&initialCaisses<=10000000)qty.value=String(initialCaisses);price.readOnly=true;if(defaultPrice!==null)price.value=(defaultPrice/100).toFixed(2);qty.required=price.required=true;save.type='submit';let run=0,pending=quoteDraft?.pending??null,timer=null,selected=quoteDraft?.customer_id??'',busy=false;
 const rebate=el('details'),rebateKind=el('select'),rebateValue=el('input'),rebateReason=el('input');
 rebate.className='zp-stock-form';rebate.hidden=!isDirector;rebate.append(el('summary','Appliquer un rabais'));
 for(const [v,t] of [['none','Aucun rabais'],['percent','Pourcentage (%)'],['fixed','Montant fixe (HTG)']]){const option=el('option',t);option.value=v;rebateKind.append(option);}
 rebateKind.name='discount_kind';rebateValue.name='discount_value';rebateReason.name='discount_reason';rebateValue.inputMode='decimal';rebateValue.maxLength=12;rebateReason.maxLength=128;
 rebate.append(label('Type de rabais',rebateKind),label('Valeur du rabais',rebateValue),label('Motif',rebateReason),el('p','Direction uniquement. Le montant net doit se répartir exactement sur les caisses, sans arrondi caché.'));
 const rebateDraft=quoteDraft?.discount;if(rebateDraft){rebateKind.value=rebateDraft.kind;rebateValue.value=rebateDraft.value;rebateReason.value=rebateDraft.reason;rebate.open=rebateDraft.kind!=='none';}
 const optional=el('details'),details={};optional.className='zp-stock-form';optional.append(el('summary','Coordonnées et livraison (facultatif)'));for(const [name,title,type,max] of [['email','Courriel','email',254],['phone','Téléphone','tel',40],['zone','Zone de livraison','text',120],['frequency','Fréquence','text',80]]){const input=el('input');input.name=name;input.type=type;input.maxLength=max;details[name]=input;optional.append(label(title,input))}optional.append(el('p','Seuls les champs renseignés seront imprimés sur le devis.'));
 if(quoteDraft){q.value=quoteDraft.query;qty.value=quoteDraft.caisses;for(const [name,input] of Object.entries(details))input.value=quoteDraft.details[name]??'';if(Object.values(quoteDraft.details).some(Boolean))optional.open=true;}
 if(pending)price.value=(pending.price_centimes/100).toFixed(2);
 const draftStatus=el('p',quoteDraft?'Brouillon repris.':'Aucun brouillon.');draftStatus.setAttribute('role','status');
 const snapshot=()=>({query:q.value,customer_id:selected,caisses:qty.value,details:Object.fromEntries(Object.entries(details).map(([name,input])=>[name,input.value])),...(isDirector?{discount:{kind:rebateKind.value,value:rebateValue.value,reason:rebateReason.value}}:{}),pending});
 const saveDraft=async()=>{draftStatus.textContent='Sauvegarde…';try{await persistDraft(snapshot());draftStatus.textContent='Brouillon enregistré.';create.textContent='Reprendre le brouillon';}catch(e){draftStatus.textContent=e.message;throw e;}};
 const lock=v=>{q.disabled=qty.disabled=findCustomer.disabled=customer.disabled=v;for(const input of [...Object.values(details),rebateKind,rebateValue,rebateReason])input.disabled=v;save.hidden=v&&pending?.mode==='convert';convert.hidden=!canConvert||(v&&pending?.mode!=='convert');convert.disabled=busy||!canConvert;};

 async function customers(){clearTimeout(timer);const n=++run;customer.disabled=true;save.disabled=true;customer.replaceChildren();message.textContent='Recherche des clients…';try{const r=await fetch('/api/admin/customers?'+new URLSearchParams({q:q.value.trim(),offset:'0'}),{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(!r.ok||!d.success||!Array.isArray(d.rows))throw Error();if(n!==run)return;const empty=el('option','Choisir un client');empty.value='';empty.disabled=true;empty.selected=true;customer.append(empty);for(const row of d.rows){const contact=row.profile?.phone||row.profile?.whatsapp||row.contact;const o=el('option',row.name+(contact?' · '+contact:''));o.value=row.id;customer.append(o)}customer.disabled=false;if(selected&&[...customer.options].some(o=>o.value===selected))customer.value=selected;else if(q.value.trim()&&d.rows.length===1&&d.nextOffset==null)customer.value=d.rows[0].id;selected=customer.value;save.disabled=false;message.textContent=!d.rows.length?'Aucun client trouvé.':d.nextOffset!=null?'Affinez la recherche pour voir les autres clients.':customer.value?'Client sélectionné : '+customer.selectedOptions[0].textContent:''}catch{if(n===run){message.textContent='Liste des clients indisponible.';save.disabled=false}}}
 q.oninput=()=>{selected='';clearTimeout(timer);++run;customer.disabled=true;save.disabled=true;customer.replaceChildren();timer=setTimeout(customers,250)};findCustomer.onclick=customers;q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();customers()}};customer.onchange=()=>{selected=customer.value;message.textContent=customer.value?'Client sélectionné : '+customer.selectedOptions[0].textContent:'Sélectionnez un client.'};
 const amounts=()=>{const n=Number(qty.value),p=cents(price.value);if(!(Number.isSafeInteger(n)&&n>0&&n<=10000000&&Number.isSafeInteger(p)&&p>0&&n*p<=1e12))return null;
  const a={caisses:n,price_centimes:p};if(isDirector&&rebateKind.value!=='none'){const kind=rebateKind.value,value=cents(rebateValue.value),reason=rebateReason.value.trim();if(!Number.isSafeInteger(value)||value<=0||kind==='percent'&&value>=10000||reason.length<3||reason.length>128)return null;
   const amount=kind==='percent'?Number((BigInt(n*p)*BigInt(value)+5000n)/10000n):value;if(amount<=0||amount>=n*p||amount%n!==0)return null;a.discount={kind,value,reason};}
  return a;};
 const refresh=()=>{const a=amounts();if(!a){total.textContent=rebateKind.value!=='none'?'Vérifiez le rabais, son motif et sa répartition exacte par caisse.':'Indiquez une quantité entière et un prix positif (2 décimales maximum).';return;}
 const gross=a.caisses*a.price_centimes,amount=a.discount?(a.discount.kind==='percent'?Number((BigInt(gross)*BigInt(a.discount.value)+5000n)/10000n):a.discount.value):0;
 total.textContent=amount?'Brut : '+money(gross)+' · Rabais : −'+money(amount)+' · Net à payer : '+money(gross-amount):'Total : '+money(gross);};qty.oninput=price.oninput=rebateKind.onchange=rebateValue.oninput=rebateReason.oninput=refresh;
 form.className='zp-unified-commercial-form';total.className='zp-unified-amount';form.append(label('Rechercher un client par nom ou téléphone',q),findCustomer,label('Client',customer),label('Quantité de caisses',qty),label('Prix par caisse (HTG)',price),rebate,total,optional,save,convert,message,draftStatus);
 const header=el('header'),heading=el('h2',quoteDraft?'Reprendre le brouillon':'Nouveau devis'),entry=el('section');
 heading.tabIndex=-1;
 header.className='zp-quote-editor-header';
 header.append(heading,close);
 const party=el('fieldset'),lines=el('fieldset'),review=el('section');
 party.className='ux-party';lines.className='ux-lines';review.className='ux-review';
 party.append(el('legend','01   Client'),q.parentElement,findCustomer,customer.parentElement);
 lines.append(el('legend','02   Quantité et tarif'),qty.parentElement,price.parentElement,rebate,optional);
 review.append(el('h3','Récapitulatif'),total,save,convert,message,draftStatus);
 form.append(party,lines,review);
 draftEditor.replaceChildren(header,entry,form);
 registerView.hidden=true;
 draftEditor.hidden=false;
 root.classList.add('zp-quote-editing');
 heading.focus({preventScroll:true});
 root.scrollIntoView?.({block:'start',behavior:'instant'});
 const inline=mountInlineCustomer(entry,{getWriteHeaders,canOpen:()=>!busy&&!pending,onCreated:row=>{clearTimeout(timer);++run;q.value=row.name;selected=row.id;const option=el('option',row.name+(row.contact?' · '+row.contact:''));option.value=row.id;customer.replaceChildren(option);customer.disabled=false;customer.value=row.id;save.disabled=false;message.textContent='Nouveau client enregistré et sélectionné : '+row.name;customer.focus();saveDraft().catch(()=>{});}});
 close.textContent='Retour';close.onclick=async()=>{if(busy)return;if(inline.isOpen()){message.textContent='Terminez ou fermez la création du client avant de revenir au registre.';return;}close.disabled=true;try{await saveDraft();clearTimeout(timer);++run;returnToRegister();}catch(e){message.textContent=e.message;}finally{close.disabled=false;}};
 form.addEventListener('input',()=>{if(!pending&&!busy)saveDraft().catch(()=>{});});
 form.addEventListener('change',()=>{if(!pending&&!busy)saveDraft().catch(()=>{});});
 if(pending){const option=el('option','Client du devis en cours de confirmation');option.value=selected;customer.append(option);customer.value=selected;lock(true);message.textContent=pending.mode==='convert'?'Conversion précédente à reprendre avec les mêmes données.':'Émission précédente à vérifier. Reprenez avec les mêmes données.';}
 else customers();
 refresh();
 form.onsubmit=async e=>{
  e.preventDefault();const a=amounts();if(busy||(!pending&&save.disabled))return;if(inline.isOpen()){message.textContent='Terminez ou fermez la création du client.';return;}
  const immediate=pending?pending.mode==='convert':e.submitter===convert;
  if(immediate&&!canConvert){message.textContent='Autorisation de conversion requise.';return;}
  if(!selected||(!pending&&(customer.disabled||!customer.value))){message.textContent='Sélectionnez un client dans les résultats de recherche.';return;}
  if(!a){message.textContent='Quantité, prix ou rabais invalide. Vérifiez le montant exact et le motif.';return;}
  const data={action:'create',revision:0,customer_id:selected,...a,...Object.fromEntries(Object.entries(details).filter(([,input])=>input.value.trim()).map(([name,input])=>[name,input.value.trim()]))};
  pending??={id:crypto.randomUUID(),issueId:crypto.randomUUID(),price_centimes:a.price_centimes,...(immediate?{mode:'convert'}:{})};
  busy=true;save.disabled=true;lock(true);
  try{
   await saveDraft(); // Preserve the two request IDs before creating or emitting a numbered quote.
   const created=await post({...data,id:pending.id,requestId:pending.id});
   const result=await post({id:created.id||pending.id,requestId:pending.issueId,revision:0,...(immediate?{action:'accept',prepare:true}:{action:'issue'})});
   if(immediate&&!result.order_id)throw Error('Conversion non confirmée.');
   await persistDraft(null);pending=null;create.textContent='Nouveau devis';returnToRegister();
   if(immediate&&onConverted){await onConverted(result.order_id,({stock_insufficient:'Commande créée · stock insuffisant.',period_locked:'Commande créée · période verrouillée.',preparation_conflict:'Commande créée · préparation à contrôler.',invoice_required:'Commande créée · facture à préparer.'})[result.preparation_status]||'Commande créée · poursuivre le dossier.');return;}
   status.textContent=immediate?'Commande créée. Aucun devis authentifié.':'Devis émis et authentifié. Aperçu et téléchargement disponibles dans la liste.';await load(0);
  }catch(e){message.textContent=e.message+' · Reprenez le même dossier pour éviter un doublon.';}
  finally{busy=false;save.disabled=false;lock(!!pending);}
 };

 };
 create.onclick=openEditor;
 if(startOpen)await openEditor();
 }
}

// Simulation only: does not call a write endpoint or allocate any reference.
export async function renderPriceCalculator(root,{onQuote,onDirectOrder}={}){
 const section=el('section'),title=el('h2','Simulation tarifaire'),form=el('form'),qty=el('input'),price=el('p','Tarif en cours de lecture…'),result=el('p'),status=el('p'),simulate=el('button','Simuler le prix'),quote=button('Établir un devis'),order=button('Établir une commande directe');
 qty.type='number';qty.min='1';qty.max='10000000';qty.step='1';qty.required=true;qty.name='simulation_caisses';
 simulate.type='submit';quote.disabled=order.disabled=true;status.setAttribute('role','status');result.setAttribute('aria-live','polite');
 form.append(label('Quantité de caisses (30 œufs)',qty),price,simulate,result,status);
 if(onQuote)form.append(quote);if(onDirectOrder)form.append(order);
 section.append(title,el('p','Simulation sans enregistrement ni réservation. Livraison non comprise.'),form);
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
 const form=el('form'),ref=el('input'),submit=el('button','Rechercher une facture'),result=el('div'),status=el('p');
 ref.type='search';ref.name='invoice_lookup';ref.required=true;ref.maxLength=128;submit.type='submit';status.setAttribute('role','status');
 form.append(label('Numéro exact de la facture',ref),submit,status);root.replaceChildren(el('h2','Caisse · Recherche de facture'),form,result);
 let run=0;ref.oninput=()=>{++run;result.replaceChildren();status.textContent='';};
 form.onsubmit=async e=>{e.preventDefault();const n=++run,key=ref.value.trim();result.replaceChildren();submit.disabled=true;status.textContent='Recherche…';try{
 const r=await fetch('/api/admin/order-cash?invoice='+encodeURIComponent(key),{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(n!==run)return;
 if(!r.ok||!d.success){status.textContent=r.status===404?'Aucune facture correspondante.':r.status===409?'Facture non admissible ou authentification en attente. Consultez le service commercial.':'Recherche indisponible.';return}
 const row=d.order;status.textContent='Facture trouvée.';result.append(el('h3',row.invoice_reference),el('p',row.customer_name+' · Total : '+money(row.total_centimes)+' · Encaissé : '+money(row.advance_centimes)+' · Reste dû : '+money(row.balance_due)));
 const b=button('Ouvrir le dossier de règlement');b.disabled=!openFolder;b.onclick=()=>openFolder(row.id);result.append(b);
 }catch{if(n===run)status.textContent='Recherche indisponible.'}finally{submit.disabled=false}};
}

async function bankRequestPanel(root,getWriteHeaders,onChange){
 const base='/api/admin/cash-register',api=base+'?section=bank-requests';
 const panel=el('section'),status=el('p'),list=el('div'),refresh=button('Actualiser les demandes');
 panel.append(el('h3','Demandes de transfert · Caisse vers banque'),status,refresh,list);root.append(panel);
 status.setAttribute('role','status');
 let busy=false;
 const field=(form,title,max)=>{const i=el('input');i.required=true;i.maxLength=max;form.append(label(title,i));return i};
 async function load(){
  if(busy)return;
  busy=true;refresh.disabled=true;list.replaceChildren();
  try{
   const res=await fetch(api,{credentials:'same-origin',cache:'no-store'}),data=await res.json();
   if(!res.ok||!data.success)throw Error();
   const canRequest=data.canRequest??data.sales,canReview=data.canReview??!data.sales;
   status.textContent=canReview?'Vérifiez le montant et la destination avant la sortie. Le crédit bancaire se confirme séparément. Vous ne pouvez pas valider votre propre demande.':'Seul le responsable peut approuver la demande et enregistrer la sortie.';
   function formFor(row,op,title){
    const detail=el('details'),form=el('form'),submit=el('button',title),msg=el('p');
    detail.append(el('summary',title),form);
    const ask=op==='request',execute=op==='withdraw-bank';
    const amount=ask?field(form,'Montant demandé (HTG)',10):null;
    const entry=field(form,ask?'Banque / compte masqué':execute?'Justificatif de sortie de caisse':'Motif du refus',ask?100:128);
    const check=el('input');check.type='checkbox';check.required=true;
    form.append(label(execute?'Je confirme avoir sorti ce montant pour ce dépôt.':'Je confirme cette décision.',check),submit,msg);
    let pending;
    form.onsubmit=async e=>{
     e.preventDefault();if(busy||!check.checked)return;
     const payload={action:op,day:data.day,confirmed:true};
     if(ask){
      payload.amount_centimes=cents(amount.value);payload.destination=entry.value.trim();
      if(!(payload.amount_centimes>0)){msg.textContent='Montant positif requis.';return}
     }else{
      payload.bankRequest=row.id;
      if(execute)Object.assign(payload,{amount_centimes:row.amount_centimes,destination:row.destination,evidence_ref:entry.value.trim()});
      else payload.reason=entry.value.trim();
     }
     if(!entry.value.trim()){msg.textContent='Champ obligatoire.';return}
     const key=JSON.stringify(payload);
     if(pending?.key!==key)pending={key,requestId:crypto.randomUUID()};
     busy=true;submit.disabled=true;
     try{
      const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
      const r=await fetch(execute?base:api,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...payload,requestId:pending.requestId})});
      if(!r.ok||!(await r.json()).success)throw Error();
     }catch{msg.textContent='Opération non confirmée. Actualisez les demandes et vérifiez la caisse avant de réessayer.';submit.disabled=false;busy=false;return}
     busy=false;await load();if(execute)onChange?.();
    };
    return detail;
   }
   if(canRequest)list.append(formFor(null,'request','Demander un transfert'));
   if(!data.rows.length)list.append(el('p','Aucune demande.'));
   for(const row of data.rows){
    const card=el('article');
    card.append(el('p',row.day+' · '+row.requester+' · '+money(row.amount_centimes)+' · '+row.destination),el('strong',({pending:'En attente',executed:'Sortie enregistrée',rejected:'Refusée'})[row.state]+(row.reviewer?' · '+row.reviewer:'')));
    if(canReview&&!row.own_request&&row.state==='pending')card.append(formFor(row,'withdraw-bank','Approuver et enregistrer la sortie'),formFor(row,'reject','Refuser'));
    list.append(card);
   }
  }catch{status.textContent='Demandes indisponibles. Actualisez pour réessayer.'}
  finally{busy=false;refresh.disabled=false}
 }
 refresh.onclick=load;await load();
}
// Actual transfers between existing HTG accounts; no external payment is initiated.
async function renderInternalTransfers(root,{getWriteHeaders,onChanged}={}){
 const api='/api/admin/cash-register?section=internal-transfers',names={'101':'Caisse','102':'Banque HTG','103':'MonCash','104':'NatCash'};
 const status=el('p'),editor=el('div'),history=el('div'),refresh=button('Actualiser les transferts'),prev=button('Précédent'),next=button('Suivant');
 status.setAttribute('role','status');root.append(el('h3','Transferts entre comptes'),status,editor,history,refresh,prev,next);let data=null,offset=0,seq=0;
 const proofInput=()=>{const x=el('input');x.required=true;x.minLength=3;x.maxLength=128;return x;};
 const proofValue=(value,account)=>{const ref=value.trim(),prefix=account==='103'?'MONCASH:':account==='104'?'NATCASH:':'';if(!prefix)return ref;const normalized=ref.toUpperCase();return normalized.startsWith(prefix)?normalized:prefix+normalized;};
 function form(row=null){
  if(!data?.canWrite||typeof getWriteHeaders!=='function')return;
  const f=el('form'),msg=el('p'),source=el('select'),dest=el('select'),amount=el('input'),proof=proofInput(),ack=el('input'),save=el('button',row?'Confirmer la réception':'Enregistrer le transfert'),cancel=button('Annuler');
  ack.type='checkbox';ack.required=true;amount.required=true;amount.inputMode='decimal';save.type='submit';msg.setAttribute('role','status');
  const option=(code,title)=>{const o=el('option',title);o.value=code;return o};
  for(const [code,name] of Object.entries(names)){const balance=data.accounts.find(x=>x.code===code)?.balance_centimes;source.append(option(code,name+' · '+(Number.isSafeInteger(balance)?money(balance):'Solde indisponible')));}
  function choices(){const old=dest.value;dest.replaceChildren();for(const [code,name] of Object.entries(names))if(code!==source.value&&!(source.value==='101'&&code==='102'))dest.append(option(code,name));if([...dest.options].some(x=>x.value===old))dest.value=old;}
  source.onchange=choices;choices();
  if(row)f.append(el('h4','Confirmer la réception'),el('p',names[row.source_account]+' → '+names[row.destination_account]+' · '+money(row.amount_centimes)),label('Référence de réception / justificatif',proof),label('Je confirme que le compte destinataire a réellement reçu le montant.',ack));
  else f.append(el('h4','Nouveau transfert'),label('Compte de départ',source),label('Compte de destination',dest),label('Montant (HTG)',amount),label('Référence de transaction / justificatif',proof),el('p','Caisse vers Banque : utilisez le dépôt bancaire habituel.'),label('Je confirme la sortie réelle des fonds.',ack));
  f.append(save,cancel,msg);editor.replaceChildren(f);cancel.onclick=()=>editor.replaceChildren();let pending=null;
  f.onsubmit=async e=>{e.preventDefault();if(save.disabled||!f.checkValidity())return;
   const payload=row?{action:'confirm',day:data.day,transfer_id:row.id,proof:proofValue(proof.value,row.destination_account),confirmed:true}:{action:'transfer',day:data.day,source_account:source.value,destination_account:dest.value,amount_centimes:cents(amount.value),proof:proofValue(proof.value,source.value),confirmed:true};
   if(!row&&(!Number.isSafeInteger(payload.amount_centimes)||payload.amount_centimes<=0)){msg.textContent='Montant positif requis.';return;}
   if(proof.value.trim().length<3){msg.textContent='Référence de transaction requise.';return;}
   const fingerprint=JSON.stringify(payload);if(pending&&pending.fingerprint!==fingerprint){msg.textContent='Réessayez les mêmes valeurs pour contrôler la réponse précédente.';return;}pending??={fingerprint,id:crypto.randomUUID()};save.disabled=cancel.disabled=true;
   try{const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const r=await fetch(api,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...payload,requestId:pending.id})}),v=await r.json();
    if(!r.ok||!v.success){if([400,403,409,415].includes(r.status))pending=null;throw Error(v.message||'Transfert non confirmé.');}
    editor.replaceChildren();await load(offset);onChanged?.();
   }catch(error){msg.textContent=error.message||'Confirmation indisponible.';}finally{save.disabled=cancel.disabled=false;}
  };
 }
 async function load(n=0){const run=++seq;status.textContent='Chargement…';prev.disabled=next.disabled=true;
  try{const r=await fetch(api+'&offset='+n,{credentials:'same-origin',cache:'no-store'}),v=await r.json();if(run!==seq)return;if(!r.ok||!v.success)throw Error();data=v;offset=n;
   status.textContent='Fonds en transit : '+money(v.in_transit_centimes);
   history.replaceChildren();if(v.canWrite&&typeof getWriteHeaders==='function'){const b=button('Nouveau transfert');b.className='erp-primary';b.onclick=()=>form();history.append(b);}
   const grid=el('div');grid.className='erp-kpis';for(const account of v.accounts){const card=el('article');card.append(el('p',names[account.code]),el('strong',money(account.balance_centimes)));grid.append(card);}history.append(grid);
   history.append(el('h4','Historique des transferts'));for(const row of v.rows){const card=el('article');card.append(el('p',row.day+' · '+names[row.source_account]+' → '+names[row.destination_account]+' · '+money(row.amount_centimes)),el('p','Référence : '+row.proof+' · '+(row.state==='confirmed'?'Reçu le '+row.confirmation_day:'En transit')));if(row.state==='confirmed')card.append(el('p','Justificatif de réception : '+row.confirmation_proof));else if(v.canWrite&&typeof getWriteHeaders==='function'){const b=button('Confirmer la réception');b.onclick=()=>form(row);card.append(b);}history.append(card);}
   if(!v.rows.length)history.append(el('p','Aucun transfert enregistré.'));prev.disabled=n===0;next.disabled=v.nextOffset==null;
  }catch{if(run===seq){data=null;status.textContent='Transferts entre comptes indisponibles.';history.replaceChildren();}}
 }
 refresh.onclick=()=>{editor.replaceChildren();load(offset)};prev.onclick=()=>load(Math.max(0,offset-50));next.onclick=()=>load(offset+50);await load();
}

export async function renderCashRegister(root,{getWriteHeaders,onReady,initialAction,auditTransit=false}={}){
 const title=el('h2',auditTransit?'Dépôts bancaires à confirmer':'Caisse · Ouverture et dépôts'),status=el('p'),summary=el('div'),editor=el('div'),history=el('div'),filter=el('form'),from=el('input'),to=el('input'),apply=el('button','Afficher la période'),prev=button('Précédent'),next=button('Suivant'),refresh=button('Actualiser');
 from.type=to.type='date';apply.type='submit';status.setAttribute('role','status');
 root.classList.add('zp-cash-workspace');summary.className='zp-cash-summary';editor.className='zp-quote-editor';history.className='zp-cash-history';filter.className='zp-stock-filters';
 const deposits=el('section');deposits.className='zp-cash-deposits';const pages=el('div');pages.className='zp-stock-pagination';pages.append(prev,next);
 filter.append(label('Du',from),label('Au',to),apply);deposits.append(el('h3',auditTransit?'Dépôts non confirmés · toutes dates':'Historique des dépôts bancaires'),filter,history,pages);filter.hidden=auditTransit;
 const actions=el('div');actions.className='zp-cash-actions';const desk=el('header');desk.className='ux-cash-head';desk.append(title,refresh);
 root.replaceChildren(desk,status,editor,summary,actions,deposits);
 if(typeof getWriteHeaders==='function')void bankRequestPanel(root,getWriteHeaders,()=>refresh.click());
 const api='/api/admin/cash-register';let generation=0,data=null,offset=0;
 const input=(name,type='text',value='')=>{const n=el('input');n.name=name;n.type=type;n.value=value;n.required=true;return n};
 function regularize(){
  const missing=data?.regularization;if(!missing?.allowed||typeof getWriteHeaders!=='function')return;
  const form=el('form'),msg=el('p'),counted=input('counted','text'),known=el('input'),reason=input('reason'),proof=input('evidence_ref'),confirm=input('confirmed','checkbox'),save=el('button','Confirmer la régularisation'),cancel=button('Annuler');
  known.type='checkbox';counted.inputMode='decimal';reason.minLength=3;reason.maxLength=200;proof.minLength=3;proof.maxLength=128;counted.disabled=proof.disabled=true;
  known.onchange=()=>{counted.disabled=proof.disabled=!known.checked;};
  form.append(el('h3','Régulariser une clôture antérieure'),el('p','Journée à régulariser : '+missing.day),el('p','Solde de caisse de cette journée : '+money(missing.expected_centimes)),el('p','Sans preuve de comptage, laissez la case décochée. Clôture administrative, sans comptage certifié. Ne pas recopier le solde de caisse.'),label('Je dispose du comptage historique et de son justificatif',known),label('Montant réellement compté à cette date (HTG)',counted),label('Référence du justificatif',proof),label('Motif de la régularisation (obligatoire)',reason),label('Je confirme cette régularisation sans modification des écritures comptables.',confirm),save,cancel,msg);
  save.type='submit';msg.setAttribute('role','status');editor.replaceChildren(form);cancel.onclick=()=>editor.replaceChildren();
  let pending=null;form.onsubmit=async e=>{e.preventDefault();if(save.disabled||!confirm.checked||!form.checkValidity())return;
   const payload={action:'regularize',day:missing.day,previous_event_id:missing.previous_event_id,expected_centimes:missing.expected_centimes,counted_centimes:known.checked?cents(counted.value):null,reason:reason.value.trim(),evidence_ref:known.checked?proof.value.trim():'',confirmed:true};
   if(payload.reason.length<3||known.checked&&(!Number.isSafeInteger(payload.counted_centimes)||payload.counted_centimes<0||payload.evidence_ref.length<3)){msg.textContent='Vérifiez le comptage documenté et le motif.';return;}
   const fingerprint=JSON.stringify(payload);if(pending&&pending.fingerprint!==fingerprint){msg.textContent='Réessayez la demande précédente avant de modifier les valeurs.';return;}pending??={fingerprint,requestId:crypto.randomUUID()};save.disabled=true;cancel.disabled=true;
   try{const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const r=await fetch(api,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...payload,requestId:pending.requestId})}),d=await r.json();if(!r.ok||!d.success){if([400,403,409,415].includes(r.status))pending=null;throw Error(d.message||'Régularisation non confirmée.');}editor.replaceChildren();await load(offset);if(data&&!data.open&&!data.unclosedDay)command('open');}
   catch(error){msg.textContent=error.message||'Confirmation indisponible.'}finally{save.disabled=cancel.disabled=false;}
  };
 }
 function command(action,row=null){
  if(!data||typeof getWriteHeaders!=='function')return;
  const form=el('form'),msg=el('p'),confirm=input('confirmed','checkbox'),save=el('button','Confirmer'),cancel=button('Fermer');
  const names={open:'Ouverture de caisse',close:'Clôture de caisse',reopen:'Réouverture exceptionnelle de caisse','withdraw-bank':'Retrait vers banque','confirm-bank':'Confirmer le crédit bancaire'};
  form.append(el('h3',names[action]),el('p','Date de gestion : '+data.day));
  const counted=input('counted','text'),reason=input('reason'),amount=input('amount','text'),destination=input('destination'),proof=input('evidence_ref');
  counted.inputMode=amount.inputMode='decimal';reason.required=false;reason.maxLength=200;destination.maxLength=100;proof.maxLength=128;
  if(action==='reopen'){reason.required=true;form.append(el('p','Clôture précédente conservée. Comptez les espèces avant réouverture.'),el('p','Solde de caisse : '+money(data.book_centimes)),label('Montant réellement compté (HTG)',counted),label('Motif de la réouverture',reason));}
  if(action==='open'||action==='close'){form.append(el('p','Solde de caisse : '+money(data.book_centimes)),label('Montant réellement compté (HTG)',counted),label('Motif si écart constaté',reason));}
  if(action==='withdraw-bank')form.append(label('Montant effectivement retiré (HTG)',amount),label('Banque / compte masqué',destination),label('Justificatif de sortie de caisse',proof));
  if(action==='confirm-bank')form.append(el('p',row.destination+' · '+money(row.amount_centimes)),label('Référence du crédit bancaire confirmé',proof));
  form.append(label('Je confirme avoir constaté cet événement réel.',confirm),save,cancel,msg);save.type='submit';editor.replaceChildren(form);cancel.onclick=()=>editor.replaceChildren();
  let pending=null;form.onsubmit=async e=>{e.preventDefault();if(save.disabled||!confirm.checked)return;
   const payload={action,day:data.day,confirmed:true};
   if(['open','close','reopen'].includes(action)){payload.expected_centimes=data.book_centimes;payload.counted_centimes=cents(counted.value);payload.reason=reason.value.trim();if(!Number.isSafeInteger(payload.counted_centimes)||payload.counted_centimes<0||(action==='reopen'||payload.counted_centimes!==payload.expected_centimes)&&!payload.reason){msg.textContent='Vérifiez le montant et justifiez tout écart.';return}}
   if(action==='withdraw-bank'){payload.amount_centimes=cents(amount.value);payload.destination=destination.value.trim();payload.evidence_ref=proof.value.trim();if(!Number.isSafeInteger(payload.amount_centimes)||payload.amount_centimes<=0){msg.textContent='Montant positif requis.';return}}
   if(action==='confirm-bank'){payload.transfer_id=row.id;payload.evidence_ref=proof.value.trim();}
   if(action==='reopen'||action==='close'&&data.reopened)payload.previous_event_id=action==='reopen'?data.close.id:data.open.id;
   const fingerprint=JSON.stringify(payload);if(pending?.fingerprint!==fingerprint)pending={fingerprint,requestId:crypto.randomUUID()};save.disabled=true;cancel.disabled=true;
   try{const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const r=await fetch(api,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...payload,requestId:pending.requestId})}),d=await r.json();if(!r.ok||!d.success)throw Error(d.message||(r.status===409?'Opération en conflit : solde modifié, caisse non ouverte, doublon ou preuve non admissible. Actualisez avant de poursuivre.':'Opération non confirmée.'));editor.replaceChildren();await load(auditTransit?0:offset);if(['open','reopen'].includes(action)&&data?.open&&!data.close&&onReady)await onReady();}
   catch(error){msg.textContent=error.message||'Confirmation indisponible. Réessayez avec les mêmes valeurs.'}finally{save.disabled=cancel.disabled=false}
  };
 }
 async function load(n=0){
  const run=++generation;status.textContent='Chargement…';prev.disabled=next.disabled=true;data=null;
  const p=new URLSearchParams({offset:String(n)});if(auditTransit)p.set('state','in_transit');if(from.value)p.set('from',from.value);if(to.value)p.set('to',to.value);
  try{const r=await fetch(api+'?'+p,{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(run!==generation)return;if(!r.ok||!d.success)throw Error();
   data=d;offset=n;from.value||=d.day.slice(0,7)+'-01';to.value||=d.day;status.textContent='Journée : '+d.day+' · Haïti';
   const cashState=d.unclosedDay?'Clôture précédente manquante':d.close?'Caisse clôturée':d.open?'Caisse ouverte':'Caisse non ouverte';
   const grid=el('div');grid.className='erp-kpis';
   for(const [name,v] of [['État de la caisse',cashState],['Solde de caisse',Number.isSafeInteger(d.book_centimes)?money(d.book_centimes):'Non renseigné'],[d.close?'Espèces à la clôture':d.open?'Espèces attendues':'Comptage du jour',Number.isSafeInteger(d.close?d.close.counted_centimes:d.open?d.expected_physical_centimes:null)?money(d.close?d.close.counted_centimes:d.expected_physical_centimes):'Non renseigné']]){const card=el('article');card.append(el('p',name),el('strong',v));grid.append(card);}
   summary.replaceChildren(grid);actions.replaceChildren();
   const stateBar=el('div');stateBar.className='v22-cash-state';
   for(const [text,active] of [['Ouverture',!!d.open],['Clôture',!!d.close]]){
    const step=el('span',text+' · '+(active?'enregistrée':'non enregistrée'));step.className='v22-tag';step.dataset.phase=active?'fulfilled':'waiting';stateBar.append(step);
   }
   if(!d.unclosedDay)summary.append(stateBar);
   if(d.open)summary.append(el('p','Ouverture : '+money(d.open.counted_centimes)));
   if(d.previousClose)summary.append(el('p','Dernière clôture : '+d.previousClose.day+' · '+(d.previousClose.counted_centimes===null?'Comptage historique non disponible':'Compté '+money(d.previousClose.counted_centimes))));
   if(d.unclosedDay){actions.append(el('p','Clôture précédente manquante ('+d.unclosedDay+').'));const m=d.regularization;if(m?.allowed&&typeof getWriteHeaders==='function'){const b=button('Régulariser la clôture du '+m.day);b.className='erp-primary';b.onclick=regularize;actions.append(b,el('p','Solde de caisse historique : '+money(m.expected_centimes)));}else actions.append(el('p',m?.locked?'Période verrouillée : revue comptable requise.':m?.personal_open||m?.pending?'Clôturez et rapprochez les caisses individuelles avant la régularisation.':m?.later_event?'Un événement ultérieur existe : revue comptable requise.':'Régularisation réservée à la Direction autorisée.'));}
   if(d.regularizations?.length){const audit=el('details');audit.append(el('summary','Historique des régularisations'));for(const r of d.regularizations)audit.append(el('p',r.day+' · '+(r.counted_centimes===null?'Comptage non disponible':'Comptage documenté : '+money(r.counted_centimes))+' · Solde de caisse : '+money(r.expected_centimes)+' · '+r.reason+' · '+r.actor_name+' · Enregistré : '+r.recorded_at+(r.evidence_ref?' · Justificatif : '+r.evidence_ref:'')));summary.append(audit);}
   const controls=el('div');controls.className='zp-cash-actions';if(typeof getWriteHeaders==='function'){if(!d.open&&!d.unclosedDay){const b=button('Ouvrir la caisse');b.className='erp-primary';b.onclick=()=>command('open');controls.append(b)}if(d.canReopen&&d.close){const b=button('Réouvrir la caisse');b.className='erp-primary';b.onclick=()=>command('reopen');controls.append(b)}if(d.open&&!d.close){for(const [name,op] of [['Clôturer la caisse','close'],['Retrait de caisse — dépôt bancaire','withdraw-bank']]){const b=button(name);b.onclick=()=>command(op);controls.append(b)}}}actions.append(controls);if(d.events?.length){const detail=el('details'),heading=el('summary','Historique des ouvertures et clôtures');detail.append(heading);for(const e of d.events)detail.append(el('p',({open:'Ouverture',close:'Clôture',reopen:'Réouverture'})[e.kind]+' · '+e.day+' · '+money(e.counted_centimes)+(e.reason?' · '+e.reason:'')));summary.append(detail);}
   history.replaceChildren(el('h4',auditTransit?'Dossiers non confirmés':'Dépôts et fonds en transit'),el('p',auditTransit?'Contrôlez chaque crédit bancaire réel avant confirmation.':'Retraits : '+money(d.summary.withdrawn)+' · Dépôts confirmés : '+money(d.summary.deposited)+' · Transit en fin de période : '+money(d.summary.in_transit)));
   for(const row of d.rows){const card=el('article');card.append(el('p',row.day+' · '+row.destination+' · '+money(row.amount_centimes)+' · '+(row.state==='confirmed'?'Crédit confirmé '+row.confirmation_day:'En transit')),el('p','Justificatif : '+row.evidence_ref));if(row.state==='in_transit'&&typeof getWriteHeaders==='function'){const b=button('Confirmer le dépôt bancaire');b.onclick=()=>command('confirm-bank',row);card.append(b)}history.append(card)}
   if(!d.rows.length)history.append(el('p',auditTransit?'Aucun dépôt en transit dans cette page.':'Aucun dépôt pour cette période.'));
   prev.disabled=n===0;next.disabled=d.nextOffset==null;
  }catch{if(run===generation){status.textContent='Situation de caisse indisponible. Aucune opération confirmée.';actions.replaceChildren();summary.replaceChildren();history.replaceChildren();}}
 }
 filter.onsubmit=e=>{e.preventDefault();editor.replaceChildren();load(0)};prev.onclick=()=>load(Math.max(0,offset-50));next.onclick=()=>load(offset+50);refresh.onclick=()=>{editor.replaceChildren();load(offset)};const internal=el('section');internal.className='zp-cash-deposits';if(!auditTransit)root.append(internal);await Promise.all([load(),auditTransit?null:renderInternalTransfers(internal,{getWriteHeaders,onChanged:()=>load(offset)})]);if(initialAction==='reopen'&&data?.canReopen&&data.close)command('reopen');else if(initialAction==='open'&&data&&!data.open&&!data.unclosedDay)command('open');else if(initialAction&&data?.open&&!data.close&&onReady)await onReady();
}

export async function renderWebRequests(root){
 const status=el('p'),summary=el('div'),list=el('div'),filter=el('select'),search=el('input'),find=button('Rechercher'),prev=button('Précédent'),next=button('Suivant'),refresh=button('Actualiser');
 status.setAttribute('role','status');search.type='search';search.maxLength=200;search.placeholder='Client, téléphone ou référence';
 const states={all:'Toutes les demandes',unanswered:'À traiter',answered:'Cotation envoyée / confirmée',closed:'Clôturées'};
 for(const [key,title] of Object.entries(states)){const o=el('option',title);o.value=key;filter.append(o)}
 const filters=el('form');find.type='submit';filters.append(label('Rechercher',search),label('Statut',filter),find);
 root.replaceChildren(el('h2','Demandes du site'),status,summary,filters,list,prev,next,refresh);
 let generation=0,offset=0,query='';
 async function load(n=0){
  const run=++generation;prev.disabled=next.disabled=true;status.textContent='Chargement…';summary.replaceChildren();list.replaceChildren();
  try{
   const r=await fetch('/api/admin/web-requests?'+new URLSearchParams({state:filter.value,offset:String(n),q:query}),{credentials:'same-origin',cache:'no-store'}),d=await r.json();
   if(run!==generation)return;if(!r.ok||!d.success||!Array.isArray(d.rows))throw Error();
   offset=n;status.textContent=d.sourceConnected===true?'Site public connecté · consultation en lecture seule. Les statuts proviennent du registre d’origine.':'Source du site public non connectée. Registre interne uniquement.';
   summary.append(el('p',(d.sourceConnected?'Demandes du site : ':'Demandes internes : ')+d.summary.total+' · À traiter : '+d.summary.unanswered+' · Traitées : '+d.summary.answered+' · Clôturées : '+d.summary.closed));
   for(const row of d.rows){
    const card=el('article');card.append(el('h3',row.source_reference||'Référence historique non renseignée'),el('p',(row.received_at?dateLabel(row.received_at):'Date non renseignée')+' · '+row.customer_name+' · '+(row.caisses==null?'Quantité non renseignée':row.caisses+' caisses')),el('p',row.phone||'Téléphone non renseigné'),el('p',row.email||'Email non renseigné'),el('p',row.locality||'Localité non renseignée'),el('p',d.sourceConnected?(row.source_status||'Statut non renseigné'):row.closed_at?'Clôturée':row.response_at?'Réponse client confirmée le '+dateLabel(row.response_at):'Sans réponse client confirmée'));list.append(card);
   }
   if(!d.rows.length)list.append(el('p',d.sourceConnected?'Aucune demande du site pour ce filtre.':'Aucune demande interne pour ce filtre.'));
   prev.disabled=n===0;next.disabled=d.nextOffset==null;
  }catch{if(run===generation)status.textContent='Demandes indisponibles. Aucun total réel ne peut être confirmé.';}
 }
 filters.onsubmit=e=>{e.preventDefault();query=search.value.trim();load(0);};filter.onchange=()=>{query=search.value.trim();load(0);};prev.onclick=()=>load(Math.max(0,offset-50));next.onclick=()=>load(offset+50);refresh.onclick=()=>load(offset);await load();
}

export async function renderPersonalCashiers(root,{getWriteHeaders,onOrder,onCentralChanged}={}){
 const api='/api/admin/cashier',status=el('p'),body=el('div');status.setAttribute('role','status');root.replaceChildren(status,body);let seq=0;
 const input=(type='text')=>{const n=el('input');n.type=type;n.maxLength=128;return n};
 const select=options=>{const n=el('select');for(const [v,t] of options){const o=el('option',t);o.value=v;n.append(o)}return n};
 const amount=(v,zero=false)=>{const m=/^(\d{1,10})(?:[.,](\d{1,2}))?$/.exec(v.trim()),n=m?Number(m[1])*100+Number((m[2]||'').padEnd(2,'0')):NaN;if(!Number.isSafeInteger(n)||n<0||(!zero&&!n)||n>1e12)throw Error('Montant invalide.');return n;};
 const proof=()=>{const x=input();x.minLength=3;return x};
 const tbl=(heads,rows)=>{const w=el('div'),t=el('table'),h=t.createTHead().insertRow();w.className='table-wrap';for(const title of heads){const x=el('th',title);x.scope='col';h.append(x)}const b=t.createTBody();for(const values of rows){const row=b.insertRow();for(const v of values)row.insertCell().textContent=String(v??'—')}w.append(t);return w};
 function action(title,fields,payload,{endpoint=api,confirmLabel='Je confirme la réalité de cette opération.',after=null}={}){
  const detail=el('details'),form=el('form'),msg=el('p'),ack=input('checkbox'),save=el('button','Confirmer');detail.append(el('summary',title),form);for(const [t,x,optional] of fields){x.required=!optional;form.append(label(t,x))}ack.required=true;save.type='submit';msg.setAttribute('role','status');form.append(label(confirmLabel,ack),save,msg);
  let pending;form.onsubmit=async e=>{e.preventDefault();if(save.disabled||!form.checkValidity())return;try{const data=payload(),key=JSON.stringify(data);if(pending&&pending.key!==key){msg.textContent='Réessayez les mêmes données pour contrôler la réponse précédente.';return;}pending??={key,id:crypto.randomUUID()};const requestId=pending.id,request={...data,requestId,confirmed:true};if(endpoint!==api)request.reference='POS-CASH:'+requestId;save.disabled=true;const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const r=await fetch(endpoint,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify(request)}),result=await r.json();if(!r.ok||!result.success){if([400,403,404,409,415,422].includes(r.status))pending=null;throw Error(result.message||'Opération refusée. Vérifiez la caisse et le solde.');}pending=null;status.textContent='Opération enregistrée.';await load(true);if(onCentralChanged)await onCentralChanged();if(after)after(result);}catch(err){msg.textContent=err.message||'Réponse incertaine.';}finally{save.disabled=false}};return detail;
 }
 async function load(saved=false){const n=++seq;status.textContent=saved?'Opération enregistrée. Actualisation…':'Chargement…';body.replaceChildren();try{const r=await fetch(api,{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(n!==seq||!root.isConnected)return;if(!r.ok||!d.success)throw Error('Caisse indisponible.');
 status.textContent=(saved?'Opération enregistrée. · ':'')+'Journée : '+d.day+' · Caisse générale '+(d.centralOpen?'ouverte':'fermée');
 if(d.finance&&d.consolidation)body.append(el('p','Caisse totale : '+money(d.consolidation.total_centimes)+' · Caisse centrale disponible : '+money(d.consolidation.central_centimes)+' · Espèces confiées : '+money(d.consolidation.personal_centimes)),el('p','Déclarations non comptabilisées : '+money(d.consolidation.pending_centimes)+'. Le comptage général inclut toutes les espèces de l’entreprise, y compris les caisses personnelles.'),tbl(['Collaborateur','Solde confié','État'],d.balances.map(x=>[x.display_name,money(x.balance_centimes),d.open.some(y=>y.staff_id===x.staff_id)?'Ouverte':'Fermée'])));
 const writable=typeof getWriteHeaders==='function';
 if(writable&&d.canDeclare)void bankRequestPanel(body,getWriteHeaders);
 for(const b of d.balances){const open=d.open.find(x=>x.staff_id===b.staff_id),closed=d.counts.some(x=>x.staff_id===b.staff_id&&x.kind==='close'),pending=d.pending.filter(x=>x.staff_id===b.staff_id),personal=el('details');personal.open=!d.finance;
 personal.append(el('summary',b.display_name+' · '+money(b.balance_centimes)),el('p',open?'Ouverture : '+open.day:'Caisse fermée'),el('p','Déclarations à valider : '+pending.length));body.append(personal);
 if(writable&&d.centralOpen&&(d.isDirector||d.canDeclare&&b.staff_id===d.staffId)&&(!open&&!closed&&b.active&&b.role==='sales'||open?.day===d.day&&!pending.length)){
  const kind=open?'close':'open',counted=input(),reason=input();counted.inputMode='decimal';reason.maxLength=200;
  personal.append(action(kind==='open'?'Ouvrir ma caisse':'Clôturer la caisse',[['Espèces réellement comptées (HTG)',counted],['Motif de tout écart',reason,true]],()=>({action:kind,staff_id:b.staff_id,day:d.day,expected_centimes:b.balance_centimes,counted_centimes:amount(counted.value,true),reason:reason.value.trim()})));
 }
 if(writable&&d.canTransfer&&d.centralOpen&&open?.day===d.day){for(const [kind,title] of [['fund','Confier des espèces'],['handover','Reprendre les espèces']]){const amt=input(),ref=proof();amt.inputMode='decimal';personal.append(action(title,[['Montant réellement transféré (HTG)',amt],['Justificatif du transfert',ref]],()=>({action:kind,staff_id:b.staff_id,day:d.day,amount_centimes:amount(amt.value),proof:ref.value.trim()})));}}
 if(writable&&d.canDeclare&&d.centralOpen&&open?.day===d.day&&d.orders.length){const order=select([['','Sélectionner la commande…'],...d.orders.map(o=>[o.id,(o.display_reference||o.id)+' · '+o.customer_name+' · '+money(o.balance_due)])]),tender=input(),ref=proof(),returned=input('checkbox'),hint=el('p');tender.inputMode='decimal';const update=()=>{const o=d.orders.find(x=>x.id===order.value);try{const v=amount(tender.value);if(!o)throw Error();hint.textContent='À déclarer : '+money(Math.min(v,o.balance_due))+' · Monnaie rendue : '+money(Math.max(0,v-o.balance_due));}catch{hint.textContent='Sélectionnez la commande et le montant reçu.'}};order.onchange=tender.oninput=update;
 const form=action('Déclarer un encaissement en espèces',[['Commande',order],['Montant remis par le client (HTG)',tender],['Référence du constat / justificatif',ref],['Monnaie rendue si nécessaire',returned,true]],()=>{const o=d.orders.find(x=>x.id===order.value);if(!o)throw Error('Commande indisponible.');const v=amount(tender.value);if(v>o.balance_due&&!returned.checked)throw Error('Confirmez la monnaie réellement rendue.');return {action:'declare',staff_id:b.staff_id,day:d.day,order_id:o.id,balance_centimes:o.balance_due,tendered_centimes:v,proof:ref.value.trim(),change_returned:returned.checked};},{confirmLabel:'Je confirme les espèces réellement reçues. La comptabilité reste en attente de validation.'});form.querySelector('form').prepend(hint);personal.append(form);}
 }
 if(d.finance&&d.pending.length){const review=el('section');review.append(el('h3','Encaissements déclarés à valider'));for(const p of d.pending){const box=el('details');box.append(el('summary',p.display_name+' · '+(p.display_reference||p.order_id)+' · '+money(p.amount_centimes)),el('p',(p.customer_name||'Dossier à revoir')+' · '+p.day+' · preuve '+p.proof),el('p','Remis : '+money(p.tendered_centimes)+' · Monnaie : '+money(p.change_centimes)));
 if(writable&&d.canApprove&&d.centralOpen&&p.day===d.day&&p.balance_due===p.balance_centimes&&d.open.some(o=>o.staff_id===p.staff_id&&o.day===p.day)){box.append(action('Valider et comptabiliser cet encaissement',[],()=>({action:'receipt',order_id:p.order_id,day:p.day,cash_account:'101',payment_mode:'cash',expected_balance_centimes:p.balance_centimes,tendered_centimes:p.tendered_centimes,amount_centimes:p.amount_centimes,change_centimes:p.change_centimes,change_returned:true,received_confirmed:true,cashier_declaration_id:p.id,reason:'Déclaration de caisse vérifiée'}),{endpoint:'/api/admin/order-cash',confirmLabel:'Je confirme avoir vérifié la réception réelle et la monnaie rendue.'}));}
 if(writable&&d.isDirector){const reason=input(),ref=proof();reason.maxLength=200;box.append(action('Résoudre sans comptabilisation', [['Motif réel',reason],['Justificatif',ref]],()=>({action:'void',day:d.day,declaration_id:p.id,reason:reason.value.trim(),proof:ref.value.trim(),funds_not_received_or_returned:true}),{confirmLabel:'Je confirme que les fonds n’ont pas été reçus ou ont réellement été restitués.'}));}
 if(onOrder){const b=button('Ouvrir le dossier');b.onclick=()=>onOrder(p.order_id);box.append(b)}review.append(box);}body.append(review);}
 const history=el('details');history.append(el('summary','Historique des déclarations et transferts'),tbl(['Date','Montant','Justificatif','État'],d.history.map(x=>[x.day,money(x.amount_centimes),x.proof,({pending:'À valider',approved:'Comptabilisé',voided:'Résolu'})[x.state]])),tbl(['Date','Collaborateur','Type','Montant','Justificatif'],d.transfers.map(x=>[x.day,d.balances.find(b=>b.staff_id===x.staff_id)?.display_name||x.staff_id,x.kind==='fund'?'Dotation':'Remise',money(x.amount_centimes),x.proof])));body.append(history);
 }catch(err){if(n===seq)status.textContent=(saved?'Opération enregistrée, actualisation indisponible. ':'')+err.message}}
 await load();
}
