// Keep the slot as one atomic write. A long walk should cost coordinates,
// not a full object for each intact piece of wilderness.
export function packPlot(s){
 const f=s.range;
 if(!f||Object.keys(f.cells).length<64)return JSON.stringify(s);
 const cells={},seen=[];
 for(const [id,c] of Object.entries(f.cells)){
   if(c.cut||c.owned||c.last||c.planted.length||c.found)cells[id]=c;
   else seen.push(id)
 }
 return JSON.stringify({...s,range:{...f,cells,seen}})
}
export function unpackPlot(raw){
 const s=JSON.parse(raw),f=s.range;
 if(f?.seen!==undefined){
   if(!Array.isArray(f.seen))throw Error("Bad survey");
   for(const id of f.seen){
     if(typeof id!=="string"||id in f.cells)throw Error("Duplicate survey");
     f.cells[id]={cut:0,owned:false,planted:[],last:0}
   }
   delete f.seen
 }
 return s
}
export function writePlot(storage,key,s,previous){
 const next=packPlot(s);
 if(s.range&&previous&&!JSON.parse(previous).range){
   storage.setItem(key+".beforeFrontier",previous)
 }
 storage.setItem(key,next);
 return next
}

