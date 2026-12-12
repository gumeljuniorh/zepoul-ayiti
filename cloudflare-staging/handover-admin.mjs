export function mountHandover(root,{getWriteHeaders,order,onDone}={}){
 const form=document.createElement("form"),status=document.createElement("p");status.setAttribute("role","status");
 const fields={order_id:"Référence de commande",eggs:"Quantité remise (œufs)",recipient:"Réceptionnaire",proof_ref:"Référence de preuve"};
 for(const [name,label] of Object.entries(fields)){
 const wrapper=document.createElement("label"),input=document.createElement("input");wrapper.textContent=label;input.name=name;input.required=true;
 if(name==="eggs"){input.type="number";input.min="1";input.step="1";}else input.maxLength=name==="recipient"?200:name==="proof_ref"?256:128;
 if(order&&name==='order_id'){input.value=order.id;input.type='hidden';wrapper.textContent='Commande : '+(order.display_reference||order.id);input.readOnly=true}
 if(order&&name==='eggs'){input.max=String(order.eggs-order.delivered_eggs);input.value=input.max}
 wrapper.append(input);form.append(wrapper);
 }
 const button=document.createElement("button");button.textContent="Confirmer la remise";button.type="submit";form.append(button,status);
 let pending=null;
 form.addEventListener("submit",async e=>{
 e.preventDefault();if(button.disabled)return;
 if(typeof getWriteHeaders!=="function"){status.textContent="Session sécurisée non configurée.";return;}
 const payload=Object.fromEntries(new FormData(form));payload.eggs=Number(payload.eggs);
 if(!Number.isSafeInteger(payload.eggs)||payload.eggs<=0)return;
 const key=JSON.stringify(payload);
 if(pending&&pending.key!==key){status.textContent="Une remise précédente reste à vérifier. Réessayez avec les mêmes données.";return;}
 pending??={key,id:crypto.randomUUID()};button.disabled=true;
 try{
 const headers=new Headers(await getWriteHeaders());headers.set("Content-Type","application/json");
 const response=await fetch("/api/admin/handover",{method:"POST",credentials:"same-origin",headers,body:JSON.stringify({...payload,id:pending.id})});
 const result=await response.json();if(!response.ok||result.success!==true)throw Error("remise non confirmée");
 status.textContent="Remise enregistrée : "+(result.handover.display_reference||'confirmée');pending=null;form.reset();if(onDone)await onDone();
 }catch{status.textContent="Remise non confirmée. Vérifiez la commande ou réessayez sans modifier les données.";}finally{button.disabled=false;}
 });root.replaceChildren(form);
}
