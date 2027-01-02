const el=(tag,text='')=>{const node=document.createElement(tag);node.textContent=text;return node};
const api='/api/staging/keys/';
export async function keyRequest(action,body){
 const response=await fetch(api+action,{credentials:'same-origin',cache:'no-store',
  ...(body?{method:'POST',headers:{'content-type':'application/json','x-erp-write':'1'},body:JSON.stringify(body)}:{})});
 const result=await response.json().catch(()=>({}));
 if(!response.ok||!result.success)throw new Error(result.message||'Session expirée. Reconnectez-vous avec Cloudflare Access.');
 return result;
}
function button(text,handler,status){
 const b=el('button',text);b.type='button';
 b.onclick=async()=>{
  b.disabled=true;status.textContent='Vérification en cours…';
  try{await handler()}
  catch(error){
   status.textContent=error.name==='NotAllowedError'?'Action annulée ou clé introuvable. Vérifiez le déverrouillage de votre appareil ou choisissez une autre clé.':
    error.name==='InvalidStateError'?'Clé déjà enregistrée. Utilisez-la pour vous connecter ou choisissez un autre appareil.':
    error.name==='Error'?error.message:'Impossible de vérifier cet appareil. Utilisez un navigateur à jour et activez son verrouillage.';
  }finally{b.disabled=false}
 };
 return b;
}
async function ceremony(purpose){
 const {options}=await keyRequest('options',{purpose});
 const register=purpose==='register';
 const publicKey=register?PublicKeyCredential.parseCreationOptionsFromJSON(options):PublicKeyCredential.parseRequestOptionsFromJSON(options);
 const credential=register?await navigator.credentials.create({publicKey}):await navigator.credentials.get({publicKey});
 return keyRequest('finish',{purpose,challenge:options.challenge,response:credential.toJSON()});
}
export function mountKeys(section,state,start){
 section.className='key-panel';
 const status=el('p');status.setAttribute('role','status');
 const support=globalThis.PublicKeyCredential;
 const register=el('div'),reference=el('div');
 if(!support?.parseCreationOptionsFromJSON||!support.parseRequestOptionsFromJSON||!support.prototype.toJSON){
  section.append(el('p','Pour utiliser une clé d’accès, ouvrez cette page dans une version récente de Chrome, Edge ou Safari sur un appareil protégé par un code ou la biométrie.'));
 }else{
  const login=button('Utiliser ma clé d’accès',async()=>{await ceremony('login');await start()},status);
  const enroll=button(state.hasKey?'Demander le remplacement de ma clé':'Créer ma clé d’accès',async()=>{
   const {ref}=await ceremony('register');
   const code=el('code',ref);
   reference.replaceChildren(el('h2','Validation requise sous 30 minutes'),code,
    el('p',state.director?
     'Faites valider cette référence exacte par le responsable Cloudflare dans D1, base zepoul-erp-staging. La clé ne donne aucun accès avant approbation.':
     'Montrez cette référence directement à la direction et confirmez votre adresse professionnelle. La direction doit valider votre appareil dans « Sécurité des accès ».'),
    el('p','Après validation, utilisez votre clé sur cet appareil. Ne créez pas de deuxième demande.'));
   status.textContent='Demande enregistrée.';register.hidden=true;
   reference.append(login);
  },status);
  if(state.hasKey)section.append(login);

  register.append(el('h2',state.hasKey?'Appareil perdu ou remplacé':'Enregistrer un appareil'),
   el('p','Utilisez un appareil personnel avec verrouillage par code, empreinte ou reconnaissance faciale, ou une clé de sécurité avec code PIN.'),
   el('p',state.director?'La première activation et la récupération exigent une validation indépendante dans la console Cloudflare de préproduction.':'La direction vérifie votre identité avant activation.'),
   enroll);
  section.append(register,reference,status);
  if(!state.hasKey)reference.append(el('p','Vous avez déjà obtenu la validation de votre demande ?'),login);
 }
 section.append(el('p','En cas de perte, faites révoquer immédiatement la clé et la session Cloudflare. Après validation du remplacement, l’ancienne clé et ses sessions seront invalidées.'));
 const details=el('details');details.append(el('summary','Diagnostic de connexion'),el('p',
  state.amr==='missing'?'Access a signé votre identité sans fournir le champ amr.':state.amr==='invalid'?'Le format du champ amr est incompatible.':state.amr==='verified'?'Access a confirmé la double authentification.':'Le champ amr ne confirme pas la double authentification.'));
 const logout=el('a','Changer de compte ou se reconnecter avec Cloudflare');logout.href='/cdn-cgi/access/logout';
 section.append(details,logout);
}
export function securityPanel(root,state){
 const panel=el('details');panel.className='key-panel';
 panel.append(el('summary','Sécurité des accès'));
 const info=el('p','Authentification : '+({passkey:'clé d’accès',director_totp:'application d’authentification',access_amr:'Cloudflare Access'}[state.mfaMethod]||'vérifiée'));
 const status=el('p');status.setAttribute('role','status');panel.append(info,status);
 if(state.director){
  const listing=el('div');
  async function refresh(){
   const {rows}=await keyRequest('list');
   status.textContent=rows.length?'Comparez la référence complète en présence du collaborateur. Confirmez séparément son adresse professionnelle avant toute approbation.':'Aucune clé de collaborateur à afficher.';
   listing.replaceChildren();
   for(const row of rows){
    const card=el('article'),pending=row.state==='pending';
    const confirm=el('input');confirm.type='checkbox';
    const label=el('label',pending?'Identité, adresse et référence vérifiées. Remplacer toute clé antérieure.':'Révoquer la clé et toutes ses sessions ERP.');
    label.prepend(confirm);
    card.append(el('h3',row.email),el('p',pending?'Demande en attente':'Clé active'),el('code',row.ref),label,
     button(pending?'Approuver la clé':'Révoquer la clé',async()=>{
      if(!confirm.checked)throw new Error('Confirmez la vérification avant de continuer.');
      await keyRequest(pending?'approve':'revoke',{email:row.email,ref:row.ref,confirmed:true});await refresh();
     },status));
    listing.append(card);
   }
  }
  panel.append(button('Consulter les clés des collaborateurs',refresh,status),listing);
 }
 root.append(panel);
 if(state.securityMonitor===true)mountMonitoring(root);
}

