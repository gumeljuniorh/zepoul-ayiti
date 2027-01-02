import test from 'node:test';
import assert from 'node:assert/strict';
import {localEvent,selectReport,businessStatus} from '../cloudflare-staging/statements.mjs';
import {explainReport} from '../cloudflare-staging/dashboard.mjs';
test('Haiti civil time honors date rollover, daylight time and unknown time',()=>{
 assert.equal(localEvent('2027-01-02 03:33:36'),'01/01/2027 à 22:33:36');
 assert.equal(localEvent('2026-07-10T04:30:00Z'),'10/07/2026 à 00:30:00');
 assert.equal(localEvent('2026-07-09'),'09/07/2026');
 assert.notEqual(businessStatus('paid'),businessStatus('posted'));
});
test('missing cost is not a zero balance and a stock report excludes funding data',()=>{
 const section=(label,...rows)=>({headers:[label,'Valeur'],rows});
 const report=explainReport({status:'Résultat net non calculable',sections:[
  section('Contrôles à la date',['Mouvements non valorisés','6']),
  section('Stocks actuels',['Stock physique','4 062'],['Quantité valorisée','0'],['Valeur comptabilisée des œufs','0,00']),
  section('Investissements',['Apports confidentiels','10 000,00']),
  section('Performance',['Résultat brut','Non disponible'],['Dépenses','0,00'])]});
 const restricted=JSON.stringify(selectReport(report,'stock'));
 assert.match(restricted,/Non valorisé/);assert.doesNotMatch(restricted,/Apports/);
 assert.deepEqual(report.sections[3].rows.map(r=>r[1]),['Coûts à rapprocher','0,00']);
});
