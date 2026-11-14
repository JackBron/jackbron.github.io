import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {validateCatalog,saveCard,searchCards} from '../catalog.mjs';
const scans=['a','b','c','d'].map(id=>({id,title:`Recipe ${id}`,category:'Breads',ocr:id==='c'?'cinnamon walnuts':''}));
const make=()=>({version:1,cards:[{id:'one',title:'Apple bread',category:'Breads',scanIds:['a','b'],rotations:{a:0,b:90},reviewed:true},{id:'two',title:'Banana bread',category:'Breads',scanIds:['c'],rotations:{c:0}},{id:'three',title:'Salad',category:'Salads',scanIds:['d'],rotations:{d:0}}]});
test('moving a side between recipes preserves every scan and remaining cards',()=>{
  const base=validateCatalog(make(),scans),draft={...structuredClone(base.cards[1]),scanIds:['c','b'],rotations:{c:0,b:90}};
  const result=saveCard(base,draft,scans);
  assert.deepEqual(result.cards.find(c=>c.id==='one').scanIds,['a']);
  assert.equal(result.cards.find(c=>c.id==='one').reviewed,false);
  assert.deepEqual(result.cards.find(c=>c.id==='two').scanIds,['c','b']);
  assert.equal(result.cards.find(c=>c.id==='two').rotations.b,90);
  assert.deepEqual(result.cards.flatMap(c=>c.scanIds).sort(),['a','b','c','d']);
  assert.deepEqual(base.cards[0].scanIds,['a','b']);
});
test('merging an entire card and later splitting retains all scans',()=>{
  const base=validateCatalog(make(),scans), draft={...structuredClone(base.cards[0]),scanIds:['a','b','c']};
  const merged=saveCard(base,draft,scans);assert.equal(merged.cards.length,2);
  const split=saveCard(merged,{...merged.cards[0],scanIds:['a']},scans);
  assert.equal(split.cards.length,4);assert.deepEqual(split.cards.flatMap(c=>c.scanIds).sort(),['a','b','c','d']);
});
test('malformed imports cannot drop, duplicate, or substitute originals',()=>{
  for(const mutate of [c=>c.cards.pop(),c=>c.cards[1].scanIds.push('a'),c=>c.cards[1].scanIds.push('unknown'),c=>c.cards[0].rotations.a=45,c=>c.cards[0].title='',c=>c.cards[1].id='one']){
    const bad=make();mutate(bad);assert.throws(()=>validateCatalog(bad,scans));
  }
});
test('search combines OCR terms, dividers, and favorites',()=>{
  const cards=validateCatalog(make(),scans).cards,byId=new Map(scans.map(s=>[s.id,s]));
  assert.deepEqual(searchCards(cards,byId,'walnuts cinnamon','Breads',new Set(['two'])).map(c=>c.id),['two']);
  assert.equal(searchCards(cards,byId,'walnuts','Salads').length,0);
  assert.equal(searchCards(cards,byId,'','',new Set()).length,0);
});
test('published collection assigns every available asset exactly once',()=>{
  const allScans=JSON.parse(readFileSync(new URL('../data/scans.json',import.meta.url)));
  const collection=JSON.parse(readFileSync(new URL('../data/catalog.json',import.meta.url)));
  const valid=validateCatalog(collection,allScans);assert.ok(valid.cards.length>0);
  for(const scan of allScans){assert.ok(existsSync(new URL(`../${scan.image}`,import.meta.url)),scan.image);assert.ok(existsSync(new URL(`../${scan.thumbnail}`,import.meta.url)),scan.thumbnail);}
});
