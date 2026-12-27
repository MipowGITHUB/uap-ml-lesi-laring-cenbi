{
const $=i=>document.getElementById(i), all=(s,r=document)=>[...r.querySelectorAll(s)], root=document.documentElement;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches, wait=ms=>new Promise(r=>setTimeout(r,ms));
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');

/* theme */
const isDark=()=>root.dataset.theme?root.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;
const paint=()=>$('theme').classList.toggle('dark',isDark());
try{const t=localStorage.getItem('ll-theme');if(t)root.dataset.theme=t}catch(e){}
$('theme').onclick=()=>{root.dataset.theme=isDark()?'light':'dark';paint();try{localStorage.setItem('ll-theme',root.dataset.theme)}catch(e){}};
new MutationObserver(paint).observe(root,{attributes:true,attributeFilter:['data-theme']});paint();

/* formula particles */
const F=['σ(z)','∂L/∂w','L = -Σ y log(p)','w ← w - η∇L','f(x) = max(0, x)','Σ x·k + b','F1 = 2PR / (P + R)','d² = (x-μ)ᵀ Σ⁻¹ (x-μ)','softmax(z)','y = F(x) + x','ŷ = argmax p','BN(x) = γx + β','∇L','p(y|x)','Σ p = 1','K(x, x\u2032)'];
const cv=$('math'),cx=cv.getContext('2d');let W,HH,P=[],mx=-999,my=-999;
const size=()=>{const d=Math.min(devicePixelRatio||1,2);W=innerWidth;HH=innerHeight;cv.width=W*d;cv.height=HH*d;cx.setTransform(d,0,0,d,0,0);
 P=Array.from({length:Math.round(Math.min(30,8+W*HH/60000))},(_,i)=>({s:F[i%F.length],x:Math.random()*W,y:Math.random()*HH,z:16+Math.random()*18,a:Math.random()*.5-.25,vx:Math.random()*.36-.18,vy:-.1-Math.random()*.25,r:Math.random()*.002-.001}));if(calm)draw()};
const draw=()=>{cx.clearRect(0,0,W,HH);cx.fillStyle=getComputedStyle(document.body).color;cx.globalAlpha=.17;cx.textAlign='center';
 for(const p of P){const dx=p.x-mx,dy=p.y-my,d=Math.hypot(dx,dy)||1;if(d<150){p.x+=dx/d*(150-d)*.03;p.y+=dy/d*(150-d)*.03}
  p.x+=p.vx;p.y+=p.vy;p.a+=p.r;if(p.y<-40){p.y=HH+40;p.x=Math.random()*W}if(p.x<-150)p.x=W+140;if(p.x>W+150)p.x=-140;
  cx.save();cx.translate(p.x,p.y);cx.rotate(p.a);cx.font='500 '+p.z+'px "JetBrains Mono",monospace';cx.fillText(p.s,0,0);cx.restore()}};
const loop=()=>{if(!document.hidden)draw();requestAnimationFrame(loop)};
addEventListener('pointermove',e=>{mx=e.clientX;my=e.clientY});addEventListener('resize',size);size();if(!calm)loop();

/* pointers from the choices to the larynx */
const picks=all('.choice');
const wires=()=>{const s=$('stage').getBoundingClientRect();if(!s.width)return;const h=$('head').getBoundingClientRect(),k=h.width/600,x=h.left-s.left+312*k,y=h.top-s.top+580*k,R=62*k;
 $('wires').innerHTML=picks.map((c,i)=>{const b=c.closest('.col').getBoundingClientRect(),left=i<3,a=left?b.right-s.left:b.left-s.left,q=c.offsetTop+c.offsetHeight/2,d=Math.hypot(x-a,y-q),ex=x-(x-a)/d*R,ey=y-(y-q)/d*R,p=`M${a} ${q}L${ex} ${ey}`;return `<g><path class="o" d="${p}"/><path class="i" d="${p}"/><circle cx="${ex}" cy="${ey}" r="8"/></g>`}).join('')};
const stageRO=new ResizeObserver(wires);stageRO.observe($('stage'));document.fonts?.ready.then(wires);
picks.forEach((c,i)=>{const on=()=>{$('wires').children[i]?.classList.add('hot');$('stage').classList.add('talk');$('pupil').style.transform=`translate(${i<3?-11:11}px,${(i%3-1)*5}px)`},off=()=>{$('wires').children[i]?.classList.remove('hot');$('stage').classList.remove('talk');$('pupil').style.transform=''};
 c.addEventListener('pointerenter',on);c.addEventListener('pointerleave',off);c.addEventListener('focus',on);c.addEventListener('blur',off)});

/* pages, with the lens closing and opening between them */
const pages=['dashboard','about','demo','compare'];let cur='',busy=false;
const pill=()=>{const b=all('nav button').find(b=>b.dataset.go===cur);if(b){$('pill').style.width=b.offsetWidth+'px';$('pill').style.transform=`translateX(${b.offsetLeft}px)`}};
const show=(v,at)=>{cur=v;pages.forEach(p=>$('v-'+p).hidden=p!==v);all('nav button').forEach(b=>{b.classList.toggle('on',b.dataset.go===v);b.dataset.go===v?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current')});pill();
 if(at)$(at).scrollIntoView({behavior:'instant'});else scrollTo({top:0,behavior:'instant'});if(v==='dashboard')wires()};
const go=async(v,at,from)=>{if(busy)return;
 if(v===cur){at?$(at).scrollIntoView({behavior:calm?'auto':'smooth'}):scrollTo({top:0,behavior:calm?'auto':'smooth'});return}
 busy=true;try{
 if(calm)show(v,at);else{const L=[...$('iris').children],o=from||[innerWidth/2,innerHeight/2],c=(r,p)=>`circle(${r} at ${p[0]}px ${p[1]}px)`,opt=i=>({duration:480,delay:i*85,easing:'cubic-bezier(.6,0,.25,1)',fill:'both'});
  $('iris').style.visibility='visible';await Promise.all(L.map((l,i)=>l.animate({clipPath:[c('0px',o),c('150vmax',o)]},opt(i)).finished));
  show(v,at);await wait(260);const m=[innerWidth/2,innerHeight/2];
  await Promise.all(L.map((l,i)=>l.animate({clipPath:[c('150vmax',m),c('0px',m)]},opt(2-i)).finished));L.forEach(l=>l.getAnimations().forEach(a=>a.cancel()));$('iris').style.visibility=''}
 if(location.hash.slice(1)!==v)location.hash=v;$('v-'+v).focus({preventScroll:true})}finally{busy=false}
 const h=location.hash.slice(1);if(pages.includes(h)&&h!==cur)go(h)};
all('[data-go]').forEach(b=>b.addEventListener('click',()=>{const r=(b.classList.contains('choice')&&innerWidth>1020?$('ring'):b).getBoundingClientRect();go(b.dataset.go,b.dataset.at,[r.left+r.width/2,r.top+r.height/2])}));
addEventListener('hashchange',()=>{const h=location.hash.slice(1)||'dashboard';if(pages.includes(h)&&h!==cur)go(h)});
addEventListener('resize',pill);document.fonts?.ready.then(pill);{const h=location.hash.slice(1);show(pages.includes(h)?h:'dashboard')}

/* demo: models */
const M=[['custom_cnn','Custom CNN','Our own small network',[1,2,3]],['resnet50v2','ResNet50V2','Residual network, 50 layers',[3,3,3,3]],['efficientnetb0','EfficientNetB0','Small and balanced',[1,2,2,3]],['yolov8s_cls','YOLOv8s-cls','YOLO, classification version',[3,2,1,2,3]]];
$('models').innerHTML=M.map(([k,n,t,b],i)=>`<label class="model"><input type="checkbox" name="model" id="m-${k}" value="${k}"${i===1?' checked':''}><div class="bars" aria-hidden="true">${b.map((h,j)=>`<i class="${'tlc'[j%3]}" style="height:${h*33}%;--n:${j}"></i>`).join('')}</div><b>${n}</b>${t}</label>`).join('');
const picked=()=>M.filter(m=>$('m-'+m[0]).checked);
$('models').onchange=()=>queue();
$('allM').onclick=()=>{const every=picked().length===M.length;M.forEach((m,i)=>$('m-'+m[0]).checked=!every||i===1);queue()};

/* demo: images */
let Q=[],running=false,job=0;
const say=t=>$('msg').textContent=t;
const plural=n=>n+(n===1?' image':' images');
const queue=()=>{$('queue').innerHTML=Q.map((q,i)=>`<button class="th" data-i="${i}" aria-label="Remove ${esc(q.n)}"><img src="${q.u}" alt=""></button>`).join('');$('count').textContent=Q.length?plural(Q.length)+' ready':'No images yet';$('clear').hidden=!Q.length;const n=picked().length;$('run').disabled=!Q.length||!n||running;$('run').textContent=running?'Working on it':!Q.length?'Add an image first':!n?'Pick a model first':`Analyze ${plural(Q.length)} with ${n} model${n===1?'':'s'}`;
 $('allM').textContent=n===M.length?'Keep only one':'Select all';$('allM').disabled=running;all('#models input').forEach(x=>x.disabled=running);all('.smp').forEach(b=>b.setAttribute('aria-pressed',Q.some(q=>q.s===b.dataset.src)))};
const add=fs=>{if(running){say('Wait for this batch to finish, or cancel it.');return}let bad=0,ok=[];for(const f of fs){if(!['image/jpeg','image/png'].includes(f.type)||f.size>8*1024*1024){bad++;continue}ok.push({n:f.name||'screenshot.png',u:URL.createObjectURL(f),f,s:f.src,t:f.truth,r:{}})}
 if(ok.length)Q=[...Q,...ok];say(bad?plural(bad)+' skipped. Use JPG or PNG under 8 MB.':ok.length?plural(ok.length)+' added.':'No image found there.');queue()};
$('queue').onclick=e=>{const b=e.target.closest('.th');if(!b||running)return;Q.splice(b.dataset.i,1);queue()};
$('clear').onclick=()=>{if(running)return;Q=[];say('');queue()};
/* demo: sample images. Click to add, click again to take it out. */
all('.smp').forEach(b=>b.onclick=async()=>{const src=b.dataset.src;if(running){say('Wait for this batch to finish, or cancel it.');return}
 if(Q.some(q=>q.s===src)){Q=Q.filter(q=>q.s!==src);say('Sample removed.');queue();return}
 if(b.disabled)return;b.disabled=true;try{const r=await fetch(src);if(!r.ok)throw 0;const d=await r.blob();add([Object.assign(new File([d],src.split('/').pop(),{type:d.type}),{src,truth:b.dataset.truth})])}catch(e){say('That sample did not load. Try again.')}b.disabled=false});
$('bUp').onclick=$('bFile').onclick=()=>$('file').click();$('file').onchange=e=>{add(e.target.files);e.target.value=''};
$('bPaste').onclick=()=>say('Take a screenshot, then press Ctrl+V on this page.');
addEventListener('paste',e=>{if(cur!=='demo')return;const f=[...(e.clipboardData?.files||[])];if(f.length){e.preventDefault();add(f)}});
const D=$('drop');for(const t of['dragenter','dragover'])D.addEventListener(t,e=>{e.preventDefault();D.classList.add('over')});D.addEventListener('dragleave',e=>{if(!D.contains(e.relatedTarget))D.classList.remove('over')});D.addEventListener('drop',e=>{e.preventDefault();D.classList.remove('over');add(e.dataTransfer.files)});
for(const t of['dragover','drop'])addEventListener(t,e=>e.preventDefault());
let cam=null;const camOff=()=>{cam?.getTracks().forEach(t=>t.stop());cam=null;$('cam').hidden=true};
$('bCam').onclick=async()=>{try{camOff();cam=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});$('vid').srcObject=cam;$('cam').hidden=false;say('')}catch(e){say('The camera is blocked by your browser or needs HTTPS. Upload a file instead.')}};
$('camX').onclick=camOff;$('snap').onclick=()=>{const v=$('vid'),c=document.createElement('canvas');if(!v.videoWidth)return;c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);c.toBlob(b=>add([new File([b],'camera.jpg',{type:'image/jpeg'})]),'image/jpeg',.92);camOff()};
addEventListener('hashchange',()=>{if(location.hash!=='#demo')camOff()});

