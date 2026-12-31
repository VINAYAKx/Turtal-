/* the renderer, scene root and camera */
import * as E from '../engine/index.js';
import {$} from '../engine/util.js';

export const scene=new E.Node(), camera=new E.Camera();
export let renderer=null;
export function initView(){renderer=new E.Renderer($('c'));}
