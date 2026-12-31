/* one stage of beach: terrain, sea and scenery */
import * as E from '../engine/index.js';
import {scene} from './view.js';
import {buildSand,buildSea} from './terrain.js';
import {addScenery} from './scenery.js';

let level=null;
export function buildLevel(){
  if(level){scene.remove(level);level.traverse(o=>{if(o.kill)o.kill();else if(o.geometry&&!o.geometry.shared&&o.geometry.dispose)o.geometry.dispose();});}
  level=new E.Node();scene.add(level);
  level.add(buildSand());
  buildSea(); /* the sea has its own shader and stays outside the level node */
  addScenery(level);
}
