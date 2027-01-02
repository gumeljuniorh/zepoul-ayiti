const names={balance:"Bilan comptable",income:"Compte de résultat",trial:"Balance générale"};
const labels={assets_centimes:"Actif",liabilities_centimes:"Passif",equity_including_result_centimes:"Capitaux propres, résultat inclus",revenue_centimes:"Produits",expense_centimes:"Dépenses",result_centimes:"Résultat",code:"Compte",name:"Libellé",kind:"Nature",debit_centimes:"Débit",credit_centimes:"Crédit"};
const money=new Intl.NumberFormat("fr-HT",{style:"currency",currency:"HTG"});
export async function renderStatement(container,report){
 if(!Object.hasOwn(names,report))throw Error("invalid report");
 container.classList.add('zp-report-workspace');container.replaceChildren();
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
 const wrap=document.createElement('div');wrap.className='table-wrap';wrap.append(table);container.append(wrap);
 const csv=document.createElement("a");csv.href=endpoint+"&format=csv";csv.textContent="Exporter CSV";const actions=document.createElement('div');actions.className='zp-report-actions';actions.append(csv);container.append(actions);
 if(!data.rows.length){status.textContent+=' Aucun enregistrement.';return}
 if(!data.rows.some(row=>Object.entries(row).some(([k,v])=>k.endsWith('_centimes')&&v!=null))){
  status.textContent+=' Montants indisponibles.';return
 }
 attachReport(actions,report,()=>statementModel(report,data));
 }catch{status.textContent="Rapport indisponible ou accès non autorisé.";}
}

export function attachReport(root,id,model,options={}){
 let selector;
 if(id==='dashboard'){
  const label=document.createElement('label');label.textContent='Type de rapport ';
  selector=document.createElement('select');
  for(const [key,[title]] of Object.entries(reports)){
   if(key==='investments'&&!options.investments)continue;
   const o=document.createElement('option');o.value=key;o.textContent=title;selector.append(o);
  }
  label.append(selector);root.append(label);
 }
 const button=document.createElement('button');
 button.type='button';button.textContent=selector?'Générer le rapport PDF':'Générer le PDF';
 const message=document.createElement('span');message.setAttribute('role','status');
 button.onclick=async()=>{
  button.disabled=true;message.textContent='Préparation…';
  try{
   const key=selector?.value;const [raw,{openPdfPreview}]=await Promise.all([model(),import('../verification/pdf-preview.mjs')]);
   const report=key?selectReport(raw,key):raw;
   const bytes=await reportPdf(report);
   if(root.isConnected)await openPdfPreview(root,async()=>bytes,'Zepoul-'+id+'.pdf',{title:report.title,allowPrint:true});
   message.textContent='';
  }catch(error){message.textContent='PDF indisponible. '+(error instanceof Error&&error.message.length<200?error.message:'Vérifiez les données et la période.')}
  finally{button.disabled=false}
 };
 root.append(button,message);
}

export function amount(value){
 if(!Number.isSafeInteger(value))throw Error('Montant indisponible');
 const n=BigInt(Math.abs(value));
 return (value<0?'-':'')+(n/100n).toLocaleString('fr-FR').replaceAll('\u202f',' ')+','+String(n%100n).padStart(2,'0');
}

