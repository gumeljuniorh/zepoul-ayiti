import {readFileSync} from 'node:fs';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
function components(file){
 const html=read(file);
 return ['header','footer'].map(tag=>{
  const block=html.match(new RegExp('<'+tag+' class="site-'+tag+'">[\\s\\S]*?</'+tag+'>'))?.[0];
  if(!block)throw Error('Composant absent : '+file+' '+tag);
  // Only the homepage promotes the social directory in the footer.
  return block.replace(/<div style="margin-top: 8px;"><a class="footer-contact-link" href="\/social\/">Nos réseaux sociaux<\/a><\/div>/,'').replace(/\s+class="is-active"/g,'').replace(/\s+aria-current="page"/g,'').replace(/\s+/g,' ');
 });
}
export function sync(){
 const template=components('index.html');
 return ['about','services','expertise','vision','communications','social'].map(name=>name+'.html')
 .filter(file=>components(file).some((block,i)=>block!==template[i]));
}
