'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const D=require('../app/src/main/assets/www/core.js'),S=require('../app/src/main/assets/www/storage.js');
const err=(fn,code)=>a.throws(fn,e=>e instanceof D.DomainError&&e.code===code);
const setup=()=>D.setup(D.emptyState(),{name:'Logic Test',language:'de'});
function dated(){let s=setup();const p=s.catalog.find(p=>p.active);s=D.saveCatalogProduct(s,{...p,defaultPrice:1000}).state;const r=D.saveEvent(s,{date:'2026-10-23',title:'X',items:[D.catalogEventItem(s,p.id,'de'),{name:'Eier',price:400,unit:'pack'}]});return {...r,product:p};}
const mem=()=>{const data={};return {getItem:k=>data[k]??null,setItem:(k,v)=>{data[k]=v;},removeItem:k=>{delete data[k];}};};

test('renaming a catalog item inside a date is visible in every language',()=>{const x=dated(),date=D.clone(D.eventById(x.state,x.id));date.items[0].name='Eigener Name';const s=D.saveEvent(x.state,date).state,item=D.eventById(s,x.id).items[0];for(const l of D.LANGS)a.equal(D.catalogName(item,l),'Eigener Name');});
test('saving a date without renaming keeps the translated names',()=>{const x=dated(),before=D.eventById(x.state,x.id).items[0].names;const s=D.saveEvent(x.state,D.clone(D.eventById(x.state,x.id))).state;a.deepEqual(D.eventById(s,x.id).items[0].names,before);});
test('a date item created in another UI language keeps its translations',()=>{const x=dated(),r=D.saveEvent(x.state,{date:'2026-10-24',title:'Y',items:[D.catalogEventItem(x.state,x.product.id,'ru')]});a.ok(D.eventById(r.state,r.id).items[0].names);});
test('a disabled item cannot become a new extra sale, but recorded extras stay editable',()=>{
  const x=dated(),[beef,eggs]=D.eventById(x.state,x.id).items,o=D.saveOrder(x.state,{eventId:x.id,customer:{lastName:'Test'},lines:[{itemId:beef.id,grams:1000}]});
  const lines=[{itemId:beef.id,grams:1000,price:1000},{itemId:eggs.id,grams:1000,price:400}];
  const off=s=>{const date=D.clone(D.eventById(s,x.id));for(const i of date.items)i.active=false;return D.saveEvent(s,date).state;};
  err(()=>D.saveSale(off(o.state),o.id,lines),'inactiveItem');
  a.equal(D.summary(D.saveSale(off(o.state),o.id,lines.slice(0,1)),x.id).soldTotal,1000);
  a.equal(D.summary(D.saveSale(off(D.saveSale(o.state,o.id,lines,false)),o.id,lines),x.id).soldTotal,1400);
});
test('malformed nested records are refused with a domain error, not a TypeError',()=>{
  const x=dated();let s=D.clone(x.state);s.events[0].items[0]=null;err(()=>D.assertState(s),'item');
  s=D.clone(x.state);s.catalog[0]=null;err(()=>D.assertState(s),'catalog');
});
test('an empty or non-text unit is refused like in the native validator',()=>{for(const unit of ['',null,0,false]){const s=setup();s.catalog[0].unit=unit;err(()=>D.assertState(s),'unit');}});
test('sample date is upcoming, never already past',()=>{const s=D.demo(setup());a.ok(s.events[0].date>D.localDate());});
test('unfinished wizard input survives a restart',()=>{const storage=mem(),wizard={name:'',owner:'A',street:'',zip:'',city:'',phone:'',email:'anna@',hours:'',currency:'EUR',language:'ru',skin:'dark',demo:false,catalog:true};const draft={version:1,revision:0,wizard,step:2,ui:null};new S.DraftStore(storage).save(draft);a.deepEqual(new S.DraftStore(storage).load(),draft);});
test('a structurally broken wizard draft is still refused',()=>{for(const patch of [{name:5},{hours:'x'.repeat(501)},{language:'xx'},{skin:'pink'},{demo:'yes'}]){const storage=mem();storage.setItem(S.DRAFT_KEY,JSON.stringify({version:1,revision:0,step:1,ui:null,wizard:{name:'A',owner:'',street:'',zip:'',city:'',phone:'',email:'',hours:'',currency:'EUR',language:'de',skin:'light',demo:false,catalog:true,...patch}}));err(()=>new S.DraftStore(storage).load(),'data');}});
test('every action recorded in the journal has a translated label',()=>{const text=fs.readFileSync(path.join(__dirname,'../app/src/main/assets/www/i18n.js'),'utf8'),I=JSON.parse(text.slice(text.indexOf('{')).replace(/;\s*$/,''));const core=fs.readFileSync(path.join(__dirname,'../app/src/main/assets/www/core.js'),'utf8');const names=JSON.parse(core.match(/for\(const key of (\[[^\]]+\])\)api\[key\]=audited/)[1].replace(/'/g,'"'));a.ok(names.length>10);for(const l of D.LANGS)for(const n of names)a.ok(I[l]['audit.'+n],l+' '+n);});