export function statementModel(id,data){
 if(!Object.hasOwn(names,id)||data.success!==true||data.currency!=='HTG'||data.certified!==false||
    data.unit!=='centimes'||data.scope!=='cumulative'||!data.rows.length)throw Error('État non vérifiable');
 const report={title:names[id],period:'Cumul historique',sections:[]};
 if(id==='trial'){
  let debit=0,credit=0;
  const rows=data.rows.map(r=>{
   const d=amount(r.debit_centimes),c=amount(r.credit_centimes);
   debit+=r.debit_centimes;credit+=r.credit_centimes;
   if(!Number.isSafeInteger(debit)||!Number.isSafeInteger(credit)||r.code==null||!r.name)throw Error('Balance incomplète');
   return [String(r.code),r.name,r.kind??'Non disponible',d,c];
  });
  report.sections.push({headers:['Compte','Libellé','Nature','Débit','Crédit'],widths:[61,154,89,102,102],right:3,rows,
   total:[debit===credit?'Totaux':'Écart',debit===credit?'':'Débit et crédit différents','',amount(debit),amount(credit)]});
 }else{
  if(data.rows.length!==1)throw Error('Synthèse ambiguë');
  const row=data.rows[0],keys=id==='income'?['revenue_centimes','expense_centimes','result_centimes']:
   ['assets_centimes','liabilities_centimes','equity_including_result_centimes'];
  const rows=keys.map(k=>[labels[k],amount(row[k])]);
  const total=id==='income'?rows.pop():['Total passif et capitaux propres',amount(row.liabilities_centimes+row.equity_including_result_centimes)];
  report.sections.push({headers:['Rubrique','Montant HTG'],widths:[338,170],right:1,rows,total});
 }
 return report;
}

