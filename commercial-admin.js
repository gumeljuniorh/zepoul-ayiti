(function(){
"use strict";
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
let quotes=[],store={clients:[],estimates:[],orders:[]},busy=false,ready=false;
const message=(s)=>{$("[data-crm-message]").textContent=s;};
const money=c=>new Intl.NumberFormat("fr-HT",{minimumFractionDigits:2,maximumFractionDigits:2}).format(c/100);
function cents(raw){
 const s=String(raw);if(!/^\d+(?:\.\d{1,2})?$/.test(s))throw Error("Montant invalide");
 const [w,f=""]=s.split(".");const n=Number(w)*100+Number(f.padEnd(2,"0"));
 if(!Number.isSafeInteger(n))throw Error("Montant invalide");return n;
}
async function api(path="",payload){
 const r=await fetch("/api/admin/commercial"+path,{method:payload?"POST":"GET",headers:payload?{"Accept":"application/json","Content-Type":"application/json"}:{"Accept":"application/json"},credentials:"same-origin",cache:"no-store",...(payload?{body:JSON.stringify(payload)}:{})});
 const d=await r.json().catch(()=>null);
 if(!r.ok||d?.success!==true)throw Error(d?.error||"service_unavailable");
 return d;
}
function optionList(select,items,value,label){
 const current=select.value;select.replaceChildren(new Option("Choisir…",""));
 for(const item of items)select.add(new Option(label(item),String(value(item))));
 if(Array.from(select.options).some(o=>o.value===current))select.value=current;
}
function options(){
 $$("[data-crm-quote-options]").forEach(s=>optionList(s,quotes,q=>q.rowNumber,q=>(q.reference||"Dossier "+q.rowNumber)+" — "+q.institution));
 optionList($("[data-crm-client-options]"),store.clients,c=>c.id,c=>c.name+" (#"+c.id+")");
 optionList($("[data-crm-estimate-options]"),store.estimates.filter(e=>!store.orders.some(o=>o.estimate_id===e.id)),e=>e.id,e=>e.reference+" — "+e.client_name);
}
function table(selector,rows,fields,action){
 const body=$(selector);body.replaceChildren();
 if(!rows.length){const tr=body.insertRow(),td=tr.insertCell();td.colSpan=fields.length+(action?1:0);td.textContent="Aucun dossier enregistré.";return;}
 rows.forEach(r=>{const tr=body.insertRow();fields.forEach(f=>tr.insertCell().textContent=String(f(r)??""));if(action){const td=tr.insertCell(),b=document.createElement("button");b.type="button";b.className="admin-button admin-button-secondary";b.textContent="Aperçu / PDF";b.addEventListener("click",()=>preview(r));td.append(b);}});
}
function render(){
 options();
 table("[data-crm-clients]",store.clients,[c=>c.name,c=>[c.email,c.phone].filter(Boolean).join(" · "),c=>c.zone,c=>"#"+c.source_quote_row]);
 table("[data-crm-estimates]",store.estimates,[e=>e.reference,e=>e.client_name,e=>money(e.total_cents),e=>e.valid_until],true);
 table("[data-crm-orders]",store.orders,[o=>o.reference,o=>o.client_name,o=>o.quantity,o=>money(o.total_cents)]);
}
async function load(){
 const d=await api();if(!["clients","estimates","orders"].every(k=>Array.isArray(d[k])))throw Error("invalid_response");
 store=d;ready=true;render();$("[data-crm-content]").hidden=false;message(d.truncated?"Listes limitées à 500 dossiers par catégorie.":"Dossiers synchronisés.");
}
async function refresh(){
 if(busy)return;busy=true;
 try{await load();}catch{ready=false;store={clients:[],estimates:[],orders:[]};$("[data-crm-content]").hidden=true;message("Module commercial indisponible. Vérifiez l’activation D1 et votre accès.");}
 finally{busy=false;}
}
async function submit(event,path,payload){
 event.preventDefault();if(!ready||busy)return;
 const form=event.currentTarget,button=$("button[type=submit]",form);busy=true;button.disabled=true;
 try{await api(path,payload(form.elements));form.reset();await load();message("Dossier enregistré.");}
 catch(e){const map={estimate_already_exists:"Un devis différent existe déjà pour cette demande.",order_already_exists:"Une commande existe déjà.",estimate_expired:"Ce devis a expiré.",approval_required:"L’accord du client est obligatoire."};message(map[e.message]||"Enregistrement non confirmé. Actualisez avant de réessayer. "+(e.message==="Montant invalide"?e.message:""));}
 finally{button.disabled=false;busy=false;}
}
function updateTotal(){
 const f=$("[data-crm-estimate-form]").elements;try{const q=Number(f.quantity.value),u=cents(f.unit.value),t=cents(f.tax.value);if(!Number.isSafeInteger(q)||q<1||!Number.isSafeInteger(q*u+t))throw Error();$("[data-crm-total]").textContent="Total : "+money(q*u+t)+" HTG";}catch{$("[data-crm-total]").textContent="Total : à calculer";}
}
function preview(e){
 const set=(key,v)=>$("[data-print-"+key+"]").textContent=String(v??"");
 set("reference",e.reference);set("quantity",e.quantity);set("unit",money(e.unit_cents));set("subtotal",money(e.subtotal_cents));set("tax","Taxes : "+money(e.tax_cents)+" HTG");set("total","Total : "+money(e.total_cents)+" HTG");set("terms",e.terms||"Non renseignées");
 const dl=$("[data-print-details]");dl.replaceChildren();
 for(const [k,v] of [["Client",e.client_name],["E-mail",e.client_email],["Téléphone",e.client_phone],["Zone",e.client_zone],["Émis le",e.created_at.slice(0,10)],["Valable jusqu’au",e.valid_until]]){const dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=k;dd.textContent=v||"—";dl.append(dt,dd);}
 $("[data-email-recipient]").value=e.client_email||"";
 $("[data-email-subject]").value="Transmission de votre devis "+e.reference+" | GL Zepoul Peyi";
 $("[data-email-body]").value="Madame, Monsieur,\n\nNous vous remercions pour l’intérêt porté à Zepoul Ayiti.\n\nVeuillez trouver en pièce jointe notre devis "+e.reference+", établi en réponse à votre demande de cotation et valable jusqu’au "+e.valid_until+".\n\nNous restons à votre disposition pour toute précision concernant les conditions commerciales et les modalités d’approvisionnement.\n\nNous vous prions d’agréer, Madame, Monsieur, nos salutations distinguées.\n\nDirection commerciale\nGL Zepoul Peyi | Zepoul Ayiti\ncommercial@zepoulayiti.com\n+509 44 97 56 68\nwww.zepoulayiti.com";
 $("[data-email-copy-status]").textContent="";
 $("[data-crm-print]").hidden=false;document.body.classList.add("crm-printing");$("[data-crm-do-print]").focus();
}
document.addEventListener("zepoul:quotes",e=>{quotes=Array.isArray(e.detail)?e.detail:[];if(ready)options();});
document.addEventListener("DOMContentLoaded",()=>{
 if(!$("[data-crm-content]"))return;
 $$("[data-crm-tab]").forEach(b=>b.addEventListener("click",()=>{$$("[data-crm-tab]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));$$("[data-crm-pane]").forEach(p=>p.hidden=p.dataset.crmPane!==b.dataset.crmTab);}));
 $("[data-crm-refresh]").addEventListener("click",refresh);
 $("[data-crm-client-form]").addEventListener("submit",e=>submit(e,"/clients",f=>({quoteRow:Number(f.quoteRow.value)})));
 const ef=$("[data-crm-estimate-form]");ef.addEventListener("input",updateTotal);ef.elements.quoteRow.addEventListener("change",()=>{const q=quotes.find(q=>q.rowNumber===Number(ef.elements.quoteRow.value));if(q)ef.elements.quantity.value=q.volume||"";updateTotal();});
 ef.addEventListener("submit",e=>submit(e,"/estimates",f=>({quoteRow:Number(f.quoteRow.value),clientId:Number(f.clientId.value),quantity:Number(f.quantity.value),unitCents:cents(f.unit.value),taxCents:cents(f.tax.value),validUntil:f.validUntil.value,terms:f.terms.value})));
 $("[data-crm-order-form]").addEventListener("submit",e=>submit(e,"/orders",f=>({estimateId:Number(f.estimateId.value),confirmed:f.confirmed.checked,approvalNote:f.approvalNote.value})));
 $("[data-email-copy]").addEventListener("click",async()=>{const field=$("[data-email-body]");try{await navigator.clipboard.writeText(field.value);$("[data-email-copy-status]").textContent="Message copié.";}catch{field.focus();field.select();$("[data-email-copy-status]").textContent="Copiez le texte sélectionné.";}});
 $("[data-crm-do-print]").addEventListener("click",()=>window.print());
 $("[data-crm-close-print]").addEventListener("click",()=>{$("[data-crm-print]").hidden=true;document.body.classList.remove("crm-printing");});
 refresh();
});
})();
