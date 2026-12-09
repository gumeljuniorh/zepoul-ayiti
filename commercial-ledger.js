(function(){
"use strict";
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const panel=$(".ledger-panel");if(!panel)return;
let current=null,crm=null,busy=false,owner=false;
const pending=new WeakMap();
const msg=s=>$("[data-ledger-message]").textContent=s;
const money=c=>new Intl.NumberFormat("fr-HT",{minimumFractionDigits:2,maximumFractionDigits:2}).format(c/100);
function cents(value){if(!/^\d+(?:\.\d{1,2})?$/.test(value))throw Error("Montant invalide");const [a,b=""]=value.split(".");const n=Number(a)*100+Number(b.padEnd(2,"0"));if(!Number.isSafeInteger(n)||n<=0)throw Error("Montant invalide");return n;}
async function api(path="",payload){const r=await fetch("/api/admin/commercial"+path,{method:payload?"POST":"GET",credentials:"same-origin",cache:"no-store",headers:payload?{"Accept":"application/json","Content-Type":"application/json"}:{"Accept":"application/json"},...(payload?{body:JSON.stringify(payload)}:{})});const d=await r.json().catch(()=>null);if(!r.ok||d?.success!==true)throw Error(d?.error||"service_unavailable");return d;}
function choices(el,items,label,value=r=>r.id){const before=el.value;el.replaceChildren(new Option("Choisir…",""));for(const item of items)el.add(new Option(label(item),String(value(item))));if(Array.from(el.options).some(o=>o.value===before))el.value=before;}
function rows(name,list,fields){const body=$('[data-ledger-rows="'+name+'"]');body.replaceChildren();if(!list.length){const td=body.insertRow().insertCell();td.colSpan=fields.length;td.textContent="Aucun enregistrement.";return;}for(const r of list){const tr=body.insertRow();for(const f of fields)tr.insertCell().textContent=String(f(r)??"—");}}
function render(){
 const o=id=>crm.orders.find(r=>r.id===id)?.reference||"#"+id, i=id=>current.invoices.find(r=>r.id===id)?.reference||"#"+id;
 $$("[data-ledger-orders]").forEach(el=>choices(el,crm.orders,r=>r.reference+" — "+r.client_name));
 choices($("[data-ledger-invoices]"),current.invoices.filter(r=>r.balance_cents>0),r=>r.reference+" — "+money(r.balance_cents)+" HTG");
 choices($("[data-ledger-issued]"),current.issued,r=>crm.estimates.find(e=>e.id===r.estimate_id)?.reference||"#"+r.estimate_id,r=>r.estimate_id);
 $("[data-ledger-month]").textContent=current.month;
 for(const el of $$("[data-ledger-total]"))el.textContent=money(current.totals[el.dataset.ledgerTotal])+" HTG";
 $("[data-ledger-cash]").textContent=money(current.totals.receipts_cents-current.totals.expenses_cents)+" HTG";
 rows("invoices",current.invoices,[r=>r.reference,r=>o(r.order_id),r=>money(r.total_cents),r=>money(r.paid_cents),r=>money(r.balance_cents)]);
 rows("payments",current.payments,[r=>r.occurred_on,r=>i(r.invoice_id),r=>money(r.amount_cents),r=>r.method,r=>r.evidence]);
 rows("deliveries",current.deliveries,[r=>r.occurred_on,r=>o(r.order_id),r=>r.cartons,r=>r.evidence]);
 rows("expenses",current.expenses,[r=>r.occurred_on,r=>r.category,r=>money(r.amount_cents),r=>r.evidence]);
 rows("stock",current.stock,[r=>r.changed_at,r=>r.previous_cartons,r=>r.cartons,r=>r.status,r=>r.published?"Oui":"Non"]);
 rows("audit",current.audit,[r=>r.created_at,r=>r.action,r=>r.entity_id,r=>r.created_by]);
 $("[data-ledger-content]").hidden=false;
 $("[data-ledger-tab=revoke]").hidden=!owner;
 msg(current.truncated?"Registres limités à 500 lignes par catégorie; totaux mensuels complets.":"Registres synchronisés.");
}
async function load(){const [a,b,c]=await Promise.all([api("/ledger"),api(),api("/documents").catch(()=>null)]);
 if(!["invoices","payments","deliveries","expenses","stock","audit","issued","revoked"].every(k=>Array.isArray(a[k]))||!Array.isArray(b.orders)||!Array.isArray(b.estimates))throw Error("invalid_response");
 if(!a.totals||!["receipts_cents","expenses_cents","invoiced_cents"].every(k=>Number.isSafeInteger(a.totals[k])))throw Error("invalid_totals");
 current=a;crm=b;owner=!!c;render();}
async function refresh(){if(busy)return;busy=true;try{await load();}catch{current=null;$("[data-ledger-content]").hidden=true;msg("Registre indisponible. Vérifiez l’accès et l’activation D1.");}finally{busy=false;}}
function payload(name,f){const id=k=>Number(f[k].value),v=k=>f[k].value;
 if(name==="invoices")return {orderId:id("orderId"),confirmed:f.confirmed.checked};
 if(name==="revoke")return {estimateId:id("estimateId"),reason:v("reason"),confirmed:f.confirmed.checked};
 const p={occurredOn:v("occurredOn"),evidence:v("evidence")};
 if(name==="payments")return {...p,invoiceId:id("invoiceId"),amountCents:cents(v("amount")),method:v("method")};
 if(name==="deliveries")return {...p,orderId:id("orderId"),cartons:id("cartons")};
 return {...p,amountCents:cents(v("amount")),category:v("category")};
}
async function submit(event){event.preventDefault();if(busy||!current)return;
 const form=event.currentTarget,name=form.dataset.ledgerForm,button=$("button[type=submit]",form);
 let p;try{p=payload(name,form.elements);}catch(e){msg(e.message);return;}
 if(name==="revoke"&&(!owner||!window.confirm("Révoquer définitivement ce devis ?")))return;
 if(["payments","deliveries","expenses"].includes(name)){
  const fingerprint=JSON.stringify(p),previous=pending.get(form);
  if(previous&&previous.fingerprint!==fingerprint){msg("Résultat précédent incertain. Vérifiez le registre avant une nouvelle opération; rechargez la page seulement après vérification.");return;}
  const operationId=previous?.operationId||crypto.randomUUID();
  pending.set(form,{fingerprint,operationId});p.operationId=operationId;
 }
 busy=true;button.disabled=true;
 try{await api("/ledger/"+name,p);pending.delete(form);form.reset();await load();msg("Opération enregistrée.");}
 catch(e){msg("Enregistrement non confirmé ("+e.message+"). Vérifiez le registre avant de répéter l’opération.");}
 finally{busy=false;button.disabled=false;}
}
$$("[data-ledger-tab]").forEach(b=>b.addEventListener("click",()=>{$$("[data-ledger-tab]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));$$("[data-ledger-pane]").forEach(p=>p.hidden=p.dataset.ledgerPane!==b.dataset.ledgerTab);}));
$$("[data-ledger-form]").forEach(f=>f.addEventListener("submit",submit));
$("[data-ledger-refresh]").addEventListener("click",refresh);refresh();
})();
