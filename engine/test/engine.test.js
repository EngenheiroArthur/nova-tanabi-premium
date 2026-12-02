// Testes básicos do motor: node engine/test/engine.test.js
const E=require('../engine.js');const assert=require('assert');
const h=require('./hist-1-3839.json');
assert.strictEqual(E.TOTAL,3268760);
assert.strictEqual(E.csnOf(E.toMask([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15])),1);
assert.strictEqual(E.csnOf(E.toMask([11,12,13,14,15,16,17,18,19,20,21,22,23,24,25])),3268760);
const m=E.toMask(h[0]);assert.deepStrictEqual(E.toNums(m),h[0]);assert.strictEqual(E.pc(m),15);
// 5 fixas + 10 variáveis escolhendo 10 = 1 jogo; 5 fixas + 12 variáveis = C(12,10)=66 jogos sem filtros
const fx=E.toMask([1,2,3,4,5]);const vb=[6,7,8,9,10,11,12,13,14,15,16,17].map(n=>E.B(n));
const out=E.run({grp:[],ac:[],hist:new Uint32Array(0)},0,0,1,fx,vb);assert.strictEqual(out.length/2,66);
// fechamento 14 pontos cobre todos os jogos
const A=new Uint32Array(66);for(let i=0;i<66;i++)A[i]=out[i*2];
const R=E.reduce14(A,vb);
for(const a of A)assert.ok([...R].some(i=>E.pc(a&A[i])>=14));
console.log('ok: motor passou nos testes ('+R.length+' jogos cobrem 66 com garantia 14)');