/* demo: prediction. One request per image and model, so each answer shows up as soon as it is ready. */
const post=async(url,field,q,m)=>{const d=new FormData();d.append(field,q.f,q.n);d.append('model',m);const r=await fetch(url,{method:'POST',body:d}),j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'');return j};
const predict=async(q,m)=>(await post('/api/predict','files',q,m)).results[0];
const K=[['Benign','t','Benign'],['Low-grade','m','Low-grade dysplasia'],['Malignant','c','Malignant']];
const top=r=>{const p=Object.values(r.probs);return p.indexOf(Math.max(...p))};
const cell=(q,m,many)=>{const r=q.r[m[0]],name=many?`<h3>${m[1]}</h3>`:'';
 if(!r)return `<div class="cell">${name}<p class="mute">${running?'Waiting':'Not run'}</p></div>`;
 if(r.status!=='ok')return `<div class="cell">${name}<b>Something went wrong</b><p>${esc(r.error||'The server did not answer for this image. Try it again.')}</p></div>`;
 const p=Object.values(r.probs),b=top(r);
 return `<div class="cell">${name}<span class="tag ${K[b][1]}">${K[b][2]}</span>${K.map((k,j)=>`<div class="pb">${k[0]}<span><i class="${k[1]}" style="width:${p[j]*100}%"></i></span><b class="mono">${p[j].toFixed(2)}</b></div>`).join('')}<p class="mute mono">${q.t?(K[b][2]===q.t?'Correct':'Wrong')+', ':''}${r.latency_ms} ms</p></div>`};
