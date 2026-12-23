'use strict';
const $ = id => document.getElementById(id);
const percent = x => Math.round(100*x)+'%';
const fmt = x => x.toLocaleString('en-US');
const pressed = (box,i) => [...box.children].forEach((button,j)=>button.setAttribute('aria-pressed',String(i===j)));
const choices = (box,labels,active,cb) => {
  box.replaceChildren(...labels.map((label,j)=>{
    const button=document.createElement('button');
    button.textContent=label;
    button.type='button';
    button.addEventListener('click',()=>{pressed(box,j); cb(j);});
    return button;
  }));
  pressed(box,active);
  cb(active);
};

// A short excerpt from the BudgetMix trial in the comparison video.
const preview=$('preview'), toggle=$('toggle-preview');
const prefersStill=matchMedia('(prefers-reduced-motion: reduce)');
let holdPreview=prefersStill.matches, previewVisible=false;
function previewIcon(){
  const action=preview.paused?'Play':'Pause';
  toggle.setAttribute('aria-label',action+' cube lifting preview');
  toggle.title=action;
  toggle.querySelector('use').setAttribute('href',preview.paused?'#movie':'#pause');
}
function updatePreview(){
  if(holdPreview || document.hidden || !previewVisible) preview.pause();
  else preview.play().catch(previewIcon);
}
preview.addEventListener('playing',previewIcon);
preview.addEventListener('pause',previewIcon);
toggle.addEventListener('click',()=>{
  holdPreview=!preview.paused;
  updatePreview();
});
if('IntersectionObserver' in window) {
  new IntersectionObserver(([entry])=>{
    previewVisible=entry.isIntersecting;
    updatePreview();
  }).observe(preview);
} else {previewVisible=true;updatePreview();}
document.addEventListener('visibilitychange',updatePreview);

// Plot measured and predicted success within this illustration only.
function drawLearningPlot(rows,forecast,goal) {
  const maxX=Math.max(1,rows.length-(forecast?0:1));
  const x=i=>54+340*i/maxX, y=p=>17+173*(1-p);
  let graph='';
  for(let j=0;j<=4;j++){
    const pos=y(j/4);
    graph+='<path stroke="#d9dce0" d="M54 '+pos+' h340"/><text text-anchor="end" x="45" y="'+(pos+5)+'">'+j*25+'%</text>';
  }
  for(let j=0;j<=maxX;j++){
    graph+='<text text-anchor="middle" x="'+x(j)+'" y="208">'+j+'</text>';
  }
  graph+='<text x="224" y="231" text-anchor="middle">Collection round</text>';
  graph+='<path stroke="#646869" stroke-width="1.6" stroke-dasharray="3 4" d="M54 '+y(goal)+' H394"/>';
  const last=rows.length-1, now=rows[last].p, end=forecast?.mean||now;
  const points=end.map(y);
  const sep=Math.abs(points[1]-points[0]);
  if(sep<19){
    const top=points[0]<=points[1]?0:1;
    points[top]=Math.max(9,(points[0]+points[1])/2-10);
    points[1-top]=points[top]+20;
  }
  const descriptions=[];
  ['var(--blue)','var(--orange)'].forEach((color,k)=>{
    const positions=rows.map((r,i)=>x(i)+','+y(r.p[k]));
    const labelX=x(last+(forecast?1:0));
    graph+='<g stroke="'+color+'" stroke-width="2.6" fill="none">';
    if(rows.length>1) graph+='<polyline points="'+positions.join(' ')+'"/>';
    if(forecast)graph+='<path stroke-dasharray="6 4" d="M'+positions[last]+' L'+labelX+','+y(end[k])+'"/><circle cx="'+labelX+'" cy="'+y(end[k])+'" r="4" fill="white"/>';
    graph+=rows.map((r,i)=>'<circle cx="'+x(i)+'" cy="'+y(r.p[k])+'" r="3" fill="'+color+'"><title>Round '+i+' · '+percent(r.p[k])+'</title></circle>').join('');
    graph+='</g><text font-weight="bold" style="stroke:#fff;stroke-width:4;paint-order:stroke" x="'+(labelX+11)+'" y="'+(points[k]+5)+'" fill="'+color+'">'+percent(end[k])+'</text>';
    descriptions.push((k?'Stacking':'Pickup')+' '+percent(now[k])+(forecast?', predicted '+percent(end[k]):''));
  });
  $('learning-plot').innerHTML=graph;
  $('learning-plot').setAttribute('aria-label',descriptions.join('. ')+'. Target '+percent(goal)+'.');
}
// Live allocation illustration
let historyRows=BudgetLab.newRun(), recommendation;
function renderLab() {
  const active=historyRows.at(-1), round=historyRows.length-1;
  const [budget,price,targetValue]=['budget','price','target'].map(id=>{
    const slider=$(id), value=Number(slider.value);
    slider.style.setProperty('--fill',percent((value-slider.min)/(slider.max-slider.min)));
    const label=id==='target'?value+'%':value+(value===1?' unit':' units');
    $(id+'-val').textContent=label;
    slider.setAttribute('aria-valuetext',label);
    return value;
  });
  const goal=targetValue/100;
  recommendation=BudgetLab.choose(historyRows,budget,price,goal);
  const done=!recommendation, hit=active.p.every(v=>v>=goal);
  const [a,b]=recommendation?.m||[0,0];
  drawLearningPlot(historyRows,recommendation,goal);
  $('collect').disabled=done;
  $('collect').textContent=done?(hit?'Targets met':'Run complete'):'Collect batch';
  $('round').innerHTML=done?'<b>After '+round+(round===1?' round':' rounds')+'</b>':'<b>Round '+(round+1)+'</b>';
  $('note').textContent=done
    ? '· '+active.cost+' units spent. '+(hit?'Both tasks reached the target.':'The ten-round limit was reached.')+' Reset to try again.'
    : '· BudgetMix recommends '+a+' pickup and '+b+' stacking demonstrations for '+recommendation.cost+' units.'+(round?' You’ve spent '+active.cost+' units so far.':'');
}
['budget','price','target'].forEach(id=>$(id).addEventListener('input',renderLab));
$('collect').addEventListener('click',()=>{
  if(recommendation)historyRows=BudgetLab.evaluate(historyRows,recommendation);
  renderLab();
});
$('reset').addEventListener('click',()=>{
  historyRows=BudgetLab.newRun();
  ['budget','price','target'].forEach(id=>{$(id).value=$(id).defaultValue;});
  renderLab();
});
renderLab();

