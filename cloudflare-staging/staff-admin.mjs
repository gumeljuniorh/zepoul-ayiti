const roles={director:'Direction générale',accountant:'Comptabilité',sales:'Ventes',production:'Production',administrator:'Administration',auditor:'Audit'};
const emailFeedback=d=>d.email_sent?'E-mail accepté par le service d’envoi.':({
 recipient_plan_restricted:'Destinataire non vérifié : votre forfait Cloudflare ne permet que les adresses vérifiées.',
 recipient_not_allowed:'Destinataire non autorisé par le service d’envoi. Vérifiez les adresses et le domaine Cloudflare.',
 sender_not_verified:'Expéditeur non vérifié dans Cloudflare Email Sending.',
 sender_not_configured:'Domaine expéditeur non configuré dans Cloudflare Email Sending.',
 sending_not_ready:'Configuration du service d’envoi en cours.',
 sending_disabled:'Service d’envoi désactivé.',
 recipient_suppressed:'Adresse bloquée par le service d’envoi après un incident de livraison.',
 rate_limited:'Limite d’envoi atteinte. Réessayez ultérieurement.',
 validation_error:'Message refusé : vérifiez les paramètres du service.',
 retry_later:'Nouvel essai possible dans une minute.',
 unavailable:'Service d’envoi indisponible.'
}[d.email_status]||'Envoi non confirmé. Vérifiez le service d’e-mail ou le destinataire.');
// The server defines eligible additions. Base rights and explicit denials are not changed here.
export function sectionAccessChoices(section,permissions=[]){
 const base=section.base||[],read=section.read||[],operate=section.operate||[];
 const eligible=read.length+operate.length>0;
 const options=[['none',base.length?(eligible?'Droits de base uniquement':'Droits de base · aucun ajout nécessaire'):'Aucun accès supplémentaire']];
 if(read.length)options.push(['read','Consultation supplémentaire']);
 if(operate.length)options.push(['operate','Accès complet']);
 const current=[...read,...operate].filter(p=>permissions.includes(p));
 let level='none';
 if(current.length){
  if(operate.length&&operate.every(p=>current.includes(p))&&read.every(p=>current.includes(p)))level='operate';
  else if(read.length===current.length&&read.every(p=>current.includes(p)))level='read';
  else{options.push(['keep','Conserver les droits existants']);level='keep';}
 }
 return {options,level,eligible};
}
export async function mountStaff(root,{getWriteHeaders,staffId,isDirector=true}={}){
 const el=(tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;return n};
 root.replaceChildren(el('p','Chargement des utilisateurs…'));
 try{
 const res=await fetch('/api/admin/staff',{credentials:'same-origin',cache:'no-store'});
 if(!res.ok)throw Error('access');
 const data=await res.json();if(data.success!==true||!Array.isArray(data.staff))throw Error('access');
 const section=el('section');section.className='zp-admin-workspace';section.append(el('h2','Utilisateurs et permissions'),el('p',data.staff.length+' collaborateur(s) · '+data.staff.filter(s=>s.active===1).length+' compte(s) actif(s)'));
 const invite=el('form'),name=el('input'),email=el('input'),functionSelect=el('select'),submit=el('button','Inviter un collaborateur'),message=el('p');
 name.required=true;name.maxLength=120;name.setAttribute('aria-label','Nom complet');name.placeholder='Nom complet';
 email.type='email';email.required=true;email.maxLength=254;email.setAttribute('aria-label','Adresse e-mail');email.placeholder='Adresse e-mail';
 functionSelect.setAttribute('aria-label','Fonction');
 for(const [key,label] of Object.entries(roles)){if(key==='director')continue;const option=el('option',label);option.value=key;functionSelect.append(option);}
 submit.type='submit';submit.disabled=typeof getWriteHeaders!=='function';message.setAttribute('role','status');
 const field=(title,input)=>{const l=el('label',title);l.append(input);return l};invite.append(field('Nom complet',name),field('Adresse e-mail',email),field('Fonction',functionSelect),submit,message);
 invite.addEventListener('submit',async event=>{
 event.preventDefault();if(submit.disabled)return;submit.disabled=true;
 try{
 const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
 const res=await fetch('/api/admin/staff/invitations',{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({display_name:name.value,email:email.value,role:functionSelect.value})});
 const result=await res.json();if(!res.ok||result.success!==true)throw Error('invite');
 message.textContent='Invitation enregistrée · '+emailFeedback(result);invite.reset();if(pendingPanel.open)await loadInvitations();
 }catch{message.textContent='Création non confirmée. Vérifiez avant de réessayer.';}finally{submit.disabled=false;}
 });const invitation=el('details');invitation.className='zp-stock-form';invitation.append(el('summary','Inviter un collaborateur'),invite);section.append(invitation);
 const pendingPanel=el('details');pendingPanel.className='erp-report-detail';const pendingList=el('div');pendingPanel.append(el('summary','Invitations en attente'),pendingList);section.append(pendingPanel);
 async function loadInvitations(){
  pendingList.replaceChildren(el('p','Chargement…'));
  try{
   const response=await fetch('/api/admin/staff/invitations',{credentials:'same-origin',cache:'no-store'}),data=await response.json();
   if(!response.ok||!data.success||!Array.isArray(data.invitations))throw Error();
   pendingList.replaceChildren();
   if(!data.invitations.length)pendingList.append(el('p','Aucune invitation en attente.'));
   for(const invitation of data.invitations){
    const row=el('article');row.className='zp-admin-card';row.append(el('h3',invitation.display_name),el('p',invitation.email+' · '+(roles[invitation.role]||invitation.role)),el('p',invitation.expired?'Expirée':('Valable jusqu’au '+invitation.expires_at+' UTC')),el('p',invitation.email_accepted?'E-mail accepté par le service d’envoi':'Envoi non confirmé'));
    if(typeof getWriteHeaders==='function'){
     const result=el('p');result.setAttribute('role','status');const resend=el('button','Renvoyer l’invitation'),revoke=el('button','Révoquer');
     resend.type=revoke.type='button';resend.disabled=!!invitation.expired;
     async function action(kind){
      if(kind==='revoke'&&!window.confirm('Révoquer cette invitation ?'))return;
      resend.disabled=revoke.disabled=true;
      try{
       const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
       const r=await fetch('/api/admin/staff/invitations',{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({action:kind,id:invitation.id})}),d=await r.json();
       if(!r.ok||!d.success)throw Error();
       if(kind==='revoke'){await loadInvitations();return;}
       result.textContent=emailFeedback(d);
      }catch{result.textContent='Action non confirmée. Actualisez les invitations.';}
      finally{resend.disabled=!!invitation.expired;revoke.disabled=false;}
     }
     resend.onclick=()=>action('resend');revoke.onclick=()=>action('revoke');row.append(resend,revoke,result);
    }
    pendingList.append(row);
   }
  }catch{pendingList.replaceChildren(el('p','Invitations indisponibles.'));}
 }
 pendingPanel.ontoggle=()=>{if(pendingPanel.open)loadInvitations();};
 const personal=el('details');personal.className='erp-report-detail';const personalList=el('div');
 personal.append(el('summary','Accès supplémentaires par section'),personalList);if(isDirector)section.append(personal);
 async function loadPersonal(){
  personalList.replaceChildren(el('p','Chargement…'));
  try{
   const r=await fetch('/api/admin/staff/delegations',{credentials:'same-origin',cache:'no-store'}),d=await r.json();
   if(!r.ok||!d.success||!Array.isArray(d.rows))throw Error();
   personalList.replaceChildren();
   if(!d.rows.length)personalList.append(el('p','Aucun collaborateur actif à configurer.'));
   for(const row of d.rows){
    const card=el('article');card.className='zp-admin-card';
    card.append(el('h3',row.display_name),el('p','Fonction principale : '+(roles[row.role]||row.role)));
    const deputy=el('input');deputy.type='checkbox';deputy.checked=row.deputy===true;deputy.disabled=typeof getWriteHeaders!=='function';
    const deputyLabel=el('label');deputyLabel.append(deputy,document.createTextNode(' Directeur adjoint'));card.append(deputyLabel);
    const controls=[];
    if(row.delegation_stale)card.append(el('p','Les anciens accès supplémentaires ne sont plus actifs après une modification du compte. Sélectionnez les sections à réautoriser.'));
    card.append(el('p','Sélectionnez autant de sections que nécessaire, puis enregistrez une seule fois. Le titre Directeur adjoint est indépendant des permissions.'));
    for(const section of row.sections||[]){
     const select=el('select');select.setAttribute('aria-label',section.label);
     const {options,level,eligible}=sectionAccessChoices(section,row.permissions);
     select.disabled=typeof getWriteHeaders!=='function'||!eligible;
     for(const [value,name] of options){const option=el('option',name);option.value=value;select.append(option);}
     select.value=level;
     const label=el('label',section.label);label.className='zp-access-section';
     label.append(select);
     const effective=el('small');const required=[...new Set([...section.base,...section.read,...section.operate])];
     const refresh=(assigned=row.permissions,effectivePermissions=row.effective_permissions||[],restricted=row.restricted_permissions||[])=>{
      const restrictedHere=required.filter(p=>restricted.includes(p)),hasAll=required.length>0&&required.every(p=>effectivePermissions.includes(p));
      effective.textContent=restrictedHere.length?'Accès restreint — vérifier les restrictions individuelles ou de fonction.':hasAll?'Accès complet actif':required.some(p=>effectivePermissions.includes(p))?'Accès partiel actif':'Aucun accès actif';
     };refresh();
     label.append(effective);card.append(label);controls.push([section.id,select,refresh]);
     select.addEventListener('change',()=>{status.textContent='Modifications non enregistrées.';});
    }
    card.append(el('p','Accès complet : opérations courantes de la section, sous réserve des contrôles et validations obligatoires. Personnel, paramètres généraux et tarif commercial : autorisations distinctes.'));
    const save=el('button','Enregistrer les permissions'),status=el('p');status.setAttribute('role','status');save.type='button';save.disabled=typeof getWriteHeaders!=='function';
    save.onclick=async()=>{
     const selected=Object.fromEntries(controls.map(([id,select])=>[id,select.value]));
     const before=controls.map(([,select])=>select.disabled);const deputyBefore=deputy.disabled;
     save.disabled=deputy.disabled=true;controls.forEach(([,select])=>{select.disabled=true;});
     try{
      const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
      const r=await fetch('/api/admin/staff/delegations',{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({id:row.id,role:row.role,staff_revision:row.staff_revision,revision:row.revision,deputy:deputy.checked,sections:selected})});
      const d=await r.json();if(!r.ok||!d.success){status.textContent=d.message||(r.status===403?'Autorisation Direction ou validation de sécurité requise.':r.status===409?'Accès modifiés entre-temps. Actualisez la liste.':r.status===400?'Choix de permissions non accepté par le serveur. Actualisez la liste.':'Modification non confirmée. Actualisez la liste.');return}
      row.revision=d.revision;row.permissions=d.permissions||row.permissions;
      const latest=await fetch('/api/admin/staff/delegations',{credentials:'same-origin',cache:'no-store'});if(latest.ok){const data=await latest.json(),verified=data.rows?.find(x=>x.id===row.id);if(verified){row.permissions=verified.permissions;row.effective_permissions=verified.effective_permissions;row.restricted_permissions=verified.restricted_permissions;row.revision=verified.revision;row.staff_revision=verified.staff_revision;controls.forEach(([,select,refresh])=>refresh(row.permissions,row.effective_permissions,row.restricted_permissions));}}
      status.textContent='Permissions enregistrées ensemble. Actualisez la session du collaborateur.';
     }catch{status.textContent='Modification non confirmée. Actualisez la liste.'}
     finally{save.disabled=false;deputy.disabled=deputyBefore;controls.forEach(([,select],i)=>{select.disabled=before[i];});}
    };
    card.append(save,status);personalList.append(card);
   }
  }catch{personalList.replaceChildren(el('p','Permissions supplémentaires indisponibles.'))}
 }
 personal.ontoggle=()=>{if(personal.open)loadPersonal()};
 const list=el('div');list.className='zp-admin-list';const directory=el('header');directory.className='ux-directory';const filter=el('input');filter.type='search';filter.placeholder='Nom, courriel ou fonction';filter.setAttribute('aria-label','Filtrer les collaborateurs');
 const count=el('output'),byState=el('select');byState.setAttribute('aria-label','État du compte');
 for(const [id,label] of [['all','Tous les comptes'],['on','Actifs'],['off','Désactivés']]){const option=el('option',label);option.value=id;byState.append(option)}
 const tools=el('div');tools.className='v22-staff-actions';tools.append(invitation,pendingPanel);if(isDirector)tools.append(personal);
 directory.append(el('h3','Équipe'),filter,byState,count);section.append(tools,directory,list);
 list.classList.add('v22-people');byState.onchange=()=>filter.oninput();
 filter.oninput=()=>{let shown=0;for(const item of list.children){
  if(item.tagName!=='ARTICLE')continue;
  item.hidden=(byState.value!=='all'&&byState.value!==item.dataset.active)||![...item.querySelectorAll(':scope>h3,:scope>p')].some(x=>x.textContent.toLowerCase().includes(filter.value.trim().toLowerCase()));
  if(!item.hidden)shown++;
 }count.textContent=shown+' / '+data.staff.length};
 if(!data.staff.length)list.append(el('p','Aucun utilisateur.'));
 for(const staff of data.staff){
 const form=el('form'),label=el('p',staff.display_name+' — '+staff.email),role=el('select'),active=el('input'),status=el('p'),save=el('button','Mettre à jour les accès');
 role.setAttribute('aria-label','Fonction de '+staff.display_name);
 for(const [key,name] of Object.entries(roles)){if(key==='director'&&!isDirector&&staff.role!=='director')continue;const option=el('option',name);option.value=key;role.append(option);}
 role.value=staff.role;active.type='checkbox';active.checked=staff.active===1;
 const activeLabel=el('label','Compte actif ');activeLabel.append(active);
 status.setAttribute('role','status');save.type='submit';
 const locked=staff.id===staffId||(!isDirector&&staff.role==='director')||typeof getWriteHeaders!=='function';role.disabled=active.disabled=save.disabled=locked;
 form.append(field('Fonction',role),activeLabel,save,status);const card=el('article');card.className='zp-admin-card';const identity=el('h3',staff.display_name);const state=el('p',(roles[staff.role]||staff.role)+' · '+(staff.active===1?'Compte actif':'Compte désactivé'));card.dataset.active=staff.active===1?'on':'off';card.append(identity,el('p',staff.email),state);const edit=el('details');edit.className='zp-stock-form';edit.append(el('summary',locked?'Consulter les accès':'Modifier les accès'),form);card.append(edit);list.append(card);
 form.addEventListener('submit',async event=>{
 event.preventDefault();if(locked||save.disabled)return;
 if(role.value===staff.role&&Number(active.checked)===staff.active){status.textContent='Aucune modification de la fonction ou du compte.';return;}
 if(!window.confirm('Changer la fonction ou le statut révoque les accès supplémentaires. Confirmer ?'))return;
 save.disabled=role.disabled=active.disabled=true;
 try{
 const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
 const response=await fetch('/api/admin/staff',{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({target_id:staff.id,role:role.value,active:active.checked?1:0})});
 if(!response.ok||(await response.json()).success!==true)throw Error('write');
 staff.role=role.value;staff.active=Number(active.checked);card.dataset.active=staff.active===1?'on':'off';state.textContent=(roles[staff.role]||staff.role)+' · '+(staff.active===1?'Compte actif':'Compte désactivé');status.textContent='Modification enregistrée. Les accès supplémentaires doivent être revérifiés.';state.textContent=(roles[role.value]||role.value)+' · '+(active.checked?'Compte actif':'Compte désactivé');if(personal.open)await loadPersonal();
 }catch{status.textContent='Modification non confirmée. Actualisez avant de réessayer.';}
 finally{save.disabled=role.disabled=active.disabled=false;}
 });
 }
 root.replaceChildren(section);
 }catch{root.replaceChildren(el('p','Liste des utilisateurs indisponible.'));}
}