/* one line that says whether the models agree */
const verdict=(q,ms)=>{const n=[0,0,0];ms.forEach(m=>{const r=q.r[m[0]];if(r?.status==='ok')n[top(r)]++});const sum=n[0]+n[1]+n[2],hit=n.map((c,j)=>[c,j]).filter(x=>x[0]).sort((a,b)=>b[0]-a[0]);
 return sum<2||running&&sum<ms.length?`${sum} of ${ms.length} models answered`:hit.length===1?`${sum===2?'Both':'All '+sum} models say ${K[hit[0][1]][2]}`:'Models disagree: '+hit.map(([c,j])=>c+' '+K[j][2]).join(', ')};
const inner=(q,ms,i)=>{const many=ms.length>1,rej=Object.values(q.r).some(r=>r.status==='rejected'),img=`<div><div class="th"><img src="${q.u}" alt="${esc(q.n)}"></div><div class="mono">${esc(q.n)}</div>${q.t?`<p class="truth">True label: <b>${esc(q.t)}</b></p>`:''}</div>`;
 if(rej)return img+'<div><h3>No prediction</h3><p>This does not look like a laryngeal NBI endoscopy image, so no prediction is shown.</p></div>';
 const ok=ms.filter(m=>q.r[m[0]]?.status==='ok'),cams=ok.filter(m=>m[0]!=='yolov8s_cls'),done=!running&&ok.length;
 return `${img}<div>${many?`<p class="verdict">${verdict(q,ms)}</p>`:''}<div class="cmp">${ms.map(m=>cell(q,m,many)).join('')}</div>${done?(cams.length?`<button class="btn plain gc" data-i="${i}" aria-expanded="false">Show Grad-CAM</button>`:'<button class="btn plain" disabled>Show Grad-CAM</button>')+(ok.length>cams.length?`<p class="mute">Grad-CAM is not available for YOLOv8s-cls here.${cams.length?'':' Pick one of the other three models.'}</p>`:''):''}</div><div class="look2" hidden></div>`};