// All exports use the same local PDF, without serializing the ERP DOM.
export async function reportPdf({title,period,sections,wide=false,status,costNote,brief=false,confidential=false}){
 const direction=title==='Rapport de direction'&&!!status;
 const [,{logoB64}]=await Promise.all([import('../verification/vendor/pdf-lib-1.17.1.min.js'),import('../verification/graham-logo.mjs')]);
 const {PDFDocument,StandardFonts,rgb}=globalThis.PDFLib;
 const pdf=await PDFDocument.create(),logo=await pdf.embedJpg(logoB64);
 const normal=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const navy=rgb(.063,.157,.286),gold=rgb(.784,.631,.184),gray=rgb(.3,.36,.44);
 const date=localEvent(new Date().toISOString());
 const isProduction=globalThis.location?.origin==='https://erp.zepoulayiti.com';
 pdf.setTitle(title+' — État provisoire non certifié');pdf.setAuthor('GL ZEPOUL PEYI');
 const ink=rgb(.13,.15,.19),rule=rgb(.81,.84,.87);
 const missing=sections.some(s=>s.rows.some(row=>row.includes('Non disponible')));
 let page,y,heading=title,qr,reference,hash,issued;
 if(direction){
  const now=new Date();issued=localEvent(now.toISOString());
  reference='DIR-'+crypto.randomUUID().toUpperCase();
  const payload=new TextEncoder().encode(JSON.stringify({reference,issued,title:brief?"Synthèse de direction":title,period,status,costNote,sections}));
  hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',payload)),x=>x.toString(16).padStart(2,'0')).join('');
  await pdf.attach(payload,'rapport.json',{mimeType:'application/json',description:'Données du rapport pour vérification locale'});
  const {default:make}=await import('../verification/qrcode.mjs');
  qr=make(0,'M');qr.addData(reference+' SHA256 '+hash);qr.make();
 }
 const pageWidth=wide?842:595.28,rightEdge=pageWidth-58,contentWidth=pageWidth-116;
 function text(str,x,top,size=10,font=normal,color=ink,right=false){
  page.drawText(str,{x:right?x-font.widthOfTextAtSize(str,size):x,y:top,size,font,color});
 }
 function line(top,x=58,end=rightEdge,color=rule,thickness=.45){
  page.drawLine({start:{x,y:top},end:{x:end,y:top},color,thickness});
 }
 const serif=await pdf.embedFont(StandardFonts.TimesRomanBold);
 function center(s,z,size,face=serif,color=navy){
  const width=face.widthOfTextAtSize(s,size);
  const scale=Math.min(1,contentWidth/width);
  text(s,(pageWidth-width*scale)/2,z,size*scale,face,color);
 }
 function footer(z){
  line(z+15,58,rightEdge,rule,.65);line(z+15,58,101,gold,2);
  const name='GL Zepoul Peyi',location='  |  Port-de-Paix, Haïti';
  const w=bold.widthOfTextAtSize(name,9),x=(pageWidth-w-normal.widthOfTextAtSize(location,9))/2;
  text(name,x,z,9,bold,gray);text(location,x+w,z,9,normal,gray);
 }
 const show=v=>String(v).replace(/Non disponible/g,'Source à vérifier').replace(/(\d{4})-(\d\d)-(\d\d)/g,'$3/$2/$1').replace(/\s+/g,' ').trim();
 function fit(v,x,top,w,size,font=bold,color=navy,right=false){
  const s=show(v);
  text(s,x,top,Math.min(size,w*size/Math.max(1,font.widthOfTextAtSize(s,size))),font,color,right);
 }
 function wrap(s,w,size,font=normal){
  const lines=[''];
  for(const word of show(s).split(' ')){
   const test=(lines.at(-1)+' '+word).trim();
   if(font.widthOfTextAtSize(test,size)<=w)lines[lines.length-1]=test;
   else lines.push(word);
  }
  return lines;
 }
 function masthead(first){
  page.drawImage(logo,{x:58,y:751,width:50,height:50});
  text('GL ZEPOUL PEYI',120,787,14,bold,navy);
  text('ZEPOUL AYITI',120,771,9,bold,navy);
  text('Production et commercialisation d’œufs',120,756,8.5,normal,gray);
  ['Port-de-Paix, Nord-Ouest, Haïti','commercial@zepoulayiti.com','www.zepoulayiti.com'].forEach((s,i)=>text(s,rightEdge,787-15*i,8.7,normal,gray,true));
  line(735,58,rightEdge,navy,.7);line(735,58,111,gold,2);
  center((brief?'Synthèse de direction':heading).toLocaleUpperCase('fr'),701,first?19:16);
  center(brief?'Situation provisoire':first?'Synthèse de direction':'Rapport de direction',683,10,normal,gray);
  fit(period,58,660,284,9.5,bold,ink);text('Édité le '+issued+'   |   HTG',rightEdge,660,8.7,normal,gray,true);
  y=635;
  line(95);
  text((isProduction?'':'DOCUMENT DE TEST   ·   ')+'CONFIDENTIEL   ·   État provisoire non certifié',58,81,8,bold,navy);
  text('Heure d’Haïti',rightEdge,81,8,normal,gray,true);
  text(reference,58,67,7.5,normal,gray);
  text('SHA-256 des données jointes    '+hash,58,54,7,normal,gray);
  footer(26);
 }
 function directionPages(){
  const used=new Set();
  function take(prefix){
   const s=sections.find(s=>s.headers[0].startsWith(prefix));
   if(s)used.add(s);
   return s?.rows||[];
  }
  const summary=take('Synthèse'),funds=take('Financement'),assets=take('Patrimoine comptable enregistré');
  const costs=take('Engagements de la période'),profit=take('Performance'),cash=take('Trésorerie'),flows=take('Mouvements'),sales=take('Activité');
  const farm=take('Production et alimentation'),stock=take('Stocks'),checks=take('Contrôles à la date'),alerts=take('Observation');


  function ledger(label,rows,step=18){
   if(!rows.length)return;
   const heading=()=>{text(label,58,y,12,serif,navy);line(y-5,58,rightEdge,navy,.6);y-=6;};
   if(y-6-step*Math.min(2,rows.length)<101)next();
   heading();
   for(const [key,value] of rows){
    if(y-step<100){next();heading()}
    const emphasis=/^(Bénéfice|Perte|Résultat|Disponibilités|Total des achats|Valeur nette comptable|Flux clients net|Valeur comptabilisée des stocks)/.test(key);
    const size=step>=18?10:9.4,face=emphasis?bold:normal;
    const width=Math.min(236,Math.max(90,face.widthOfTextAtSize(show(value),size)+12));
    fit(key,61,y-step*.71,contentWidth-width-6,size,face,ink);
    fit(value,rightEdge-3,y-step*.71,width-9,size,face,ink,true);
    y-=step;line(y,58,rightEdge,rule,.32);
   }
   y-=step>=18?17:12;
  }
  if(brief){
   for(const section of sections)ledger(section.headers[0],section.rows,16);
   const lines=wrap(costNote||'Situation provisoire. Les stocks et les engagements actuels sont présentés à la date d’édition.',contentWidth-6,9);
   if(y-lines.length*12<180)throw Error('Synthèse trop longue. Utilisez le rapport général.');
   for(const s of lines){text(s,61,y,9,normal,ink);y-=12}
   return [];
  }
  ledger('I.   Activité de la période',[summary[0],summary[1],summary[8],summary[9],[status,summary[2][1]]],19);
  const note=costNote||(alerts.length?'Des contrôles restent à effectuer avant la clôture. Voir les observations en fin de rapport.':show(summary[2][1])==='n.d.'?'Les informations disponibles ne permettent pas encore de déterminer le résultat de la période.':'Ce résultat repose sur les écritures de la période. La clôture comptable permettra de le confirmer.');
  wrap(note,contentWidth-6,10).forEach(s=>{text(s,61,y,10,normal,ink);y-=14;});
  y-=10;
  ledger('II.   Trésorerie et engagements',summary.slice(3,6).concat(funds.filter(r=>r[0].includes('Dettes'))),19);
  ledger('III.   Investissements et financement',summary.slice(6,8).concat(funds.filter(r=>!r[0].includes('Dettes'))),19);
  // The first page reserves its bottom band for a signature and the verification mark.
  if(assets.length&&y-6-assets.length*16>=180)ledger('IV.   Patrimoine comptable provisoire',assets,16);
  else if(assets.length)used.delete(sections.find(s=>s.rows===assets));
  heading='Finance et trésorerie';next();
  ledger('I.   Résultats de la période',profit,15);
  ledger('II.   Achats et dépenses engagés',costs,15);
  ledger('III.   '+show(summary[3][0]),cash,15);
  ledger('IV.   Mouvements de la période',flows,15);
  heading='Production, stocks et contrôles';next();
  ledger('I.   Production et alimentation',farm,14);
  ledger('II.   Stocks à la date d’édition',stock,14);
  const pair=(label,rows,x,w)=>{
   if(!rows.length)return 0;
   text(label,x,y,11.5,serif,navy);line(y-5,x,x+w,navy,.6);
   let z=y-6;
   for(const [key,value] of rows){
    const column=Math.max(45,Math.min(105,bold.widthOfTextAtSize(show(value),9)+8));
    const lines=wrap(key,w-column-4,9);
    lines.forEach((s,i)=>fit(s,x+2,z-11-i*10,w-column-4,9,normal,ink));
    fit(value,x+w-2,z-11,column-5,9,bold,ink,true);
    z-=15+10*(lines.length-1);line(z,x,x+w);
   }
   return y-z;
  };
  if(sales.length)y-=Math.max(pair('III.   Suivi des ventes',sales,58,230),pair('IV.   Contrôles comptables',checks,307,230))+10;
  else ledger('III.   Contrôles comptables',checks,15);
  if(alerts.length){
   const items=alerts.map(([a,b])=>[wrap(a,219,9),wrap(b,242,9)]);
   const high=rows=>Math.max(...rows.map(col=>col.length))*11+9;
   if(y-22-items.reduce((n,row)=>n+high(row),0)<101&&items.length<=4){heading='Points à régulariser';next()}
   for(const [i,row] of items.entries()){
    if(y-high(row)-(i?0:22)<101){heading='Points à régulariser';next()}
    if(!i||y===635){
     line(y,58,rightEdge,navy,.6);text('Observations',60,y-15,10,bold,navy);text(costNote?'Suivi du calcul':'Actions proposées',290,y-15,10,bold,navy);y-=22;
    }
    row.forEach((col,j)=>col.forEach((s,k)=>fit(s,j?290:60,y-13-11*k,j?242:219,9,normal,ink)));
    y-=high(row);line(y);
   }
  }
  return sections.filter(s=>!used.has(s));
 }
 function next(){
  const first=!pdf.getPageCount();
  if(pdf.getPageCount()>=(wide?100:26))throw Error('Limite de l’aperçu');
  page=pdf.addPage([pageWidth,wide?792:841.89]);
  if(direction){masthead(first);return}
  if(first){
   page.drawImage(logo,{x:60,y:692,width:48,height:48});
   text('GL ZEPOUL PEYI',120,727,13,bold,navy);text('ZEPOUL AYITI',120,712,9,bold,navy);
   text('Production et commercialisation d’œufs',120,698,8.5,normal,gray);
   ['Port-de-Paix, Nord-Ouest, Haïti','commercial@zepoulayiti.com','www.zepoulayiti.com'].forEach((v,i)=>text(v,rightEdge,727-i*14,8.5,normal,gray,true));
   line(681,58,rightEdge,navy,.7);line(681,58,108,gold,1.65);
   center(title.toLocaleUpperCase('fr'),651,17);
   fit(period,58,631,278,9,normal,ink);text('Édité le '+date,rightEdge,631,9,normal,gray,true);
   text('Montants en HTG',rightEdge,617,9,normal,gray,true);y=601;
  }else{
   text('GL ZEPOUL PEYI',58,731,10,bold,navy);text(title,rightEdge,731,10,bold,navy,true);
   line(721,58,rightEdge,navy);text(period,58,705,9,normal,gray);text('Montants en HTG',rightEdge,705,8.5,normal,gray,true);y=695;
  }
  text((confidential?'CONFIDENTIEL  ·  ':'')+(isProduction?'État provisoire non certifié':'État provisoire non certifié  ·  DOCUMENT DE TEST'),58,71,8.5,normal,gray);
  if(missing)text('Données à vérifier',rightEdge,71,8.5,normal,gray,true);
  footer(40);
 }
 next();
 const remainingSections=direction?directionPages():sections;
 if(direction&&remainingSections.length){
  heading='Annexes de gestion';
  y-=10;
  if(y<160||remainingSections.length>1||remainingSections[0].rows.length>5)next();
 }
 for(const section of remainingSections){
  const {headers,right,rows,total}=section,widths=section.widths.map(v=>v*contentWidth/508);
  const prepare=(cells,kind)=>{
   const font=kind==='row'?normal:bold;
   const lines=cells.map((v,i)=>{
    const arr=[''];
    for(const word of show(v).split(' ')){
     const test=(arr.at(-1)+' '+word).trim();
     if(font.widthOfTextAtSize(test,direction?8.8:9.5)<=widths[i]-10)arr[arr.length-1]=test;
     else if(i>=right&&!direction)throw Error('Colonne trop étroite');
     else if(font.widthOfTextAtSize(word,9.5)>widths[i]-10){let part='';for(const char of word){if(part&&font.widthOfTextAtSize(part+char,9.5)>widths[i]-10){arr.push(part);part=char;}else part+=char;}if(part)arr.push(part);}
     else arr.push(word);
    }
    return arr;
   });
   return {font,kind,lines,height:Math.max(...lines.map(a=>a.length))*(direction?10.5:12)+(direction?5:8)};
  };
  function draw({font,kind,lines,height}){
   if(kind==='total')line(y,58,rightEdge,navy,.75);
   if(kind==='head')page.drawRectangle({x:58,y:y-height,width:contentWidth,height,color:rgb(.94,.94,.94)});
   let x=58;
   lines.forEach((cell,i)=>{
    const align=i>=right;
    cell.forEach((s,j)=>text(s,align?x+widths[i]-5:x+5,y-(direction?11:14)-j*(direction?10.5:12),direction?8.8:9.5,font,direction&&kind!=='row'?navy:ink,align));
    x+=widths[i];
   });
   y-=height;line(y,58,rightEdge,kind==='head'?navy:rule);
  }

  const head=prepare(headers,'head'),body=rows.map(row=>prepare(
   direction&&headers[0]==='Classification'&&row[0]==='operating'?['Exploitation',...row.slice(1)]:row,'row'));
  if(direction&&y<635&&y-104<head.height+body.reduce((h,b)=>h+b.height,0))next();
  if(total)body.push(prepare(total,'total'));
  let index=0;
  const fullCapacity=(direction?635-104:695-94)-head.height;
  while(index<body.length){
   let room=y-(direction?104:94)-head.height,end=index;
   while(end<body.length&&body[end].height<=room){room-=body[end].height;end++}
   if(end<body.length&&end-index>4){
    const remaining=body.slice(index).reduce((n,r)=>n+r.height,0);
    const pages=1+Math.ceil((remaining-(y-(direction?104:94)-head.height))/fullCapacity);
    const target=remaining/pages;
    let used=0,stop=index;
    while(stop<end&&used<target)used+=body[stop++].height;
    if(remaining-used<=(pages-1)*fullCapacity)end=stop;
   }
   if(end<body.length&&body.length-end<4&&end-index>=7)end=Math.max(index+2,body.length-4);
   if(end===index||end-index===1&&body.length-index>1&&y<695){
    if(y===695||direction&&y>=635)throw Error('Ligne trop longue');
    next();continue;
   }
   draw(head);while(index<end)draw(body[index++]);
   if(index<body.length)next();
  }
  y-=direction?10:17;
 }
 if(direction){
  const first=pdf.getPages()[0],size=qr.getModuleCount(),unit=55/size;
  let path='';
  for(let r=0;r<size;r++)for(let c=0;c<size;){
   if(!qr.isDark(r,c)){c++;continue}
   const begin=c;while(c<size&&qr.isDark(r,c))c++;
   path+='M'+begin+' '+r+'H'+c+'V'+(r+1)+'H'+begin+'Z';
  }
  first.drawSvgPath(path,{x:rightEdge-55,y:168,scale:unit,color:rgb(0,0,0)});
  page=first;line(127,58,245);text('Signature et cachet de la Direction',58,113,8,normal,gray);
  text('Référence et empreinte des données',rightEdge-66,130,7.5,normal,gray,true);
 }
 pdf.getPages().forEach((p,i)=>{page=p;text('Page '+(i+1)+' / '+pdf.getPageCount(),rightEdge,direction?26:40,8.5,normal,gray,true)});
 return pdf.save();
}

