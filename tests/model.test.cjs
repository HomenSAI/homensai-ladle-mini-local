'use strict';
// EN: Random command sequences are compared with a separate, deliberately simple model of the specification.
// DE: Zufällige Befehlsfolgen werden mit einem getrennten, bewusst einfachen Modell der Vorgaben verglichen.
// RU: Случайные последовательности команд сверяются с отдельной, намеренно простой моделью требований.
const {test}=require('node:test'),a=require('node:assert/strict');
const D=require('../app/src/main/assets/www/core.js');
const UNITS=['kg','piece','pack','litre'];
function rng(seed){return n=>{seed=(Math.imul(seed^(seed>>>15),seed|1)+0x6D2B79F5)>>>0;let t=seed;t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)%n;};}
const cents=(q,p)=>{const x=BigInt(q)*BigInt(p);return Number(x/1000n)+(x%1000n>=500n?1:0);};
const total=lines=>lines.reduce((s,l)=>s+cents(l.q,l.p),0);
function play(seed,steps){
  const r=rng(seed),pick=x=>x[r(x.length)],counts={ok:0,refused:0,changed:0};
  let s=D.setup(D.emptyState(),{name:'Model',catalog:false});
  const M={events:[],orders:[],customers:0};
  const amount=(u,zero)=>{const min=zero?0:1;return u==='piece'||u==='pack'?(r(6)+min)*1000:r(5000)+min;};
  // expected=null: must succeed. Otherwise the exact refusal, with the stored state untouched.
  const go=(expected,fn,done)=>{const before=JSON.stringify(s);let out,code=null;try{out=fn();}catch(e){a.ok(e instanceof D.DomainError,String(e&&e.stack));code=e.code;}
    a.equal(JSON.stringify(s),before,'input state is never changed');a.equal(code,expected);if(code){counts.refused++;return;}counts.ok++;s=out.state||out;if(JSON.stringify(s)!==before)counts.changed++;done(out);};
  const commands={
    event(){const n=1+r(4),items=Array.from({length:n},(_,i)=>({name:'P'+i,price:r(6000),unit:pick(UNITS)}));
      go(null,()=>D.saveEvent(s,{date:'2099-01-'+String(1+r(28)).padStart(2,'0'),title:'E',items}),o=>{M.events.push({id:o.id,closed:false,items:D.eventById(s,o.id).items.map(i=>({id:i.id,p:i.price,u:i.unit,on:true}))});});},
    editEvent(){const e=pick(M.events);if(!e||!e.items.length)return;const date=D.clone(D.eventById(s,e.id)),n=r(e.items.length),change=r(3),price=r(6000);
      const used=M.orders.some(o=>o.e===e&&[...o.lines,...(o.sale?.lines||[])].some(l=>l.id===e.items[n].id));
      if(change===0)date.items[n].price=price;else if(change===1)date.items[n].active=!e.items[n].on;else date.items.splice(n,1);
      go(e.closed?'closed':change===2&&used?'usedItem':null,()=>D.saveEvent(s,date),()=>{if(change===0)e.items[n].p=price;else if(change===1)e.items[n].on=!e.items[n].on;else e.items.splice(n,1);});},
    order(){const e=pick(M.events);if(!e||!e.items.length)return;const items=e.items.filter(()=>r(2));if(!items.length)items.push(e.items[0]);const lines=items.map(i=>({id:i.id,q:amount(i.u),p:i.p}));const last='C'+M.customers;
      go(e.closed?'closed':items.some(i=>!i.on)?'inactiveItem':null,()=>D.saveOrder(s,{eventId:e.id,customer:{lastName:last},lines:lines.map(l=>({itemId:l.id,grams:l.q}))}),o=>{M.customers++;M.orders.push({id:o.id,e,lines,cancelled:false,sale:null,paid:0});});},
    editOrder(){const o=pick(M.orders);if(!o)return;const lines=o.lines.map(l=>({...l,q:amount(o.e.items.find(i=>i.id===l.id).u)}));
      go(o.e.closed?'closed':o.sale||o.cancelled?'lockedOrder':null,()=>D.saveOrder(s,{id:o.id,eventId:o.e.id,lines:lines.map(l=>({itemId:l.id,grams:l.q}))}),()=>{o.lines=lines;});},
    sale(){const o=pick(M.orders);if(!o)return;const unit=id=>o.e.items.find(i=>i.id===id).u,known=[...o.lines,...(o.sale?.lines||[]).filter(l=>!o.lines.some(x=>x.id===l.id))],lines=known.map(l=>({id:l.id,q:amount(unit(l.id),true),p:r(3)?l.p:r(6000)}));
      const extra=r(3)===0?o.e.items.find(i=>!known.some(l=>l.id===i.id)):null;if(extra)lines.push({id:extra.id,q:amount(extra.u,true),p:extra.p});const complete=!!r(2);
      go(o.e.closed?'closed':o.cancelled?'cancelled':extra&&!extra.on?'inactiveItem':o.paid>total(lines)?'overpayment':null,()=>D.saveSale(s,o.id,lines.map(l=>({itemId:l.id,grams:l.q,price:l.p})),complete),()=>{o.sale={lines,complete};});},
    pay(){const o=pick(M.orders);if(!o)return;const due=o.sale?total(o.sale.lines):0,v=r(4)?r(due+1):due+1+r(50);
      go(!o.sale||o.cancelled?'payment':v>due?'overpayment':null,()=>D.savePayment(s,o.id,v,pick(['cash','card','other'])),()=>{o.paid=v;});},
    cancel(){const o=pick(M.orders);if(!o)return;const on=!o.cancelled;go(o.e.closed?'closed':o.sale?'hasSale':null,()=>D.cancelOrder(s,o.id,on),()=>{o.cancelled=on;});},
    clear(){const o=pick(M.orders);if(!o)return;go(o.e.closed?'closed':o.paid?'paymentFirst':null,()=>D.clearSale(s,o.id),()=>{o.sale=null;});},
    close(){const e=pick(M.events);if(!e)return;const on=!e.closed,open=M.orders.some(o=>o.e===e&&!o.cancelled&&!(o.sale&&o.sale.complete));go(on&&open?'pendingClose':null,()=>D.setClosed(s,e.id,on),()=>{e.closed=on;});},
    copy(){const e=pick(M.events);if(!e||M.events.length>8)return;go(null,()=>D.copyEvent(s,e.id,'2099-02-01'),o=>{M.events.push({id:o.id,closed:false,items:D.eventById(s,o.id).items.map((i,n)=>({id:i.id,p:e.items[n].p,u:e.items[n].u,on:e.items[n].on}))});});},
    remove(){const e=pick(M.events);if(!e)return;go(M.orders.some(o=>o.e===e)?'usedEvent':null,()=>D.deleteEvent(s,e.id),()=>{M.events.splice(M.events.indexOf(e),1);});}
  };
  const weighted=['event','editEvent','editEvent','order','order','order','editOrder','sale','sale','sale','sale','pay','pay','pay','cancel','clear','close','close','copy','remove'];
  for(let n=0;n<steps;n++){
    commands[n<2?'event':pick(weighted)]();
    for(const e of M.events){
      const live=M.orders.filter(o=>o.e===e&&!o.cancelled),x=D.summary(s,e.id),sum=f=>live.reduce((v,o)=>v+f(o),0);
      a.deepEqual([x.customers,x.pending,x.fulfilled,x.plannedTotal,x.soldTotal,x.paidTotal,x.balanceTotal],[live.length,live.filter(o=>!o.sale||!o.sale.complete).length,live.filter(o=>o.sale&&o.sale.complete).length,sum(o=>total(o.lines)),sum(o=>o.sale?total(o.sale.lines):0),sum(o=>o.paid),sum(o=>(o.sale?total(o.sale.lines):0)-o.paid)]);
      const items=D.itemSummary(s,e.id);a.equal(items.length,e.items.length);
      e.items.forEach((i,k)=>{const q=(l)=>l?.find(x=>x.id===i.id)?.q||0;a.deepEqual([items[k].grams,items[k].soldGrams,items[k].remainingGrams],[sum(o=>q(o.lines)),sum(o=>q(o.sale?.lines)),sum(o=>o.sale&&o.sale.complete?0:Math.max(0,q(o.lines)-q(o.sale?.lines)))]);});
    }
  }
  a.equal(s.audit.length,counts.changed+1,'every real change is in the journal exactly once');D.assertState(D.clone(s));return counts;
}
test('150 random workflows agree with an independent model after every step',()=>{let ok=0,refused=0;for(let seed=1;seed<=150;seed++){let c;try{c=play(seed*7919,60);}catch(e){e.message='seed '+seed+': '+e.message;throw e;}ok+=c.ok;refused+=c.refused;}a.ok(ok>3000&&refused>1000,ok+' accepted, '+refused+' refused');});
module.exports={play};
