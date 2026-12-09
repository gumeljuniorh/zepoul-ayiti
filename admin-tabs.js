(()=>{"use strict";
const tabs=Array.from(document.querySelectorAll("[data-admin-tab]"));
if(!tabs.length)return;
const byId=new Map(tabs.map(t=>[t.dataset.adminTab,t]));
function select(id,updateHash=false,focus=false){
 const tab=byId.get(id)||tabs[0];id=tab.dataset.adminTab;
 for(const t of tabs){
  const active=t===tab;
  t.setAttribute("aria-selected",String(active));t.tabIndex=active?0:-1;
  const panel=document.getElementById(t.getAttribute("aria-controls"));if(panel)panel.hidden=!active;
 }
 if(updateHash){const hash="#"+(id==="devis"?"verification":id);if(location.hash!==hash)history.replaceState(null,"",hash);}
 if(focus)tab.focus();
}
function initial(){const id=location.hash.slice(1);select(id==="verification"?"devis":byId.has(id)?id:"demandes");}
for(const [i,tab] of tabs.entries()){
 tab.addEventListener("click",()=>select(tab.dataset.adminTab,true));
 tab.addEventListener("keydown",e=>{
  let n;
  if(e.key==="ArrowRight")n=(i+1)%tabs.length;else if(e.key==="ArrowLeft")n=(i+tabs.length-1)%tabs.length;else if(e.key==="Home")n=0;else if(e.key==="End")n=tabs.length-1;else return;
  e.preventDefault();select(tabs[n].dataset.adminTab,true,true);
 });
}
window.addEventListener("hashchange",initial);initial();
})();