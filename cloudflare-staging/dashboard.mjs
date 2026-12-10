const labels = {
 revenue_centimes:"Chiffre d’affaires", received_centimes:"Encaissements",
 expense_centimes:"Charges enregistrées", eggs_available:"Stock (œufs)",
 outstanding_centimes:"Créances clients", eggs:"Dernière production (œufs)",
 laying_rate:"Taux de ponte", feed_grams:"Aliments (kg)", profit_centimes:"Résultat net"
};
const currency = new Intl.NumberFormat("fr-HT",{style:"currency",currency:"HTG"});
const number = new Intl.NumberFormat("fr-HT",{maximumFractionDigits:2});
export async function renderDashboard(container, endpoint="/api/admin/dashboard") {
 container.replaceChildren();
 const heading=document.createElement("h2");
 heading.textContent="Tableau de bord administratif";
 container.append(heading);
 const status=document.createElement("p");
 status.setAttribute("role","status");
 status.textContent="Chargement…";
 container.append(status);
 try {
  const url=new URL(endpoint,location.origin);
  if(url.origin!==location.origin) throw Error("invalid origin");
  const response=await fetch(url,{credentials:"same-origin",cache:"no-store"});
  if(!response.ok) throw Error("unavailable");
  const data=await response.json();
  if(data.success!==true || data.currency!=="HTG" || !data.metrics) throw Error("invalid response");
  status.textContent="Cumul historique ; production du dernier jour enregistré.";
  const list=document.createElement("dl");
  for(const [key,label] of Object.entries(labels)){
   const dt=document.createElement("dt"),dd=document.createElement("dd");
   dt.textContent=label;
   const value=key==="profit_centimes"?data.profit_centimes:data.metrics[key];
   dd.textContent=typeof value!=="number" || !Number.isFinite(value)?"Non disponible":key.endsWith("_centimes")?currency.format(value/100):key==="laying_rate"?number.format(value)+" %":key==="feed_grams"?number.format(value/1000):number.format(value);
   list.append(dt,dd);
  }
  container.append(list);
 } catch {
  status.textContent="Données indisponibles ou accès non autorisé.";
 }
}
