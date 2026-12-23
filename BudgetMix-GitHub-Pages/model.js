/* Two-task illustration of BudgetMix (Eqs. 5–11). None of these initial
   parameters or synthetic evaluations are experimental results. */
const BudgetLab = (() => {
  const logistic = x => 1 / (1 + Math.exp(-x));
  const logit = p => Math.log(p / (1-p));
  const dot = (a,b) => a.reduce((sum,x,j) => sum + x*b[j],0);
  const multiply = (m,v) => m.map(row => dot(row,v));
  const idx = [0,1,2], tasks = [0,1];
  const maxRounds = 10;
  const features = (n,k) => [1,1-1/Math.sqrt(1+n[k]/12),Math.log1p(n[1-k]/25)];
  const initial = [.34,.2];
  const truth = [[logit(initial[0]),3.9,.32],[logit(initial[1]),4.5,.38]];
  const prior = [[logit(initial[0]),3.7,.26],[logit(initial[1]),4.3,.3]];
  const precision = [1/.35**2,1/.64**2,1/.16**2];
  const newRun = () => [{n:[0,0],p:initial.slice(),cost:0}];

  // Positive definite Hessian with diagonal prior precision.
  function inverse(m) {
    const [[a,b,c],[,d,e],[,,f]] = m;
    const det = a*(d*f-e*e)-b*(b*f-c*e)+c*(b*e-c*d);
    return [[d*f-e*e,c*e-b*f,b*e-c*d],[c*e-b*f,a*f-c*c,b*c-a*e],
      [b*e-c*d,b*c-a*e,a*d-b*b]].map(row=>row.map(x=>x/det));
  }
  function fit(rows,k) {
    let mean=prior[k].slice(), covariance;
    for (let pass=0;pass<8;pass++) {
      const gradient=idx.map(i=>(prior[k][i]-mean[i])*precision[i]);
      const H=idx.map(i=>idx.map(j=>i===j ? precision[i] : 0));
      rows.forEach(row=>{
        const x=features(row.n,k), p=logistic(dot(mean,x));
        for(const i of idx) {
          gradient[i]+=100*(row.p[k]-p)*x[i];
          for(const j of idx) H[i][j]+=100*p*(1-p)*x[i]*x[j];
        }
      });
      covariance=inverse(H);
      mean=multiply(covariance,gradient).map((step,i)=>mean[i]+step);
      mean[1]=Math.max(0,mean[1]);
    }
    return {mean,covariance};
  }
  // Fixed random numbers avoid jitter when readers return a slider to its old value.
  function stream(seed) {
    let s=seed;
    return () => ((s=Math.imul(s,1664525)+1013904223>>>0)+.5)/4294967296;
  }
  const rand=stream(418);
  const draws=Array.from({length:400},()=>{
    const scale=Math.sqrt(-2*Math.log(rand())), u=2*Math.PI*rand();
    return [scale*Math.cos(u),scale*Math.sin(u)];
  });
  function predict(model,n,target) {
    const estimates=tasks.map(k=>{
      const x=features(n,k), mu=dot(x,model[k].mean);
      const sd=Math.sqrt(dot(x,multiply(model[k].covariance,x)));
      // A normal draw of the projected logit has the same marginal as projecting a parameter draw.
      return draws.map(z=>logistic(mu+sd*z[k]));
    });
    const joint=draws.filter((_,i)=>estimates[0][i]>=target && estimates[1][i]>=target).length/draws.length;
    const mean=estimates.map(v=>v.reduce((s,a)=>s+a,0)/v.length);
    const low=estimates.map(v=>v.slice().sort((a,b)=>a-b)[19]);
    return {joint,mean,low};
  }
  function progress(rows,k) {
    const data=rows.slice(-4), n=data.map(r=>r.n[k]);
    if(new Set(n).size<3) return 0;
    const center=n.reduce((a,b)=>a+b)/n.length;
    return Math.max(0,data.reduce((v,r,i)=>v+(n[i]-center)*r.p[k],0)/
      n.reduce((v,count)=>v+(count-center)**2,0));
  }
  function choose(rows,budget,price,target) {
    const current=rows.at(-1);
    if(current.p.every(p=>p>=target) || rows.length>maxRounds) return null;
    const model=tasks.map(k=>fit(rows,k));
    const slopes=tasks.map(k=>progress(rows,k)), vmax=Math.max(...slopes);
    const gap=p=>Math.max(0,target-p);
    const bonuses=tasks.map(k=>{
      const slow=vmax && current.p[k]<target ? 1-slopes[k]/vmax : 0;
      return .016*slow+.022*gap(current.p[k])/target;
    });
    // Require one demo per source and allow up to one unused unit (Appendix B).
    const candidates=[];
    for(const cost of [budget,budget-1]) {
      for(let stack=1;stack*price<cost;stack++) {
        const m=[cost-stack*price,stack], n=tasks.map(k=>current.n[k]+m[k]);
        candidates.push({m,n,cost,...predict(model,n,target)});
      }
    }
    const confident=candidates.filter(c=>c.joint>=.95);
    const pool=confident.length ? confident : candidates;
    for(const c of pool) {
      const gain=tasks.reduce((acc,k)=>acc+(confident.length ? c.mean[k]-current.p[k]
        : gap(current.p[k])-gap(c.low[k])),0)/2;
      c.utility=(gain+dot(c.m,bonuses)/(c.m[0]+c.m[1]))/c.cost;
    }
    return pool.sort((a,b)=>b.utility-a.utility || (b.mean[0]+b.mean[1])-(a.mean[0]+a.mean[1]) || a.cost-b.cost)[0];
  }
  function evaluate(rows,batch) {
    const n=batch.n, random=stream(773+31*rows.length);
    const p=tasks.map(k=>{
      const probability=logistic(dot(truth[k],features(n,k)));
      let wins=0;
      for(let trial=0;trial<100;trial++) if(random()<probability)wins++;
      return wins/100;
    });
    return [...rows,{n,p,cost:rows.at(-1).cost+batch.cost}];
  }
  return {choose,evaluate,newRun,maxRounds};
})();
if (typeof module!=='undefined') module.exports=BudgetLab;
