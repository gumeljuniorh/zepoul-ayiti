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
 if(!data.rows.length){status.textContent+=' Aucun enregistrement.';return}
 if(!data.rows.some(row=>Object.entries(row).some(([k,v])=>k.endsWith('_centimes')&&v!=null))){
  status.textContent+=' Montants indisponibles.';return
 }
 attachReport(container,report,()=>statementModel(report,data));
 }catch{status.textContent="Rapport indisponible ou accès non autorisé.";}
}

export function attachReport(root,id,model){
 const button=document.createElement('button');
 button.type='button';button.textContent='Générer le PDF';
 const message=document.createElement('span');message.setAttribute('role','status');
 button.onclick=async()=>{
  button.disabled=true;message.textContent='Préparation…';
  try{
   const report=model();
   const {openPdfPreview}=await import('../verification/pdf-preview.mjs');
   const bytes=await reportPdf(report);
   if(root.isConnected)await openPdfPreview(root,async()=>bytes,'Zepoul-'+id+'.pdf',{title:report.title,allowPrint:true});
   message.textContent='';
  }catch{message.textContent='PDF indisponible. Vérifiez les données, les montants et la longueur du rapport.'}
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
export async function reportPdf({title,period,sections}){
 await import('../verification/vendor/pdf-lib-1.17.1.min.js');
 const {logoB64}=await import('../verification/graham-logo.mjs');
 const {PDFDocument,StandardFonts,rgb}=globalThis.PDFLib;
 const pdf=await PDFDocument.create(),logo=await pdf.embedJpg(logoB64);
 const normal=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const navy=rgb(.063,.157,.286),gold=rgb(.784,.631,.184),gray=rgb(.3,.36,.44),white=rgb(1,1,1),pale=rgb(.94,.96,.98);
 const date=new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'America/Port-au-Prince'}).format(new Date());
 pdf.setTitle(title+' — État provisoire non certifié');pdf.setAuthor('GL ZEPOUL PEYI');
 let page,y;
 function text(str,x,top,size=10,font=normal,color=navy,right=false){
  page.drawText(str,{x:right?x-font.widthOfTextAtSize(str,size):x,y:top,size,font,color});
 }
 function bar(top,height,color){page.drawRectangle({x:52,y:top,width:508,height,color})}
 function next(){
  if(pdf.getPageCount()>=26)throw Error('Limite de l’aperçu');
  page=pdf.addPage([612,792]);
  page.drawImage(logo,{x:77,y:691,width:55,height:55});
  text('GL ZEPOUL PEYI',145,728,14,bold);text('ZEPOUL AYITI',145,711,9,bold);
  text('Production et commercialisation d’œufs',145,696,9,normal,gray);
  ['Port-de-Paix, Nord-Ouest, Haïti','commercial@zepoulayiti.com','www.zepoulayiti.com'].forEach((s,i)=>text(s,550,729-i*15,9,normal,gray,true));
  bar(677,2,gold);text(title,52,643,21,bold);
  text(period,52,620,10);text('Édité le '+date,560,620,10,normal,gray,true);
  text('État provisoire non certifié',52,598,10,bold);text('Validation interne  /  HTG',560,598,10,bold,gray,true);
  bar(70,1,gold);text('GL ZEPOUL PEYI   |   Port-de-Paix, Haïti',52,50,9,bold);
  text('commercial@zepoulayiti.com',52,36,9,normal,gray);
  y=575;
 }
 next();
 for(const {headers,widths,right,rows,total} of sections){
  function layout(values,font){
   return values.map((v,i)=>{
    const lines=[''];
    for(const word of String(v).replace(/\s+/g,' ').trim().split(' ')){
     const test=(lines.at(-1)+' '+word).trim();
     if(font.widthOfTextAtSize(test,9.5)<=widths[i]-12)lines[lines.length-1]=test;
     else if(i>=right||font.widthOfTextAtSize(word,9.5)>widths[i]-12)throw Error('Colonne trop étroite');
     else lines.push(word);
    }
    return lines;
   });
  }
  function draw(values,kind,alternate=false,reserve=0){
   const font=kind==='row'?normal:bold,lines=layout(values,font);
   const height=Math.max(...lines.map(a=>a.length))*13+12;
   if(y-height-reserve<89){
    next();
    if(kind!=='head')draw(headers,'head');
    if(y-height-reserve<89)throw Error('Ligne trop longue');
   }
   y-=height;
   bar(y,height,kind==='head'?navy:kind==='total'||alternate?pale:white);
   if(kind==='total')bar(y+height-1,1,gold);
   let x=52;
   lines.forEach((cell,i)=>{
    const align=i>=right;
    cell.forEach((s,j)=>text(s,align?x+widths[i]-6:x+6,y+height-16-j*13,9.5,font,kind==='head'?white:navy,align));
    x+=widths[i];
   });
  }
  draw(headers,'head',false,60);
  rows.forEach((row,i)=>draw(row,'row',i%2,total&&i===rows.length-1?38:0));
  if(total)draw(total,'total');
  y-=16;
 }
 pdf.getPages().forEach((p,i)=>{page=p;text('Page '+(i+1)+' / '+pdf.getPageCount(),560,44,9,bold,navy,true)});
 return pdf.save();
}