function mountMonitoring(root){
 const panel=el('details'),body=el('div'),status=el('p');
 panel.className='erp-report-detail';
 status.setAttribute('role','status');
 const when=t=>t?new Date(t*1000).toLocaleString('fr-FR',{timeZone:'America/Port-au-Prince'}):'Non documenté';
 const severity={high:'Élevée',critical:'Critique',medium:'Moyenne',low:'Faible'};
 const labels={backup_failed:'Échec de sauvegarde',backup_stale:'Sauvegarde à vérifier',integrity_failure:'Écart comptable',auth_anomaly:'Refus répétés',traffic_throttled:'Trafic limité',service_degraded:'Erreurs serveur',mfa_denied:'Refus d’authentification',admin_activity:'Activité privilégiée',invalid_requests:'Requêtes à examiner',access_denied:'Accès refusé'};
 async function refresh(){
  body.replaceChildren();
  const res=await fetch('/api/admin/security',{cache:'no-store',credentials:'same-origin',redirect:'error'});
  if(!res.ok)throw Error();
  const {success,rows,incidents,evidence}=await res.json();
  if(!success||!panel.isConnected)return;
  status.textContent='Service ERP joignable · '+incidents.length+' signalements sur les relevés disponibles';
  body.append(el('p','Dernier audit · '+when(evidence.audit)),el('p','Sauvegarde vérifiée · '+when(evidence.backup)),el('p','Dernière restauration vérifiée · '+when(evidence.restore)));
  const sum=k=>rows.reduce((n,r)=>n+r[k],0);
  if(rows.length)body.append(el('p','Relevés partiels par tranches de cinq minutes, du '+when(rows.at(-1).bucket)+' au '+when(rows[0].bucket)),
   el('p','Refus · '+sum('denied')+'   Limitations · '+sum('limited')+'   Erreurs serveur · '+sum('errors')+'   Écritures privilégiées tentées · '+sum('privileged')));
  else body.append(el('p','Aucune mesure disponible.'));
  const list=el('ol');
  for(const i of incidents)list.append(el('li',when(i.at)+' · '+severity[i.severity]+' · '+labels[i.code]));
  body.append(list);
 }
 const reload=button('Actualiser',refresh,status);
 panel.append(el('summary','Sécurité et surveillance'),reload,status,body);
 panel.ontoggle=()=>{if(panel.open)reload.click();else body.replaceChildren()};
 root.append(panel);
}
