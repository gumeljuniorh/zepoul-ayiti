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

export function attachReport(root,id,model){
 const button=document.createElement('button');
 button.type='button';button.textContent='Générer le PDF';
 const message=document.createElement('span');message.setAttribute('role','status');
 button.onclick=async()=>{
  button.disabled=true;message.textContent='Préparation…';
  try{
   const [report,{openPdfPreview}]=await Promise.all([model(),import('../verification/pdf-preview.mjs')]);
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
export async function reportPdf({title,period,sections,wide=false,status}){
 const direction=title==='Rapport de direction'&&!!status;
 const [,{logoB64}]=await Promise.all([import('../verification/vendor/pdf-lib-1.17.1.min.js'),import('../verification/graham-logo.mjs')]);
 const {PDFDocument,StandardFonts,rgb}=globalThis.PDFLib;
 const pdf=await PDFDocument.create(),logo=await pdf.embedJpg(logoB64);
 const normal=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const navy=rgb(.063,.157,.286),gold=rgb(.784,.631,.184),gray=rgb(.3,.36,.44);
 const date=new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'America/Port-au-Prince'}).format(new Date());
 const isProduction=globalThis.location?.origin==='https://erp.zepoulayiti.com';
 pdf.setTitle(title+' — État provisoire non certifié');pdf.setAuthor('GL ZEPOUL PEYI');
 const ink=rgb(.13,.15,.19),rule=rgb(.81,.84,.87);
 const missing=sections.some(s=>s.rows.some(row=>row.includes('Non disponible')));
 let page,y,heading=title,qr,reference,hash,issued;
 if(direction){
  const now=new Date();issued=new Intl.DateTimeFormat('fr-FR',{timeZone:'America/Port-au-Prince',dateStyle:'short',timeStyle:'short',hour12:true}).format(now).replace(/\s+/g,' ');
  reference='DIR-'+crypto.randomUUID().toUpperCase();
  const payload=new TextEncoder().encode(JSON.stringify({reference,issued,title,period,status,sections}));
  hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',payload)),x=>x.toString(16).padStart(2,'0')).join('');
  await pdf.attach(payload,'rapport.json',{mimeType:'application/json',description:'Données du rapport pour vérification locale'});
  const {default:make}=await import('../verification/qrcode.mjs');
  qr=make(0,'M');qr.addData(reference+' SHA256 '+hash);qr.make();
 }
 const pageWidth=direction?595.28:wide?842:612,rightEdge=pageWidth-58,contentWidth=pageWidth-116;
 function text(str,x,top,size=10,font=normal,color=ink,right=false){
  page.drawText(str,{x:right?x-font.widthOfTextAtSize(str,size):x,y:top,size,font,color});
 }
 function line(top,x=58,end=rightEdge,color=rule,thickness=.45){
  page.drawLine({start:{x,y:top},end:{x:end,y:top},color,thickness});
 }
 function next(){
  const first=!pdf.getPageCount();
  if(pdf.getPageCount()>=(wide?100:26))throw Error('Limite de l’aperçu');
  page=pdf.addPage([pageWidth,direction?841.89:792]);
  if(direction){
   if(first){
    page.drawImage(logo,{x:58,y:745,width:50,height:50});
    text('GL ZEPOUL PEYI',119,781,14,bold,navy);text('ZEPOUL AYITI',119,764,10,bold,navy);
    text('Production et commercialisation d’œufs',119,750,8,normal,gray);
    ['Port-de-Paix, Nord-Ouest, Haïti','commercial@zepoulayiti.com','www.zepoulayiti.com'].forEach((v,i)=>text(v,rightEdge,780-i*14,8.5,normal,gray,true));
   }else{text('GL ZEPOUL PEYI   /   ZEPOUL AYITI',58,787,9,bold,navy);text(title,rightEdge,787,9,normal,gray,true)}
   const top=first?730:773;
   line(top,58,rightEdge,navy);line(top,58,110,gold,2);
   text(heading,58,top-28,18,bold,navy);
   text(period,58,top-45,9,normal,gray);text('Édité le '+issued+'  |  HTG',rightEdge,top-45,8.5,normal,gray,true);
   y=top-60;
   if(first){
    page.drawRectangle({x:58,y:y-39,width:contentWidth,height:39,color:navy});
    text(status,69,y-16,12,bold,rgb(1,1,1));text('État provisoire non certifié   /   Montants en HTG',69,y-30,8,normal,rgb(1,1,1));y-=52;
   }
   line(90);text((isProduction?'':'DOCUMENT DE TEST   /   ')+'CONFIDENTIEL   /   Provisoire, non certifié',58,76,8,bold,navy);
   text('n.d. = non disponible',rightEdge,76,8,normal,gray,true);
   text(reference,58,60,7.5,normal,gray);text('SHA-256 des données jointes   '+hash,58,46,7,normal,gray);
   text('GL ZEPOUL PEYI   |   Port-de-Paix, Haïti',58,30,8,bold,navy);
   return;
  }
  if(first){
   page.drawImage(logo,{x:60,y:692,width:48,height:48});
   text('GL ZEPOUL PEYI',120,727,13,bold,navy);text('ZEPOUL AYITI',120,712,9,bold,navy);
   text('Production et commercialisation d’œufs',120,698,8.5,normal,gray);
   ['Port-de-Paix, Nord-Ouest, Haïti','commercial@zepoulayiti.com','www.zepoulayiti.com'].forEach((v,i)=>text(v,rightEdge,727-i*14,8.5,normal,gray,true));
   line(681,58,rightEdge,navy,.7);line(681,58,108,gold,1.65);
   text(title,58,651,17,bold,navy);
   text(period,58,631);text('Édité le '+date,rightEdge,631,9,normal,gray,true);
   text('Montants en HTG',rightEdge,617,9,normal,gray,true);y=601;
  }else{
   text('GL ZEPOUL PEYI',58,731,10,bold,navy);text(title,rightEdge,731,10,bold,navy,true);
   line(721,58,rightEdge,navy);text(period,58,705,9,normal,gray);text('Montants en HTG',rightEdge,705,8.5,normal,gray,true);y=695;
  }
  text(isProduction?'État provisoire non certifié':'État provisoire non certifié  ·  DOCUMENT DE TEST',58,71,8.5,normal,gray);
  if(missing)text('n.d. = donnée indisponible',rightEdge,71,8.5,normal,gray,true);
  line(58);line(58,58,101,gold,1.6);text('GL ZEPOUL PEYI   |   Port-de-Paix, Haïti',58,40,8.5,bold,navy);
 }
 next();
 const show=v=>v==='Non disponible'?'n.d.':String(v).replace(/\s+/g,' ').trim();
 // Dashboard sections vary with the period and available controls.
 // Paginate each named section without assuming a fixed position.
 for(const section of sections){
  if(direction&&section.page){heading=section.page;next()}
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
   return {font,kind,lines,height:Math.max(...lines.map(a=>a.length))*(direction?10.5:12)+(direction?(kind==='key'?11:5):8)};
  };
  function draw({font,kind,lines,height}){
   if(kind==='total')line(y,58,rightEdge,navy,.75);
   if(kind==='head')page.drawRectangle({x:58,y:y-height,width:contentWidth,height,color:rgb(.94,.94,.94)});
   let x=58;
   lines.forEach((cell,i)=>{
    const align=i>=right;
    cell.forEach((s,j)=>text(s,align?x+widths[i]-5:x+5,y-(direction?(kind==='key'?14:11):14)-j*(direction?10.5:12),direction?8.8:9.5,font,direction&&kind!=='row'?navy:ink,align));
    x+=widths[i];
   });
   y-=height;line(y,58,rightEdge,kind==='head'?navy:rule);
  }
  const keySection=direction&&headers[0]==='Synthèse de direction';
  const head=prepare(headers,'head'),body=rows.map((row,i)=>prepare(row,keySection&&i<4?'key':'row'));
  if(total)body.push(prepare(total,'total'));
  let index=0;
  const fullCapacity=695-94-head.height;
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
    if(y===695||direction&&y>=713)throw Error('Ligne trop longue');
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
  first.drawSvgPath(path,{x:rightEdge-55,y:162,scale:unit,color:rgb(0,0,0)});
  page=first;line(124,58,245);text('Signature et cachet de la Direction',58,110,8,normal,gray);
  text('Référence et empreinte',rightEdge-66,130,7.5,normal,gray,true);
 }
 pdf.getPages().forEach((p,i)=>{page=p;text('Page '+(i+1)+' / '+pdf.getPageCount(),rightEdge,direction?30:40,8.5,normal,gray,true)});
 return pdf.save();
}