// Names are descriptions of facts. A recorded sale is not evidence of a handover.
export const eventNames={
 'depot.print.requested':'Demande d’impression au dépôt','depot.reprint.requested':'Demande de réimpression au dépôt',
 'invoice.authorize-release':'Autorisation de remise','issue':'Émission du document commercial','cash.open':'Ouverture de caisse',
 'cash.close':'Clôture de caisse','marks.import':'Import des marques officielles','customer.created':'Création du client',
 'participation.sent':'Envoi du document de participation','participation.review':'Examen de la participation',
 'customer.updated':'Modification du client','director.step_up':'Vérification de session','staff.role_or_status':'Modification des droits','order.created':'Création de commande','order.confirmed':'Confirmation de commande','order.cancelled':'Annulation de commande',
 'order.receipt':'Encaissement client','order.refund':'Remboursement client','payment.received':'Paiement reçu',
 'handover.created':'Remise de marchandises','production.created':'Déclaration de production','production.collection':'Collecte d’œufs',
 'production.incident':'Incident de production','stock.adjustment':'Ajustement de stock','feed.corrected':'Correction de distribution',
 'input.buy':'Achat d’intrants','input.use':'Sortie d’intrants','input.pay':'Paiement fournisseur','flock.buy':'Acquisition de poules',
 'invoice.issued':'Émission de facture','invoice.void':'Annulation de facture','customer-archive':'Archivage client','customer-restore':'Réactivation client',
 'spend':'Dépense','salary.pay':'Paiement de salaire','participation.receive':'Apport reçu','participation.pay':'Versement à un investisseur',
 'bank.entry':'Saisie bancaire','bank.match':'Rapprochement bancaire','verify-revoke':'Révocation de document','delete-draft':'Suppression de brouillon',
 'settings.defaults':'Paramètres généraux','configure-individual':'Autorisations individuelles','pricing.delegate':'Délégation du tarif'
};
export function businessStatus(key){
 return ({posted:'Comptabilisée',draft:'Brouillon',pending:'En attente',paid:'Payée',cancelled:'Annulée',refunded:'Remboursée',fulfilled:'Remise effectuée',issued:'Émise',void:'Annulée'})[key]||'État à vérifier';
}
export function localEvent(value){
 if(!value)return 'Heure non consignée';
 if(/^\d{4}-\d\d-\d\d$/.test(value))return value.split('-').reverse().join('/');
 const iso=String(value).replace(' ','T');
 const ms=Date.parse(/(?:Z|[+-]\d\d:\d\d)$/i.test(iso)?iso:iso+'Z');
 if(!Number.isFinite(ms))return 'Heure non vérifiable';
 const zone={timeZone:'America/Port-au-Prince'};
 return new Intl.DateTimeFormat('fr-FR',{...zone,dateStyle:'short'}).format(ms)+' à '+new Intl.DateTimeFormat('fr-FR',{...zone,timeStyle:'medium',hourCycle:'h23'}).format(ms);
}
export function actorLabel(e){
 if(!e?.actor)return 'Responsable non rattaché';
 return e.actor+((e.snapshot??e.name_at_event)===0?' (nom actuel du compte)':'');
}

