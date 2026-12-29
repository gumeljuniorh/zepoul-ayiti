// Shared lightweight navigation metadata; no DOM or feature-module imports.
export const workspaces={
 policy:['Droits par fonction','staff.manage','staff.manage'],
 'individual-policy':['Droits individuels','staff.manage','staff.manage'],
 suppliers:['Fournisseurs','procurement.read','procurement.write'],
 orders:['Gestion des commandes et facturation','commercial.read','commercial.write'],
 movements:['Mouvements de stock','stock.read','stock.write'],
 sales:['Ventes','finance.read','finance.write'],
 expenses:['Dépenses réglées','finance.read','finance.write'],
 payments:['Trésorerie · Encaissements','finance.read','payment.approve'],
 ledger:['Journal comptable','finance.read'],
 documents:['Validation de documents','documents.read','documents.write']
};

// 2.2 — presentation only. All input values belong to the owning module.
export function v22Node(tag,cls='',text){
 const item=document.createElement(tag);
 if(cls)item.className=cls;
 if(text!=null)item.textContent=String(text);
 return item;
}
const seriesColors=['var(--v-blue)','var(--v-gold)','var(--v-teal)','var(--v-violet)'];
export function v22Chart(title,rows,series,unit='HTG'){
 const node=v22Node,wrap=node('section','v22-box v22-plot'),head=node('div','v22-head'),legend=node('div','v22-legend');
 const nf=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2});
 const compact=new Intl.NumberFormat('fr-FR',{notation:'compact',maximumFractionDigits:1});
 const data=Array.isArray(rows)?rows:[];
 const available=series.filter(s=>data.some(r=>Number.isFinite(r[s.key])));
 head.append(node('h3','',title),node('small','',unit));wrap.append(head);
 if(!available.length){wrap.append(node('p','v22-empty','Aucune mesure disponible pour cette période.'));return wrap}
 const chart=node('div','v22-graph'),tip=node('output','v22-tip'),selected=new Set(available);
 const svg=(tag,attrs,txt)=>{
  const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));
  if(txt!=null)e.textContent=txt;
  return e;
 };
 const date=r=>String(r.period||r.day||r.name||'');
 const short=r=>/^\d{4}-\d\d-\d\d$/.test(date(r))?date(r).slice(5).split('-').reverse().join('/'):date(r);
 chart.tabIndex=0;chart.setAttribute('role','group');chart.setAttribute('aria-label',title+' · Parcourir les dates avec les flèches');
 let current=data.length-1;
 function draw(){
  const mobile=document.defaultView?.innerWidth<650,W=mobile?345:720,H=mobile?206:228;
  const a=mobile?46:60,b=available.some(s=>s.percent)?W-46:W-16,top=15,bottom=H-31;
  const canvas=svg('svg',{viewBox:'0 0 '+W+' '+H,'aria-hidden':'true'});
  const points=data.flatMap(r=>available.filter(s=>!s.percent).map(s=>r[s.key]).filter(Number.isFinite));
  const min=Math.min(0,...points),max=Math.max(1,...points),step=(b-a)/data.length;
  const x=i=>a+step*(i+.5),y=(v,pct=false)=>bottom-(bottom-top)*(pct?v/100:(v-min)/(max-min));
  const label=(x,y,t,anchor)=>canvas.append(svg('text',{x,y,'text-anchor':anchor,fill:'var(--sub)','font-size':mobile?10:12},t));
  for(let i=0;i<=4;i++){
   const v=min+(max-min)*i/4,h=y(v);
   canvas.append(svg('line',{x1:a,x2:b,y1:h,y2:h,stroke:'var(--rule)','stroke-dasharray':'4 4'}));
   label(a-7,h+4,compact.format(v),'end');
   if(available.some(s=>s.percent))label(b+6,h+4,i*25+' %','start');
  }
  const n=Math.min(data.length,mobile?4:8);
  for(let j=0;j<n;j++){const i=Math.round(j*(data.length-1)/Math.max(1,n-1));label(Math.min(W-32,x(i)),H-7,short(data[i]),'middle')}
  const bars=available.filter(s=>s.bar&&selected.has(s));
  for(const s of available){
   if(!selected.has(s))continue;
   const color=seriesColors[s.color??series.indexOf(s)],width=Math.min(48,step*.68)/Math.max(bars.length,1);
   let path='',previous=false;
   data.forEach((r,i)=>{
    const value=r[s.key];if(!Number.isFinite(value)){previous=false;return}
    const h=y(value,s.percent);
    if(s.bar){
     canvas.append(svg('rect',{x:x(i)+(bars.indexOf(s)-bars.length/2)*width,y:Math.min(h,y(0)),width:Math.max(.4,width*.92),height:Math.abs(y(0)-h),fill:color,rx:Math.min(3,width/3)}));
    }else{
     path+=(previous?'L':'M')+x(i)+' '+h;previous=true;
     if(data.length<=16||i===data.length-1||!Number.isFinite(data[i+1]?.[s.key])||!Number.isFinite(data[i-1]?.[s.key]))canvas.append(svg('circle',{cx:x(i),cy:h,r:3.6,fill:color,stroke:'var(--surface)','stroke-width':1.5}));
    }
   });
   if(path)canvas.insertBefore(svg('path',{d:path,fill:'none',stroke:color,'stroke-width':2.4,'stroke-linejoin':'round'}),canvas.querySelector('circle'));
  }
  const cursor=svg('line',{y1:top,y2:bottom,stroke:'var(--sub)',visibility:'hidden','stroke-dasharray':'3 4'});canvas.append(cursor);
  chart.replaceChildren(canvas,tip);tip.hidden=true;
  function show(i){
   current=Math.min(data.length-1,Math.max(0,i));const r=data[current];
   cursor.setAttribute('x1',x(current));cursor.setAttribute('x2',x(current));cursor.setAttribute('visibility','visible');
   tip.replaceChildren(node('b','',date(r)));
   for(const s of selected)tip.append(node('span','',s.title+'  '+(Number.isFinite(r[s.key])?nf.format(r[s.key])+(s.percent?' %':' '+unit):'—')));
   tip.hidden=false;tip.style.left=Math.max(0,Math.min(chart.clientWidth-tip.offsetWidth,chart.clientWidth*x(current)/W+(i>data.length/2?-tip.offsetWidth-10:10)))+'px';
  }
  const hide=()=>{tip.hidden=true;cursor.setAttribute('visibility','hidden')};
  canvas.onpointermove=canvas.onpointerdown=e=>{const box=canvas.getBoundingClientRect();show(Math.floor(((e.clientX-box.left)*W/box.width-a)/step))};
  chart.onpointerleave=chart.onblur=hide;chart.onfocus=()=>show(current);
  chart.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();show(current+(e.key==='ArrowLeft'?-1:1))}else if(e.key==='Escape')hide()};
 }
 for(const s of series){
  const on=selected.has(s),control=node(on&&available.length>1?'button':'span','',s.title+(on?'':' · indisponible'));
  const dot=node('i');dot.style.background=seriesColors[s.color??series.indexOf(s)];control.prepend(dot);
  if(control.tagName==='BUTTON'){
   control.type='button';control.setAttribute('aria-pressed','true');
   control.onclick=()=>{if(selected.has(s)){if(selected.size===1)return;selected.delete(s)}else selected.add(s);control.setAttribute('aria-pressed',String(selected.has(s)));draw()};
  }
  legend.append(control);
 }
 wrap.append(legend,chart);draw();return wrap;
}
export function v22List(title,entries){
 const box=v22Node('section','v22-box v22-list');box.append(v22Node('h3','',title));
 for(const [label,value] of entries){
  const row=v22Node('div','v22-line');row.append(v22Node('span','',label),v22Node('strong','',value??'—'));box.append(row);
 }
 return box;
}

