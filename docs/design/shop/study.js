const svg = paths => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">${paths}</svg>`;
const icons = {
  Crafting:'<path d="m13 4 7 7-3 3-2-2-7 7a2 2 0 0 1-3-3l7-7-2-2 3-3Z"/><path d="m12 9 3 3"/>',
  Pokemart:'<path d="M3 10 5 4h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Zm1 2v8h16v-8M9 20v-5h6v5"/>',
  Play:'<path d="m5 3 14 14-2 2L3 5V3h2Zm14 0L5 17m-2-3 7 7m4-18 7 7"/>',
  Pokémon:'<circle cx="12" cy="12" r="8"/><path d="M4 12h5m6 0h5"/><circle cx="12" cy="12" r="3"/>',
  Catch:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/><circle cx="12" cy="12" r="5"/>',
  Rewards:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
  More:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
};
const $ = selector => document.querySelector(selector);
const scenario = new URLSearchParams(location.search).get("case") || "supplies";
const {items, balls, level, boosted, capacities} = await fetch("catalog.json"+location.search).then(r=>r.json());
const key = "shop-" + parent.history.state.run;
const picker = parent.document.querySelector("#result");
const nextDay = parent.document.querySelector("#next");
const supplies = [0,8,9,10];
const locations = [13,1,2,3,4,5,6,7,11,12,14];
const start = ({locations:1, full:13, shrine:14, max:13, low:8})[scenario] ?? 0;
const day = () => Math.floor(Date.now()/86400000);
const state = JSON.parse(sessionStorage.getItem(key)) || {
  id:start, page:scenario==="full"?"Catch":scenario==="more"?"More":"Pokemart",
  detail:["shrine","max","low"].includes(scenario),
  balance:({shrine:282430, low:620, full:12480})[scenario] ?? 42650,
  tiers:boosted ? Object.fromEntries(locations.map(i=>[i,items[i].price.length])) : {1:1,3:2,4:3,11:1},
  used:{8:3,9:10}, day:day(), qty:1, bag:{8:12,9:7,10:3,0:24},
  count:scenario==="full"?capacities[0]:183
};
const tier = id => state.tiers[id] || 0;
const capacity = n => capacities[n];
const fmt = n => n.toLocaleString("en-US");
const money = n => "₽"+fmt(n);
const isSupply = id => !!items[id].limit;
const cost = id => items[id].price[tier(id)];
const left = id => isSupply(id) ? items[id].limit-(state.used[id]||0) : Number(cost(id)!=null);
const maximum = id => Math.min(left(id), Math.floor(state.balance/(cost(id)||1)));
const badge = id => isSupply(id) ? left(id)+" / "+items[id].limit :
  items[id].price.length===1 ? tier(id)?"Owned":"Not owned" :
  tier(id) ? "Lv. "+tier(id) + (cost(id)?"":" · Max") : id===1 ? "Base" : "Not owned";
const stat = ["HP","Attack","Defense","Sp. Atk","Sp. Def","Speed"];
const benefit = ["","EXP","HP","Attack","Defense","Sp. Atk","Sp. Def","Speed","","","","−1 all EVs","−10 all EVs","Storage","Celebi"];
const img = file => '<img alt="" src="/images/items/'+file+'">';
const art = id => id===0 ? '<span class="mix">'+balls.slice(0,3).reverse().map(b=>img(b.icon)).join("")+'</span>' :
  id===14 ? '<img src="/images/quests/celebi.png" alt="">' : items[id].icon ? img(items[id].icon) : items[id].emoji;
