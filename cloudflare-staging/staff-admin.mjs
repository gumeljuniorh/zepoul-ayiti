const roles={director:'Direction générale',accountant:'Comptabilité',sales:'Ventes',production:'Production',administrator:'Administration',auditor:'Audit'};
export async function mountStaff(root,{getWriteHeaders,staffId}={}){
 const el=(tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;return n};
 root.replaceChildren(el('p','Chargement des utilisateurs…'));
 try{
 const res=await fetch('/api/admin/staff',{credentials:'same-origin',cache:'no-store'});
 if(!res.ok)throw Error('access');
 const data=await res.json();if(data.success!==true||!Array.isArray(data.staff))throw Error('access');
 const section=el('section');section.append(el('h2','Utilisateurs et permissions'));
 if(!data.staff.length)section.append(el('p','Aucun utilisateur.'));
 for(const staff of data.staff){
 const form=el('form'),label=el('p',staff.display_name+' — '+staff.email),role=el('select'),active=el('input'),status=el('p'),save=el('button','Enregistrer');
 role.setAttribute('aria-label','Fonction de '+staff.display_name);
 for(const [key,name] of Object.entries(roles)){const option=el('option',name);option.value=key;role.append(option);}
 role.value=staff.role;active.type='checkbox';active.checked=staff.active===1;
 const activeLabel=el('label','Compte actif ');activeLabel.append(active);
 status.setAttribute('role','status');save.type='submit';
 const locked=staff.id===staffId||typeof getWriteHeaders!=='function';role.disabled=active.disabled=save.disabled=locked;
 form.append(label,role,activeLabel,save,status);
 form.addEventListener('submit',async event=>{
 event.preventDefault();if(locked||save.disabled)return;
 if(!window.confirm('Confirmer la modification des accès de cet utilisateur ?'))return;
 save.disabled=role.disabled=active.disabled=true;
 try{
 const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
 const response=await fetch('/api/admin/staff',{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({target_id:staff.id,role:role.value,active:active.checked?1:0})});
 if(!response.ok||(await response.json()).success!==true)throw Error('write');
 status.textContent='Modification enregistrée.';
 }catch{status.textContent='Modification non confirmée. Actualisez avant de réessayer.';}
 finally{save.disabled=role.disabled=active.disabled=false;}
 });section.append(form);
 }
 root.replaceChildren(section);
 }catch{root.replaceChildren(el('p','Liste des utilisateurs indisponible.'));}
}
