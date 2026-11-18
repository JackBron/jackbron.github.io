import {validateCatalog, saveCard, searchCards} from './catalog.mjs';
const $ = id=>document.getElementById(id);
const KEY='recipebox.catalog.v1', FAVORITES='recipebox.favorites.v1';
// Sidebar sections. Categories not listed here (for example new ones typed in the editor) fall under "Other".
const GROUPS=[
  ['Mains',['Chicken','Meat & Poultry','Pasta','Quiche','Quick Meals','Soups & Sauces']],
  ['Sides & starters',['Salads','Vegetables','Dips & Spreads','Jell-O']],
  ['Breads & breakfast',['Breads & Biscuits','Sweet Breads','Muffins','Breakfast']],
  ['Desserts',['Bars & Cookies','Cakes & Toppings','Pies','Puddings','Toppings & Glaze']],
  ['Drinks & holidays',['Beverages','Christmas']],
  ['Reference',['Equivalents','Substitutes','Herbs','Spices & Fruit','Tips']],
];
let scans=[], scansById=new Map(), catalog, baseCatalog, filtered=[], activeId='', category='', flipped=false, backPage=1, favoritesOnly=false, favorites=new Set(), draft, editingId='', history=[], readerRotation=0, pickerLimit=80;
let toastTimer;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
function toast(message){$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),4500);}
function readStorage(key){try{return JSON.parse(localStorage.getItem(key));}catch{return null;}}
function current(){return catalog.cards.find(c=>c.id===activeId);}
function hasBack(c){return !!c&&c.scanIds.length>1;}
function currentScan(){const c=current();return c&&scansById.get(c.scanIds[flipped?backPage:0]);}
function persist(next){
  // Do not claim a save succeeded when browser storage is unavailable or full.
  localStorage.setItem(KEY,JSON.stringify(next));
  history.push(structuredClone(catalog));if(history.length>20)history.shift();
  catalog=next;$('undo').disabled=!history.length;
}
function updateLocation(){if(!activeId)return;const url=new URL(location.href);url.hash=new URLSearchParams({card:activeId}).toString();window.history.replaceState(null,'',url);}
function groupedCategories(counts){
  const known=new Set(GROUPS.flatMap(g=>g[1]));
  const groups=GROUPS.map(([name,cats])=>[name,cats.filter(c=>counts.has(c))]);
  const other=[...counts.keys()].filter(c=>!known.has(c)).sort((a,b)=>a.localeCompare(b));
  if(other.length)groups.splice(groups.length-1,0,['Other',other]);
  return groups.filter(g=>g[1].length);
}
function renderCategories(){
  const counts=new Map();catalog.cards.forEach(c=>counts.set(c.category,(counts.get(c.category)||0)+1));
  const groups=groupedCategories(counts);
  const button=(name,count)=>{const b=el('button',`category-button${name?'':' all'}`);b.append(el('span','',name||'All recipes'),el('span','count',count));b.setAttribute('aria-pressed',String(category===name));b.onclick=()=>{category=name;applyFilters();};return b;};
  $('categories').replaceChildren(button('',catalog.cards.length),...groups.map(([name,cats])=>{const g=el('div','category-group');g.append(el('h3','',name),...cats.map(c=>button(c,counts.get(c))));return g;}));
  const all=el('option','',`All recipes (${catalog.cards.length})`);all.value='';
  $('category-select').replaceChildren(all,...groups.map(([name,cats])=>{const g=el('optgroup');g.label=name;g.append(...cats.map(c=>{const o=el('option','',`${c} (${counts.get(c)})`);o.value=c;return o;}));return g;}));
  $('category-select').value=category;
  $('category-options').replaceChildren(...Array.from(counts.keys()).sort().map(name=>{const o=el('option');o.value=name;return o;}));
  $('total-cards').textContent=`${catalog.cards.length} cards`;
  $('collection-info').textContent=`${catalog.cards.length} cards · ${scans.length} scans · ${counts.size} categories`;
}
function applyFilters(preferred=activeId){
  filtered=searchCards(catalog.cards,scansById,$('search').value,category,favoritesOnly?favorites:null);
  activeId=filtered.some(c=>c.id===preferred)?preferred:filtered[0]?.id||'';
  flipped=false;backPage=1;
  $('category-label').textContent=favoritesOnly?`Saved${category?` · ${category}`:''}`:category||'All recipes';
  $('result-count').textContent=`${filtered.length} ${filtered.length===1?'card':'cards'}`;
  $('viewer').hidden=!filtered.length;$('empty').hidden=!!filtered.length;
  renderCategories();renderList();renderCard();
}
function setImage(img,scan,rotation,title,side){
  if(!scan){img.hidden=true;img.removeAttribute('src');return;}
  img.hidden=false;img.src=scan.image;img.alt=`${title}, ${side}`;
  img.style.setProperty('--rotation',`${rotation||0}deg`);img.classList.toggle('quarter-turn',(rotation||0)%180!==0);
}
function renderSides(c){
  const labels=c.scanIds.length>2?c.scanIds.map((_,i)=>i?`Back ${i}`:'Front'):['Front','Back'];
  $('sides').replaceChildren(...labels.map((label,i)=>{
    const b=el('button','',label),selected=i===0?!flipped:flipped&&backPage===i;
    b.setAttribute('aria-pressed',String(selected));
    if(i&&!c.scanIds[i]){b.disabled=true;b.title='Only the front was scanned';}
    b.onclick=()=>{if(i===0){flipped=false;}else{flipped=true;backPage=i;}renderCard();if($('reader').open)renderReader();};
    return b;
  }));
}
function renderCard(){
  const c=current();if(!c)return;
  $('card-title').textContent=c.title;$('stack-tab').textContent=c.category;
  setImage($('front-image'),scansById.get(c.scanIds[0]),c.rotations?.[c.scanIds[0]],c.title,'front');
  const back=scansById.get(c.scanIds[backPage]);
  setImage($('back-image'),back,c.rotations?.[back?.id],c.title,'back');
  $('recipe-card').classList.toggle('single',!hasBack(c));
  $('front-face').setAttribute('aria-label',hasBack(c)?'Show back of card':'Enlarge card');
  $('card-notes').hidden=!c.notes;$('card-notes').textContent=c.notes||'';
  $('position').textContent=`${filtered.findIndex(r=>r.id===c.id)+1} of ${filtered.length}`;
  $('previous').disabled=filtered.length<2;$('next').disabled=filtered.length<2;
  const saved=favorites.has(c.id);
  $('favorite').textContent=saved?'♥':'♡';$('favorite').setAttribute('aria-pressed',String(saved));$('favorite').setAttribute('aria-label',saved?'Remove from saved':'Save this recipe');
  $('recipe-card').classList.toggle('is-flipped',flipped);
  $('front-face').inert=flipped;$('front-face').tabIndex=flipped?-1:0;$('back-face').inert=!flipped;$('back-face').tabIndex=flipped?0:-1;
  renderSides(c);
  updateLocation();
  // Warm the adjacent images only, rather than downloading the entire box.
  const index=filtered.findIndex(r=>r.id===activeId);
  for(const delta of [-1,1]){const next=filtered[(index+delta+filtered.length)%filtered.length];if(next){const preload=new Image();preload.src=scansById.get(next.scanIds[0]).image;}}
}
function renderList(){
  $('recipe-list').replaceChildren(...filtered.map(c=>{
    const b=el('button');b.setAttribute('aria-current',String(c.id===activeId));
    const img=el('img');img.src=scansById.get(c.scanIds[0]).thumbnail;img.alt='';img.loading='lazy';
    const label=el('span','',c.title);label.append(el('small','',`${category?'':c.category}${!category&&hasBack(c)?' · ':''}${hasBack(c)?`${c.scanIds.length} sides`:''}`));
    b.append(img,label);
    b.onclick=()=>{activeId=c.id;flipped=false;backPage=1;renderCard();renderList();$('viewer').scrollIntoView({behavior:'smooth',block:'start'});};
    return b;
  }));
}
function browse(delta){if(filtered.length<2)return;const index=filtered.findIndex(c=>c.id===activeId);activeId=filtered[(index+delta+filtered.length)%filtered.length].id;flipped=false;backPage=1;const motion=$('browse-motion');motion.classList.remove('next-motion','previous-motion');void motion.offsetWidth;motion.classList.add(delta>0?'next-motion':'previous-motion');renderCard();renderList();}
function flip(){if(!hasBack(current()))return;flipped=!flipped;renderCard();if($('reader').open)renderReader();}
function cardClick(){if(hasBack(current()))flip();else openReader();}
function toggleFavorite(){const next=new Set(favorites);next.has(activeId)?next.delete(activeId):next.add(activeId);try{localStorage.setItem(FAVORITES,JSON.stringify([...next]));favorites=next;toast(favorites.has(activeId)?'Saved.':'Removed from saved.');if(favoritesOnly)applyFilters();else renderCard();}catch{toast('Could not save. Browser storage may be full or disabled.');}}
function openOrganizer(id=activeId){$('organizer').showModal();renderOrganizerList();loadDraft(catalog.cards.some(c=>c.id===id)?id:catalog.cards[0].id);}
function renderOrganizerList(){
  const q=$('organizer-search').value.toLowerCase(), review=$('review-only').checked;
  const cards=catalog.cards.filter(c=>(!review||!c.reviewed)&&`${c.title} ${c.category}`.toLowerCase().includes(q)).sort((a,b)=>a.title.localeCompare(b.title));
  $('organizer-cards').replaceChildren(...cards.map(c=>{const b=el('button','',c.title);b.setAttribute('aria-current',String(c.id===editingId));b.append(el('small','',`${c.category} · ${c.scanIds.length} ${c.scanIds.length===1?'side':'sides'}${c.reviewed?'':' · unreviewed'}`));b.onclick=()=>loadDraft(c.id);return b;}));
  if(!cards.length)$('organizer-cards').append(el('p','field-hint','No matching cards.'));
  $('edit-status').textContent=`${catalog.cards.filter(c=>!c.reviewed).length} unreviewed`;
}
function loadDraft(id){editingId=id;draft=structuredClone(catalog.cards.find(c=>c.id===id));if(!draft)return;$('edit-id').value=id;$('edit-title').value=draft.title;$('edit-category').value=draft.category;$('edit-notes').value=draft.notes||'';$('edit-text').value=draft.text||'';$('edit-reviewed').checked=draft.reviewed;$('editor-feedback').textContent='';renderEditSides();renderOrganizerList();}
function renderEditSides(){
  $('edit-sides').replaceChildren(...draft.scanIds.map((id,i)=>{const s=scansById.get(id), card=el('div','edit-side');card.append(el('strong','',i===0?'Front':`Back ${i}`));const img=el('img');img.src=s.thumbnail;img.alt=s.title||'Recipe scan';img.style.setProperty('--rotation',`${draft.rotations?.[id]||0}deg`);card.append(img,el('p','',s.source));const controls=el('div');const rotate=el('button','','Rotate');rotate.type='button';rotate.onclick=()=>{draft.rotations[id]=((draft.rotations[id]||0)+90)%360;renderEditSides();};controls.append(rotate);if(i){const front=el('button','','Make front');front.type='button';front.onclick=()=>{draft.scanIds.splice(i,1);draft.scanIds.unshift(id);renderEditSides();};controls.append(front);}if(draft.scanIds.length>1){const split=el('button','','Separate');split.type='button';split.onclick=()=>{draft.scanIds=draft.scanIds.filter(x=>x!==id);renderEditSides();$('editor-feedback').textContent='This side becomes its own card when you save.';};controls.append(split);}card.append(controls);return card;}));
}
function openScanPicker(){
  const cats=[...new Set(catalog.cards.map(c=>c.category))].sort();$('scan-category').replaceChildren(...['All categories',...cats].map(c=>{const o=el('option','',c);o.value=c==='All categories'?'':c;return o;}));$('scan-category').value=cats.includes($('edit-category').value)?$('edit-category').value:'';$('scan-search').value='';pickerLimit=80;renderScanPicker();$('scan-picker').showModal();
}
function renderScanPicker(){
  const q=$('scan-search').value.toLowerCase(),cat=$('scan-category').value;
  const owners=new Map();catalog.cards.forEach(c=>c.scanIds.forEach(id=>owners.set(id,c)));
  const matching=scans.filter(s=>!draft.scanIds.includes(s.id)&&(!cat||(owners.get(s.id)?.category||s.category)===cat)&&`${s.source} ${s.title||''} ${owners.get(s.id)?.title||''}`.toLowerCase().includes(q));
  $('scan-grid').replaceChildren(...matching.slice(0,pickerLimit).map(s=>{const b=el('button');const img=el('img');img.src=s.thumbnail;img.alt='';img.loading='lazy';b.append(img,el('span','',owners.get(s.id)?.title||s.title||'Untitled scan'),el('small','',s.source));b.onclick=()=>{draft.scanIds.push(s.id);draft.rotations[s.id]=owners.get(s.id)?.rotations?.[s.id]||0;$('scan-picker').close();renderEditSides();$('editor-feedback').textContent='Scan attached. Save to keep it.';};return b;}));
  if(matching.length>pickerLimit){const more=el('button','','Show more');more.onclick=()=>{pickerLimit+=80;renderScanPicker();};$('scan-grid').append(more);}if(!matching.length)$('scan-grid').append(el('p','field-hint','No matching scans.'));
}
function exportCatalog(){const blob=new Blob([JSON.stringify(catalog,null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='catalog.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Exported catalog.json.');}
function renderReader(){
  const c=current();$('reader-title').textContent=c.title;$('reader-flip').hidden=!hasBack(c);$('reader-content').replaceChildren();
  const s=currentScan();if(s){const img=el('img');img.src=s.image;img.alt=`${c.title}, ${flipped?'back':'front'}`;img.style.setProperty('--rotation',`${((c.rotations?.[s.id]||0)+readerRotation)%360}deg`);$('reader-content').append(img);}
  $('reader-text').textContent=[c.text,c.notes?`Notes\n${c.notes}`:''].filter(Boolean).join('\n\n');
}
function openReader(){readerRotation=0;$('reader-content').classList.remove('zoomed');$('reader-zoom').textContent='Zoom';renderReader();$('reader').showModal();}

$('previous').onclick=()=>browse(-1);$('next').onclick=()=>browse(1);$('front-face').onclick=cardClick;$('back-face').onclick=cardClick;$('favorite').onclick=toggleFavorite;
$('search').addEventListener('input',()=>applyFilters());
$('category-select').onchange=e=>{category=e.target.value;applyFilters();};
$('favorites-filter').onclick=()=>{favoritesOnly=!favoritesOnly;$('favorites-filter').setAttribute('aria-pressed',String(favoritesOnly));applyFilters();};
$('clear-filters').onclick=()=>{category='';favoritesOnly=false;$('favorites-filter').setAttribute('aria-pressed','false');$('search').value='';applyFilters();};
$('organize').onclick=()=>openOrganizer();$('edit-card').onclick=()=>openOrganizer();
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
$('organizer-search').oninput=renderOrganizerList;$('review-only').onchange=renderOrganizerList;$('add-side').onclick=openScanPicker;
$('scan-search').oninput=()=>{pickerLimit=80;renderScanPicker();};$('scan-category').onchange=()=>{pickerLimit=80;renderScanPicker();};
$('editor').onsubmit=e=>{e.preventDefault();try{draft.title=$('edit-title').value;draft.category=$('edit-category').value;draft.notes=$('edit-notes').value;draft.text=$('edit-text').value;draft.reviewed=$('edit-reviewed').checked;const id=draft.id;persist(saveCard(catalog,draft,scans));applyFilters(id);loadDraft(id);toast('Saved in this browser.');}catch(error){$('editor-feedback').textContent=error.message;}};
$('undo').onclick=()=>{if(!history.length)return;const previous=history.at(-1);try{localStorage.setItem(KEY,JSON.stringify(previous));catalog=history.pop();$('undo').disabled=!history.length;applyFilters();loadDraft(catalog.cards.some(c=>c.id===editingId)?editingId:catalog.cards[0].id);toast('Undone.');}catch{toast('Could not save the undo. Browser storage may be full or disabled.');}};
$('export').onclick=exportCatalog;
$('import').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>10*1024*1024)throw new Error('File is too large.');const next=validateCatalog(JSON.parse(await file.text()),scans);persist(next);category='';$('search').value='';applyFilters();loadDraft(catalog.cards[0].id);toast('Catalog imported. Undo is available.');}catch(error){toast(`Import failed: ${error.message}`);}finally{e.target.value='';}};
$('enlarge').onclick=openReader;$('reader-flip').onclick=()=>{readerRotation=0;flip();};$('reader-rotate').onclick=()=>{readerRotation=(readerRotation+90)%360;renderReader();};$('reader-zoom').onclick=()=>{const zoomed=$('reader-content').classList.toggle('zoomed');$('reader-zoom').textContent=zoomed?'Fit':'Zoom';};
document.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,textarea,select,[contenteditable]'))return;if(e.key==='ArrowRight'){e.preventDefault();browse(1);}else if(e.key==='ArrowLeft'){e.preventDefault();browse(-1);}else if(e.code==='Space'&&!e.target.closest('button,summary,a')){e.preventDefault();flip();}});
let touchStart, swipeAt=0;
$('stage').addEventListener('pointerdown',e=>{if(e.pointerType==='touch')touchStart={x:e.clientX,y:e.clientY};});
$('stage').addEventListener('pointerup',e=>{if(!touchStart)return;const dx=e.clientX-touchStart.x,dy=e.clientY-touchStart.y;touchStart=null;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5){e.preventDefault();browse(dx<0?1:-1);swipeAt=Date.now();}});
$('stage').addEventListener('click',e=>{if(Date.now()-swipeAt<400){e.preventDefault();e.stopPropagation();}},true);
$('stage').addEventListener('pointercancel',()=>touchStart=null);
window.addEventListener('hashchange',()=>{const id=new URLSearchParams(location.hash.slice(1)).get('card');if(id!==activeId&&catalog?.cards.some(c=>c.id===id)){category='';$('search').value='';favoritesOnly=false;$('favorites-filter').setAttribute('aria-pressed','false');applyFilters(id);}});
async function boot(){
  try{
    const responses=await Promise.all([fetch('data/scans.json'),fetch('data/catalog.json')]);if(responses.some(r=>!r.ok))throw new Error('The collection files could not be loaded.');
    [scans,baseCatalog]=await Promise.all(responses.map(r=>r.json()));scansById=new Map(scans.map(s=>[s.id,s]));catalog=validateCatalog(baseCatalog,scans);
    const saved=readStorage(KEY);if(saved){try{catalog=validateCatalog(saved,scans);}catch{toast('Saved edits could not be loaded, so the published catalog is shown. The saved copy was kept.');}}
    const storedFavorites=readStorage(FAVORITES);if(Array.isArray(storedFavorites))favorites=new Set(storedFavorites.filter(id=>typeof id==='string'));
    activeId=new URLSearchParams(location.hash.slice(1)).get('card')||'';$('loading').hidden=true;applyFilters();
  }catch(error){$('loading').textContent=`Could not load the recipes. ${error.message}`;$('organize').disabled=true;}
}
boot();
