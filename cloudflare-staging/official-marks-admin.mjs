const marksApi='/api/admin/official-marks';
const el=(tag,text='')=>{const e=document.createElement(tag);e.textContent=text;return e};
const label=(text,input)=>{const l=el('label',text);l.append(input);return l};
async function toCanvas(blob){
 const img=await createImageBitmap(blob);
 try{
  const w=img.width,h=img.height;if(w<16||h<16||w*h>20000000)throw Error('Dimensions invalides.');
  const canvas=el('canvas'),ctx=canvas.getContext('2d');
  let encoded='';
  // Keep the private API limit. Always resample from the original bitmap.
  for(const side of [1200,1000,840,720,600,480,360,256]){
   const scale=Math.min(1,side/w,side/h);
   canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
   if(canvas.width<16||canvas.height<16)break;
   ctx.imageSmoothingQuality='high';
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   for(const quality of [.95,.88,.80,.72]){
    const data=canvas.toDataURL('image/jpeg',quality);
    if(!data.startsWith('data:image/jpeg;base64,'))continue;
    const payload=data.split(',')[1];
    if(payload&&payload.length<=200000){encoded=payload;break}
   }
   if(encoded)break;
  }
  if(!encoded)throw Error('Compression impossible. Vérifiez les dimensions de l’image.');
  // Decode the exact JPEG to be stored; no blob/data URL or CSP exception.
  const normalized=await createImageBitmap(new Blob([Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))],{type:'image/jpeg'}));
  try{const preview=el('canvas'),p=Math.min(1,180/normalized.width,140/normalized.height);preview.width=Math.max(1,Math.round(normalized.width*p));preview.height=Math.max(1,Math.round(normalized.height*p));preview.getContext('2d').drawImage(normalized,0,0,preview.width,preview.height);return {canvas:preview,encoded}}finally{normalized.close()}
 }finally{img.close()}
}
export async function renderOfficialMarks(root,{getWriteHeaders}={}){
 const section=el('section'),status=el('p','Chargement de la configuration privée…');status.setAttribute('role','status');section.append(el('h3','Signature et cachet institutionnels'),status);root.append(section);
 try{
  const r=await fetch(marksApi,{credentials:'same-origin',cache:'no-store'});if(r.status===403||r.status===404){section.remove();return}const state=await r.json();if(!r.ok||!state.success)throw Error();status.textContent=state.configured?'Version approuvée : '+state.revision:'Aucune version approuvée.';
  if(typeof getWriteHeaders!=='function')return;
  const form=el('form'),signature=el('input'),stamp=el('input'),reason=el('input'),approve=el('input'),save=el('button','Enregistrer la version privée'),message=el('p'),previews=el('div');message.setAttribute('role','alert');for(const input of [signature,stamp]){input.type='file';input.accept='image/png,image/jpeg';input.required=true}signature.name='official_signature';stamp.name='official_stamp';reason.name='official_reason';reason.required=true;reason.maxLength=128;approve.type='checkbox';approve.required=true;approve.name='official_approved';save.type='submit';save.disabled=true;
  const pack=el('input');
  pack.type='file';pack.accept='.json,application/json';pack.name='official_bundle';
  const selected={};let generation=0,pending=null,busy=false;const controls=[pack,signature,stamp,reason,approve];
  function ready(){save.disabled=busy||!selected.signature||!selected.stamp||!approve.checked||!reason.value.trim()}
  async function read(){
   const current=++generation;delete selected.signature;delete selected.stamp;approve.checked=false;pending=null;previews.replaceChildren();message.textContent='';ready();
   try{for(const [key,input,title] of [['signature',signature,'Signature'],['stamp',stamp,'Cachet']]){const file=input.files?.[0];if(!file)continue;if(file.size>5000000||!['image/png','image/jpeg'].includes(file.type))throw Error('Choisissez une image PNG ou JPEG de 5 Mo maximum.');const v=await toCanvas(file);if(current!==generation||!section.isConnected)return;selected[key]=v.encoded;v.canvas.setAttribute('aria-label',title);previews.append(el('p',title),v.canvas)}}catch(e){if(current===generation){delete selected.signature;delete selected.stamp;previews.replaceChildren();message.textContent=e.message}}finally{if(current===generation)ready()}
  }
  for(const input of [signature,stamp])input.addEventListener('change',read);reason.addEventListener('input',()=>{pending=null;ready()});approve.addEventListener('change',ready);
  function unpackImage(data,name){
   if(typeof data!=='string'||data.length>6700000)throw Error();
   const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
   if(bytes.length>5000000||![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))throw Error();
   const transfer=new DataTransfer();
   transfer.items.add(new File([bytes],name+'.png',{type:'image/png'}));
   return transfer.files;
  }
  pack.onchange=async()=>{
   const file=pack.files?.[0];if(!file||busy)return;
   busy=true;generation++;pending=null;approve.checked=false;
   delete selected.signature;delete selected.stamp;previews.replaceChildren();
   for(const input of controls)input.disabled=true;
   signature.value=stamp.value=reason.value='';ready();
   try{
    if(file.size>14000000)throw Error();
    const data=JSON.parse(await file.text());
    if(data?.format!=='zepoul-marks-v1')throw Error();
    const sig=unpackImage(data.signature,'signature'),seal=unpackImage(data.stamp,'cachet');
    signature.files=sig;stamp.files=seal;
    reason.value='Import groupé de la signature graphique et du cachet autorisés';
    await read();
   }catch{signature.value=stamp.value='';message.textContent='Paquet invalide. Choisissez le fichier JSON privé ZEPOUL.'}
   finally{pack.value='';busy=false;for(const input of controls)input.disabled=false;ready()}
  };
  form.append(label('Importer ensemble la signature et le cachet (JSON privé)',pack));
  form.append(el('p','Les deux images approuvées sont traitées localement avant import. Aucun fichier source n’est publié. Les documents archivés ne sont jamais modifiés.'),label('Signature officielle (PNG/JPEG)',signature),label('Cachet officiel (PNG/JPEG)',stamp),previews,label('Motif de modification',reason),label('Je confirme que j’autorise cette signature graphique et ce cachet pour les documents admissibles.',approve),save,message);section.append(form);
  form.onsubmit=async e=>{e.preventDefault();if(save.disabled||!section.isConnected)return;busy=true;ready();for(const input of controls)input.disabled=true;try{const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const data={requestId:pending??(pending=crypto.randomUUID()),revision:state.revision,approved:true,reason:reason.value.trim(),signature:selected.signature,stamp:selected.stamp};const response=await fetch(marksApi,{method:'POST',credentials:'same-origin',cache:'no-store',headers,body:JSON.stringify(data)}),result=await response.json();if(!response.ok||!result.success)throw Error(response.status===409?'Version modifiée : rouvrez les paramètres.':response.status===403?'Autorisation refusée.':'Import non confirmé.');delete selected.signature;delete selected.stamp;previews.replaceChildren();form.reset();pending=null;state.revision=result.revision;status.textContent='Version approuvée : '+result.revision;message.textContent='Import privé confirmé.'}catch(e){message.textContent=e.message}finally{busy=false;for(const input of controls)input.disabled=false;ready()}};
 }catch{status.textContent='Configuration privée indisponible.'}
}