const reports={
 general:['Rapport général'],brief:['Synthèse de direction'],
 finance:['Rapport financier',/^(Performance|Trésorerie|Mouvements|Engagements de la période|Observation)/],
 funds:['Trésorerie',/^(Trésorerie|Mouvements)/],
 production:['Production et alimentation',/^(Production et|Historique de production|Lots de production)/],
 stock:['Stock et valorisation',/^(Stocks actuels|Contrôles à|Lots de production|Observation)/],
 sales:['Ventes et encaissements',/^(Activité commerciale|Performance|Mouvements)/],
 spending:['Dépenses et achats',/^(Engagements de la période|Classification|Performance)/],
 margins:['Rentabilité',/^(Performance|Historique de production|Observation)/],
 assets:['Patrimoine',/^Patrimoine/],
 investments:['Investissements',/^(Investissements|Suivi des documents|Financement à)| · (Financement|En activité|Clôturé|Liquidation|Annulé)$/],
 controls:['Contrôle interne',/^(Contrôles|Observation|Engagements au|Lots de production|Anomalies)/]
};
export function selectReport(model,key){
 const [title,pattern]=reports[key];
 if(key==='general')return model;
 if(key==='brief'){
  const rows=prefix=>model.sections.find(s=>s.headers[0].startsWith(prefix))?.rows||[];
  const main=rows('Synthèse'),farm=rows('Production et'),stock=rows('Stocks actuels');
  const by=(prefix,name)=>rows(prefix).find(([k])=>k.startsWith(name));
  const build=(label,values)=>({headers:[label,'Valeur'],widths:[341,167],right:1,rows:values.filter(Boolean)});
  const sections=[
   build('I. Résultats et trésorerie',[main[0],by('Mouvements','Encaissements clients'),by('Performance','Dépenses comptabilisées'),[model.status,main[2][1]],...main.slice(3,6)]),
   build('II. Production et stock',[main[8],farm[0],by('Production et','Taux de ponte'),stock[0],stock[2],by('Activité','Caisses à remettre'),by('Contrôles à','Mouvements non valorisés')]),
   build('III. Patrimoine provisoire',[...rows('Patrimoine comptable').slice(-3),main[6]])
  ];
  return {...model,sections,brief:true};
 }
 const sections=model.sections.filter(s=>pattern.test(s.headers[0]));
 if(!sections.length)throw Error('Aucune donnée autorisée pour ce rapport.');
 return {title,period:model.period,sections,confidential:true};
}
