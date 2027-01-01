export const FIELDS=['session','zone','distance_m','level_dbfs','noise_dbfs','clipping_pct','reverb_proxy','obstruction','retest'];
export const FEATURES=['distance_m','level_dbfs','noise_dbfs','clipping_pct','reverb_proxy','obstruction'];
const BOUNDS=[[0,100],[-100,0],[-100,0],[0,100],[0,1],[0,1]];
const NAME=/^[A-Za-z0-9_-]{1,32}$/;
export const sigmoid=z=>1/(1+Math.exp(-Math.max(-40,Math.min(40,z))));
export function validate(raw,requireLabel=true){
 const session=String(raw.session??'').trim(),zone=String(raw.zone??'').trim();
 if(!NAME.test(session)||!NAME.test(zone))throw Error('Use anonymous session and zone codes: letters, digits, _ or -, up to 32 characters.');
 const out={session,zone};
 FEATURES.forEach((f,i)=>{const v=raw[f],n=Number(v);if(v===undefined||v===null||String(v).trim()===''||!Number.isFinite(n)||n<BOUNDS[i][0]||n>BOUNDS[i][1]||(f==='obstruction'&&!Number.isInteger(n)))throw Error('Invalid '+f+' (range '+BOUNDS[i].join(' to ')+').');out[f]=n;});
 if(requireLabel){if(!['0','1'].includes(String(raw.retest).trim()))throw Error('retest must be 0 (heard) or 1 (repeat check).');out.retest=Number(raw.retest);}
 return out;
}
export function parseCSV(text){
 if(typeof text!=='string'||text.length>2e6)throw Error('CSV must be text under 2 MB.');
 const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
 const header=lines.shift()?.split(',').map(x=>x.trim());
 if(!header||header.length!==FIELDS.length||!FIELDS.every((x,i)=>header[i]===x))throw Error('CSV header must match the downloaded template exactly.');
 if(lines.length>5000)throw Error('Maximum 5000 readings.');
 if(!lines.length)throw Error('CSV has no readings.');
 const keys=new Set();return lines.map((line,i)=>{try{const vals=line.split(',').map(x=>x.trim());if(vals.length!==FIELDS.length)throw Error('Expected '+FIELDS.length+' comma-separated values. No quoted strings.');const r=validate(Object.fromEntries(FIELDS.map((f,j)=>[f,vals[j]])));const k=r.session+'/'+r.zone;if(keys.has(k))throw Error('Duplicate session/zone.');keys.add(k);return r;}catch(e){throw Error('Row '+(i+2)+': '+e.message)}});
}
export function csv(rows){return FIELDS.join(',')+'\n'+rows.map(r=>FIELDS.map(f=>r[f]).join(',')).join('\n')+'\n'}
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
export function groupSplit(rows){
 const ids=[...new Set(rows.map(r=>r.session))].sort();
 if(ids.length<5)throw Error('Add at least 5 distinct anonymous soundcheck sessions.');
 const hold=new Set(ids.slice(-Math.max(1,Math.ceil(ids.length*.25))));
 const train=rows.filter(r=>!hold.has(r.session)),test=rows.filter(r=>hold.has(r.session));
 if(train.length<16||test.length<4)throw Error('Need at least 16 training and 4 holdout zone readings.');
 if(new Set(train.map(r=>r.retest)).size!==2)throw Error('Training needs both operator verdicts.');
 return{train,test,trainSessions:ids.filter(x=>!hold.has(x)),testSessions:[...hold]};
}
export function fit(rows){
 const means=FEATURES.map(f=>mean(rows.map(r=>r[f])));
 const scales=FEATURES.map((f,i)=>Math.sqrt(mean(rows.map(r=>(r[f]-means[i])**2)))||1);
 const X=rows.map(r=>[1,...FEATURES.map((f,i)=>(r[f]-means[i])/scales[i])]);
 const w=Array(7).fill(0);const lambda=.07;
 for(let t=0;t<350;t++){
  const g=Array(7).fill(0);for(let i=0;i<X.length;i++){const e=sigmoid(X[i].reduce((s,x,j)=>s+x*w[j],0))-rows[i].retest;X[i].forEach((x,j)=>g[j]+=e*x);}
  w.forEach((v,j)=>w[j]-=.2*(g[j]/X.length+(j?lambda*v:0)));
 }
 return{means,scales,w,prevalence:mean(rows.map(r=>r.retest)),min:FEATURES.map(f=>Math.min(...rows.map(r=>r[f]))),max:FEATURES.map(f=>Math.max(...rows.map(r=>r[f])))};
}
export function predict(model,r){
 const terms=FEATURES.map((f,i)=>({feature:f,value:((r[f]-model.means[i])/model.scales[i])*model.w[i+1],outside:r[f]<model.min[i]||r[f]>model.max[i]}));
 const prob=sigmoid(model.w[0]+terms.reduce((s,t)=>s+t.value,0));
 return{prob,terms:[...terms].sort((a,b)=>Math.abs(b.value)-Math.abs(a.value)),outside:terms.some(t=>t.outside)};
}
export function evaluate(preds,ys){
 const n=ys.length;let tp=0,tn=0,fp=0,fn=0,brier=0;preds.forEach((p,i)=>{brier+=(p-ys[i])**2;const y=ys[i],q=p>=.5?1:0;if(q&&y)tp++;else if(!q&&!y)tn++;else if(q)fp++;else fn++;});
 return{n,accuracy:(tp+tn)/n,brier:brier/n,recall:tp+fn?tp/(tp+fn):null,tp,tn,fp,fn};
}
export function trainAndEvaluate(rows){
 const s=groupSplit(rows),m=fit(s.train),preds=s.test.map(r=>predict(m,r).prob),ys=s.test.map(r=>r.retest);
 return{...s,model:m,metrics:evaluate(preds,ys),baseline:evaluate(ys.map(()=>m.prevalence),ys)};
}
export function demo(){
 let seed=81123;
 function random(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;}
 const round=(x,p=1)=>Number(x.toFixed(p)),out=[];
 for(let n=1;n<=24;n++)for(let z=0;z<6;z++){
 const distance=2+z*3.5+random()*5,noise=-56+random()*20+(n%5===0?7:0),level=-16-z*2+random()*9-7,clip=random()<.17?random()*7:random()*.9,rev=random()*.8+.1,obs=random()<.19?1:0;
 const logit=-.6+.12*(distance-10)-.1*(level-noise-20)+.25*clip+1.9*(rev-.5)+1.4*obs+(random()-.5);
 out.push(validate({session:'S'+String(n).padStart(2,'0'),zone:'Z'+(z+1),distance_m:round(distance),level_dbfs:round(level),noise_dbfs:round(noise),clipping_pct:round(clip,2),reverb_proxy:round(rev,2),obstruction:obs,retest:random()<sigmoid(logit)?1:0}));
 }return out;
}