// Measured results. Values in different panels use the metrics reported
// in the respective figures. A null entry marks a missed joint target.
const baseline=['BudgetMix','Equal spend','Equal count'];
const colors={'BudgetMix':'var(--blue)','Equal spend':'#9ba7ba','Equal count':'#202839','Failure-targeted':'#697990'};
const experiments=[
  {
    name:'Peg insertion',images:[7,8,9],alt:['Left starting region','Middle starting region','Right starting region'],
    title:'Three starting regions',intro:'The robot must insert a peg successfully in at least 50% of trials from each starting region. Choose the cost per demonstration for the left, middle and right regions.',
    options:[
      {label:'2 : 2 : 1',data:[700,1000,1100],metric:'Collection cost at 50% success',text:'BudgetMix spent <b>36.4% less</b> than equal count and 30% less than equal spend. It directed 378 of its 700 units to the right region.',ref:'Figure 1 · Cumulative cost units',page:1},
      {label:'8 : 8 : 1',saved:[49.1,14.4],text:'BudgetMix saved <b>49.1%</b> compared with equal count when right-region data cost one eighth as much.'},
      {label:'4 : 1 : 4',saved:[24.5,40.2],text:'A cheaper middle region let BudgetMix save <b>40.2%</b> relative to equal spending.'},
      {label:'1 : 4 : 4',saved:[-.7,null],text:'Equal count cost slightly less. Equal spend missed the target, so its savings comparison is undefined.'},
      {label:'4 : 2 : 1',saved:[28.5,-24.9],text:'BudgetMix beat equal count but cost <b>24.9% more</b> than equal spend.'}
    ]
  },
  {
    name:'Cube manipulation',images:[0,1,2],alt:['Push','Pick','Stack'],
    title:'Push, pick and stack',intro:'Each demonstration costs one unit. Change the three success targets, in the order push, pick and stack.',
    options:[
      ['50% each',[279,281,320],['29','58','55'],'At a common 50% target, BudgetMix used <b>12.8% fewer</b> demonstrations than equal count.'],
      ['25% each',[130,131,144],['28','29','0'],'At the easier target, BudgetMix and failure-targeted collection differed by one demonstration on average.'],
      ['60 / 50 / 40%',[442,781,832],['1','189','147'],'With the highest target on pushing, BudgetMix used <b>390 fewer</b> demonstrations than equal count on average.'],
      ['40 / 60 / 50%',[279,315,320],['28','29','55'],'With pickup as the most demanding task, BudgetMix reached the targets at a mean cost of <b>279</b>.'],
      ['50 / 40 / 60%',[263,365,400],['29','58','28'],'With the highest target on stacking, BudgetMix used <b>34.3% fewer</b> demonstrations than equal count.']
    ].map(([label,data,sd,text])=>({label,data,sd,text,metric:'Demonstrations to reach all targets',methods:['BudgetMix','Failure-targeted','Equal count'],ref:'Table II · Mean ± sample SD across three seeds',page:7}))
  },
  {
    name:'Operator skill',images:[3],alt:['Novice and proficient can manipulation'],
    title:'Can lifting',intro:'A single policy must lift a can with 50% success. The cost ratio compares novice and proficient demonstrations.',
    options:[
      {label:'587 : 350',saved:[50.8,31.4],text:'When prices reflect average demonstration length, BudgetMix saves <b>50.8%</b> compared with equal count.'},
      {label:'1 : 2',saved:[40,0],text:'When proficient demonstrations cost twice as much, BudgetMix matches equal spend and saves <b>40%</b> over equal count.'}
    ]
  },
  {
    name:'Sim to real',images:[4,5],alt:['Simulated cube lift','Real-world cube lift'],
    title:'Learning to lift a cube',intro:'The policy must reach 90% success. Change the cost ratio between simulated and real-world demonstrations.',
    options:[1,2,5].map(ratio=>({label:'1 : '+ratio,saved:ratio===1?[0]:[25,25],text:ratio===1?'At equal prices, BudgetMix and equal count reached the target at the same cost.':'With real demonstrations costing '+ratio+' times as much as simulated ones, BudgetMix saved <b>25%</b> over both baselines.'}))
  },
  {
    name:'LIBERO',images:[13,14,15],alt:['Bowl task illustration','Push task illustration','Drawer task illustration'],
    title:'Bowl, push and drawer',intro:'SmolVLA must reach 75% success on all three tasks. The images show the three starting scenes.',
    options:[{label:'',data:[30,null],cap:75,methods:['BudgetMix','Equal count'],metric:'Collection cost at 75% success',text:'At both tested price ratios (1 : 1 : 1 and 1 : 1 : 2), BudgetMix succeeded at <b>30 units</b>. Equal count missed at the 75-unit budget cap.',ref:'Section IV.D · Cumulative cost units',page:8}]
  }
];
function plot(opt) {
  const saved=!!opt.saved, values=opt.saved||opt.data;
  const methods=saved?['vs. equal count','vs. equal spend']:opt.methods||baseline;
  const max=saved?55:opt.cap||Math.max(...values);
  $('metric').textContent=opt.metric||'BudgetMix cost savings';
  $('plot').innerHTML=values.map((v,i)=>{
    const missed=v===null;
    let number=missed?(opt.cap?'Missed at '+opt.cap:'Target missed'):
      saved?(v>0?'+':'')+v.toFixed(1)+'%':fmt(v)+(opt.sd?' ± '+opt.sd[i]:'');
    let color=saved?(v<0?'#ad5733':'var(--blue)'):colors[methods[i]];
    let width=missed?(opt.cap?100:0):Math.abs(v)/max*100;
    return '<div class="value"><span>'+methods[i]+'</span><b>'+number+'</b></div>'+
      '<div class="rail '+(missed?'missed':'')+'" aria-hidden="true"><i style="--color:'+color+';width:'+width+'%"></i></div>';
  }).join('');
  $('finding').innerHTML=opt.text;
  $('reference').textContent=opt.ref||'Figure 4 · Positive values mean lower collection cost';
}
function selectExperiment(i){
  const e=experiments[i];
  $('scenes').innerHTML=e.images.map((n,i)=>'<img loading="lazy" src="media/'+String(n).padStart(3,'0')+'.png" width="112" height="112" alt="'+e.alt[i]+'">').join('');
  $('study-title').textContent=e.title;
  $('study-intro').textContent=e.intro;
  if(e.options.length>1)choices($('conditions'),e.options.map(o=>o.label),0,j=>plot(e.options[j]));
  else {$('conditions').replaceChildren();plot(e.options[0]);}
}
choices($('experiments'),experiments.map(e=>e.name),0,selectExperiment);