let shown=[],cols=[];
const paintCard=i=>{const q=shown[i],el=$('results').children[i];el.innerHTML=inner(q,cols,i);el.classList.toggle('no',Object.values(q.r).some(r=>r.status==='rejected'))};
const results=(q,ms)=>{shown=q;cols=ms;$('results').innerHTML=q.map((x,i)=>`<div class="card res${ms.length>1?' multi':''}" style="animation-delay:${i*90}ms"></div>`).join('');q.forEach((x,i)=>paintCard(i))};
$('results').onclick=async e=>{const b=e.target.closest('.gc');if(!b)return;const box=b.closest('.res').querySelector('.look2'),q=shown[b.dataset.i],ms=cols.filter(m=>m[0]!=='yolov8s_cls'&&q.r[m[0]]?.status==='ok');
 if(!box.innerHTML){b.disabled=true;b.textContent='Looking';try{const g=[];for(const m of ms)g.push(await post('/api/gradcam','file',q,m[0]));
  const blank=g.map((x,i)=>x.empty?ms[i][1]:'').filter(Boolean);
  box.innerHTML=`<h3>Where the model${ms.length>1?'s':''} looked</h3><div class="pair"><figure><img src="${g[0].original}" alt="Original image"><figcaption>Original</figcaption></figure>${g.map((x,i)=>`<figure><img src="${x.gradcam}" alt="Grad-CAM heat map of ${ms[i][1]} over the image"><figcaption>${ms.length>1?ms[i][1]:'Grad-CAM'}</figcaption></figure>`).join('')}</div><p>Warm areas pushed the model toward its answer. The map explains the model. It does not mark where a lesion is.${blank.length?` The map of ${blank.join(' and ')} is empty: no area pushed it toward its answer.`:''}</p>`}
  catch(x){b.disabled=false;b.textContent='Grad-CAM failed. Try again';return}b.disabled=false}
 box.hidden=b.getAttribute('aria-expanded')==='true';b.setAttribute('aria-expanded',!box.hidden);b.textContent=box.hidden?'Show Grad-CAM':'Hide Grad-CAM'};

