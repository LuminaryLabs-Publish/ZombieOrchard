import {pack,district} from "./cohesion.js";

// Derived from the same stock used for sales and the departure snapshot.
// The scenery never creates a second wallet or pays a rescue a second time.
export function farmLife(s){
 const districtId=(s.voyage?.site??0)%6;
 return {
   area:district(s.voyage?.site),
   mark:pack.life.marks[districtId],
   fruit:Math.min(pack.life.stock,s.apples),
   baskets:Math.floor(s.apples/pack.life.basket),
   shed:s.built.find(b=>b.kind==="shed"),
   trade:s.voyage?.roles.includes(4)?24:18,
   crew:(s.voyage?.roles??[]).map(i=>pack.life.tools[i]),
   depth:[s.blade??0,s.brace??0,s.rune??0]
 };
}
