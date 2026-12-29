'use strict';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const code = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
const ctx = { DD: { register(name, api) { assert.equal(name,'steps'); ctx.mount = api.mount; } } };
vm.runInNewContext(code.replace("DD.register('steps',", "this.steps = {check, tasks, parse, insertKey}; DD.register('steps',"), ctx);
const {check, tasks, insertKey} = ctx.steps;
let cases = 0;
function expect(n, type, lines, at) {
  const out = check(tasks[n],lines);
  assert.equal(out.type,type,JSON.stringify({lines,out}));
  assert.equal(out.at,at,JSON.stringify({lines,out}));
  cases++;
}
expect(0,'solved',['4t-2t=12','2t=12','t=12/2']);
expect(0,'solved',['2t+12 = 4t', '12=2t', '6=t']);
expect(0,'wrong',['2t=12','2t=-12','t=6'],1);
expect(0,'wrong',['t=3','t=4','t=6'],0);
expect(0,'next',['4t=12+2t']);
expect(0,'wrong',['t=t'],0);
expect(0,'wrong',['0=12'],0);
expect(0,'wrong',['t(t-6)=0'],0);
expect(0,'next',['(t-6)^2 = 0','(t+1)(t-6)=0']);
expect(0,'syntax',['t=(1/0)'],0);
expect(0,'unsupported',['t=t/t'],0);
expect(0,'syntax',['t=√(-4)'],0);
expect(0,'unsupported',['t=√(3)'],0);
expect(0,'syntax',['t=6=6'],0);
expect(0,'syntax',['t=6;alert(1)'],0);
expect(0,'syntax',['t=6'+' '.repeat(118)],0);
expect(0,'syntax',['t=6'+' '.repeat(117)+'+1'],0);
expect(0,'solved',[...Array(15).fill('2t=12'),'t=6']);
expect(0,'unsupported',[...Array(15).fill('2t=12'),'t=6','t=-6'],16);
expect(0,'incomplete',[' ','t=6'],0);
expect(1,'solved',['F−5=3×4','F=12+5']);
expect(1,'solved',['F=2^4+1']);
expect(1,'wrong',['F-5=12','F=12-5'],1);
expect(2,'solved',['12·I=6','I=0,5']);
expect(2,'solved',['I=(1)/(2)']);
expect(2,'solved',['I=0.1+0.2+0.2']);
expect(2,'solved',['I=2^(-1)']);
expect(2,'wrong',['I=0.50000000000000000000000001'],0);
expect(3,'solved',['v²=25','√(v²)=√(25)','v=sqrt(25)']);
expect(3,'wrong',['v=-5'],0);
expect(3,'next',['(v-5)(v+5)=0']);
expect(3,'wrong',['(v-5)(v-6)=0'],0);
expect(0,'next',['t=6+t-t']);
expect(0,'unsupported',['t^3=216'],0);
expect(0,'syntax',['(t+1)^0=1'],0);
expect(0,'unsupported',['((10^8)^8)^8=t'],0);
expect(0,'syntax',['t=0^0'],0);
expect(0,'syntax',['t=2 3'],0);
expect(0,'syntax',['t=1,2,3'],0);
expect(0,'syntax',['t=,'],0);
expect(0,'syntax',['t=-'],0);
expect(0,'syntax',['t=2^3^2'],0);
expect(0,'syntax',['t=6)'],0);
expect(0,'syntax',['((t+8)=9'],0);
expect(0,'syntax',['t=6<script>'],0);
expect(0,'syntax',['t=6Н'],0);
expect(0,'solved',['(t-6)^2=0','t=-2²+10']);
expect(0,'solved',['t=(-2)²+2']);
expect(0,'solved',['t=1/2*12']);
expect(0,'solved',['t=√(144/4)']);
expect(2,'solved',['I=√(1/4)']);
expect(2,'solved',['I=.5']);
expect(3,'solved',['√(4v²)=10','v=5']);
assert.equal(check(tasks[0],['4t=12+2t']).unchanged, true);
assert.match(check(tasks[0],['6t=12']).hint, /знак.*2t/);
assert.match(check(tasks[2],['I=2']).message, /обратная/);
assert.match(check(tasks[3],['v=25']).hint, /квадрата скорости/);
assert.match(check(tasks[3],['v=-5']).message, /вне/);
for (const [n,task] of tasks.entries()) {
  const v = task.variable;
  const [a,b] = task.answer;
  const factor = '(' + b + '*' + v + '-' + a + ')';
  // Exact set equality with all second integer roots in a range.
  for (let k = -12; k <= 12; k++) {
    const only = k < 0 || k*b === a;
    expect(n,only ? 'next' : 'wrong',[factor+'*('+v+'-('+k+'))=0'],only ? undefined : 0);
    if (k) expect(n,'solved',[k+'*('+task.start.replace('=',')='+k+'*(')+')', v+'='+a+'/'+b]);
  }
}
expect(0,'unsupported',['9*((10^8)^8)^3*10^6*t=0'],0);
expect(0,'unsupported',['t*(((10^8)^6)^4)*9999999=0'],0);
const roots = [-12,-2,-1,0,1,2,3,10,12,13,34];
for (const [n, task] of tasks.entries()) {
  const x = task.variable;
  const goal = 2*task.answer[0] / task.answer[1];
  expect(n,'next',[task.start]);
  for (const k of [-3,0,2]) for (const r of roots) for (const s of roots) {
    const allowed = [...new Set([r,s].filter(z => z >= 0))];
    const ok = k !== 0 && allowed.length === 1 && allowed[0] === goal;
    const factored = k+'*(2'+x+'-('+r+'))*(2'+x+'-('+s+'))=0';
    const expanded = 4*k+x+'²+('+(-2*k*(r+s))+')'+x+'+('+k*r*s+')=0';
    for (const line of [factored, expanded]) expect(n, ok ? 'next' : 'wrong', [line], ok ? undefined : 0);
  }
}
console.log('steps algebra passed:', cases);

function key(text,a,b,key,want,pos) {
  const edit = insertKey(text,a,b,key);
  const changed = edit.replacement === undefined ? text : text.slice(0,edit.a)+edit.replacement+text.slice(edit.b);
  assert.equal(changed,want);
  assert.equal(edit.pos,pos);
}
key('2+3',0,3,'²','(2+3)²',6);
key('2+3',0,3,'^','(2+3)^',6);
key('t=2+3',2,5,'root','t=√(2+3)',8);
key('I=1',2,3,'fraction','I=(1)/()',7);
key('t=',2,2,'fraction','t=()/()',3);
key('t=',2,2,'root','t=√()',4);
key('t=6',2,3,'back','t=',2);
key('t=6',3,3,'back','t=',2);
key('t=6',0,0,'left','t=6',0);
key('t=6',3,3,'right','t=6',3);
key('t=6',1,3,'right','t=6',3);
key('t=6',1,3,'left','t=6',1);
assert.equal(insertKey('1'.repeat(120),0,0,'root').full, true);
console.log('steps keypad passed: 13');
