import {reservationSettings} from './operations-ui.mjs';
import {renderOfficialMarks} from './official-marks-admin.mjs';
const el=(tag,text='')=>{const e=document.createElement(tag);e.textContent=text;return e};
const label=(text,input)=>{const l=el('label',text);l.append(input);return l};
const api='/api/admin/settings';
export async function renderSettings(root,{getWriteHeaders}={}){
 const status=el('p','Chargement…');status.setAttribute('role','status');root.replaceChildren(el('h2','Paramètres'),el('p','Configuration de l’ERP staging. Les documents et transactions historiques ne sont jamais recalculés.'),status);
 try{
 const r=await fetch(api,{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(!r.ok||!d.success||!d.defaults)throw Error();
 const settings=d.defaults;status.textContent='Version '+settings.revision;
 const section=el('section');section.append(el('h3','Règles actuelles'),el('p','Devise opérationnelle : HTG. Une caisse = 30 œufs. Validité des devis : 15 jours. Ces règles ne sont pas modifiables dans cette version.'));
 const form=el('form'),months=el('select'),price=el('input'),reason=el('input'),save=el('button','Enregistrer les paramètres'),message=el('p');message.setAttribute('role','alert');
 for(const v of [1,3,6,9,18]){const o=el('option',v+' mois');o.value=String(v);months.append(o)}months.value=String(settings.verifyMonths);months.name='verifyMonths';
 price.type='text';price.inputMode='decimal';price.maxLength=10;price.name='quotePrice';price.value=settings.quotePriceCentimes===null?'':(settings.quotePriceCentimes/100).toFixed(2);
 reason.required=true;reason.maxLength=128;reason.name='reason';save.type='submit';
 form.append(el('h3','Tarif commercial et durée de vérification'),label('Durée de vérification par défaut',months),label('Tarif officiel par caisse (HTG)',price),el('p','Le tarif enregistré est obligatoire pour les nouveaux devis et commandes. Il ne peut pas être modifié dans les formulaires commerciaux. Un tarif vide bloque les nouvelles créations. Les documents et commandes existants conservent leurs prix.'),label('Motif de modification',reason),save,message);
 root.append(section,form);
 await reservationSettings(root,getWriteHeaders,()=>renderSettings(root,{getWriteHeaders}));
 await renderOfficialMarks(root,{getWriteHeaders});
 if(typeof getWriteHeaders!=='function'){for(const x of [months,price,reason,save])x.disabled=true;return}
 let pending=null;
 form.onsubmit=async e=>{e.preventDefault();if(save.disabled)return;const match=/^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(price.value.trim()),p=price.value===''?null:match?Number(match[1])*100+Number((match[2]||'').padEnd(2,'0')):NaN;
 if(p!==null&&(!Number.isSafeInteger(p)||p<=0)||!reason.value.trim()){message.textContent='Vérifiez le prix exact et le motif.';return}
 const data={revision:settings.revision,verifyMonths:Number(months.value),quotePriceCentimes:p,reason:reason.value.trim()},signature=JSON.stringify(data);if(pending?.signature!==signature)pending={signature,id:crypto.randomUUID()};save.disabled=true;
 try{const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const res=await fetch(api,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...data,requestId:pending.id})}),result=await res.json();if(!res.ok||!result.success)throw Error(res.status===409?'Version modifiée. Rouvrez les paramètres avant de réessayer.':'Enregistrement non confirmé.');await renderSettings(root,{getWriteHeaders});root.prepend(el('p','Paramètres enregistrés.'))}catch(e){message.textContent=e.message}finally{save.disabled=false}
 };
 }catch{status.textContent='Paramètres indisponibles ou accès non autorisé.'}
}