document.querySelectorAll('a[data-study]').forEach(a=>a.addEventListener('click',()=>{
  $('experiments').children[Number(a.dataset.study)].click();
}));

// Figure 3. Success counts by checkpoint, with 6 banana and 9 tube trials.
const banana=[5,9,9,1,1];
const counts=[[[0,6],[3,6],[2,6],[6,6],[5,6]],[[0,6],[0,5],[0,6],[4,6],[2,6]]];
function checkpoint(i){
  const n=banana[i], total=banana.slice(0,i+1).reduce((x,y)=>x+y);
  $('schedule').innerHTML='<div class="batch-names"><span><i class="dot"></i>Banana <b>'+n+'</b></span><span><i class="dot orange"></i>Tube <b>'+(10-n)+'</b></span></div>'+
    '<div class="batch-bar" aria-hidden="true"><i style="width:'+10*n+'%"></i><i style="width:'+10*(10-n)+'%"></i></div>'+
    '<p>BudgetMix batch '+(i+1)+' of 5. So far, it has collected '+total+' banana and '+(10*(i+1)-total)+' tube demonstrations. Equal count collects five of each per batch.</p>';
  const rates=counts.map(schedule=>schedule[i]);
  const td=s=>'<span role="cell">'+s+'</span>';
  $('observed').setAttribute('role','table');
  $('observed').setAttribute('aria-label','Success after '+10*(i+1)+' demonstrations');
  $('observed').innerHTML='<div class="table-row" role="row">'+['Method','Banana','Tube','Mean'].map(s=>'<span role="columnheader">'+s+'</span>').join('')+'</div>'+
    rates.map(([a,b],j)=>'<div class="table-row" role="row">'+td(j?'Equal count':'BudgetMix')+td(a+' / 6')+td(b+' / 9')+td(((a/6+b/9)*50).toFixed(1).replace(/\.0$/,'')+'%')+'</div>').join('');
  $('g1-note').textContent=i===4?'Each task counts equally in the mean. At 50 demonstrations, the largest gap to target was 23.3 percentage points for BudgetMix and 56.7 for equal count.':'Counts show successes out of all trials at this checkpoint. The mean weights the two tasks equally.';
}
choices($('checkpoints'),[10,20,30,40,50],4,checkpoint);

