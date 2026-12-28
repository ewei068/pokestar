import { loadSpriteOffset } from "./sprite-layout.js";
const svg = paths => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">${paths}</svg>`;
const icons = {
  Play:'<path d="m5 3 14 14-2 2L3 5V3h2Zm14 0L5 17m-2-3 7 7m4-18 7 7"/>',
  Pokémon:'<circle cx="12" cy="12" r="8"/><path d="M4 12h5m6 0h5"/><circle cx="12" cy="12" r="3"/>',
  Catch:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/><circle cx="12" cy="12" r="5"/>',
  Rewards:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
  More:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
};
const $ = selector => document.querySelector(selector);
const {catalog,limit,capacity} = await fetch("catalog.json").then(response=>response.json());
const scenario = new URLSearchParams(location.search).get("case") || "browse";
const runKey = "lock-release-" + parent.history.state.run;
const dialog = $("#review");
const picker = parent.document.querySelector("#result");
const money = value => "₽" + value.toLocaleString("en-US");
const art = p => `<img src="${p.sprite}" alt="" draggable="false">`;
const lockIcon = svg('<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>');
const tick = svg('<path d="m5 12 5 5L20 6" stroke-width="3"/>');
const chevron = svg('<path d="m5 9 7 7 7-7"/>');
const phone = () => innerWidth <= 760;
const count = scenario==="full" ? capacity : 72;
const starter = Array.from({length:count},(_,i)=>{
  const entry = catalog[i % catalog.length];
  return {...entry, id: "6748ab1239c81db215" + (63571+i*41).toString(16).padStart(6,"0"),
    level: 8 + i*7%63, cp: 379 + i*103%1920, iv: 54 + i*13%45,
    locked:[1,18,23].includes(i), slot:({3:1,8:2,11:5,12:6,13:9,14:10})[i],
    preset:i===4 ? 2 : i===18 ? 4 : null, gear:i===6 ? "Leftovers and Power Lens" : "",
  };
});
const state = JSON.parse(sessionStorage.getItem(runKey)) || {
  roster:starter, selected:scenario==="mixed" ? starter.slice(0,6).map(p=>p.id) : [],
  inspecting:starter[scenario==="shiny" ? 6 : 0].id, selecting:scenario==="mixed", money:12480,
  page:1, search:"", sort:"recent", reverse:false, filters:{rarity:scenario==="filtered"?"Epic":"", type:"", shiny:"", member:"", locked:""},
  pending:null, catching:scenario==="full", sheet:scenario==="shiny" ? "inspect" : null, tab:"Stats"
};
const persist = () => sessionStorage.setItem(runKey,JSON.stringify(state));
const find = id => state.roster.find(p=>p.id===id);
const reasons = p => p.missing ? ["No longer in your collection."] : [
  p.locked && "Locked. Unlock it in Inspect.",
  p.rarity==="Mythical" && "Mythical Pokémon can’t be released.",
  p.slot && "In your active party. Remove it from the party first.",
  p.preset && "In preset " + p.preset + ". Remove it from the preset first."
].filter(Boolean);
function filtered(){
  const f = state.filters;
  return state.roster.filter(p=>!p.missing && p.name.toLowerCase().includes(state.search.trim().toLowerCase())
    && (!f.rarity || p.rarity===f.rarity) && (!f.type || p.types.includes(f.type))
    && (!f.shiny || String(p.shiny)===f.shiny) && (!f.member || String(Boolean(p.slot))===f.member)
    && (!f.locked || String(p.locked)===f.locked))
    .sort((a,b)=>(state.reverse ? -1:1)*(state.sort==="recent" ? a.id.localeCompare(b.id) : state.sort==="name" ? a.name.localeCompare(b.name) : b[state.sort]-a[state.sort]));
}
function pageLayout(){
  const w = innerWidth;
  const width = w<=760 ? w-54 : w<=1150 ? w-515 : Math.min(1200,w-244)-620;
  const columns = Math.max(3,Math.floor((width+7)/73));
  const rows = Math.min(6,Math.max(2,Math.floor((innerHeight-(phone()?505:402))/85)));
  return {columns, size: columns*rows};
}
let layout = pageLayout();
let visible = [];
let mode = "";
let preview = [];
let busy = false;
let origin;
let feedbackTimer;
let filtersOpen = false;
let notice = "";
let label = "name";
const status = (message) => {
  clearTimeout(feedbackTimer);
  $("#feedback").textContent=message;
  feedbackTimer=setTimeout(()=>$("#feedback").textContent="",3800);
};
function selectOption(value, current, name=value){
  return `<option value="${value}" ${current===value ? "selected":""}>${name}</option>`;
}
function filterMenu(){
  const f=state.filters;
  const choices=(key,title,options)=>`<label>${title}<select data-filter="${key}" aria-label="${title}">
    <option value="">All</option>${options.map(([v,n])=>selectOption(v,f[key],n)).join("")}</select></label>`;
  const yesNo=[["true","Yes"],["false","No"]];
  return `<div class="collection-filters">
    ${choices("rarity","Rarity",["Common","Rare","Epic","Legendary","Mythical"].map(v=>[v,v]))}
    ${choices("type","Type",[...new Set(catalog.flatMap(p=>p.types))].sort().map(v=>[v,v]))}
    ${choices("shiny","Shiny",yesNo)}${choices("member","In party",yesNo)}${choices("locked","Locked",yesNo)}
    <div><button id="clear-filters">Clear</button><button id="done-filters" class="ui-button--primary">Done</button></div>
  </div>`;
}
function tile(p){
  const selected = state.selecting ? state.selected.includes(p.id) : state.inspecting===p.id;
  const detail = [p.name,"Lv. "+p.level,p.shiny&&"Shiny",p.locked&&"Locked",p.slot&&"In party",p.preset&&"Preset "+p.preset].filter(Boolean).join(", ");
  const caption = label==="iv" ? p.iv+"%" : label==="cp" ? p.cp.toLocaleString("en-US") : p.name;
  return `<button class="collection-tile" data-id="${p.id}" data-rarity="${p.rarity}" aria-pressed="${selected}"
    title="${detail}" aria-label="${state.selecting ? "Select":"Inspect"} ${detail}">
    <span class="collection-tile-art">${art(p)}
      ${state.selecting ? `<span class="check">${selected ? tick : ""}</span>`:""}
      <span class="markers">${p.locked?lockIcon:""}${p.slot ? "P":""}${p.shiny ? "✦":""}</span>
    </span><span class="collection-tile-label">${caption}</span>
  </button>`;
}
function rosterPanel(){
  const matches=filtered();
  const pages=Math.max(1,Math.ceil(matches.length/layout.size));
  state.page=Math.min(state.page,pages);
  const offset=(state.page-1)*layout.size;
  visible=matches.slice(offset,offset+layout.size);
  if(!dialog.open)state.selected=state.selected.filter(id=>visible.some(p=>p.id===id));
  const n=state.selected.length;
  const all=n>0 && visible.every(p=>state.selected.includes(p.id));
  const activeFilters=Object.values(state.filters).filter(Boolean).length;
  const capacityText=state.roster.filter(p=>!p.missing).length+" / "+capacity;
  return `<section class="ui-panel collection-panel collection-list-panel" aria-label="Pokémon collection">
    <header class="ui-panel-heading"><h2>Collection <small>${state.search||activeFilters ? matches.length+" found":capacityText}</small></h2>
    <div class="collection-buttons">
    ${!state.selecting ? `<select id="labels" aria-label="Tile labels">${selectOption("name",label,"Names")}${selectOption("iv",label,"IV %")}${selectOption("cp",label,"CP")}</select>`:""}
    <button id="select" aria-pressed="${state.selecting}">${state.selecting ? "Cancel":"Select"}</button></div></header>
    <div class="collection-tools">
      <input id="search" aria-label="Search Pokémon" type="search" placeholder="Search">
      <select id="sort" aria-label="Sort Pokémon">${[["recent","Recent"],["name","Name"],["cp","CP"],["iv","IV %"],["level","Level"]].map(([k,n])=>selectOption(k,state.sort,n)).join("")}</select>
      <button id="order" aria-label="Reverse sort">${state.reverse?"↑":"↓"}</button>
      <button id="filters" aria-expanded="${filtersOpen}">Filter${activeFilters?" "+activeFilters:""}</button>
    </div>
    ${filtersOpen?filterMenu():""}
    <div class="collection-grid-scroll"><div class="collection-grid" style="--columns:${layout.columns}">${visible.map(tile).join("")}</div>
    ${visible.length ? "" : '<p class="collection-state">No matching Pokémon.</p>'}</div>
    ${state.selecting ? `<div class="selection-bar"><div><button id="all" ${visible.length?"":"disabled"}>${all?"Clear all":"Select all"}</button>
      <span role="status">${n} selected</span><button class="release" id="release" ${n?"":"disabled"}>Release</button></div>
      <small>${n>limit ? "Select up to "+limit+" to release. Remove "+(n-limit)+" or more." : "Select all applies to this page. Release up to "+limit+"."}</small></div>`:""}
    <footer class="collection-pagination"><button id="prev" aria-label="Previous page" ${state.page===1?"disabled":""}>‹</button>
      <span>Page ${state.page} / ${pages}</span><button id="next" aria-label="Next page" ${state.page===pages?"disabled":""}>›</button></footer>
  </section>`;
}
function party(){
  return `<section class="ui-panel collection-panel collection-party-panel ${state.sheet==="party"?"is-open":""}">
    <header class="ui-panel-heading"><h2>Your party <small>6 / 6</small></h2><button class="collection-collapse" data-close aria-label="Collapse party">${chevron}</button></header>
    <div class="collection-party-tools"><span class="collection-front-direction"></span></div>
    <div class="collection-formation" style="--rows:3;--cols:4">${Array.from({length:12},(_,i)=>{
      const p=state.roster.find(p=>p.slot===i+1);
      return `<button class="collection-slot" ${p&&!state.selecting ? 'data-party="'+p.id+'"' : "disabled"} aria-label="Position ${i+1}, ${p?.name||"empty"}" style="--row:${Math.floor(i/4)};--col:${i%4}">
      ${p ? `<span class="collection-slot-name">${p.name}</span><small>Lv. ${p.level}</small><span class="collection-party-sprite">${art(p)}</span>`:""}
      <span class="collection-slot-number">${i+1}</span></button>`;
    }).join("")}</div></section>`;
}
function inspector(){
  if(state.selecting) {
    const selected=state.selected.map(find).filter(Boolean);
    const warnings=selected.filter(p=>reasons(p).length);
    return `<section class="ui-panel collection-panel summary">
      <header class="ui-panel-heading"><h2>Selected Pokémon <small>${selected.length}</small></h2></header>
      ${selected.length ? `<div class="summary-list">${selected.map(p=>`<button data-toggle="${p.id}" aria-label="Deselect ${p.name}">${art(p)}<span>${p.name}<small>${reasons(p).length?reasons(p)[0].split(".")[0]:"Lv. "+p.level+" · "+money(p.worth)}</small></span>×</button>`).join("")}</div>`:'<p class="collection-state">Choose Pokémon from this page.</p>'}
      ${warnings.length?`<p class="warning">${warnings.length} can’t be released.</p>`:""}
    </section>`;
  }
  const p=find(state.inspecting);
  const stats=["HP","Attack","Defense","Sp. Atk","Sp. Def","Speed"];
  const issue = p && reasons(p).join(" ");
  return `<section class="ui-panel collection-panel collection-inspect-panel ${state.sheet==="inspect"?"is-open":""}" aria-label="Pokémon inspection">
    <header class="ui-panel-heading"><h2>Inspect</h2><button class="collection-collapse" data-close aria-label="Collapse inspection">${chevron}</button></header>
    <div class="collection-inspect-scroll">${p&&!p.missing ? `<div class="collection-inspection">
      <div class="collection-identity">${art(p)}<div><h3>${p.name}</h3><p>Lv. ${p.level} · ${p.rarity}${p.shiny?" · ✦ Shiny":""}</p>
      <div class="ui-badge-list">${p.types.map(t=>`<span class="ui-badge ui-type-badge" data-type="${t.toLowerCase()}">${t}</span>`).join("")}</div></div></div>
      <div class="collection-inspect-summary"><span>CP ${p.cp.toLocaleString()}</span><span>IV ${p.iv}%</span><span>${p.slot?"In party":p.preset?"Preset "+p.preset:"In collection"}</span></div>
      <div class="collection-inspect-actions">
        ${p.slot?"":'<button class="ui-button--primary" disabled>Add to party</button>'}<button disabled>Train</button>
        <button id="lock" ${busy?"disabled":""}>${lockIcon}${busy?"Saving…":p.locked?"Unlock":"Lock"}</button>
        <button id="single" class="release" ${busy?"disabled":""}>Release</button>
      </div>
      ${issue?`<p class="restriction">${issue}</p>`:""}
      <label class="collection-exp">EXP 198 / 535<progress value="198" max="535"></progress></label>
      <div class="collection-inspect-tabs">${["Stats","About"].map(name=>`<button data-tab="${name}" aria-pressed="${state.tab===name}">${name}</button>`).join("")}</div>
      <div class="collection-inspect-section">${state.tab==="Stats" ? `<table><thead><tr><th>Stat</th><th>Total</th><th>IV</th><th>EV</th></tr></thead><tbody>
        ${stats.map((s,i)=>`<tr><th>${s}</th><td>${[45,26,23,31,27,42][i]+p.level}</td><td>${[10,29,19,16,15,12][i]}</td><td>0</td></tr>`).join("")}</tbody></table>` :
        `<p>Held item and equipment</p><p>${p.gear||"None"}</p><small>ID ${p.id}</small>`}</div></div>`:'<p class="collection-state">Choose a Pokémon to inspect.</p>'}</div>
    </section>`;
}
function render(focus){
  const p=find(state.inspecting);
  const previous=visible.map(entry=>entry.id).join(",");
  const scroll=$(".collection-grid-scroll")?.scrollTop;
  const summaryScroll=$(".summary-list")?.scrollTop;
  $(".trainer-money").innerHTML='<span class="trainer-money-label">Money</span>'+money(state.money);
  document.querySelectorAll(".trainer-level").forEach(el=>el.textContent="Lv. 18");
  $(".system-bar").innerHTML=Object.entries(icons).map(([name,path])=>
    `<a ${name===(state.catching?"Catch":"Pokémon")?'aria-current="page"':""} ${["Catch","Pokémon"].includes(name)?'href="#'+name+'" data-nav="'+name+'"':'aria-disabled="true"'}>${svg(path)}${name}<span class="nav-arrow">›</span></a>`).join("");
  const space=capacity-state.roster.filter(p=>!p.missing).length;
  const recovery = state.pending ? `<div class="recover ui-panel"><span>${state.pending.partial?"Release credit pending.":"We couldn’t confirm the result."}</span><button class="ui-button" id="recover">Check result</button></div>`:"";
  $(".site-content").innerHTML=`<div class="page-shell owned-page"><h1>${state.catching?"Catch":"Pokémon"}</h1>${recovery}
    ${state.catching ? `<div class="ui-panel full"><img src="images/items/poke-ball.png" alt=""><h2>${space ? "Ready to catch!":"Your collection is full."}</h2>
      <p>${space ? space+" open "+(space===1?"spot":"spots")+" in your collection." : "Release a Pokémon to make room for another catch."}</p>
      <button id="open-collection" class="ui-button ui-button--primary">Open collection</button></div>` :
    `<div class="collection-workspace ui-controls ${state.selecting?"selecting":""}">
      ${party()}${rosterPanel()}${inspector()}
      ${!state.selecting ? `<nav class="collection-dock"><button id="team">Party · 6 / 6 ${chevron}</button><button id="inspect">${p&&!p.missing?p.name:"Inspect"}${chevron}</button></nav>`:""}
    </div>`}</div>`;
  if($("#search")) $("#search").value=state.search;
  if(scroll && $(".collection-grid-scroll") && previous===visible.map(entry=>entry.id).join(",")){
    $(".collection-grid-scroll").scrollTop=scroll;
  }
  if(summaryScroll && $(".summary-list")) $(".summary-list").scrollTop=summaryScroll;
  document.querySelectorAll(".collection-party-sprite img").forEach(async img=>{
    const {x,y}=await loadSpriteOffset(img.src);
    img.style.scale="-1 1";
    img.style.translate=`${-x}% ${y}%`;
  });
  if(state.pending) document.querySelectorAll("#single,#lock,#release").forEach(b=>b.disabled=true);
  persist();
  if(focus) $(focus)?.focus({preventScroll:true});
}
const total=entries=>entries.reduce((sum,p)=>sum+p.worth,0);
function review(){
  const blocked=preview.filter(p=>reasons(p).length);
  const over=preview.length>limit;
  const canSubmit=!blocked.length&&!over;
  const pending=state.pending;
  const checked=pending || busy;
  const n=preview.length;
  const remove=mode==="batch"&&!checked&&n>1;
  const oldScroll=$(".review-list")?.scrollTop||0;
  dialog.innerHTML=`<header class="ui-panel-heading"><h2 id="question">${pending?"Release status":canSubmit ? "Release "+n+" Pokémon?":"Review selection"}</h2>
      <button id="close" aria-label="Close review" ${busy?"disabled":""}>×</button></header>
    <div class="lead">${notice ? `<p class="warning" role="alert">${notice}</p>`:""}
     ${!pending&&over?`<p class="warning">Release up to ${limit} at a time. Remove at least ${n-limit} from this selection.</p>`:""}
     ${blocked.length?`<div class="blocked"><span>${blocked.length} of ${n} can’t be released.</span> ${blocked.length<n?`<button id="exclude">Deselect blocked (${blocked.length})</button>`:""}</div>`:""}
     ${!checked&&canSubmit?'<p>This can’t be undone.</p>':""}
    </div>
    <ul class="review-list">${preview.map(p=>{
      const reason=reasons(p).join(" ");
      return `<li class="${reason?"blocked-row":""}">${art(p)}
        <div><span class="line"><strong>${p.name}</strong><small>Lv. ${p.level}${p.shiny?" · ✦ Shiny":""}</small></span>
        <code>${p.id}</code>
        ${reason?`<p class="warning">${reason}</p>`:""}
        </div><span class="value">${reason?"—":money(p.worth)}</span>
        ${remove?`<button data-remove="${p.id}" aria-label="Deselect ${p.name}">×</button>`:""}
      </li>`;
    }).join("")}</ul>
    <footer>
      <div class="sum"><span>${n} selected</span><strong>${canSubmit?(pending?"Expected ":"You’ll receive ")+money(total(preview)):""}</strong></div>
      <div class="review-actions"><button id="cancel" ${busy?"disabled":""} autofocus>${pending?"Close":"Cancel"}</button>
      ${pending?'<button id="check" class="ui-button--primary">Check result</button>':`<button id="confirm" class="release confirm" ${!canSubmit||busy?"disabled":""}>${busy?"Releasing…":"Release "+n}</button>`}</div>
    </footer>`;
  $(".review-list").scrollTop=oldScroll;
  if(!dialog.open) dialog.showModal();
  $("#cancel").focus({preventScroll:true});
}
function openReview(batch){
  mode=batch?"batch":"single";
  preview=(batch?state.selected:[state.inspecting]).map(find);
  notice="";
  origin=batch?"#release":"#single";
  review();
}
function removeFromReview(ids){
  preview=preview.filter(p=>!ids.includes(p.id));
  state.selected=preview.map(p=>p.id);
  notice="";
  render();
  review();
}
function closeReview(){
  if(busy)return;
  dialog.close();
  dialog.innerHTML="";
  if(preview.some(p=>p.missing)||state.selected.some(id=>!visible.some(p=>p.id===id))){
    if(find(state.inspecting)?.missing)state.inspecting=null;
    render();
  }
  $(origin||"#select")?.focus({preventScroll:true});
}
function clearSelection(){
  state.selected=[];
  state.sheet=null;
  filtersOpen=false;
}
function navigate(catching){
  clearSelection();
  state.catching=catching;
  state.selecting=false;
  render();
}
function inspect(id){
  state.inspecting=id;
  state.tab="Stats";
  state.sheet="inspect";
  filtersOpen=false;
  render(innerWidth<=1150?"[data-close][aria-label='Collapse inspection']":`[data-id="${id}"]`);
}
function toggle(id){
  state.selected=state.selected.includes(id) ? state.selected.filter(k=>k!==id) : [...state.selected,id];
  render(`[data-id="${id}"]`);
}
function nextAction(){
  const result=picker.value;
  picker.value="success";
  return result;
}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function completeRelease(receipt){
  const {entries}=receipt;
  state.roster=state.roster.filter(p=>!entries.some(entry=>entry.id===p.id));
  state.money+=total(entries);
  state.pending=null;
  clearSelection();
  state.selecting=false;
  if(!find(state.inspecting))state.inspecting=null;
  closeReview();
  render("#select");
  status(`Released ${entries.length} Pokémon. +${money(total(entries))}`);
}
async function confirmRelease(){
  if(busy || state.pending || !preview.length || preview.length>limit || preview.some(p=>reasons(p).length))return;
  const result=nextAction();
  const entries=structuredClone(preview);
  busy=true;
  notice="";
  review();
  await wait(result==="slow"?4000:500);
  busy=false;
  if(result==="failure") {
    notice="Couldn’t release these Pokémon. Nothing changed. Try again.";
  } else if(result==="missing" || result==="changed"){
    const p=preview[0];
    if(result==="missing")p.missing=true;
    else p.locked=true;
    notice=p.name+" changed since your review. Nothing was released.";
    render();
  } else if(result==="unknown" || result==="partial"){
    const partial=result==="partial";
    state.pending={entries,partial};
    if(partial)state.roster=state.roster.filter(p=>!entries.some(e=>e.id===p.id));
    notice=partial?"The Pokémon were released. We couldn’t confirm the credit.":"We couldn’t confirm the release. Check the result before trying again.";
    clearSelection();
    state.selecting=false;
    render();
  } else return completeRelease({entries});
  review();
}
async function toggleLock(){
  const p=find(state.inspecting);
  if(state.pending||busy||!p)return;
  const result=nextAction();
  busy=true;
  render();
  await wait(result==="slow"?3800:330);
  busy=false;
  if(result==="failure"){
    status("Couldn’t save the lock. Try again.");
  }else if(result==="missing"){
    p.missing=true;
    state.inspecting=null;
    status(p.name+" is no longer in your collection.");
  }else if(result==="unknown"){
    state.pending={lock:p.id,locked:!p.locked};
    status("Couldn’t confirm the lock. Check the result.");
    state.sheet=null;
  }else{
    p.locked=result==="changed" || !p.locked;
    status(p.name+(p.locked?" locked.":" unlocked."));
  }
  render("#lock");
}
function verify(){
  const pending=state.pending;
  if(!pending)return;
  if(pending.lock){
    const p=find(pending.lock);
    p.locked=pending.locked;
    state.pending=null;
    inspect(p.id);
    status(p.name+(p.locked?" is locked.":" is unlocked."));
  }else completeRelease(pending);
}
function handleButton(id){
  switch(id){
    case "select": clearSelection(); state.selecting=!state.selecting; render("#select"); break;
    case "all": state.selected=visible.every(p=>state.selected.includes(p.id))?[]:visible.map(p=>p.id); render("#all"); break;
    case "release": openReview(true); break;
    case "single": openReview(false); break;
    case "lock": toggleLock(); break;
    case "confirm": confirmRelease(); break;
    case "check": case "recover": verify(); break;
    case "exclude": removeFromReview(preview.filter(p=>reasons(p).length).map(p=>p.id)); break;
    case "cancel": case "close": closeReview(); break;
    case "open-collection": navigate(false); break;
    case "prev": case "next": clearSelection(); state.page+=id==="prev"?-1:1; render("#"+id); break;
    case "filters": filtersOpen=!filtersOpen; state.sheet=null; render("#filters"); break;
    case "done-filters": filtersOpen=false; render("#filters"); break;
    case "clear-filters":
      for(const key of Object.keys(state.filters))state.filters[key]="";
      clearSelection(); state.page=1; render("#filters"); break;
    case "order": clearSelection(); state.reverse=!state.reverse; state.page=1; render("#order"); break;
    case "team": case "inspect":{
      const sheet=id==="team"?"party":"inspect";
      state.sheet=state.sheet===sheet?null:sheet;
      filtersOpen=false;
      render("#"+id); break;
    }
  }
}
document.addEventListener("click",event=>{
  const button=event.target.closest("button, a[data-nav]");
  if(!button||busy)return;
  const data=button.dataset;
  if(data.nav){
    event.preventDefault();
    navigate(data.nav==="Catch");
  } else if(data.id)state.selecting?toggle(data.id):inspect(data.id);
  else if(data.toggle)toggle(data.toggle);
  else if(data.party)inspect(data.party);
  else if(data.remove)removeFromReview([data.remove]);
  else if(data.tab){state.tab=data.tab;render(`[data-tab="${data.tab}"]`)}
  else if(button.hasAttribute("data-close")){state.sheet=null;render("#inspect")}
  else handleButton(button.id);
});
document.addEventListener("change",event=>{
  const el=event.target;
  if(el.id==="labels"){ label=el.value;render("#labels");return }
  if(el.id==="sort"){state.sort=el.value;clearSelection();state.page=1;render("#sort");return}
  if(!el.dataset.filter)return;
  state.filters[el.dataset.filter]=el.value;
  state.page=1;
  state.selected=[];
  render(`[data-filter="${el.dataset.filter}"]`);
});
document.addEventListener("input",event=>{
  if(event.target.id!=="search")return;
  const pos=event.target.selectionStart;
  state.search=event.target.value;
  clearSelection();
  state.page=1;
  render("#search");
  $("#search").setSelectionRange(pos,pos);
});
dialog.addEventListener("cancel",event=>{event.preventDefault();closeReview()});
function outside(e){
  const r=dialog.getBoundingClientRect();
  return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;
}
let backdrop=false;
dialog.addEventListener("pointerdown",e=>{backdrop=outside(e)});
dialog.addEventListener("click",e=>{if(backdrop&&outside(e))closeReview();backdrop=false});
document.addEventListener("keydown",event=>{
  if(event.key!=="Escape"||dialog.open||busy)return;
  if(filtersOpen)filtersOpen=false;
  else if(state.sheet)state.sheet=null;
  else if(state.selecting){clearSelection();state.selecting=false}
  render("#select");
});
window.addEventListener("resize",()=>{
  const next=pageLayout();
  if(next.size===layout.size && next.columns===layout.columns)return;
  layout=next;
  if(!dialog.open){state.page=1;clearSelection()}
  render();
});
render();