/* loading: a walking magnifier checks each image */
const buddy=`<div id="buddy"><svg viewBox="0 0 200 220" aria-hidden="true"><g stroke="#15181E" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none">
<g class="leg" style="transform-origin:94px 172px"><path d="M94 172V206H76"/></g><g class="leg b" style="transform-origin:106px 172px"><path d="M106 172V206H88"/></g>
<g class="bob" style="transform-origin:100px 170px"><rect x="86" y="132" width="28" height="44" rx="8" fill="#E8A33D"/><circle cx="100" cy="76" r="62" fill="#FF7A59"/><circle cx="100" cy="76" r="47" fill="#F4F1E8"/>
<path d="M70 58C74 52 84 51 89 55M111 55C116 51 126 52 130 58" stroke-width="5"/><g class="lid" style="transform-origin:100px 76px"><circle cx="82" cy="76" r="11" fill="#fff" stroke-width="4"/><circle cx="118" cy="76" r="11" fill="#fff" stroke-width="4"/><g class="look"><circle cx="82" cy="78" r="5" fill="#15181E" stroke="none"/><circle cx="118" cy="78" r="5" fill="#15181E" stroke="none"/></g></g><path d="M90 100C96 107 106 107 112 100" stroke-width="5"/>
<path d="M88 150C68 150 56 140 50 126M112 150C128 156 140 148 150 134"/><rect x="24" y="96" width="38" height="48" rx="5" fill="#B9A6F2" transform="rotate(-10 43 120)"/><path d="M34 114L52 111M36 126L54 123" stroke-width="4"/><path class="pen" d="M150 134L162 108" stroke="#15181E" stroke-width="9"/></g></g></svg></div>`;
const lines=['Is this a larynx?','Following the vessels','Looking closer','Writing it down'];
$('run').onclick=async()=>{const ms=picked();if(!Q.length||!ms.length||running)return;const id=++job,q=[...Q];running=true;queue();$('note').hidden=true;$('wait').hidden=false;$('bar').style.width='0';
 for(const x of q)for(const k in x.r)if(x.r[k].status==='error')delete x.r[k];
 $('belt').innerHTML=q.map(x=>`<div class="th"><img src="${x.u}" alt=""></div>`).join('')+buddy;results(q,ms);$('out').scrollIntoView({behavior:calm?'auto':'smooth'});
 for(let i=0;i<q.length;i++){const t=$('belt').children[i],x=q[i];$('buddy').style.transform=`translateX(${t.offsetLeft+t.offsetWidth/2-88}px)`;$('walk').scrollTo({left:t.offsetLeft-$('walk').clientWidth/2+59,behavior:calm?'auto':'smooth'});
  t.classList.add('now');$('say').textContent=lines[i%4];
  for(let j=0;j<ms.length;j++){const m=ms[j];$('step').textContent=`${m[1]}: image ${i+1} of ${q.length}`;
   if(!x.r[m[0]]){ /* answers from an earlier run are kept, so adding a model only runs that one */
    const [r]=await Promise.all([predict(x,m[0]).catch(e=>({status:'error',error:e instanceof TypeError?'':e.message})),wait(calm?100:Math.max(450,1500/ms.length))]);if(id!==job)return;x.r[m[0]]=r;paintCard(i)}
   $('bar').style.width=(i*ms.length+j+1)/(q.length*ms.length)*100+'%';if(x.r[m[0]].status==='rejected')break} /* the image check is the same for every model */
  const s=Object.values(x.r).map(r=>r.status);t.classList.remove('now');t.insertAdjacentHTML('beforeend',`<span class="stamp">${s.includes('rejected')?'Not a larynx':s.includes('ok')?'Checked':'Failed'}</span>`)}
 $('say').textContent='All done';await wait(700);if(id!==job)return;finish();$('note').textContent=`${ms.map(m=>m[1]).join(', ')}. ${plural(q.length)}.`;$('out').focus({preventScroll:true})};
const finish=()=>{running=false;$('wait').hidden=true;$('note').hidden=false;queue();shown.forEach((x,i)=>paintCard(i))};
$('stop').onclick=()=>{job++;finish();$('note').textContent='Cancelled. Finished answers stay below, and your images are still in the list.'};
queue();
}
