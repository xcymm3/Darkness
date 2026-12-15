const $=id=>document.getElementById(id)
const app=$('app'), modal=$('overlay')
const paths=[
 ['#ffb331','#f02f36','#912442','M31 3 Q50 16 48 32 L54 24 Q68 49 43 59 Q14 69 7 43 Q4 30 19 18 Q16 30 23 30 Q34 21 31 3Z','M31 54L16 39L26 42L37 21L44 40L36 51L36 39Z'],
 ['#9cffff','#198cdb','#27548e','M32 2L48 17L53 41L32 62L11 41L16 17Z','M32 5L26 24L16 19L23 39L32 58L31 34L45 21L38 24Z'],
 ['#ffc0ff','#8651e3','#492678','M30 4L56 4L38 25L57 23L13 61L24 36L6 37Z','M31 8L49 7L30 28L45 28L24 47L31 32L15 32Z'],
 ['#bafa70','#11986c','#135762','M55 3 Q55 13 58 26 Q61 55 29 56 L15 53L6 60L9 48 Q-2 21 25 14Z','M50 12L30 38L46 32L24 45L13 51L24 37L21 26L29 32Z']
]
$('symbols').innerHTML=`<svg width="0" height="0"><defs>${paths.map(([a,b,c,d,p],i)=>`
<linearGradient id="g${i}" x2=".25" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
<symbol id="gem${i}" viewBox="0 0 64 64"><path d="${d}" fill="url(#g${i})" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>
<path d="${p}" fill="#fffad0"/><path fill="white" d="M19 7L21 13L27 15L21 17L19 23L17 17L11 15L17 13Z"/></symbol>`).join('')}</defs></svg>`
const gem=i=>`<svg aria-hidden="true" class="gem"><use href="#gem${i}"/></svg>`
const btn=(label,cmd,cl='',off=false,aria='')=>`<button type="button" data-do="${cmd}" class="${cl}" ${off?'disabled':''} ${aria?'aria-label="'+aria+'"':''}>${label}</button>`
const hero=(face=0)=>`<div aria-hidden="true" class="hero f${face}"></div>`
const row=items=>`<div class="row">${items.join('')}</div>`
const rangeButtons=(arr,cmd,i)=>row(arr.map((l,n)=>btn(l,cmd+' '+n,i===n?'blue':'')))
const title=(name,dest='home',side='')=>`<header>${btn('‹ 返回',dest)}<h2>${name}</h2>${side}</header>`
const stats=e=>`攻击 ${e.stats[0]}　间隔 ${e.stats[1]}s　暴击 ${e.stats[2]}%　暴伤 ${e.stats[3]}%`
const statLine=e=>`<p>${stats(e)}</p>`
const affText=(e,t=e.t)=>e.aff.map(a=>(usable(a,t)?'':'[未激活] ')+['普通','稀有','史诗','传说'][a.q]+' · '+a.label).join(' / ')
const initial=location.hash.slice(1)
let s=sample(initial==='full'?35:16), page='home', base, mats=[], forging=false, filter=-1
let tab=1, entry=0, branch=0, historyBoss=false, busy=false, timer, toastTimer, scroll=0
let columnScroll=0,hand=0, speed=matchMedia('(prefers-reduced-motion: reduce)').matches?2:0, zoom=0
const reduced=()=>speed===2
function notify(t){
  clearTimeout(toastTimer)
  $('notice').textContent=t
  toastTimer=setTimeout(()=>$('notice').textContent='',2300)
}
function closeBox(){modal.close();modal.innerHTML=''}
function box(caption,body,forced=false){
  modal.innerHTML=`<h2 id="caption">${caption}</h2>${body}${forced?'':btn('返回','close','cancel')}`
  modal.dataset.forced=forced?'1':'0'
  if(!modal.open)modal.showModal()
  ;(modal.querySelector('.cancel')||modal.querySelector('button'))?.focus()
}
modal.oncancel=e=>{if(modal.dataset.forced==='1')e.preventDefault()}
function home(){
  return `<section class="home">
    <div class="portrait">${hero()}</div>
    <div class="menu paper"><div class="kicker">✧　D A R K N E S S　✧</div>
    <h1>月影庭园</h1><small>第一关　·　交互样机</small>
    ${btn('继续战备　 ›','prep','gold big')}
    ${btn('波末强化','boost')}${btn('最终战预览','battle')}
    ${btn('收藏图鉴','book')}${btn('天赋','talent')}
    ${btn('战报','report')}${btn('角色稿','sheet')}
    ${btn('样例与设置','settings','span')}</div></section>`
}
function sheet(){
  return title('初始角色 · 炼金学徒')+`<section class="paper sheet"><div class="poses">
    ${[0,1,2].map(i=>hero(i)).join('')}</div>
    <div class="sizes"><b>战场四向 · 56 px</b>${[0,1,2,3].map(i=>hero(i)).join('')}</div>
    <small>右向为镜像占位。制作时保持发饰和腰包在同一身体侧。</small></section>`
}
function boost(){
  return title('第 9 波守住了')+`<section class="paper"><h2>强化阵盘 · 本局生效</h2><p>本波收入 196 金币　·　结余 286</p>
    <div class="cards">${[4,0,1].map((id,i)=>`<article><div class="rune">${['✛','━','┃'][i]}</div><h2>${catalog.boosts[id][1]}</h2>
    <p>${catalog.boosts[id][3]}</p>${btn('确认选择','select '+id,'blue')}</article>`).join('')}</div></section>`
}
function hud(){
  return `<header class="wallet"><b class="money">金币 ${s.gold}</b><b>下抽 ${cost(s)}</b><b>距保底 ${5-s.total%5}</b><b>仓库 ${count(s.bag)}/36</b><b>已过 9/10</b></header>`
}
function board(){
  return `<div class="dial"><div class="board">${s.board.map((t,i)=>`<div style="--col:${i%3}" aria-label="${types[t]}" class="jewel ${s.won.some(l=>l.includes(i))?'hit':''}">${gem(t)}</div>`).join('')}
  <svg class="line" viewBox="0 0 300 300" aria-hidden="true">${s.won.map(([a,_,b],i)=>`<line x1="${50+100*(a%3)}" y1="${50+100*Math.floor(a/3)}" x2="${50+100*(b%3)}" y2="${50+100*Math.floor(b/3)}" style="--n:${Math.min(i,2)}" pathLength="1"/>`).join('')}</svg></div></div>`
}
function cell(e,i,slot=false){
  const cmd=slot?'slot ':'item '
  if(!e)return btn(slot?'空位':'',cmd+i,'cell',true)
  const fresh=s.fresh.includes(e.id), muted=filter>=0&&filter!==e.t
  const ok=eligible(s,base,e), m=mats.indexOf(e)
  const dim=page==='work'&&(muted||forging&&e!==base&&!ok)
  const cl=['cell','t'+e.t,dim?'dim':'',fresh?'fresh':'',m>=0||page==='work'&&base===e?'chosen':''].join(' ')
  return btn(gem(e.t)+`<b>${lv[e.l]}</b>${e.locked?'<i>锁</i>':''}${fresh?'<em>★</em>':''}${m>=0?'<u>'+(m+1)+'</u>':''}`,
    cmd+i,cl,busy,identity(e)+(e.locked?' 锁定':'')+(fresh?' 新获得':'')+' 第'+(i+1)+(slot?'槽':'格'))
}
const bag=()=>`<div class="bag"><div class="grid">${s.bag.map((e,i)=>cell(e,i)).join('')}</div></div>`
const slots=()=>`<div class="slots">上阵 ${s.slots.map((e,i)=>cell(e,i,true)).join('')}</div>`
function prep(){
  return hud()+`<section class="prep ${busy?'busy':''}">
  <div class="machine paper"><h2>✦ 月相阵盘 ✦</h2>${board()}
  <strong class="reward ${s.loss?'loss':''}" role="status">${busy?'结晶落位中…':s.reward||'横、竖、斜三连得元素'}</strong>
  <div class="draw">${busy?btn('跳过演出','skip','gold'):btn('抽取 '+cost(s),'pay','gold',s.gold<cost(s))+btn('用券 '+s.tickets,'ticket','blue',!s.tickets)}</div></div>
  <div class="storage paper"><div class="between"><h2>元素仓库</h2><small>空 ${36-count(s.bag)} 格</small></div>${bag()}</div>
  <nav>${[['更多','more'],['商店','shop'],['工作台','work'],['角色','party'],['记录','records'],['挑战 Boss','go','gold']].map(([t,d,c])=>btn(t,d,c,busy)).join('')}</nav></section>`
}
function work(){
  const e=base
  const loc=s.slots.includes(e)?'上阵 '+(s.slots.indexOf(e)+1):'仓位 '+(s.bag.indexOf(e)+1)
  const detail=`<h2>${identity(e)} · ${loc} ${e.locked?'🔒':''}</h2>${statLine(e)}<p>${affText(e)}</p>`
  let content
  if(forging){
    const all=[e,...mats].flatMap(x=>x.aff)
    const bad=all.filter(a=>!usable(a,e.t)).length
    content=`<div class="scroll">${detail}<h3>将升至 ${lv[e.l+1]} · ${e.l===2?'选择新形态':forms({...e,l:e.l+1})}</h3>
    <p>保留主体、原位与锁。生效 ${all.length-bad} 条，未激活 ${bad} 条。释放 ${mats.length} 格。</p>
    ${mats.map((x,i)=>`<p>${btn('移除 '+(i+1),'remove '+i)} ${quality(x)>=2?'★ 高品质 ':''}舍弃 ${identity(x)} · ${stats(x)}<br>继承 ${affText(x,e.t)}</p>`).join('')}
    <p>${mats.length<2?'可点选同级材料。填充跳过锁、上阵、史诗以上及不适配异种。':''}</p></div>
    ${row([btn('换主体','change'),btn('一键填充','fill','blue',mats.length>=2),btn('确认合成 '+mats.length+'/2','merge','gold',mats.length!==2)])}`
  }else content=`<div class="scroll">${detail}
    ${row([btn(e.locked?'解锁':'锁定','lock'),btn(s.slots.includes(e)?'换位':'上阵','equip','blue'),
      s.slots.includes(e)?btn('卸下','unequip','',!s.bag.includes(null)):btn('销毁','discard','danger',e.locked||count(s.slots)+count(s.bag)<=1)])}
    <p>三枚同级可合成，允许跨元素。上阵和锁定元素可作主体。</p></div>
    ${btn(e.l<4?'以此为主体 · 合成':'已满级','forge','gold',e.l===4)}`
  return title('合成工作台','prep',slots())+`<section class="work"><div class="paper storage">
    ${row([btn('筛选 · '+(types[filter]||'全部'),'filter'),btn('整理','sort','',forging)])}${bag()}</div>
    <div class="paper info">${content}</div></section>`
}
function shop(){
  return hud()+title('装备商店','prep',btn('刷新 '+refreshCost(s),'refresh','blue',s.locks.every(Boolean)||s.gold<refreshCost(s))+btn('已持 '+s.owned.length,'party'))+
  `<section class="wares">${s.stock.map((id,i)=>id===null?'<article>售罄 · 刷新可补货</article>':
    `<article><div class="between">${gem(id%4)}${btn(s.locks[i]?'解锁':'锁定','hold '+i,s.locks[i]?'blue':'')}</div>
    <h2>${catalog.gear[id][1]}</h2><b>${catalog.gear[id][2]} · ${catalog.gear[id][3]==='叠'?'可叠':'唯一'}</b>
    <p>${catalog.gear[id][4]}</p>${btn('<span>查看 · </span>'+price(id),'quote '+i,'gold',false,'查看 '+catalog.gear[id][1]+' · '+price(id))}</article>`).join('')}</section>`
}
function party(){
  return title('上阵与装备','prep')+`<section class="paper scroll">${s.slots.map((e,i)=>e?`<div class="between">${cell(e,i,true)}<b>${identity(e)}</b>${stats(e)}${btn('详情','slot '+i)}</div>`:'<p>空槽</p>').join('')}
  <h2>已持装备 · ${s.owned.length}</h2>${s.owned.map((id,i)=>`<p>${btn('出售 '+Math.floor(price(id)/2),'sell '+i)} ${catalog.gear[id][1]} · 实付 ${price(id)} · ${catalog.gear[id][4]}</p>`).join('')||'可从战备商店购买。'}</section>`
}
const sections=['基础元素','进化形态','装备','阵盘强化','普通敌人','首领']
const stamps=['四象','万象','藏珍','星盘','巡园','月蚀']
const albums=[types.map(t=>t+'元素'),catalog.routes.flat(),catalog.gear.map(x=>x[1]),catalog.boosts.map(x=>x[1]),catalog.enemies.slice(0,-1),catalog.enemies.slice(-1)]
const seen=[4,13,14,16,8,1]
const known=i=>i<seen[tab]
function book(){
  const name=albums[tab][entry], t=Math.floor(entry/6)
  const hint=['在战备抽取并实际入库','以'+types[t]+'为主体，'+(entry%2?'先选同路线的三级形态，再以它为主体合成。':'升至三级时选择该形态。'),
    '在商店购买，或从神秘箱取得并守住本波。','在波末三选一中取得，部分强化需先解锁同系前置。','第 '+Math.min(7,entry+1)+' 波起出现。','进入最终战。'][tab]
  const info=[btn('查看原始纪录','best'),'Lv.'+(3+entry%2)+' · '+types[t]+'系',
    catalog.gear[entry]?.[4],catalog.boosts[entry]?.[3],'最早第 '+Math.min(7,entry+1)+' 波出现。','半血后留意花冠裂开和缺月出口。'][tab]
  const art=i=>`<div class="seal ${!known(i)?'unknown':''}">${tab<2?gem(tab?Math.floor(i/6):i):['✦','✿','☾','❖'][i%4]}${tab===1&&known(i)?'<b>'+['✷','✧','◎'][Math.floor(i/2)%3]+'</b>':''}</div>`
  return title('收藏图鉴','home','<b>收集 56 / 105</b>')+
    `<section class="album paper"><div class="tabs">${sections.map((k,i)=>btn(k+' '+seen[i]+'/'+albums[i].length,'tab '+i,i===tab?'blue':'')).join('')}</div>
    <div class="library"><div class="collection">${albums[tab].map((l,i)=>btn(art(i)+(known(i)?l:'未发现'),'entry '+i,entry===i?'chosen':'')).join('')}</div>
    <aside><div class="stamp">✦ ${[0,4,5].includes(tab)?stamps[tab]:"四象"}</div>${art(entry)}<h2>${known(entry)?name:'未发现'}</h2>
    <p>${known(entry)?info:hint}</p><small>${seen[tab]===albums[tab].length?'已获印章 · '+stamps[tab]:'集齐本类可获得「'+stamps[tab]+'」印章'}</small></aside></div></section>`
}
let crystal=90, ranks=range(24).map(()=>0)
const costs=[[1,3,5],[10,16],[22,33],[10,16],[22,33],[69]]
function talent(){
  return title('月相天赋','home','水晶 '+crystal+btn('免费重置','resetTalents'))+
  `<section class="paper scroll">${rangeButtons(['战斗','生存','财富','命运'],'branch',branch)}
  <p>下局生效 · 续玩沿用原天赋</p><div class="nodes">${range(6).map(j=>{
    const i=branch*6+j, [name,key,desc]=catalog.talents[i]
    return btn(name+'　'+key+' '+ranks[i]+'/'+costs[j].length+'<p>'+desc+'</p>','node '+i,ranks[i]?'blue':'')
  }).join('')}</div></section>`
}
function report(){
  const v=historyBoss?[3170,2020,1210]:[16200,11500,6500]
  return title('最近战报','home',btn(historyBoss?'全局伤害':'首领伤害','toggle'))+
    `<section class="paper scroll"><div class="kicker">✦　胜 利　✦</div><h1>守住庭园</h1><h3>10 / 10 波　水晶 +40　首通 +50</h3>
    <p>${historyBoss?'仅首领本体':'全局三槽贡献'} · 样例</p>${v.map((n,i)=>btn('第 '+(i+1)+' 槽 <meter min="0" max="'+v[0]+'" value="'+n+'"></meter> '+n,'slotReport '+i,'bar')).join('')}</section>`
}
function battle(){
  return `<section id="world" class="field">
  <svg viewBox="0 0 640 344" class="warning" aria-label="缺月，向右有安全出口">
  <defs><pattern id="danger" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
  <rect width="9" height="9" fill="#d925532f"/><path d="M0 0V9" stroke="#a2184466" stroke-width="3"/></pattern>
  <path id="ring" d="M396.37 248.37A108 108 0 1 1 396.37 95.63L341.21 150.79A30 30 0 1 0 341.21 193.21Z"/></defs>
  <use href="#ring" fill="url(#danger)" stroke="white" stroke-width="4"/><use href="#ring" fill="none" stroke="#ae234b" stroke-width="2.5"/>
  <path d="M364 163L373 172L364 181M379 163L388 172L379 181" fill="none" stroke="#164746" stroke-width="6"/>
  <path d="M364 163L373 172L364 181M379 163L388 172L379 181" fill="none" stroke="#fff8b1" stroke-width="3"/>
  <path d="M170 115 Q220 76 260 104 Q216 96 170 115" fill="#fff0ba" opacity=".9"/>
  <g transform="translate(157 107) rotate(-110)"><use href="#gem0" width="25" height="25"/></g>
  </svg><div id="player">${hero()}</div><div id="stick"><i></i></div>
  <div class="hp">生命 76 / 100</div><div class="boss">月蚀庭主　42%</div>
  <div class="wave">第 10 波<span>　01:12</span></div>
  <div class="clock">缺月 · 0.8 s</div>
  <div class="cool ${hand?'left':''}">${s.slots.map(e=>e?gem(e.t):'—').join('')}</div>
  ${btn('暂停','pause','pause')}</section>`
}
let x=320,y=172,last=0,frame=0,joy=null
const keys=new Set()
function release(){joy=null;keys.clear();if($('stick'))$('stick').hidden=true}
function move(now){
  if(page!=='battle')return
  const dt=Math.min(.05,(now-last)/1000)
  last=now
  if(!modal.open){
    const down=(a,b)=>Number(keys.has(a)||keys.has(b))
    let dx=joy?joy.dx:down('d','arrowright')-down('a','arrowleft')
    let dy=joy?joy.dy:down('s','arrowdown')-down('w','arrowup')
    const r=Math.hypot(dx,dy)
    if(r>.08){
      const rate=137*dt/Math.max(1,r)
      x=Math.max(12,Math.min(628,x+dx*rate));y=Math.max(57,Math.min(332,y+dy*rate))
      $('player').firstChild.className='hero f'+(Math.abs(dx)>Math.abs(dy)?dx<0?1:3:dy<0?2:0)
    }
    $('player').style.left=x/6.4+'%';$('player').style.top=y/3.44+'%'
  }
  frame=requestAnimationFrame(move)
}
function controls(){
  const w=$('world'),stick=$('stick')
  release()
  w.onpointerdown=e=>{
    if(joy||e.target.closest('button')||modal.open)return
    const rect=w.getBoundingClientRect(), px=e.clientX-rect.left,py=e.clientY-rect.top
    if((px>rect.width/2)!==Boolean(hand))return
    joy={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0}
    w.setPointerCapture(e.pointerId)
    stick.hidden=false;stick.style.left=px+'px';stick.style.top=py+'px'
    stick.firstChild.style.transform=''
  }
  w.onpointermove=e=>{
    if(e.pointerId!==joy?.id)return
    joy.dx=(e.clientX-joy.x)/40;joy.dy=(e.clientY-joy.y)/40
    const ratio=28/Math.max(1,Math.hypot(joy.dx,joy.dy))
    stick.firstChild.style.transform='translate('+joy.dx*ratio+'px,'+joy.dy*ratio+'px)'
  }
  w.onlostpointercapture=w.onpointerup=w.onpointercancel=e=>{if(e.pointerId===joy?.id)release()}
  last=performance.now();frame=requestAnimationFrame(move)
}
function show(name=page){
  const active=document.activeElement?.dataset.do
  const same=page===name
  const old=app.querySelector('.bag')
  if(old){scroll=old.scrollTop;columnScroll=old.scrollLeft}
  const list=app.querySelector('.collection'),pos=list?.scrollTop
  release();cancelAnimationFrame(frame);closeBox()
  page=name
  document.body.className=['','fast','still'][speed]
  document.documentElement.style.setProperty('--scale',[1,1.25,1.5][zoom])
  app.className=name
  app.innerHTML=({home,sheet,boost,prep,shop,party,work,battle,book,talent,report})[page]()
  const grid=app.querySelector('.bag')
  if(grid){grid.scrollTop=scroll;grid.scrollLeft=columnScroll}
  if(list&&pos&&same)app.querySelector('.collection').scrollTop=pos
  if(page==='battle')controls()
  const control=same&&active&&app.querySelector('[data-do="'+active+'"]:enabled')
  ;(control||app).focus({preventScroll:true})
}
function finish(){
  clearTimeout(timer);busy=false; show('prep')
  app.querySelector('.fresh')?.scrollIntoView({block:'nearest'})
  app.querySelector('[data-do="pay"]:enabled')?.focus({preventScroll:true})
}
function draw(free,confirmed=false){
  if(!s.bag.includes(null)&&!confirmed)return box('仓库已满','<p>本次产出的全部元素都会损失。仍要消耗'+(free?'一张券':cost(s)+' 金币')+'吗？</p>'+btn('继续抽取','risk '+Number(free),'danger'))
  if(!spin(s,free))return
  busy=!reduced()
  if(!busy)return finish()
  show('prep')
  timer=setTimeout(finish,speed?600:1200)
}
function inspect(e){
  if(forging){
    if(mats.includes(e))mats=mats.filter(x=>x!==e)
    else if(!eligible(s,base,e))return notify('材料须同级、在仓且未锁，不能使用主体')
    else if(mats.length===2)return notify('请先移除一枚材料')
    else mats.push(e)
  }else base=e
  show('work')
}
function settings(){
  box('交互样机 · 刷新还原','<h3>摇杆响应半屏</h3>'+rangeButtons(['左手','右手'],'hand',hand)+
    '<h3>开奖演出</h3>'+rangeButtons(['标准','快速','静态'],'speed',speed)+
    '<h3>文字大小</h3>'+rangeButtons(['100%','125%','150%'],'zoom',zoom)+
    '<p>模拟第九次战备，首抽固定双线。战斗只体验走位，示意数值冻结。重载样例会清空本页操作。</p>'+
    row([btn('重载战备','sample 16'),btn('仅余一格','sample 35')]))
}
function pause(){
  release()
  box('预览暂停','<p>战场为构图示例。使用 '+(hand?'右':'左')+' 半屏滑动，或按 WASD、方向键移动。</p>'+row([btn('继续','close','blue'),btn('返回战备','prep'),btn('主菜单','home')]))
}
function action(cmd){
  const [a,n]=cmd.split(' '), i=Number(n)
  if(busy&&a!=='skip')return
  switch(a){
    case 'close':return closeBox()
    case 'more':return box('战备菜单',row([btn('角色','party'),btn('记录','records'),btn('主菜单','home')]))
    case 'settings':return settings()
    case 'hand':case 'speed':case 'zoom':
      if(a==='hand')hand=i
      if(a==='speed')speed=i
      if(a==='zoom')zoom=i
      show();return settings()
    case 'sample':s=sample(i);columnScroll=scroll=0;return show('prep')
    case 'pause':return pause()
    case 'boost':return box('波末强化','重新演示会清空战备样例。'+btn('从第九波结尾开始','newBoost'))
    case 'newBoost':s=sample();return show('boost')
    case 'select':s.boost=i;return show('prep')
    case 'go':
      if(!count(s.slots))return box('至少上阵一枚元素',row(s.bag.map((e,j)=>e?btn(identity(e),'first '+j):'')))
      return show('battle')
    case 'first':exchange(s,s.bag[i],0);return show('prep')
    case 'home':case 'prep':case 'sheet':case 'party':case 'shop':case 'battle':case 'book':case 'talent':case 'report':
      forging=false;mats=[];return show(a)
    case 'pay':case 'ticket':return draw(a==='ticket')
    case 'risk':return draw(!!i,true)
    case 'skip':return finish()
    case 'work':forging=false;base=s.slots.find(Boolean)||s.bag.find(Boolean);return show('work')
    case 'item':case 'slot':return inspect((a==='slot'?s.slots:s.bag)[i])
    case 'sort':
      s.bag=s.bag.filter(Boolean).sort((x,y)=>x.t-y.t||y.l-x.l||x.id-y.id)
      s.bag.push(...Array(36-s.bag.length).fill(null));break
    case 'filter':return box('填充范围',rangeButtons(['全部',...types],'type',filter+1))
    case 'type':filter=i-1;break
    case 'forge':forging=true;mats=[];break
    case 'change':forging=false;mats=[];break
    case 'fill':mats=fill(s,base,mats,filter);if(mats.length<2)notify('符合条件的材料不足，可放宽筛选或手选');break
    case 'remove':mats.splice(i,1);break
    case 'merge':{
      const product=merge(s,base,mats)
      if(!product)return notify('材料已变化，请重选')
      base=product;mats=[];forging=false
      if(base.l===3)return box('选择三级形态','<p>合成已完成，请选择一条路线。</p>'+row(range(3).map(j=>btn(forms({...base,route:j}),'route '+j,'blue'))),true)
      notify('合成完成 · 已释放 2 格');break
    }
    case 'route':base.route=i;break
    case 'lock':base.locked=!base.locked;break
    case 'equip':return box('选择目标槽',row(s.slots.map((e,j)=>btn((j+1)+' · '+identity(e),'place '+j,'',base===e||s.slots.includes(base)&&!e))))
    case 'place':
      if(s.slots[i])return box('确认交换',`<p>${identity(base)} ⇄ 槽 ${i+1} · ${identity(s.slots[i])}</p>`+btn('交换','swap '+i,'blue'))
      exchange(s,base,i);break
    case 'swap':exchange(s,base,i);break
    case 'unequip':{
      const pos=s.bag.indexOf(null)
      if(pos>=0){s.slots[s.slots.indexOf(base)]=null;s.bag[pos]=base}
      break
    }
    case 'discard':return box('销毁 '+identity(base),'<p>全部词条消失，无返款，无法撤销。</p>'+btn('确认销毁','destroy','danger'))
    case 'destroy':
      if(!base.locked&&s.bag.includes(base)&&count(s.slots)+count(s.bag)>1){
        s.bag[s.bag.indexOf(base)]=null;base=s.slots.find(Boolean)||s.bag.find(Boolean)
      }
      break
    case 'records':return box('本次战备','<p>强化 · '+(catalog.boosts[s.boost]?.[1]||'未加载强化样例')+'</p><p>付费 '+s.paid+' 次 · 本局累计 '+s.total+' 次</p><p>'+(s.reward||'还未抽取')+'</p>'+s.won.map(l=>'<p>'+types[s.board[l[0]]]+' · 格 '+l.map(j=>j+1).join(' → ')+'</p>').join(''))
    case 'hold':s.locks[i]=!s.locks[i];break
    case 'refresh':restock(s);break
    case 'quote':{
      const id=s.stock[i], item=catalog.gear[id]
      return box(item[1],'<p>'+item[4]+'</p><p>已持 '+s.owned.filter(v=>v===id).length+' · 金币 '+s.gold+'</p>'+btn(s.gold<price(id)?'余额不足':'购买 '+price(id),'buy '+i,'gold',s.gold<price(id)))
    }
    case 'buy':buy(s,i);break
    case 'sell':return box('出售 '+catalog.gear[s.owned[i]][1],'<p>移除效果，无回购。</p>'+btn('确认出售','sold '+i,'danger'))
    case 'sold':s.gold+=Math.floor(price(s.owned[i])/2);s.owned.splice(i,1);break
    case 'tab':tab=i;entry=0;app.querySelector('.collection').scrollTop=0;break
    case 'entry':entry=i;break
    case 'best':return box(types[entry]+' · 原始纪录',row(['攻击 14','间隔 1.7s','暴击 10%','暴伤 180%'].map((l,j)=>btn(l,'origin '+j))))
    case 'origin':return box('原始胚子 · '+types[entry],'<p>'+(i%2?'第三次战备 · 攻击 11 / 1.7s / 10% / 180% · 自身攻速 +3%':'首次战备 · 攻击 14 / 2.2s / 10% / 160% · 本系伤害 +4%')+'</p>'+btn('全部纪录','best'))
    case 'toggle':historyBoss=!historyBoss;break
    case 'slotReport':{
      const vals=historyBoss?[3170,2020,1210]:[16200,11500,6500]
      const dmg=vals[i]-[3170,2020,1210][i], avg=Math.floor(dmg/9)
      return box('第 '+(i+1)+' 槽 · 历任元素',range(10).map(j=>'<p>第 '+(j+1)+' 波 · '+types[j<4?0:i]+' '+(j<4?'Ⅰ':j<8?'Ⅱ':'Ⅲ')+'　'+(j===9?[3170,2020,1210][i]:j===8?dmg-8*avg:avg)+'</p>').join(''))
    }
    case 'branch':branch=i;break
    case 'node':{
      const j=i%6,p=costs[j][ranks[i]],t=catalog.talents[i]
      const ok=[true,ranks[i-1]===3,ranks[i-1]===2,ranks[i-3]===3,ranks[i-1]===2,ranks[i-3]===2||ranks[i-1]===2][j]
      return box(t[1],'<p>'+t[2]+'</p><p>等级 '+ranks[i]+' / '+costs[j].length+'</p>'+btn(!p?'已满级':!ok?'前置未满':p>crystal?'水晶不足':'升级 · '+p+' 水晶，余 '+(crystal-p),'learn '+i,'gold',!p||!ok||p>crystal))
    }
    case 'learn':crystal-=costs[i%6][ranks[i]++];break
    case 'resetTalents':return box('重置四个分支','<p>退回 '+(90-crystal)+' 水晶，当前续玩不变。</p>'+btn('确认重置','zero','danger'))
    case 'zero':crystal=90;ranks.fill(0);break
  }
  show()
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-do]')
  if(b&&!b.disabled)action(b.dataset.do)
})
document.addEventListener('keydown',e=>{
  if(modal.open)return
  const k=e.key.toLowerCase()
  if(k==='escape'&&!busy){
    if(page==='battle')pause()
    else if(page!=='home')action(['party','work','shop'].includes(page)?'prep':'home')
    return
  }
  if(page==='battle'&&['a','s','d','w','arrowleft','arrowright','arrowup','arrowdown'].includes(k)){
    e.preventDefault();keys.add(k)
  }
  if(e.target.closest('.grid')&&k.startsWith('arrow')){
    const cells=[...app.querySelectorAll('.grid button')]
    const delta={arrowleft:-1,arrowright:1,arrowdown:6,arrowup:-6}[k]
    e.preventDefault()
    for(let i=cells.indexOf(e.target)+delta;cells[i];i+=delta)if(!cells[i].disabled){cells[i].focus();break}
  }
})
document.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
window.addEventListener('blur',()=>{release();if(page==='battle'&&!modal.open)pause()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&page==='battle'&&!modal.open)pause()})
if(['prep','work','shop','full'].includes(initial))spin(s)
if(initial==='work'){base=s.slots[0];forging=true;mats=fill(s,base,[])}
show(['prep','work','shop','sheet','boost','book','battle','party','talent','report'].includes(initial)?initial:initial==='full'?'prep':'home')
