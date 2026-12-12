import {openPdfPreview} from '../verification/pdf-preview.mjs';
import {composeAuthenticatedPdf} from '../verification/document-compose.mjs';
import {inspectPdfContent} from '../verification/pdf-content-bounds.mjs?v=20261209-docs6';
const base='https://erp-staging.zepoulayiti.com/erp#verify=';
const api='/api/admin/verify',pattern=/^[a-f0-9]{64}$/;
async function findMarkPlacement(bytes){const metrics=await inspectPdfContent(bytes),m=metrics.at(-1),w=178,h=104,gap=4;if(!m||typeof m.isClear!=='function')throw Error('Analyse des marges indisponible.');const xs=[70,Math.max(28,m.width-70-w),Math.max(28,(m.width-w)/2)];for(let x=28;x+w<=m.width-28;x+=12)xs.push(x);for(const x of xs)for(let y=77;y+h<=Math.min(m.height-28,m.height*.65);y+=4)if(x>=28&&x+w<=m.width-28&&m.isClear(x-gap,y-gap,x+w+gap,y+h+gap))return{x,y};throw Error('Aucun espace libre pour la signature et le cachet. Libérez une zone sur la dernière page ou choisissez le papier ZEPOUL AYITI.')}
const el=(tag,value='')=>{const n=document.createElement(tag);n.textContent=value;return n};
const types={administrative_letter:'Lettre administrative',employment:'Attestation de travail',salary:'Attestation de salaire',employment_contract:'Contrat de travail',service_certificate:'Certificat de service',invoice:'Facture',receipt:'Reçu',delivery_note:'Bon de livraison',purchase_order:'Bon de commande',commercial_letter:'Lettre commerciale',supplier_certificate:'Attestation fournisseur',stock_certificate:'Certificat de stock',production_report:'Rapport de production',other:'Autre document'};
const statuses={pending:'En attente',valid:'Valide',expired:'Expiré',revoked:'Révoqué',superseded:'Remplacé'};
const label=(text,input)=>{const l=el('label',text);l.append(input);return l};
const button=text=>{const b=el('button',text);b.type='button';return b};
const select=options=>{const s=el('select');for(const [value,text] of Object.entries(options)){const o=el('option',text);o.value=value;s.append(o)}return s};
async function fileBytes(input){const f=input.files?.[0];if(!f||f.size<8||f.size>1000000)throw Error('Choisissez un PDF de 1 Mo maximum.');const b=new Uint8Array(await f.arrayBuffer());if(new TextDecoder().decode(b.slice(0,5))!=='%PDF-')throw Error('PDF invalide.');return b}
const hex=buffer=>Array.from(new Uint8Array(buffer),v=>v.toString(16).padStart(2,'0')).join('');
const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(s)};
function download(bytes,name){const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
export async function renderVerify(root,{initialSource,caseId,getWriteHeaders,canWrite=false,isDirector=false,mode='verify',initialToken='',compose=composeAuthenticatedPdf,loadLib=async()=>{await import('../verification/vendor/pdf-lib-1.17.1.min.js');return globalThis.PDFLib}}={}){
 const status=el('p',''),registry=el('div');let initialMonths=1,marksConfigured=false;status.setAttribute('role','status');
 root.replaceChildren(el('h2',mode==='issue'?'Émission de documents':'Zepoul Verify'),el('p','STAGING — documents de test uniquement. Les liens nécessitent un accès ERP autorisé. Aucun document n’est publié en production.'),status);
 async function post(data,binary=false){if(typeof getWriteHeaders!=='function')throw Error('Session sécurisée requise.');const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const r=await fetch(api,{method:'POST',credentials:'same-origin',cache:'no-store',headers,body:JSON.stringify(data)});if(!r.ok)throw Error(r.status===404?'Document inconnu.':r.status===403?'Autorisation refusée.':r.status===409?'Opération incompatible avec le statut du document.':'Opération non confirmée.');return binary?new Uint8Array(await r.arrayBuffer()):r.json()}
 async function list(){registry.replaceChildren(el('h3','Registre staging'));try{const r=await fetch(api,{credentials:'same-origin',cache:'no-store'}),data=await r.json();if(!r.ok||!data.success||!Array.isArray(data.records))throw Error();marksConfigured=data.marksConfigured===true;if([1,3,6,9,18].includes(data.defaultValidityMonths))initialMonths=data.defaultValidityMonths;if(!data.records.length){registry.append(el('p','Aucun document.'));return}const table=el('table'),head=el('thead'),tr=el('tr');for(const s of ['Référence','Type','Statut','Émission','Expiration'])tr.append(el('th',s));head.append(tr);table.append(head);const body=el('tbody');for(const row of data.records){const tr=el('tr');for(const v of [row.display_reference||row.reference,types[row.type]||row.type,statuses[row.status]||row.status,row.issued_at?.slice(0,10),row.expires_at?.slice(0,10)])tr.append(el('td',v||'—'));body.append(tr)}table.append(body);registry.append(table,el('p','100 derniers documents. Les jetons et les originaux ne sont pas affichés dans le registre.'));}catch{registry.append(el('p','Registre indisponible.'))}}
 await list();
 const token=el('input');token.type='text';token.maxLength=64;token.autocomplete='off';token.value=pattern.test(initialToken)?initialToken:'';token.name='verification_token';
 const check=button('Vérifier'),original=button('Télécharger l’original'),previewOriginal=button('Aperçu de l’original'),previewCompare=button('Aperçu du PDF à comparer'),compare=el('input');compare.type='file';compare.accept='application/pdf';const compareButton=button('Comparer le PDF'),result=el('p'),tools=el('section');result.setAttribute('role','status');
 tools.append(el('h3','Consulter ou comparer un document'),label('Code de vérification',token),check,previewOriginal,original,label('PDF à comparer',compare),previewCompare,compareButton,result);
 const getToken=()=>{const t=token.value.trim();if(!pattern.test(t))throw Error('Code de vérification invalide.');return t};
 const action=(b,fn)=>b.addEventListener('click',async()=>{if(b.disabled)return;b.disabled=true;try{await fn()}catch(e){result.textContent=e.message}finally{b.disabled=false}});
 action(check,async()=>{const data=await post({action:'metadata',token:getToken()});result.textContent=(data.display_reference||data.reference)+' · '+(statuses[data.status]||data.status)+' · Expiration : '+data.expiresAt+' · Le code seul ne prouve pas l’intégrité du PDF reçu.'});
 action(previewOriginal,async()=>{const t=getToken();await openPdfPreview(root,()=>post({action:'pdf',token:t},true),'zepoul-staging-original.pdf')});
 action(previewCompare,async()=>openPdfPreview(root,()=>fileBytes(compare),'document-a-comparer.pdf',{allowDownload:false}));
 action(original,async()=>download(await post({action:'pdf',token:getToken()},true),'zepoul-staging-original.pdf'));
 action(compareButton,async()=>{const t=getToken(),bytes=await fileBytes(compare),data=await post({action:'metadata',token:t}),hash=hex(await crypto.subtle.digest('SHA-256',bytes));result.textContent=(hash===data.sha256?'PDF identique à l’original enregistré.':'PDF différent de l’original enregistré.')+' Statut : '+(statuses[data.status]||data.status)+'.'});
 if(isDirector&&canWrite){const reason=el('input'),revoke=button('Révoquer le document');reason.maxLength=128;tools.append(label('Motif de révocation',reason),revoke);action(revoke,async()=>{const t=getToken();if(!reason.value.trim())throw Error('Motif obligatoire.');if(!window.confirm('Révoquer définitivement ce document de test ?'))return;await post({action:'revoke',token:t,reason:reason.value.trim()});result.textContent='Document révoqué.';reason.value='';await list()})}
 if(mode==='issue'&&canWrite){
  const source=el('input'),kind=select(types),months=select({1:'1 mois',3:'3 mois',6:'6 mois',9:'9 mois',18:'18 mois'}),layout=select({original:'Conserver le document original',graham:'Papier à en-tête ZEPOUL AYITI'}),position=select({auto:'Placement automatique',left:'À gauche',right:'À droite'}),prepare=button('Préparer le PDF de test'),save=button('Télécharger le PDF préparé'),previewPrepared=button('Aperçu du PDF préparé'),previewSource=button('Aperçu du document source'),publish=button('Enregistrer l’original dans le registre'),confirm=el('input'),approveMarks=el('input'),info=el('p'),section=el('section');let pending=null,bytes=null,nativeBytes=null,nativeSelection=null,nativeGeneration=0;
  months.name='verify_default_months';months.value=String(initialMonths);months.addEventListener('change',()=>{months.dataset.edited='true'});source.type='file';source.accept='application/pdf';confirm.type=approveMarks.type='checkbox';approveMarks.name='approve_document_marks';previewPrepared.disabled=save.disabled=publish.disabled=confirm.disabled=true;info.setAttribute('role','status');
  section.append(el('h3','Importer et authentifier un PDF'),label('Document source (1 Mo maximum)',source),previewSource,label('Type de document',kind),label('Durée de validité',months),label('Présentation',layout),label('Position du bloc sur la dernière page',position),prepare,info,previewPrepared,save,label('J’ai contrôlé le PDF final de test et j’approuve son enregistrement.',confirm),publish);
  const nativeKind=select({invoice:'Facture émise',receipt:'Paiement comptabilisé',delivery_note:'Remise enregistrée',other:'Opération après-vente'}),nativeRecord=select({}),nativeFind=button('Charger les enregistrements'),nativeUse=button('Préparer la source ERP'),nativeStatus=el('p');nativeKind.name='native_document_kind';nativeRecord.name='native_document_record';nativeUse.disabled=true;nativeStatus.setAttribute('role','status');const nativePanel=el('fieldset');nativePanel.append(el('legend','Document natif ERP (lecture seule)'),label('Type de source ERP',nativeKind),nativeFind,label('Enregistrement ERP',nativeRecord),nativeUse,nativeStatus);if(isDirector)section.insertBefore(nativePanel,section.children[1]);
  if(isDirector)section.insertBefore(label('J’autorise l’application de la signature et du cachet privés à ce document de test.',approveMarks),prepare);
  if(marksConfigured&&!isDirector)section.prepend(el('p','La préparation avec signature et cachet privés est réservée à la Direction.'));
  const reset=()=>{pending=bytes=null;confirm.checked=false;previewPrepared.disabled=confirm.disabled=save.disabled=publish.disabled=true;info.textContent='Préparez le document après chaque modification.'};for(const i of [source,kind,months,layout,position,approveMarks])i.addEventListener('change',reset);
  const clearNative=()=>{nativeGeneration++;nativeBytes=null;nativeSelection=null;nativeStatus.textContent='';reset()};source.addEventListener('change',clearNative);kind.addEventListener('change',()=>{if(nativeBytes)clearNative()});nativeKind.addEventListener('change',()=>{clearNative();nativeRecord.replaceChildren();nativeUse.disabled=true});nativeRecord.addEventListener('change',clearNative);
  const sourceBytes=()=>nativeBytes?Promise.resolve(nativeBytes.slice()):fileBytes(source);
  const nativeRequest=async(binary=false)=>{const params=new URLSearchParams({kind:nativeKind.value});if(binary)params.set('record',nativeRecord.value);const response=await fetch('/api/admin/native-document-source?'+params,{credentials:'same-origin',cache:'no-store'});if(!response.ok)throw Error('Source ERP indisponible.');return binary?new Uint8Array(await response.arrayBuffer()):response.json()};
  nativeFind.onclick=async()=>{clearNative();const run=nativeGeneration;nativeFind.disabled=true;nativeUse.disabled=true;nativeRecord.replaceChildren();try{const data=await nativeRequest();if(run!==nativeGeneration||!section.isConnected)return;for(const row of data.records??[]){const option=el('option',row.day+' · '+row.customer+' · '+row.id);option.value=row.id;nativeRecord.append(option)}nativeUse.disabled=!nativeRecord.options.length;nativeStatus.textContent=nativeUse.disabled?'Aucun enregistrement admissible.':'Sélectionnez un enregistrement.'}catch(e){if(run===nativeGeneration)nativeStatus.textContent=e.message}finally{nativeFind.disabled=false}};
  nativeUse.onclick=async()=>{clearNative();const run=nativeGeneration;nativeUse.disabled=true;try{const selected=nativeKind.value,recordId=nativeRecord.value,b=await nativeRequest(true);if(run!==nativeGeneration||!section.isConnected)return;if(b.length<8||b.length>1000000||new TextDecoder().decode(b.slice(0,5))!=='%PDF-')throw Error('Source ERP invalide.');source.value='';kind.value=selected;layout.value='graham';position.value='auto';nativeBytes=b;nativeSelection={type:selected,recordId};nativeStatus.textContent='Source ERP préparée · non authentifiée. Validez ensuite le document final.';await openPdfPreview(root,()=>b,'source-erp.pdf',{title:'Aperçu de la source ERP',allowDownload:false})}catch(e){if(run===nativeGeneration)nativeStatus.textContent=e.message}finally{nativeUse.disabled=!nativeRecord.options.length}};
  confirm.addEventListener('change',()=>{publish.disabled=!bytes||!pending||!confirm.checked});
  prepare.addEventListener('click',async()=>{if(prepare.disabled)return;prepare.disabled=true;const fields=[source,kind,months,layout,position,approveMarks,nativeKind,nativeRecord,nativeFind,nativeUse];fields.forEach(i=>i.disabled=true);try{reset();if(marksConfigured&&(!isDirector||!approveMarks.checked))throw Error('Approbation de la Direction requise pour les marques privées.');const reference='ZP-DOC-STG-'+crypto.randomUUID().replaceAll('-','').toUpperCase();let prepared;
   if(nativeSelection){if(!isDirector||!approveMarks.checked)throw Error('Signature et cachet privés : approbation de la Direction requise.');if(layout.value!=='graham'||position.value!=='auto')throw Error('Les documents natifs utilisent la présentation ZEPOUL AYITI et le placement automatique.');const result=await post({action:'prepare-native',reference,type:nativeSelection.type,recordId:nativeSelection.recordId,validityMonths:Number(months.value),confirmMarks:true});pending={reference:result.reference,token:result.token,url:result.url};if(typeof result.pdfBase64!=='string')throw Error('PDF ERP indisponible.');prepared=Uint8Array.from(atob(result.pdfBase64),v=>v.charCodeAt(0));if(hex(await crypto.subtle.digest('SHA-256',prepared))!==result.sha256)throw Error('Intégrité du PDF ERP non confirmée.');}
   else {const src=await sourceBytes(),lib=await loadLib();if(!lib)throw Error('Moteur PDF indisponible.');pending=await post({action:'reserve',reference,type:kind.value,validityMonths:Number(months.value)});
   if(pending.url!==base+pending.token||pending.reference!==reference)throw Error('Référence staging invalide.');
   const placement=layout.value==='original'&&position.value!=='auto'?{x:position.value==='left'?.31:.69,y:.78}:null;
   prepared=await compose(src,pending,layout.value,lib,undefined,placement,base);
   if(pending.marksConfigured===true){if(!isDirector||!approveMarks.checked)throw Error('Approbation de la Direction requise pour les marques privées.');const marksPlacement=await findMarkPlacement(prepared);prepared=await post({action:'prepare-marks',token:pending.token,confirmMarks:true,pdfBase64:b64(prepared),placement:marksPlacement},true)}
   }
   if(pending.url!==base+pending.token||pending.reference!==reference)throw Error('Référence staging invalide.');
   bytes=prepared;
   info.textContent='PDF de test préparé · '+reference+' · Consultez l’aperçu et contrôlez le contenu avant publication. Conservez le code dans le PDF.';token.value=pending.token;previewPrepared.disabled=save.disabled=confirm.disabled=false;await list();
   if(section.isConnected&&bytes&&pending){const prepared=bytes,reference=pending.reference;await openPdfPreview(root,()=>prepared,reference+'.pdf',{title:'Aperçu du PDF préparé'})}
  }catch(e){info.textContent=e.message+(pending?' · Référence réservée, non publiée : '+pending.reference:'')}finally{prepare.disabled=false;fields.forEach(i=>i.disabled=false)}});
  previewSource.addEventListener('click',()=>openPdfPreview(root,sourceBytes,'document-source.pdf',{allowDownload:false}));
  previewPrepared.addEventListener('click',()=>{if(bytes&&pending)openPdfPreview(root,()=>bytes,pending.reference+'.pdf',{title:'Aperçu du PDF préparé'})});
  save.addEventListener('click',()=>{if(bytes&&pending)download(bytes,pending.reference+'.pdf')});
  const nextDocument=button('Contrôler la pièce suivante du dossier');
  nextDocument.hidden=true;
  if(caseId&&initialSource)section.append(nextDocument);
  nextDocument.onclick=async()=>{
   nextDocument.disabled=true;
   try{
    const response=await fetch('/api/admin/order-cash?id='+encodeURIComponent(caseId),{cache:'no-store'});
    if(!response.ok)throw Error('Dossier indisponible.');
    const dossier=await response.json();
    const next=dossier.documents.find(document=>!document.original);
    if(!next){nextDocument.hidden=true;info.textContent='Toutes les pièces du dossier sont enregistrées.';return}
    clearNative();approveMarks.checked=false;
    nativeKind.value=next.kind;
    const option=el('option',next.rid);option.value=next.rid;nativeRecord.replaceChildren(option);
    nextDocument.hidden=true;await nativeUse.onclick();
   }catch(e){info.textContent=e.message}finally{nextDocument.disabled=false}
  };
  publish.addEventListener('click',async()=>{if(publish.disabled||!bytes||!pending||!confirm.checked)return;publish.disabled=true;prepare.disabled=true;const fields=[source,kind,months,layout,position,confirm,approveMarks,nativeKind,nativeRecord,nativeFind,nativeUse];fields.forEach(i=>i.disabled=true);try{const expected=hex(await crypto.subtle.digest('SHA-256',bytes)),data=await post({action:'publish',token:pending.token,pdfBase64:b64(bytes),confirmFinal:true});if(data.sha256!==expected||data.status!=='valid')throw Error('Empreinte finale non confirmée.');info.textContent='Original enregistré · '+data.reference+' · Expiration : '+data.expiresAt;bytes=null;confirm.checked=false;previewPrepared.disabled=save.disabled=true;await list();if(section.isConnected){nextDocument.hidden=!(caseId&&initialSource);const archivedToken=pending.token,archivedHash=data.sha256;await openPdfPreview(root,async()=>{const original=await post({action:'pdf',token:archivedToken},true);if(hex(await crypto.subtle.digest('SHA-256',original))!==archivedHash)throw Error('Intégrité non confirmée.');return original},data.reference+'.pdf',{title:'Aperçu de l’original enregistré'})}}catch(e){info.textContent=e.message;publish.disabled=false}finally{prepare.disabled=false;fields.forEach(i=>i.disabled=false);confirm.disabled=!bytes}});
  root.append(section);
  if(isDirector&&initialSource&&['invoice','receipt','delivery_note','other'].includes(initialSource.kind)){
   nativeKind.value=initialSource.kind;
   const chosen=el('option',initialSource.id);chosen.value=initialSource.id;
   nativeRecord.replaceChildren(chosen);
   await nativeUse.onclick();
  }
 }
 root.append(tools,registry);if(pattern.test(initialToken))check.click();
}

/** Isolated client-view rehearsal. Staging still requires its existing authorized session. */
export async function renderClientVerification(root,{getWriteHeaders,token}={}){
 const heading=el('h1','Zepoul Verify'),status=el('p','Vérification du document…'),details=el('dl'),actions=el('div');
 status.setAttribute('role','status');
 root.replaceChildren(heading,el('p','Consultation de document · environnement de test'),status,details,actions);
 const request=async(action)=>{const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const r=await fetch(api,{method:'POST',credentials:'same-origin',cache:'no-store',headers,body:JSON.stringify({action,token})});if(!r.ok)throw Error('Document indisponible.');return r};
 try{
  if(!pattern.test(token||''))throw Error('Code invalide.');
  const data=await (await request('metadata')).json();
  if(!/^[A-Z0-9-]{3,80}$/.test(data.reference||'')||!Object.hasOwn(statuses,data.status)||!pattern.test(data.sha256||''))throw Error('Document indisponible.');
  const date=value=>{const d=new Date(value);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('fr-FR',{day:'2-digit',month:'long',year:'numeric',timeZone:'UTC'}).format(d):'—'};
  for(const [k,v] of [['Référence',data.display_reference||data.reference],['Type',data.type==='quotation'?'Devis':types[data.type]||'Document'],['Date du document',date(data.issuedAt)],['Validité jusqu’au',date(data.expiresAt)]])details.append(el('dt',k),el('dd',v));
  status.textContent=statuses[data.status];
  const preview=button('Consulter le document original');
  preview.onclick=()=>openPdfPreview(root,async()=>{const bytes=new Uint8Array(await (await request('pdf')).arrayBuffer());if(hex(await crypto.subtle.digest('SHA-256',bytes))!==data.sha256)throw Error('Intégrité non confirmée.');return bytes},(data.display_reference||data.reference)+'.pdf',{title:'Document original'});
  actions.append(preview,el('p','Comparez le document reçu avec l’original enregistré. Le code seul ne garantit pas leur identité.'));
 }catch{status.textContent='Document inconnu, non publié ou inaccessible.';details.replaceChildren();actions.replaceChildren()}
}
