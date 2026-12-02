// Motor de filtros e fechamento extraído do artefato pessoal 'Lotofácil Filtros' v1.5.
// Será portado para TypeScript e rodará no servidor (a lógica não vai para o app do assinante).
const B=n=>1<<(25-n);
const pc=x=>{x-=(x>>>1)&0x55555555;x=(x&0x33333333)+((x>>>2)&0x33333333);return(((x+(x>>>4))&0x0F0F0F0F)*0x01010101)>>>24};
const toMask=a=>a.reduce((m,n)=>m|B(n),0);
const toNums=m=>{const r=[];for(let n=1;n<=25;n++)if(m&B(n))r.push(n);return r};
function stats(m){let s=0,run=0,best=0,lo=0,hi=0,pairs=0;for(let n=1;n<=25;n++){if(m&B(n)){s+=n;run++;if(run>1)pairs++;if(run>best)best=run;if(!lo)lo=n;hi=n}else run=0}return{s,best,pairs,amp:hi-lo}}
const CT=[];for(let n=0;n<=25;n++){CT[n]=[];for(let k=0;k<=25;k++)CT[n][k]=k===0?1:n===0?0:CT[n-1][k-1]+CT[n-1][k]}
const Cnk=(n,k)=>k<0||k>n?0:CT[n][k];
const TOTAL=3268760;
// CSN = posição lexicográfica da combinação (1 = 01..15, 3268760 = 11..25)
function csnOf(m){let r=0,prev=0,i=0;for(let n=1;n<=25;n++)if(m&B(n)){for(let v=prev+1;v<n;v++)r+=Cnk(25-v,14-i);prev=n;i++}return r+1}
// F = {grp:[[mask,min,max]], soma, seq, amp, csn, ac:[[k,min,max]], hist}; fx = máscara das fixas; vb = máscaras das variáveis
function run(F,tol,w,W,fx,vb,onProg){
 const out=[],nv=vb.length,k=15-pc(fx);if(k<0||k>nv)return out;
 const g=F.grp,ng=g.length,H=F.hist,nh=H.length,ac=F.ac,tot=Cnk(nv,k);
 const acMax=new Int32Array(16).fill(1e9),acMin=new Int32Array(16);for(const[a,b,c]of ac){acMin[a]=b;acMax[a]=c}
 const useAc=ac.length>0,cnt=new Int32Array(16);
 let s=k?(1<<k)-1:0,idx=0;const lim=k?1<<nv:1;
 while(s<lim&&idx<tot){
  if(idx%W===w){
   let m=fx,t=s;while(t){const b=t&-t;m|=vb[31-Math.clz32(b)];t^=b}
   let fail=0;
   for(let i=0;i<ng;i++){const c=pc(m&g[i][0]);if(c<g[i][1]||c>g[i][2]){if(++fail>tol)break}}
   let csn=0;
   if(fail<=tol){
    if(F.csn){csn=csnOf(m);if(csn<F.csn[0]||csn>F.csn[1])fail++}
    if(fail<=tol&&(F.soma||F.seq||F.amp)){const t=stats(m);
     if(F.soma&&(t.s<F.soma[0]||t.s>F.soma[1]))fail++;
     if(F.seq){const q=F.seqP?t.pairs:t.best;if(q<F.seq[0]||q>F.seq[1])fail++}
     if(F.amp&&(t.amp<F.amp[0]||t.amp>F.amp[1]))fail++}
    if(fail<=tol&&useAc){cnt.fill(0);let bad=false;
     for(let j=0;j<nh;j++){const h=pc(m&H[j]);if(++cnt[h]>acMax[h]){bad=true;break}}
     if(!bad){for(const[a]of ac)if(cnt[a]<acMin[a]){bad=true;break}}
     if(bad)fail++}
    if(fail<=tol)out.push(m,csn||csnOf(m))}
  }
  if(!k)break;
  const t=s&-s,r=s+t;s=r|(((s^r)>>>2)/t);idx++;
  if(onProg&&(idx&0x3ffff)<W)onProg(idx/tot,out.length/2)}
 return out}
// Fechamento 14 pontos: escolhe, entre as aprovadas A (máscaras), um subconjunto tal que toda aprovada
// tenha ao menos uma escolhida com 14+ dezenas em comum (troca de 1 variável). Guloso com fila por baldes.
function reduce14(A,vb,onProg){
 const N=A.length;if(!N)return new Int32Array(0);let size=1;while(size<N*2)size<<=1;const K=new Uint32Array(size),V=new Int32Array(size),mk=size-1;
 const h=m=>(Math.imul(m,0x9E3779B1)>>>0)&mk;
 for(let i=0;i<N;i++){let p=h(A[i]);while(K[p])p=(p+1)&mk;K[p]=A[i];V[p]=i}
 const get=m=>{let p=h(m);while(K[p]){if(K[p]===m)return V[p];p=(p+1)&mk}return -1};
 const nv=vb.length,ins=new Uint32Array(nv),outs=new Uint32Array(nv),cov=new Uint8Array(N);
 function nb(i,cb){const m=A[i];cb(i);let a=0,o=0;for(let t=0;t<nv;t++){const b=vb[t];if(m&b)ins[a++]=b;else outs[o++]=b}
  for(let x=0;x<a;x++)for(let y=0;y<o;y++){const j=get(m^ins[x]^outs[y]);if(j>=0)cb(j)}}
 let sc=0;const cnt=j=>{if(!cov[j])sc++};const score=i=>{sc=0;nb(i,cnt);return sc};
 const bk=[];let top=0;for(let i=N-1;i>=0;i--){const s=score(i);(bk[s]||(bk[s]=[])).push(i);if(s>top)top=s}
 const out=[];let covered=0;const mark=j=>{if(!cov[j]){cov[j]=1;covered++}};
 for(let b=top;b>0&&covered<N;b--){const q=bk[b];if(!q)continue;
  while(q.length&&covered<N){const i=q.pop();const s=score(i);if(!s)continue;
   if(s===b){out.push(i);nb(i,mark);if(onProg&&(out.length&255)===0)onProg(covered/N)}else(bk[s]||(bk[s]=[])).push(i)}}
 return Int32Array.from(out)}
// Estilo COLOGA: fecha a matriz inteira (garantia 14 se 15 dentro da matriz) e depois aplica os filtros nos jogos do fechamento
function coloStyle(F,tol,fx,vb,onProg){
 const all=run({grp:[],ac:[],hist:new Uint32Array(0)},0,0,1,fx,vb);const M=new Uint32Array(all.length/2);for(let i=0;i<M.length;i++)M[i]=all[i*2];
 const R=reduce14(M,vb,p=>onProg&&onProg(p*0.9));const cover=new Uint32Array(R.length);for(let i=0;i<R.length;i++)cover[i]=M[R[i]];
 const out=[];for(const m of cover){const o=run(F,tol,0,1,m,[]);if(o.length)out.push(o[0],o[1])}
 return{out:Uint32Array.from(out),cover:cover.length,matrix:M.length}}
module.exports={B,pc,toMask,toNums,stats,Cnk,TOTAL,csnOf,run,reduce14,coloStyle};