const icons22={"wallet":[["path",{"d":"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"}],["path",{"d":"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"}]],"package-check":[["path",{"d":"M12 22V12"}],["path",{"d":"m16 17 2 2 4-4"}],["path",{"d":"M21 11.127V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.729l7 4a2 2 0 0 0 2 .001l1.32-.753"}],["path",{"d":"M3.29 7 12 12l8.71-5"}],["path",{"d":"m7.5 4.27 8.997 5.148"}]],"list-ordered":[["path",{"d":"M11 5h10"}],["path",{"d":"M11 12h10"}],["path",{"d":"M11 19h10"}],["path",{"d":"M4 4h1v5"}],["path",{"d":"M4 9h2"}],["path",{"d":"M6.5 20H3.4c0-1 2.6-1.925 2.6-3.5a1.5 1.5 0 0 0-2.6-1.02"}]],"contact":[["path",{"d":"M16 2v2"}],["path",{"d":"M7 21v-2a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2"}],["path",{"d":"M8 2v2"}],["circle",{"cx":"12","cy":"10","r":"3"}],["rect",{"x":"3","y":"3","width":"18","height":"18","rx":"2"}]],"trending-up":[["path",{"d":"M16 7h6v6"}],["path",{"d":"m22 7-8.5 8.5-5-5L2 17"}]],"circle-user-round":[["path",{"d":"M17.925 20.056a6 6 0 0 0-11.851.001"}],["circle",{"cx":"12","cy":"11","r":"4"}],["circle",{"cx":"12","cy":"12","r":"10"}]],"chevrons-up-down":[["path",{"d":"m7 15 5 5 5-5"}],["path",{"d":"m7 9 5-5 5 5"}]],"egg":[["path",{"d":"M12 2C8 2 4 8 4 14a8 8 0 0 0 16 0c0-6-4-12-8-12"}]],"bird":[["path",{"d":"M16 7h.01"}],["path",{"d":"M3.4 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.28-2.3L2 20"}],["path",{"d":"m20 7 2 .5-2 .5"}],["path",{"d":"M10 18v3"}],["path",{"d":"M14 17.75V21"}],["path",{"d":"M7 18a6 6 0 0 0 3.84-10.61"}]],"activity":[["path",{"d":"M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"}]],"chart-no-axes-combined":[["path",{"d":"M12 16v5"}],["path",{"d":"M16 14.639V21"}],["path",{"d":"M20 10.656V21"}],["path",{"d":"m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15"}],["path",{"d":"M4 18.463V21"}],["path",{"d":"M8 14.656V21"}]],"receipt":[["path",{"d":"M12 17V7"}],["path",{"d":"M16 8h-6a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H8"}],["path",{"d":"M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z"}]],"truck":[["path",{"d":"M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"}],["path",{"d":"M15 18H9"}],["path",{"d":"M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"}],["circle",{"cx":"17","cy":"18","r":"2"}],["circle",{"cx":"7","cy":"18","r":"2"}]],"file-text":[["path",{"d":"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"}],["path",{"d":"M14 2v5a1 1 0 0 0 1 1h5"}],["path",{"d":"M10 9H8"}],["path",{"d":"M16 13H8"}],["path",{"d":"M16 17H8"}]],"warehouse":[["path",{"d":"M18 21V10a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1v11"}],["path",{"d":"M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 1.132-1.803l7.95-3.974a2 2 0 0 1 1.837 0l7.948 3.974A2 2 0 0 1 22 8z"}],["path",{"d":"M6 13h12"}],["path",{"d":"M6 17h12"}]],"shopping-cart":[["path",{"d":"m2.05 2.05 1.099-.028a1 1 0 0 1 1.008.815l2.69 14.347A1 1 0 0 0 7.83 18H18"}],["path",{"d":"M4.563 5h16.435a1 1 0 0 1 .981 1.204l-1.026 6.226A2 2 0 0 1 18.962 14H6.25"}],["circle",{"cx":"18","cy":"20","r":"2"}],["circle",{"cx":"8","cy":"20","r":"2"}]]};
export function v22Symbol(name){
 const ns='http://www.w3.org/2000/svg',icon=document.createElementNS(ns,'svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:'18',height:'18',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))icon.setAttribute(k,v);
 for(const [tag,attrs] of icons22[name]||[]){const part=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))part.setAttribute(k,v);icon.append(part)}
 return icon;
}