// Keep the paper frames visible until a real, playable recording is available.
function tryVideo(slot) {
  const clip=slot.dataset.clip;
  const video=document.createElement('video');
  video.setAttribute('aria-label',slot.nextElementSibling.querySelector('h3').textContent+' on Unitree G1');
  video.controls=true;
  video.playsInline=true;
  video.preload='metadata';
  video.addEventListener('loadedmetadata',()=>{
    if(!video.videoWidth) return;
    const stills=[...slot.children];
    const status=slot.nextElementSibling.querySelector('.media-status');
    video.addEventListener('error',()=>{
      slot.replaceChildren(...stills);
      status.textContent='Video unavailable';
      document.querySelector('.footage-note').hidden=false;
    },{once:true});
    slot.replaceChildren(video);
    status.textContent='';
    document.querySelector('.footage-note').hidden=!document.querySelector('.recording figure');
  },{once:true});
  video.src='media/'+clip+'.mp4';
}
const slots=document.querySelectorAll('.recording');
if('IntersectionObserver' in window){
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);tryVideo(entry.target);}
  },{rootMargin:'350px'});
  slots.forEach(el=>observer.observe(el));
}else slots.forEach(tryVideo);

// Lift-Sim2Real. Each trial is a single example, not a task success rate.
const liftExamples=[
  [
    ['uniform','Uniform',90,90,'Timeout'],
    ['budgetmix','BudgetMix',145,79,'Success']
  ],
  [
    ['opening','Initial policy',30,30,'Failed'],
    ['round-1','BudgetMix, round 1',65,59,'Failed'],
    ['round-2','BudgetMix, round 2',145,79,'Success']
  ]
];
const player = document.createElement('video');
player.muted = true;
player.loop = true;
player.playsInline = true;
player.preload = 'metadata';
const seek = $('seek-lift');
let panels = [], onscreen = false, pausedByReader = matchMedia('(prefers-reduced-motion: reduce)').matches;
let frameHandle = 0;
function clock(s) {return '0:'+String(Math.floor(s)).padStart(2,'0');}
function paintFrame() {
  if (!panels.length || player.readyState < 2 || player.videoHeight !== 210*panels.length) return;
  panels.forEach((canvas,i)=>{
    canvas.getContext('2d').drawImage(player,0,210*i,420,210,0,0,420,210);
    canvas.hidden=false;
    canvas.previousElementSibling.hidden=true;
  });
  const t=player.currentTime;
  seek.value=t;
  seek.style.setProperty('--fill',percent(t/20));
  seek.setAttribute('aria-valuetext',t.toFixed(1)+' seconds');
  $('time-lift').value=clock(t)+' / 0:20';
}
function frames(){
  cancelAnimationFrame(frameHandle);
  if(player.paused) return;
  if(!player.seeking)paintFrame();
  frameHandle=requestAnimationFrame(frames);
}
function showPlaying(){
  const active=!player.paused;
  $('play-lift').querySelector('use').setAttribute('href',active?'#pause':'#movie');
  $('play-lift').setAttribute('aria-label',(active?'Pause':'Play')+' cube lift');
  $('play-lift').title=active?'Pause':'Play';
  if(active)frames();
  else cancelAnimationFrame(frameHandle);
}
function updatePlay(){
  if(onscreen && !document.hidden && !pausedByReader){
    player.play().catch(showPlaying);
  } else player.pause();
}
player.addEventListener('playing',showPlaying);
player.addEventListener('pause',showPlaying);
player.addEventListener('loadeddata',paintFrame);
player.addEventListener('seeked',paintFrame);
player.addEventListener('error',()=>{
  [seek,$('play-lift'),$('restart-lift')].forEach(el=>el.disabled=true);
  $('time-lift').value='Use GIF';
});
$('play-lift').addEventListener('click',()=>{
  pausedByReader=!player.paused;
  updatePlay();
});
$('restart-lift').addEventListener('click',()=>{
  player.currentTime=0;
  pausedByReader=false;
  updatePlay();
});
seek.addEventListener('input',()=>{
  pausedByReader=true;
  player.pause();
  player.currentTime=Math.min(+seek.value,19.98);
  seek.style.setProperty('--fill',percent(+seek.value/20));
  $('time-lift').value=clock(+seek.value)+' / 0:20';
});
if('IntersectionObserver' in window){
  const visiblePlayer=new IntersectionObserver(entries=>{
    onscreen=entries[0].isIntersecting;
    updatePlay();
  });
  visiblePlayer.observe($('lift-panels'));
} else onscreen=true;
document.addEventListener('visibilitychange',updatePlay);
function renderLift(mode){
  const examples=liftExamples[mode];
  $('lift-panels').innerHTML=examples.map(([file,name,sim,real,outcome])=>
    '<article><div class="lift-view"><img width="420" height="210" loading="lazy" src="media/lift-'+file+'.png" alt="Two starting camera views of the red cube for '+name+'."><canvas hidden width="420" height="210" role="img" aria-label="Cube lift trial for '+name+'"></canvas></div>'+
    '<div class="lift-label"><h4>'+name+'</h4><span class="'+(outcome==='Success'?'passed':'')+'">'+outcome+'</span></div>'+
    '<div class="amounts"><span>'+sim+' sim + '+real+' real</span><span>Cost '+(sim+5*real)+'</span></div></article>'
  ).join('');
  panels=[...$('lift-panels').querySelectorAll('canvas')];
  player.pause();
  player.src=mode?'media/lift-progression.mp4':'media/lift-comparison.mp4';
  $('gif-lift').href=mode?'media/BudgetMix-Progression.gif':'media/BudgetMix-Equal-Cost.gif';
  [seek,$('play-lift'),$('restart-lift')].forEach(el=>el.disabled=false);
  seek.value=0;
  seek.style.setProperty('--fill','0%');
  $('time-lift').value='0:00 / 0:20';
  showPlaying();
  updatePlay();
  const caption=mode?'BudgetMix increased the share of simulated demonstrations over two rounds. The cube lift succeeded in the last trial.':'Both runs cost 540 units. BudgetMix collected 44 more demonstrations by shifting some of the budget to simulation.';
  $('lift-description').textContent=caption+' Outcomes describe individual trials.';
}
choices($('lift-mode'),['Equal cost','Training progression'],0,renderLift);
