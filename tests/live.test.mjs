import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const script=readFileSync('public/live.js','utf8');
function fixture(){
  const nodes={};
  const getElementById=id=>nodes[id]??={value:'',dataset:{},replaceChildren(){},append(){},querySelectorAll(){return []}};
  let elapsed=0;
  const ctx=vm.createContext({document:{getElementById,addEventListener(){},createElementNS(){return {dataset:{},setAttribute(){},append(){}}}},Option:class {},setInterval(){},Date:class extends Date{static now(){return elapsed;}}});
  vm.runInContext(script.replace(/poll\(\);\s*$/,''),ctx);
  return {run:s=>vm.runInContext(s,ctx),nodes,advance:ms=>{elapsed+=ms;ctx.tick()}};
}
const start=`connected=true;state={fresh:true,serverTime:50,validUntil:60,snapshot:{aspect:1,bays:[{id:'B1',points:[[0,0],[1,0],[1,1],[0,1]]}]},holds:[],username:'driver'};draw();`;
test('stale observations stop booking and hide the map between polls',()=>{
 const {nodes,run,advance}=fixture();run(start);
 assert.equal(nodes.book.disabled,false);assert.equal(nodes['live-bay'].value,'B1');
 advance(10001);assert.equal(nodes.book.disabled,true);assert.equal(nodes['live-map'].hidden,true);
});
test('a held bay cannot be reserved again and the timer stops at zero',()=>{
 const {nodes,run,advance}=fixture();run(start+"state.holds=['B1'];state.mine={bay:'B1',expires:55};draw();tick()");
 assert.equal(nodes.book.disabled,true);assert.match(nodes.remaining.textContent,/0:05/);
 advance(5000);assert.equal(nodes['cancel-hold'].disabled,true);assert.match(nodes.remaining.textContent,/elapsed/);
});
test('offline state clears stale options',()=>{
 const {nodes,run}=fixture();run(start+"connected=false;state.fresh=false;draw()");
 assert.equal(nodes['live-bay'].disabled,true);assert.equal(nodes['try-demo'].hidden,false);
});
