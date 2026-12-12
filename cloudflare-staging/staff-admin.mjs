const roles={director:'Direction générale',accountant:'Comptabilité',sales:'Ventes',production:'Production',administrator:'Administration',auditor:'Audit'};
export async function mountStaff(root,{getWriteHeaders,staffId}={}){
 const el=(tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;return n};
 root.replaceChildren(el('p','Chargement des utilisateurs…'));
 try{
 const res=await fetch('/api/admin/staff',{credentials:'same-origin',cache:'no-store'});
 if(!res.ok)throw Error('access');
 const data=await res.json();if(data.success!==true||!Array.isArray(data.staff))throw Error('access');
 const section=el('section');section.append(el('h2','Utilisateurs et permissions'));
 const invite=el('form'),name=el('input'),email=el('input'),functionSelect=el('select'),submit=el('button','Créer une invitation'),message=el('p');
 name.required=true;name.maxLength=120;name.setAttribute('aria-label','Nom complet');name.placeholder='Nom complet';
 email.type='email';email.required=true;email.maxLength=254;email.setAttribute('aria-label','Adresse e-mail');email.placeholder='Adresse e-mail';
 functionSelect.setAttribute('aria-label','Fonction');
 for(const [key,label] of Object.entries(roles)){if(key==='director')continue;const option=el('option',label);option.value=key;functionSelect.append(option);}
 submit.type='submit';submit.disabled=typeof getWriteHeaders!=='function';message.setAttribute('role','status');
 invite.append(el('h3','Inviter un collaborateur'),name,email,functionSelect,submit,message);
 invite.addEventListener('submit',async event=>{
 event.preventDefault();if(submit.disabled)return;submit.disabled=true;
 try{
 const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
 const res=await fetch('/api/admin/staff/invitations',{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({display_name:name.value,email:email.value,role:functionSelect.value})});
 const result=await res.json();if(!res.ok||result.success!==true)throw Error('invite');
 message.textContent=result.email_sent===true?'Invitation envoyée.':'Invitation enregistrée — e-mail non envoyé.';invite.reset();
 }catch{message.textContent='Création non confirmée. Vérifiez avant de réessayer.';}finally{submit.disabled=false;}
 });section.append(invite);
 if(!data.staff.length)section.append(el('p','Aucun utilisateur.'));
 for(const staff of data.staff){
 const form=el('form'),label=el('p',staff.display_name+' — '+staff.email),role=el('select'),active=el('input'),status=el('p'),save=el('button','Enregistrer');
 role.setAttribute('aria-label','Fonction de '+staff.display_name);
 for(const [key,name] of Object.entries(roles)){const option=el('option',name);option.value=key;option.disabled=key==='director';role.append(option);}
 role.value=staff.role;active.type='checkbox';active.checked=staff.active===1;
 const activeLabel=el('label','Compte actif ');activeLabel.append(active);
 status.setAttribute('role','status');save.type='submit';
 const locked=staff.role==='director'||staff.id===staffId||typeof getWriteHeaders!=='function';role.disabled=active.disabled=save.disabled=locked;
 const reason=el('input');reason.required=true;reason.placeholder='Motif obligatoire';reason.minLength=5;reason.disabled=locked;
 let pending;
 form.append(label,role,activeLabel,reason,save,status);
 form.addEventListener('submit',async event=>{
 event.preventDefault();if(locked||save.disabled)return;
 if(!window.confirm('Confirmer la modification des accès de cet utilisateur ?'))return;
 save.disabled=role.disabled=active.disabled=true;
 try{
 const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
 const change={target_id:staff.id,role:role.value,active:active.checked?1:0,previousActive:staff.active,revision:staff.revision,reason:reason.value.trim()};
 const fingerprint=JSON.stringify(change);
 if(pending?.fingerprint!==fingerprint)pending={fingerprint,requestId:crypto.randomUUID()};
 const response=await fetch('/api/admin/staff',{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...change,requestId:pending.requestId})});
 if(!response.ok||(await response.json()).success!==true)throw Error('write');
 staff.revision++;staff.active=change.active;reason.value='';pending=null;status.textContent='Modification enregistrée.';
 }catch{status.textContent='Modification non confirmée. Actualisez avant de réessayer.';}
 finally{save.disabled=role.disabled=active.disabled=false;}
 });section.append(form);
 }
 root.replaceChildren(section);
 }catch{root.replaceChildren(el('p','Liste des utilisateurs indisponible.'));}
}
