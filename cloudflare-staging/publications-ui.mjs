const api='/api/admin/publications';
const labels={draft:'Brouillon',scheduled:'Programmé',published:'Publié',archived:'Archivé'};
const make=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n};
const group=()=>make('div','','za-tabs');
const btn=(label,fn,primary=false)=>{
 const n=make('button',label,primary?'za-primary':'');n.type='button';n.onclick=fn;return n
};
function field(box,text,obj,key,type='text'){
 const label=make('label',text),n=make(type==='textarea'?'textarea':'input');
 if(type!=='textarea')n.type=type;
 n.value=obj[key]||'';n.oninput=()=>obj[key]=n.value;
 label.append(n);box.append(label);return n;
}
function choose(options,selected,change){
 const n=make('select');
 for(const [k,v] of Object.entries(options))n.add(new Option(v,k,false,k===selected));
 n.onchange=()=>change(n.value);return n;
}
export async function mountPublications(root,getWriteHeaders){
 const box=make('section','','za-invest za-pub'),msg=make('p'),main=make('div');
 msg.setAttribute('role','status');
 box.append(make('h2','Publications'),make('small','Staging · Seule la Direction peut consulter ces publications de test.'),msg,main);
 root.replaceChildren(box);
 let busy=false,filter='',dirty=false;
 const guard=async fn=>{
  if(busy)return;
  busy=true;msg.textContent='';
  try{await fn()}catch(e){msg.textContent=e.message;msg.scrollIntoView({block:'nearest'})}finally{busy=false}
 };
 async function request(body,path=''){
  const r=await fetch(api+path,{cache:'no-store',...(body?{method:'POST',headers:{...await getWriteHeaders(),'content-type':'application/json'},body:JSON.stringify(body)}:{})});
  if(r.redirected)throw Error('Reconnectez-vous à Staging.');
  const data=await r.json();if(!r.ok)throw Error(data.message||'Accès refusé.');return data;
 }
 async function list(){
  const items=await request(),actions=group(),rows=make('div');
  const draw=()=>{
   rows.replaceChildren();
   for(const a of items.filter(a=>!filter||a.status===filter)){
    const row=make('div','','za-row');
    row.append(make('strong',a.title),make('span',labels[a.status]+(a.status==='scheduled'?' · '+a.when.replace('T',' '):a.status==='published'?' · '+a.date:'')));
    if(a.online){const link=make('a','Consulter');link.href='/actualites/'+a.slug+'/';link.target='_blank';link.rel='noopener';row.append(link)}
    row.append(btn('Modifier',()=>guard(async()=>edit(await request(null,'?slug='+a.slug)))));rows.append(row);
   }
   if(!rows.childElementCount)rows.append(make('p','Aucun article pour ce statut.'));
  };
  const select=choose({'':'Tous les statuts',...labels},filter,v=>{filter=v;draw()});select.setAttribute('aria-label','Statut');
  actions.append(btn('Nouvel article',()=>edit({article:{author:'La rédaction de ZEPOUL AYITI',blocks:[{type:'p',text:''}]},history:[]}),true),select);
  main.replaceChildren(actions,rows);draw();
 }
 function edit({article:a,history}){
  dirty=false;msg.textContent='';
  const top=group(),grid=make('div','','za-grid'),blocks=make('div'),toolbar=group(),bottom=group(),view=make('div'),extra=make('details'),schedule=make('div','','za-grid');
  main.replaceChildren(top,grid,make('h3','Contenu de l’article'),blocks,toolbar,extra,schedule,bottom,view);
  main.oninput=()=>dirty=true;
  top.append(btn('← Articles',()=>{if(!dirty||confirm('Quitter sans enregistrer les modifications ?'))guard(list)}),make('strong',labels[a.status]||'Nouvel article'));
  field(grid,'Titre',a,'title').parentElement.className='za-wide';
  field(grid,'Chapô',a,'lead','textarea').parentElement.className='za-wide';
  field(grid,'Catégorie',a,'category');field(grid,'Auteur',a,'author');
  function upload(parent,label,done){
   const holder=make('label',label),n=make('input');n.type='file';n.accept='image/jpeg,image/png,image/webp';holder.append(n);parent.append(holder);
   n.onchange=()=>guard(async()=>{
    const f=n.files[0];if(!f)return;
    if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>10000000)throw Error('Sélectionnez une image JPEG, PNG ou WebP de 10 Mo maximum.');
    const img=await createImageBitmap(f),scale=Math.min(1,1600/Math.max(img.width,img.height)),canvas=make('canvas');
    canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
    const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);img.close();
    const data=canvas.toDataURL('image/webp',.83).split(',')[1];
    if(data.length>1080000)throw Error('Image trop complexe. Choisissez une image plus légère.');
    const {id}=await request({action:'image',data});dirty=true;done(id);n.value='';
   });
  }
  const cover=make('img');cover.alt='Couverture';
  const show=id=>{cover.hidden=!id;if(id)cover.src=id==='cover.jpg'?'/edition/cover.jpg':api+'/media/'+id};
  upload(grid,'Image de couverture',id=>{a.cover=id;a.caption='';a.alt='';show(id);alt.value=caption.value=''});grid.append(cover);show(a.cover);
  const types={p:'Paragraphe',h2:'Intertitre',blockquote:'Citation',image:'Image',table:'Tableau',chart:'Graphique',closing:'Conclusion'};
  function draw(){
   blocks.replaceChildren();
   a.blocks.forEach((b,i)=>{
    const row=make('div','','za-block'),tools=group();
    const move=j=>{a.blocks.splice(i,1);a.blocks.splice(j,0,b);dirty=true;draw()};
    tools.append(make('strong',types[b.type]));
    if(i)tools.append(btn('Monter',()=>move(i-1)));
    if(i<a.blocks.length-1)tools.append(btn('Descendre',()=>move(i+1)));
    tools.append(btn('Retirer',()=>{if(!b.text||confirm('Retirer ce bloc ?')){a.blocks.splice(i,1);dirty=true;draw()}}));row.append(tools);
    if(b.type==='image'){const img=make('img');img.src=api+'/media/'+b.id;img.alt=b.text;row.append(img)}
    const input=field(row,({table:'Une ligne par rangée, colonnes séparées par |',chart:'Une ligne par valeur, au format libellé | nombre',image:'Description de l’image'})[b.type]||'',b,'text','textarea');
    input.setAttribute('aria-label',types[b.type]);input.rows=Math.min(12,Math.max(2,Math.ceil(b.text.length/80)));
    if(['p','blockquote','closing'].includes(b.type))tools.append(btn('Insérer un lien',()=>{
     const url=prompt('Adresse HTTPS'),label=input.value.slice(input.selectionStart,input.selectionEnd)||url;
     if(!/^https?:\/\/[^\s()]+$/i.test(url||''))return;
     input.setRangeText('['+label+']('+url+')',input.selectionStart,input.selectionEnd,'end');b.text=input.value;dirty=true
    }));
    blocks.append(row)
   })
  }
  for(const [type,label] of Object.entries(types))if(!['image','closing'].includes(type))toolbar.append(btn('+ '+label,()=>{a.blocks.push({type,text:''});dirty=true;draw();blocks.lastChild.querySelector('textarea').focus()}));
  upload(toolbar,'Ajouter une image',id=>{a.blocks.push({type:'image',id,text:''});draw()});draw();
  const src=make('div','','za-grid');main.insertBefore(src,extra);
  field(src,'Sources documentaires · une par ligne, liens au format [nom](https://…)',a,'sources','textarea');
  extra.append(make('summary','Référencement, légende et historique'));
  const settings=make('div','','za-grid');extra.append(settings);
  field(settings,'Titre SEO',a,'seo');field(settings,'Description SEO',a,'description');
  const alt=field(settings,'Description de la couverture',a,'alt'),caption=field(settings,'Légende',a,'caption');
  for(const h of history)extra.append(make('p','V'+h.version+' · '+labels[h.status]+' · '+h.actor+' · '+new Date(h.stamp).toLocaleString('fr-FR',{timeZone:'America/Port-au-Prince'})));
  const when=field(schedule,'Date et heure en Haïti',a,'when','datetime-local');schedule.hidden=a.status!=='scheduled';
  function save(action){return ()=>guard(async()=>{
   if(action==='scheduled'&&(schedule.hidden||!when.value)){schedule.hidden=false;when.focus();return}
   if(action!=='preview'&&!(action==='draft'&&!a.status)&&!confirm(({draft:'Sauvegarder ce brouillon et annuler toute programmation ?',published:'Publier sur Staging ?',scheduled:'Confirmer la programmation sur Staging ?',unpublish:'Retirer de la rubrique Actualités ?',archived:'Archiver et retirer cet article ?'})[action]))return;
   const result=await request({article:a,action});
   if(action==='preview'){
    const frame=make('iframe'),sizes=group(),scroll=make('div','','za-view');frame.title='Prévisualisation';frame.sandbox='allow-same-origin';frame.width='1200';
    for(const [label,width] of [['Ordinateur',1200],['Tablette',768],['Téléphone',390]])sizes.append(btn(label,()=>frame.width=String(width)));
    frame.srcdoc=result.html.replace(/<script[^>]* src="[^"]+"[^>]*><\/script>/g,'');scroll.append(frame);view.replaceChildren(sizes,scroll);view.scrollIntoView();return;
   }
   dirty=false;filter='';await list();msg.textContent='Article enregistré sur Staging.';box.scrollIntoView();
  })}
  bottom.append(btn('Enregistrer en brouillon',save('draft')),btn('Prévisualiser',save('preview')),btn('Programmer',save('scheduled')),btn(a.status==='archived'?'Republier':'Publier',save('published'),true));
  if(a.status==='published'||a.live)bottom.append(btn('Dépublier',save('unpublish')));
  if(a.slug&&a.status!=='archived')bottom.append(btn('Archiver',save('archived')));
 }
 await guard(list)
}