const button = (id,text,primary=false,disabled=false) => '<button id="'+id+'" class="ui-button'+(primary?" ui-button--primary":"")+'" '+(disabled?"disabled":"")+'>'+text+'</button>';
const line = (label,value) => '<div class="line"><span>'+label+'</span><strong>'+value+'</strong></div>';
const phone = matchMedia("(max-width:760px)");
let confirmed = false;
const save = () => sessionStorage.setItem(key, JSON.stringify(state));
const room = () => fmt(state.count)+" / "+fmt(capacity(tier(13)))+" Pokémon";
function shelf(id) {
  return `<button data-item="${id}" ${id===state.id?'aria-current="true"':""} ${state.pending?'disabled':''}>
    <span class="sprite" aria-hidden="true">${art(id)}</span>
    <span>${items[id].name}<small>${badge(id)}${isSupply(id)?"":" · "+benefit[id]}</small></span>
    <span class="price">${cost(id)?money(cost(id)):"✓"}</span></button>`;
}
function yieldText(id,n) {
  if (id===13) return fmt(capacity(n))+" Pokémon";
  const gain = items[id].levels[n];
  if (!gain) return "Not owned";
  const index = gain.evs.findIndex(v=>v!==0);
  const ev = index<0 ? "" : id>=11 ? " · −"+Math.abs(gain.evs[0])+" to all EVs" : " · +"+gain.evs[index]+" "+stat[index]+" EVs";
  return "+"+fmt(gain.exp)+" EXP"+ev;
}
function effects(id){
  const n=tier(id);
  if (isSupply(id)) return `<p>${id===0?"Each ball can be a Poké Ball, Great Ball, Ultra Ball or Master Ball.":"Use shards to upgrade equipment."}</p>
    ${id===0?"":line("Owned",state.bag[id])}${line("Daily limit",badge(id))}`;
  if (id===14) return `<p>${boosted?"You claimed Celebi. Training gives twice as much EXP.":"With the shrine, you can claim Celebi on Discord at trainer level 75. Celebi doubles training EXP."}</p>${line("Trainer level",level)}`;
  const current=n || id===13 || id===1;
  const label = t => items[id].price.length===1 ? (t?"Owned":"Not owned") : t?"Lv. "+t:"Base";
  const description = id===13 ? "Collection capacity" : id===1 ? "Gives the most EXP when training." :
    id===11 || id===12 ? "Reduces all EVs when training." : `Gives ${benefit[id]} EVs when training.`;
  return `<p>${description}</p>
    ${current?line(label(n),yieldText(id,n)):""}
    ${cost(id)?line(n||items[id].price.length>1?label(n+1):"After purchase",yieldText(id,n+1)):""}
`;
}
function order() {
  const {id, qty, pending}=state;
  const limit=maximum(id), valid=Number.isInteger(qty)&&qty>=1&&qty<=limit;
  const total=cost(id)*qty;
  const action = isSupply(id)?"Buy":tier(id)||id===1?"Upgrade":"Unlock";
  if (pending) return pending.wait ? '<p role="status">Buying…</p>':
    `<p role="alert">We couldn’t confirm your purchase of ${pending.qty} × ${items[id].name} for ${money(pending.total)}. Check the result before buying again.</p>${button("check","Check result",true)}`;
  if (!cost(id)) return `<p>${items[id].price.length===1?"Already owned":"Max level reached"}</p>`;
  if (!left(id)) return '<p>Daily limit reached. <span class="timer"></span></p>';
  if (!limit) return `<p>You need ${money(cost(id)-state.balance)} more.</p>${button("buy",action+" · "+money(cost(id)),true,true)}`;
  return `${isSupply(id)?`<div class="stepper ui-controls"><label for="quantity">Quantity</label>
    <button id="minus" aria-label="Decrease quantity" ${qty<=1?"disabled":""}>−</button>
    <input id="quantity" inputmode="numeric" value="${qty??""}" maxlength="3">
    <button id="plus" aria-label="Increase quantity" ${qty>=limit?"disabled":""}>+</button>${button("max","Max")}</div>`:""}
    ${valid?line("Balance",money(state.balance)+" → "+money(state.balance-total)):`<p role="alert">Choose a whole number from 1 to ${limit}.</p>`}
    ${button("buy",action+(valid?" · "+money(total):""),true,!valid)}`;
}
function panel(id) {
  return `<article class="ui-panel detail">
    <header class="hero tone-${id}"><span class="sprite" aria-hidden="true">${art(id)}</span>
    <div><h2>${items[id].name}</h2>${isSupply(id)?money(cost(id))+" each":badge(id)}</div>
    ${confirmed?'<span class="confirmed" role="status" aria-label="Purchase successful">✓</span>':""}</header>
    <section class="benefit">${effects(id)}</section>
    ${state.message?`<p role="alert" class="message">${state.message}</p>`:""}
    <section class="order">${order()}</section>
    ${scenario==="full" && id===13 && !state.pending?button("return","Back to Catch"):""}
  </article>`;
}
function shop() {
  const supply=isSupply(state.id);
  const mobile=phone.matches && state.detail;
  if (mobile) return `<button id="back" class="page-back" ${state.pending?"disabled":""}>← All ${supply?"supplies":"locations"}</button>${panel(state.id)}`;
  return `<h1>Pokemart</h1><nav class="tabs" aria-label="Pokemart">
    ${["Supplies","Locations"].map((name,i)=>`<button class="ui-button" data-tab="${name.toLowerCase()}" ${supply===!i?'aria-current="page"':''} ${state.pending?"disabled":""}>${name}</button>`).join("")}
    ${supply?'<span class="timer"></span>':""}</nav>
    <div class="workspace"><div class="ui-panel shelf">${(supply?supplies:locations).map(shelf).join("")}</div>
    ${phone.matches?"":panel(state.id)}</div>`;
}
function destination() {
  if (state.page==="More") return `<h1>More</h1><section class="entry ui-panel">
    ${button("craft",svg(icons.Crafting)+'<span>Crafting</span><span aria-hidden="true">→</span>',false,true)}
    ${button("shop",svg(icons.Pokemart)+'<span>Pokemart</span><span aria-hidden="true">→</span>')}</section>`;
  const spaces=capacity(tier(13))-state.count;
  return `<h1>Catch</h1><section class="entry ui-panel"><h2>${spaces?"Ready to catch!":"Your collection is full."}</h2>
    <p>${room()}</p>${spaces?fmt(spaces)+" open spots":button("lab","Expand at the Computer Lab",true)}</section>`;
}
function render(focus) {
  save();
  const scroll=$(".shelf")?.scrollTop || 0;
  $(".trainer-money").innerHTML='<span class="trainer-money-label">Money</span>'+money(state.balance);
  document.querySelectorAll(".trainer-level").forEach(el=>el.textContent="Lv. "+level);
  $(".system-bar").innerHTML=["Play","Pokémon","Catch","Rewards","More"].map(name=>
    `<a ${name===(state.page==="Catch"?"Catch":"More")?'aria-current="page"':""} ${!state.pending&&["Catch","More"].includes(name)?'href="#'+name+'" data-nav="'+name+'"':'aria-disabled="true"'}>${svg(icons[name])}${name}<span class="nav-arrow">›</span></a>`).join("");
  $(".site-content").innerHTML='<div class="page-shell shop">'+(state.page==="Pokemart"?shop():destination())+'</div>';
  nextDay.disabled=!!state.pending;
  if ($(".shelf")) $(".shelf").scrollTop=scroll;
  if (focus && $(focus)) $(focus).focus({preventScroll:true});
  const selected=$(".shelf [aria-current]");
  if (selected && !phone.matches) {
    const shelf=$(".shelf");
    const y=selected.getBoundingClientRect().top-shelf.getBoundingClientRect().top;
    if(y<0 || y+selected.offsetHeight>shelf.clientHeight) shelf.scrollTop+=y-80;
  }
  tick();
}
function tick(){
  if (!state.pending && state.day!==day()) {
    state.day=day();
    state.used={};
    render();
    return;
  }
  const minutes=Math.ceil((86400000-Date.now()%86400000)/60000);
  document.querySelectorAll(".timer").forEach(el=>el.textContent="Resets in "+(minutes>=60?Math.floor(minutes/60)+"h ":"")+minutes%60+"m");
}
function select(id,detail=true) {
  const returning=state.detail && !detail && id===state.id;
  confirmed=false;
  Object.assign(state,{id,detail,qty:1,message:"",page:"Pokemart"});
  render(phone.matches&&detail?"#back":'[data-item="'+id+'"]');
  if (phone.matches) {
    scrollTo(0,0);
    if (returning) $(".shelf [aria-current]").scrollIntoView({block:"nearest"});
  }
}
function apply(qty,total){
  const {id}=state;
  state.balance-=total;
  if (!isSupply(id)) {
    state.tiers[id]=tier(id)+1;
    return [];
  }
  state.used[id]=(state.used[id]||0)+qty;
  state.bag[id]+=qty;
  if (id!==0) return [{...items[id],qty}];
  const names=["Poké Ball","Great Ball","Ultra Ball","Master Ball"];
  const rewards=balls.map((ball,i)=>({name:names[i],icon:ball.icon,qty:0}));
  for(let i=0;i<qty;i++){
    let roll=Math.random();
    rewards[balls.findIndex(ball=>(roll-=ball.weight)<0)].qty++;
  }
  return rewards.filter(reward=>reward.qty);
}
const queue=[];
function toast(rewards) {
  queue.push(rewards);
  if (queue.length===1) showToast();
}
function showToast() {
  if (!queue.length) return;
  const rows=queue[0].map(({name,icon,qty})=>`<li class="reward-row">
    <img class="reward-icon" alt="" src="/images/items/${icon}"><span>${qty}</span><span>${name}</span></li>`).join("");
  $("#receipts").innerHTML=`<aside class="site-toast" data-kind="reward"><header>
    <h2>Items added to Bag!</h2><button class="ui-button" aria-label="Dismiss reward receipt">×</button>
    </header><ul class="reward-list">${rows}</ul></aside>`;
  const notice=$(".site-toast");
  let timer;
  function close() {
    clearTimeout(timer);
    if (notice.contains(document.activeElement)) $(".site-content").focus({preventScroll:true});
    notice.remove();
    queue.shift();
    showToast();
  }
  function schedule() {
    clearTimeout(timer);
    if (!notice.matches(":hover,:focus-within")) timer=setTimeout(close,3200);
  }
  notice.onfocusin=notice.onpointerenter=()=>clearTimeout(timer);
  notice.onfocusout=notice.onpointerleave=()=>setTimeout(schedule,0);
  notice.onkeydown=event=>{ if (event.key==="Escape") close(); };
  notice.querySelector("button").onclick=close;
  schedule();
}
function resolve(){
  const {pending,id}=state;
  if (!pending) return;
  state.pending=null;
  if (pending.result==="failure") state.message="Purchase failed. You weren’t charged. Try again.";
  else if (pending.result==="changed") {
    apply(1,cost(id));
    state.message="You bought "+items[id].name+" on Discord. Your web purchase didn’t go through.";
  } else {
    const rewards=apply(pending.qty,pending.total);
    confirmed=true;
    if (rewards.length) toast(rewards);
  }
  if (pending.result!=="failure") state.qty=1;
  render(cost(id)&&left(id)?"#buy":".site-content");
}
function buy(){
  const {id,qty}=state;
  if (!Number.isInteger(qty)||qty<1||qty>maximum(id)||state.pending) return;
  confirmed=false;
  const result=picker.value;
  picker.value="success";
  state.message="";
  state.detail=true;
  state.pending={qty,total:cost(id)*qty,result,wait:result!=="unknown"};
  render("#check");
  if (state.pending.wait) setTimeout(resolve,result==="slow"?2400:450);
}
function edit(qty,focus) {
  confirmed=false;
  state.qty=qty;
  state.message="";
  render(focus);
}
document.addEventListener("click",event=>{
  const el=event.target.closest("button,a");
  if(!el||el.disabled) return;
  event.preventDefault();
  if (state.pending) {
    if(el.id==="check"&&!state.pending.wait) resolve();
    return;
  }
  const {id,qty}=state;
  if (el.dataset.nav) {
    state.page=el.dataset.nav;
    render(".site-content");
    scrollTo(0,0);
  }
  if(el.dataset.item!==undefined) select(+el.dataset.item);
  if(el.dataset.tab) select(el.dataset.tab==="supplies"?0:1,false);
  switch(el.id){
    case "shop": select(0,false);break;
    case "lab": select(13);break;
    case "return": state.page="Catch";render(".site-content");break;
    case "back": select(id,false);break;
    case "minus": edit(Math.min(maximum(id),Math.max(1,(qty||1)-1)),"#minus");break;
    case "plus": edit(Math.min(maximum(id),Math.max(1,(qty||0)+1)),"#plus");break;
    case "max": edit(maximum(id),"#max");break;
    case "buy": buy();break;
  }
});
document.addEventListener("input",event=>{
  if(event.target.id!=="quantity") return;
  const value=event.target.value;
  edit(/^\d+$/.test(value)?Number(value):null,"#quantity");
});
nextDay.onclick=()=>{
  if(state.pending) return;
  state.used={};
  confirmed=false;
  state.message="";
  state.qty=1;
  render();
};
phone.addEventListener("change",()=>render());
if(state.pending) state.pending.wait=false;
render();
setInterval(tick,10000);
