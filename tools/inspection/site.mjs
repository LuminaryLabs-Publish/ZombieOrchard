import {setFarmAtmosphere} from '../../src/art/scenery.js';
import {createOrchardGame} from '../../src/game.js';
import {workshop} from '../../src/art/workshop.js';
const studio=workshop({value:0,wet:{value:0}});
const game=await createOrchardGame({studio,fx:false,verify:true});
const estate=await game.product.verifyEstate(917,{site:0});
studio.reset(estate);
setFarmAtmosphere(0,0.22);
const output={}
for(const id of Object.keys(game.product.models)){
 const m=studio.inspect(id,6)
 output[id]={geometry:m.geometry,triangles:m.triangles,stamp:m.stamp}
}
console.log(JSON.stringify(output,null,2))
