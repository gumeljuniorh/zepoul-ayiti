import {mountERP} from './erp-admin.mjs';
// Writes remain disabled until the server-side CSRF contract is implemented.
const root=document.getElementById('erp');
mountERP(root).catch(()=>{root.textContent='Service indisponible. Veuillez réessayer.';});
