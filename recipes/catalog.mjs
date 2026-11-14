// Catalog operations are independent of the interface so imports and pairing
// obey the same rule: every original scan belongs to exactly one card.
export function validateCatalog(input, scans) {
  if (!input || input.version !== 1 || !Array.isArray(input.cards) || !input.cards.length) throw new Error('Choose a Recipe Box catalog (version 1).');
  const known = new Set(scans.map(s => s.id)), used = new Set(), ids = new Set();
  const cards = input.cards.map(c => {
    if (!c || typeof c.id !== 'string' || !c.id || c.id.length > 120 || ids.has(c.id)) throw new Error('The catalog has a missing or duplicate card ID.');
    ids.add(c.id);
    if (typeof c.title !== 'string' || !c.title.trim() || c.title.length > 180 || typeof c.category !== 'string' || !c.category.trim() || c.category.length > 80) throw new Error('Every card needs a name and divider.');
    if (!Array.isArray(c.scanIds) || !c.scanIds.length) throw new Error('Every card needs at least one scan.');
    const rotations = {};
    for (const id of c.scanIds) {
      if (!known.has(id)) throw new Error(`Unknown scan: ${id}. Import a catalog for this collection.`);
      if (used.has(id)) throw new Error('A scan appears on more than one card.');
      used.add(id);
      const rotation = c.rotations?.[id] ?? 0;
      if (![0, 90, 180, 270].includes(rotation)) throw new Error('Scan rotations must be quarter turns.');
      rotations[id] = rotation;
    }
    return {id:c.id, title:c.title.trim(), category:c.category.trim(), scanIds:[...c.scanIds], rotations,
      notes: typeof c.notes === 'string' ? c.notes.slice(0,10000) : '',
      text: typeof c.text === 'string' ? c.text.slice(0,40000) : '', reviewed:c.reviewed === true};
  });
  if (used.size !== known.size) throw new Error('This catalog leaves scans out. Import the complete collection so no originals are lost.');
  return {version:1, cards};
}

export function saveCard(catalog, draft, scans) {
  const original = catalog.cards.find(c=>c.id === draft.id);
  if (!original) throw new Error('That card is no longer in the box.');
  const moving = new Set(draft.scanIds);
  const cards = [];
  for (const card of catalog.cards) {
    if (card.id === draft.id) {
      cards.push(structuredClone(draft));
      // Removed sides become independent cards; never drop a scan.
      for (const id of card.scanIds.filter(id=>!moving.has(id))) {
        const scan = scans.find(s=>s.id === id);
        cards.push({id:`scan-${id}`,title:scan.title || `${card.title} — separated side`,category:card.category,scanIds:[id],rotations:{[id]:card.rotations?.[id] || 0},notes:'',text:'',reviewed:false});
      }
    } else {
      const remaining = card.scanIds.filter(id=>!moving.has(id));
      if (remaining.length) cards.push({...structuredClone(card),scanIds:remaining,reviewed:remaining.length === card.scanIds.length ? card.reviewed : false});
    }
  }
  // A separated card ID may already exist after an earlier merge/split.
  const ids = new Set();
  for (const card of cards) {
    const base = card.id; let suffix = 1;
    while (ids.has(card.id)) card.id = `${base}-${suffix++}`;
    ids.add(card.id);
  }
  return validateCatalog({version:1,cards},scans);
}

export function searchCards(cards, scansById, query = '', category = '', favorites = null) {
  const terms = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  return cards.filter(c => (!category || c.category === category) && (!favorites || favorites.has(c.id)) &&
    (!terms.length || terms.every(term => `${c.title} ${c.category} ${c.notes || ''} ${c.text || ''} ${c.scanIds.map(id=>scansById.get(id)?.ocr || '').join(' ')}`.toLocaleLowerCase().includes(term))))
    .sort((a,b)=>a.title.localeCompare(b.title,undefined,{numeric:true}));
}
