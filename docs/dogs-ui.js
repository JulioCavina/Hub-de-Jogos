// As casas iniciais reservadas mantêm os índices das ilustrações já existentes.
const dn=id=>document.getElementById(id);
const flavorCards=[12,13,14,16,17];
const flavor=name=>[name,'Junte os cinco sabores para trocar um de cada por um Desarme extra. Com duas iguais, você pode roubar uma carta aleatória.'];
const cardInfo=[
  null,null,null,null,
  ['Pular turno','Pule uma compra. Se ainda houver compras de Ataque, a vez continua com você.'],
  ['Ver 3','Olhe em segredo as próximas três cartas, na ordem da compra. Se restarem menos, veja as que sobraram.'],
  ['Desarme','Proteção automática. Ao comprar uma bomba, descarte um Desarme e devolva a bomba em segredo.'],
  ['Embaralhar','Misture tudo ou mande as 1, 2 ou 3 primeiras cartas para o fundo, em ordem. Você pode misturar o restante. Sua vez continua.'],
  null,
  ['Cachorro-bomba','Gaste um Desarme automaticamente ou seja eliminado. A compra não aceita Não.'],
  ['Ataque','Passe a vez. A próxima pessoa recebe duas compras mais todas as que ainda faltavam do ataque anterior.'],
  null,flavor('X-doguinho'),flavor('Rosquinha'),flavor('Taco-pug'),
  ['Não','Bloqueie uma ação ou reverta outro Não em até 4 segundos durante a reação.'],
  flavor('Pizza'),flavor('Sorvetinho'),
  ['Presente','Escolha quem deve dar uma carta a você. A pessoa escolhida decide qual carta entregar.']
];
const nicknames=['Bombeiro','Astronauta','Chef','Pirata','Guarda','Rockstar','Lorde','Diva','Sapinho','Mago','Marujo','Cientista','Caubói','Príncipe','Esquiador','Abelhinha','Skatista','Florista','Ninja','Piloto'];
const dogEl=(tag,cls,value)=>{
  const el=document.createElement(tag);
  el.className=cls;
  if(value!=null) el.textContent=value;
  return el;
};
const dogBtn=(label,click,cls='secondary small')=>{
  const b=dogEl('button',cls,label);b.type='button';b.onclick=click;return b;
};
export function dogArt(i){
  const veto=i===15;
  if(veto) i=1;
  const snack=[18,16,17,19].indexOf(i);
  const el=dogEl('span','dogArt'+(snack>=0?' snackArt':i>=9?' extraArt':'')+(veto?' vetoArt':''));
  const k=i%9;
  el.setAttribute('aria-hidden','true');
  el.style.backgroundPosition=snack>=0 ? (snack%2*100)+'% '+(Math.floor(snack/2)*100)+'%' :
    (k%3*50)+'% '+(Math.floor(k/3)*(i>=9?100:50))+'%';
  return el;
}
export function animalIcon(i){
  const el=dogEl('span','animal');
  if(i==null) {
    el.classList.add('unknown');
    el.innerHTML='<svg aria-hidden="true"><use href="#user"/></svg>';
  } else el.style.backgroundPosition=(i%4*100/3)+'% '+(Math.floor(i/4)*25)+'%';
  return el;
}
let dogRoom,dogUser,dogSend,detailKey,placeKey,previousPlay='',comboKey='';
export function pickAnimal(){
  const room=dogRoom();
  if(room?.match || !room?.avatars?.length) return;
  const p=room.players.find(p=>p.username===dogUser());
  dn('animalOptions').replaceChildren(...room.avatars.map(i=>{
    const b=dogBtn(nicknames[i],()=>{
      dn('animalPick').close();
      dogSend('avatar',{value:i});
    },'animalOption');
    b.setAttribute('aria-pressed',String(p?.avatar===i));
    b.prepend(animalIcon(i));
    return b;
  }));
  dn('animalPick').showModal();
}
function guide(game,n) {
  const copies=game.bySize?.[n]??game.copies;
  const total=copies.reduce((a,b)=>a+b,0);
  dn('guideCount').textContent=total+' cartas para '+n+' pessoas';
  dn('cardCatalog').replaceChildren(...cardInfo.flatMap((info,i)=>{
    if(!info || !copies[i]) return [];
    const [title,text]=info;
    const row=dogEl('div','sample');
    const d=dogEl('div','');d.append(dogEl('b','',title+'  ·  '+copies[i]+'×'),dogEl('span','',text));
    row.append(dogArt(i),d);return row;
  }));
  dn('dogGuide').showModal();
  dn('dogGuide').scrollTop=0;
}
export function dogSetup(game,create) {
  let n=2;
  const change=k=>{
    n=k;
    for(const b of dn('dogSize').children) b.setAttribute('aria-pressed',String(b.value===String(n)));
    const copies=game.bySize[n];
    const total=copies.reduce((a,b)=>a+b,0);
    dn('dogSizeInfo').textContent=total+' cartas · '+(total-game.handSize*n)+' na pilha · 8 por pessoa';
    dn('dogCreate').textContent='Criar sala para '+n;
  };
  dn('setupArt').replaceChildren(...[16,9,18].map(dogArt));
  dn('dogSize').replaceChildren(...[2,3,4,5,6].map(k=>{
    const b=dogBtn(k,()=>change(k));b.value=String(k);return b;
  }));
  dn('dogCreate').onclick=()=>{dn('dogSetup').close();create(n);};
  dn('previewRules').onclick=()=>guide(game,n);
  change(n);dn('dogSetup').showModal();
}
export function closeDogUI(all=false) {
  for(const id of ['animalPick','dogDetails','dogGuide','seatOrder',...(all?['dogSetup']:[])]) if(dn(id)?.open) dn(id).close();
  placeKey=detailKey=null;
  previousPlay='';comboKey='';
  clearTip();clearTimeout(alertEnd);dn('dogAlert').hidden=true;
}
let tipDelay,tipEnd,tipFor,alertEnd;
const samePlay=m=>m && [m.id,m.round,m.event,m.phase].join('.');
function clearTip(){
  clearTimeout(tipDelay);clearTimeout(tipEnd);
  tipFor=null;
  dn('cardTip').hidden=true;
}
function readCard(c,button,sticky=false){
  clearTip();
  if(!button.isConnected) return;
  const box=dn('cardTip'),label=cardInfo[c];
  tipFor=button;
  box.replaceChildren(dogEl('b','',label[0]),dogEl('span','',label[1]));
  box.hidden=false;
  const anchor=button.getBoundingClientRect();
  let y=anchor.top-box.offsetHeight-10;
  if(y<6) y=Math.min(window.innerHeight-box.offsetHeight-8,anchor.bottom+9);
  box.style.top=Math.max(6,y)+'px';
  box.style.left=Math.max(8,Math.min(window.innerWidth-box.offsetWidth-8,anchor.left+anchor.width/2-box.offsetWidth/2))+'px';
  if(sticky) tipEnd=setTimeout(clearTip,5000);
}
function enableCardHelp(button,c,play){
  let press=null,skip=false,holdTimer;
  const release=()=>{clearTimeout(holdTimer);press=null;};
  button.setAttribute('aria-description',cardInfo[c][1]);
  button.addEventListener('pointerenter',e=>{
    if(e.pointerType!=='mouse') return;
    clearTip();
    tipDelay=setTimeout(()=>readCard(c,button),330);
  });
  button.addEventListener('pointerleave',e=>{
    if(e.pointerType==='mouse'){clearTimeout(tipDelay);if(tipFor===button) clearTip();}
  });
  button.addEventListener('pointerdown',e=>{
    clearTip();release();skip=false;
    if(e.pointerType==='mouse' || e.button!==0) return;
    press={x:e.clientX,y:e.clientY,id:e.pointerId};
    holdTimer=setTimeout(()=>{
      if(!press) return;
      skip=true;readCard(c,button,true);
    },420);
  });
  button.addEventListener('pointermove',e=>{
    if(!press || press.id!==e.pointerId) return;
    if(Math.hypot(press.x-e.clientX,press.y-e.clientY)>10){release();skip=true;clearTip();}
  });
  button.addEventListener('pointerup',release);
  button.addEventListener('pointercancel',()=>{release();skip=true;});
  button.addEventListener('contextmenu',e=>{e.preventDefault();if(press){skip=true;readCard(c,button,true);}});
  button.addEventListener('focus',()=>{if(button.matches(':focus-visible')) readCard(c,button);});
  button.addEventListener('blur',()=>{if(tipFor===button && !skip)clearTip();});
  button.onclick=()=>{
    release();
    if(skip){skip=false;return;}
    clearTip();play();
  };
}
function eligible(m,user){
  return !!(m.reaction && m.phase==='react' && m.reaction.last!==user && m.hand.includes(15) &&
    m.seats.some(q=>q.username===user && q.lives>0));
}
function sendNo(m,user){
  const current=dogRoom()?.match;
  if(!current || !eligible(current,user) || samePlay(current)!==samePlay(m)) return;
  dogSend('veto',{window:m.reaction.window,matchId:m.id,round:m.round});
}
function playCard(c,room,user,button) {
  const m=room.match;
  const valid=()=>samePlay(dogRoom()?.match)===samePlay(m);
  if(!valid()) return;
  const actions=dn('dogActions'),dialog=dn('dogDetails');
  const show=(name,description)=>{
    detailKey=samePlay(m);
    dn('cardName').textContent=name;
    dn('dogDesc').textContent=description;
    dn('dogPic').replaceChildren(dogArt(c));
    actions.replaceChildren();
  };
  if(m.phase==='gift' && m.gift.from===user){
    const receiver=m.seats.find(q=>q.username===m.gift.to).name;
    show('Entregar '+cardInfo[c][0]+'?',receiver+' vai receber esta carta. O efeito dela não será ativado.');
    actions.append(dogBtn('Entregar carta',()=>{
      dialog.close();
      if(valid()) dogSend('give',{card:c,window:m.gift.window,matchId:m.id,round:m.round});
    },'primary full confirmGift'),dogBtn('Escolher outra',()=>dialog.close(),'secondary full'));
    dialog.showModal();return;
  }
  if(c===15 && eligible(m,user)) return sendNo(m,user);
  if(m.phase!=='play' || m.turn!==user || c===6 || c===15) return readCard(c,button,true);
  const pair=flavorCards.includes(c);
  if(pair && m.hand.filter(k=>k===c).length<2) return readCard(c,button,true);
  const use=target=>{
    if(dialog.open) dialog.close();
    if(valid()) dogSend('trick',{card:c,pair,target,matchId:m.id,round:m.round});
  };
  if(c===7){
    show('Embaralhar','Misture tudo ou mova um bloco do topo para o fundo. As cartas movidas conservam a ordem de compra.');
    const label=dogEl('label','mixLabel'), mix=dogEl('input','');
    mix.type='checkbox';mix.id='mixRest';
    label.append(mix,'Embaralhar também o restante');
    const play=bottom=>{
      dialog.close();
      if(valid()) dogSend('trick',{card:c,bottom,mix:bottom===0 || !!mix.checked,matchId:m.id,round:m.round,event:m.event});
    };
    actions.append(dogBtn('Embaralhar tudo',()=>play(0),'primary full shuffleAll'),label);
    for(let i=1;i<=Math.min(3,m.count);i++){
      actions.append(dogBtn(i===1?'1ª carta para o fundo':'Primeiras '+i+' para o fundo',()=>play(i),'secondary full tuck'));
    }
    dialog.showModal();return;
  }
  if(!pair && c!==18) return use(null);
  show(pair?'Roubar com um par':'Pedir um presente',pair?'Escolha alguém para roubar uma carta aleatória com o par.':cardInfo[c][1]);
  const others=m.seats.filter(q=>q.username!==user && q.lives && q.count);
  if(!others.length) actions.append(dogEl('p','','Os outros jogadores estão sem cartas.'));
  for(const q of others) {
    const target=dogBtn(q.name+' · @'+q.username,()=>use(q.username),'secondary full target');
    target.prepend(animalIcon(q.avatar));actions.append(target);
  }
  dialog.showModal();
}
function setSpot(v) {
  dn('spot').value=String(v);
  updateSpot();
}
function updateSpot(){
  const v=dn('spot').value;
  const max=(dogRoom()?.match?.count??0)+1;
  const ok=/^[1-9]\d*$/.test(v) && Number(v)<=max;
  dn('exact').disabled=!ok;
  dn('exact').textContent=ok?'Colocar na '+v+'ª':'Colocar';
  dn('positionHelp').textContent=ok?'1 é a próxima compra. Toque no número para digitar.':'Digite uma posição entre 1 e '+max+'.';
  dn('prevSpot').disabled=dn('first').disabled=ok && Number(v)===1;
  dn('nextSpot').disabled=dn('last').disabled=ok && Number(v)===max;
}
export function bindDogs(room,user,send) {
  dogRoom=room;dogUser=user;dogSend=send;
  for(const d of document.querySelectorAll('.dogDialog')) d.querySelector('.x').onclick=()=>d.close();
  const spot=dn('spot');
  const max=()=>dogRoom().match.count+1;
  const step=change=>setSpot(Math.min(max(),Math.max(1,(Number(spot.value)||0)+change)));
  dn('first').onclick=()=>setSpot(1);
  dn('prevSpot').onclick=()=>step(-1);
  dn('nextSpot').onclick=()=>step(1);
  dn('last').onclick=()=>setSpot(max());
  spot.oninput=updateSpot;
  spot.onfocus=()=>spot.select();
  spot.onclick=()=>spot.select();
  spot.onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();spot.blur();}
    if(e.key==='ArrowUp' || e.key==='ArrowDown'){e.preventDefault();step(e.key==='ArrowUp'?1:-1);}
  };
  dn('exact').onclick=()=>dogSend('place',{mode:'exact',position:Number(spot.value),mix:dn('mix').checked});
  dn('random').onclick=()=>dogSend('place',{mode:'random',mix:dn('mix').checked});
  dn('dogHelp').onclick=()=>guide(dogRoom().game,dogRoom().game.capacity);
  window.addEventListener('resize',clearTip);
  window.addEventListener('scroll',clearTip,true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')clearTip();});
  document.addEventListener('pointerdown',e=>{if(tipFor && !tipFor.contains(e.target))clearTip();},true);
}
const spots={
  2:[[50,84],[50,16]],
  3:[[50,84],[20,22],[80,22]],
  4:[[50,84],[14,50],[50,16],[86,50]],
  5:[[50,84],[14,59],[26,17],[74,17],[86,59]],
  6:[[50,84],[14,65],[14,28],[50,16],[86,28],[86,65]]
};
function dogNews(m,name){
  const e=m.log[0];
  if(!e) return 'A mesa foi sorteada. Boa partida!';
  const actor=name(e.actor);
  if(e.kind==='return') return actor+' devolveu a bomba em segredo.';
  if(e.kind==='draw') {
    if(e.card!==9) return actor+(e.auto?' comprou pelo tempo.':' comprou uma carta.');
    return actor+' comprou uma bomba. '+(e.out?'Eliminação imediata.':'Usou um Desarme.');
  }
  if(e.kind==='given') return actor+' entregou uma carta a '+name(e.target).replace(/^Você$/,'você')+(e.auto?' pelo tempo.':'.');
  const what=cardInfo[e.card][0];
  if(e.kind==='veto') return actor+' jogou Não. '+(e.blocked?'Ação bloqueada.':'Ação reativada.');
  if(e.kind==='offer') return actor+' jogou '+(e.pair?'um par de ':'')+what+'.';
  if(e.blocked) return 'Ação bloqueada. As cartas usadas foram descartadas.';
  if(e.empty) return 'O alvo ficou sem cartas antes da ação.';
  const other=e.target?name(e.target).replace(/^Você$/,'você'):'';
  if(e.pair) return actor+' roubou uma carta de '+other+' com um par.';
  if(e.card===10) return actor+' passou '+e.draws+' compras para '+other+'.';
  if(e.card===18) return actor+' pediu uma carta a '+other+'.';
  if(e.card===4) return actor+' pulou uma compra.';
  if(e.card===7) return e.bottom ? actor+' moveu '+e.bottom+(e.bottom===1?' carta':' cartas')+' para o fundo'+(e.mix?' e misturou o resto.':'.') : actor+' embaralhou a pilha.';
  return actor+' olhou o topo da pilha.';
}
function effect(m,user,points,name) {
  const e=m.log[0],stamp=m.id+'|'+m.event;
  if(!e || stamp===previousPlay) return;
  const alert=dn('dogAlert'), board=dn('dogBoard');
  const bomb=e.kind==='draw' && e.card===9;
  const veto=e.kind==='veto';
  if(!bomb && !veto) return;
  const pic=points.get(e.actor);
  const self=e.actor===user;
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if(bomb) {
    const ring=dogEl('span','blastRing');
    pic.append(ring);
    if(!reduced) {
      pic.classList.add('burstSeat');
      for(let i=0;i<18;i++){
        const a=i*Math.PI/9, r=32+(i%4)*9;
        const dot=dogEl('i','spark');
        ring.append(dot);
        const x=Math.cos(a)*r,y=Math.sin(a)*r;
        dot.animate?.([
          {transform:'translate(0,0) scale(.3)',opacity:0},
          {transform:'translate('+(x*.28)+'px,'+(y*.28-7)+'px) rotate(60deg)',opacity:1,offset:.22},
          {transform:'translate('+x+'px,'+(y+20)+'px) rotate(210deg) scale(.45)',opacity:0}
        ],{duration:780+(i%3)*95,delay:130,easing:'ease-out',fill:'both'});
      }
    }
    setTimeout(()=>ring.remove(),1500);
  }
  const mark=dogEl('div',bomb?'comicBoom':'comicVeto',bomb?'BUM!':'×');
  mark.setAttribute('aria-hidden','true');
  board.append(mark);
  setTimeout(()=>mark.remove(),bomb?1300:850);
  clearTimeout(alertEnd);
  alert.className=bomb?'warningCard':'stopCard';
  const head=bomb?(self?'Você comprou uma bomba!':name(e.actor)+' comprou uma bomba!'):
    (self?'Você jogou Não!':name(e.actor)+' jogou Não!');
  const sub=bomb?(e.out?(self?'Sem Desarme, você foi eliminado.':'Sem Desarme. Fora da disputa.'):
    (self?'Desarmada! Você tem 1 minuto para devolvê-la.':'Usou um Desarme e vai devolver a bomba.')):
    (e.blocked?'Ação bloqueada por enquanto.':'Ação reativada por enquanto.');
  const label=dogEl('div','');
  label.append(dogEl('b','',head),dogEl('span','',sub));
  alert.replaceChildren(dogArt(bomb?9:15),label);
  alert.hidden=false;
  if(!reduced) alert.animate?.([{transform:'translateY(-14px) scale(.95)',opacity:0},{transform:'translateY(0) scale(1)',opacity:1}],{duration:190,easing:'ease-out'});
  alertEnd=setTimeout(()=>alert.hidden=true,bomb?2500:1150);
}
function cardMotion(m,points){
  const e=m.log[0];
  const stamp=m.id+'|'+m.event;
  if(previousPlay===stamp || !e) {previousPlay=stamp;return;}
  previousPlay=stamp;
  if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !dn('dogBoard').animate) return;
  const board=dn('dogBoard').getBoundingClientRect();
  const loc=el=>{
    const b=el.getBoundingClientRect();return [b.left+b.width/2-board.left,b.top+b.height/2-board.top];
  };
  const deck=loc(dn('drawPile')),pile=loc(dn('centralCard'));
  const actor=loc(points.get(e.actor));
  const flight=(a,b,front,delay=0)=>{
    const flyer=dogEl('span','flyCard'+(front==null?' cardBack':''));
    if(front!=null) flyer.append(dogArt(front));
    dn('dogBoard').append(flyer);
    const pose=(p,angle,k)=>({transform:'translate('+p[0]+'px,'+p[1]+'px) translate(-50%,-50%) rotate('+angle+'deg) scale('+k+')'});
    const middle=[(a[0]+b[0])/2,(a[1]+b[1])/2-25];
    const run=flyer.animate([pose(a,-14,.72),pose(middle,8,1.1),pose(b,0,.82)],{duration:480,delay,easing:'ease-in-out',fill:'backwards'});
    run.onfinish=run.oncancel=()=>flyer.remove();
  };
  if(e.kind==='return') flight(actor,deck,null);
  else if(e.kind==='draw'){
    flight(deck,actor,null);
    if(e.card===9) flight(actor,pile,e.card,300);
  } else if(e.kind==='offer' || e.kind==='veto') {
    flight(actor,pile,e.card);
    if(e.pair) flight(actor,pile,e.card,100);
  } else if(e.kind==='given') {
    flight(actor,loc(points.get(e.target)),null);
  } else if(e.kind==='settle' && !e.blocked && !e.empty) {
    if(e.pair) flight(loc(points.get(e.target)),actor,null);
    if(e.card===10) {flight(pile,loc(points.get(e.target)),10);flight(pile,loc(points.get(e.target)),10,110);}
  }
}
function seatSequence(m){
  const k=m.seats.findIndex(q=>q.username===m.turn);
  const circle=[...m.seats.slice(k),...m.seats.slice(0,k)];
  return [...circle.filter(q=>q.lives),...circle.filter(q=>!q.lives)];
}
function showOrder(m){
  const rows=seatSequence(m);
  dn('orderList').replaceChildren(...rows.map((p,i)=>{
    const row=dogEl('div','orderRow');
    const text=dogEl('span','');
    const state=!p.lives?'Eliminado':m.winner===p.username?'Venceu':m.phase==='cancelled'?'Encerrada':i===0?'Agora':i===1?'A seguir':(i+1)+'º';
    text.append(dogEl('strong','',p.name+' · @'+p.username),
      dogEl('small','',state+' · '+p.count+(p.count===1?' carta':' cartas')));
    row.append(animalIcon(p.avatar),text);
    return row;
  }));
  if(!dn('seatOrder').open) dn('seatOrder').showModal();
}
function drawBoard(m,user,name,active){
  const seats=m.seats,base=seats.findIndex(q=>q.username===user);
  const order=seatSequence(m);
  const next=order[1]?.username;
  const points=new Map();
  dn('dogSeats').replaceChildren(...seats.map((q,i)=>{
    const now=active && q.username===m.turn;
    const then=active && !now && q.username===next;
    const [x,y]=spots[seats.length][(i-base+seats.length)%seats.length];
    const b=dogEl('button','dogSeat'+(m.gift?.from===q.username?' giving':'')+(now?' turn':'')+(then?' next':'')+(q.lives?'':' out'));
    b.style.left=x+'%';b.style.top=y+'%';
    const tag=!q.lives?'Fora':m.winner===q.username?'Venceu':now?'Sua vez':then?'A seguir':(order.indexOf(q)+1)+'º';
    const line=m.gift?.from===q.username?'Entregando':now && user!==q.username?'Jogando':tag;
    const info=dogEl('small','',line);
    const pic=animalIcon(q.avatar);
    pic.append(dogEl('i','',q.count));
    b.append(pic,dogEl('strong','',name(q.username)),info);
    if(q.username===user) b.querySelector('strong').textContent='Você';
    b.title=q.name+' (@'+q.username+') · '+q.count+' cartas';
    b.type='button';
    b.setAttribute('aria-label','Ver ordem da mesa · '+b.title+' · '+line);
    b.onclick=()=>showOrder(m);
    points.set(q.username,pic);return b;
  }));
  dn('drawPile').textContent=m.count;
  const face=m.face==null?null:{card:m.face};
  dn('centralCard').replaceChildren(face?dogArt(face.card):dogEl('span','emptyPile','+'));
  dn('centralCard').title=face?cardInfo[face.card][0]:'Descarte';
  dn('dogLast').textContent=dogNews(m,name);
  try {
    effect(m,user,points,name);
    cardMotion(m,points);
  } catch(error) {
    previousPlay=m.id+'|'+m.event;
    console.warn('Animação indisponível',error.name);
  }
}
export function supportsDogTable(game) {
  const valid=c=>Array.isArray(c) && c.length===cardInfo.length && c[18]===4 && c[15]===5;
  return game?.id==='caes' && game.tableVersion===7 && game.handSize===8 && game.responseMs>0 &&
    (game.bySize?[2,3,4,5,6].every(n=>valid(game.bySize[n])):valid(game.copies));
}
export function validPersonalHand(m,user) {
  if(!m || !['play','react','place','gift'].includes(m.phase)) return true;
  const me=m.seats?.find(q=>q.username===user);
  return !!me && Array.isArray(m.hand) && m.hand.length===me.count &&
    m.hand.every(c=>Number.isInteger(c) && c!==9 && !!cardInfo[c]);
}
function showCombo(m,counts,hidden){
  const track=dn('comboTrack');
  track.hidden=hidden;
  if(hidden) return;
  const total=flavorCards.filter(c=>counts.has(c)).length;
  const missing=flavorCards.filter(c=>!counts.has(c)).map(c=>cardInfo[c][0]);
  const summary='Sabores · '+total+'/5';
  const need=(missing.length===1?'Falta ':'Faltam ')+missing.join(', ')+'.';
  const badge=dogEl('span','comboScore',summary);
  const row=dogEl('span','comboIcons');
  for(const c of flavorCards){
    const icon=dogArt(c);
    icon.classList.toggle('missing',!counts.has(c));
    row.append(icon);
  }
  track.replaceChildren(badge,row,dogEl('span','comboPrize','+1 Desarme'));
  track.setAttribute('aria-label',summary+'. '+need+' Ver regra do bônus.');
  track.onclick=()=>{
    detailKey=samePlay(m);
    dn('cardName').textContent='Cinco sabores';
    dn('dogPic').replaceChildren(dogArt(19));
    dn('dogDesc').textContent='Junte um de cada sabor. Os cinco vão para o descarte e você ganha um Desarme de fora da pilha. Dá para repetir o bônus.'+
      (m.combos?' Você já completou '+m.combos+(m.combos===1?' conjunto.':' conjuntos.'):'');
    dn('dogActions').replaceChildren(dogEl('b','',need));
    dn('dogDetails').showModal();
  };
  const stamp=m.id+'|'+m.combos;
  if(m.combos && comboKey!==stamp && comboKey.startsWith(m.id+'|')){
    const alert=dn('dogAlert'),label=dogEl('div','');
    label.append(dogEl('b','','Cinco sabores! +1 Desarme'),dogEl('span','','Um de cada foi para o descarte. Junte de novo para repetir.'));
    alert.replaceChildren(dogArt(19),label);
    alert.className='bonusCard';alert.hidden=false;
    clearTimeout(alertEnd);alertEnd=setTimeout(()=>alert.hidden=true,3300);
  }
  comboKey=stamp;
}
function showPeek(cards){
  const peek=dn('dogPeek');
  peek.replaceChildren();peek.hidden=!cards?.length;
  if(peek.hidden) return;
  peek.append(dogEl('b','','Próximas compras · Só você vê'));
  for(const [i,c] of cards.entries()){
    const cell=dogEl('div','peekCell');
    cell.append(dogArt(c),dogEl('span','',(i+1)+'ª '+cardInfo[c][0]));peek.append(cell);
  }
}
export function paintHand(room,user,reply,can) {
  const m=room.match,me=m.seats.find(q=>q.username===user);
  const hand=dn('dogHand');
  const live=['play','react','place','gift'].includes(m.phase);
  const giving=m.gift?.from===user;
  const hidden=!live || !me.lives || (m.phase==='place' && m.turn===user);
  hand.hidden=hidden;
  dn('handHelp').hidden=hidden || giving;
  dn('handTitle').textContent=me.lives?'Sua mão · '+m.hand.length:'Assistindo';
  const counts=new Map();
  for(const c of m.hand) counts.set(c,(counts.get(c)||0)+1);
  showPeek(m.peek);
  showCombo(m,counts,hidden);
  if(hidden) {hand.replaceChildren();return;}
  const priorScroll=hand.scrollTop;
  const buttons=m.hand.map(c=>{
    const b=dogBtn('',null,'miniCard');
    const pair=flavorCards.includes(c);
    const hasPair=pair && counts.get(c)>=2 && !giving;
    const playable=giving || (c===15 ? reply : can && c!==6 && (!pair || hasPair));
    b.classList.toggle('playable',playable);
    b.classList.toggle('canVeto',c===15 && reply);
    b.classList.toggle('paired',hasPair);
    b.dataset.card=String(c);
    b.append(dogArt(c),dogEl('strong','',cardInfo[c][0]));
    if(hasPair) b.append(dogEl('i','','Par'));
    if(giving) b.setAttribute('aria-label','Oferecer '+cardInfo[c][0]);
    enableCardHelp(b,c,()=>playCard(c,room,user,b));
    return b;
  });
  hand.replaceChildren(...buttons);
  if(!buttons.length) hand.textContent='Sem cartas na mão.';
  hand.scrollTop=priorScroll;
}
export function paintDogs(room,user,clock) {
  const m=room.match;
  const me=m.seats.find(q=>q.username===user);
  const active=['play','place','react','gift'].includes(m.phase),myTurn=m.turn===user;
  const placing=m.phase==='place' && myTurn, can=m.phase==='play' && myTurn;
  const name=u=>u===user?'Você':m.seats.find(q=>q.username===u)?.name || u;
  const reacting=m.phase==='react',reply=eligible(m,user);
  const event=m.log[0];
  const change=previousPlay!==m.id+'|'+m.event;
  if(change || !active) clearTip();
  if(dn('animalPick').open) dn('animalPick').close();
  if(dn('dogDetails').open && detailKey!==samePlay(m)) dn('dogDetails').close();
  const giving=m.gift?.from===user;
  const important=!active || placing || (change && (giving || reply || event?.card===9));
  if(dn('dogGuide').open && important) dn('dogGuide').close();
  dn('round').textContent='Turno '+m.round;
  dn('goal').textContent=m.phase==='gift'?'Presente':reacting?'Reação':m.phase==='place'?'Devolver bomba':m.phase==='paused'?'Espera':
    m.attackLeft?'Ataque · '+m.attackLeft+(m.attackLeft===1?' compra':' compras'):m.seats.filter(q=>q.lives).length+' na disputa';
  dn('headline').className='';
  let title,hint;
  if(m.phase==='paused'){
    title='Aguardando '+room.players.filter(q=>!q.online && !q.eliminated).map(q=>q.name).join(', ');
    hint='Relógio pausado em '+clock(m.frozenMs)+'. '+(m.dueAt==null?'Espera sem limite.':'Ao zerar, a partida termina sem resultado.');
  } else if(m.phase==='finished'){
    title=m.winner===user?'Você venceu!':name(m.winner)+' venceu!';
    hint='Último jogador na mesa.';if(m.winner===user) dn('headline').className='victory';
  } else if(!active){title='Partida encerrada';hint='O tempo de espera acabou. As estatísticas não mudaram.';}
  else if(!me.lives){title='Você foi eliminado';hint='Assista à partida ou saia sem interromper a mesa.';}
  else if(placing){title='Você desarmou a bomba!';hint='Escolha onde devolvê-la. A posição fica em segredo.';}
  else if(m.phase==='place'){title=name(m.turn)+' desarmou a bomba!';hint='Aguardando a devolução ao monte.';}
  else if(m.phase==='gift'){
    title=giving?'Escolha uma carta para entregar':name(m.gift.from)+' escolhe o presente';
    hint=giving?'Toque em uma carta e confirme. Ao zerar o tempo, uma será sorteada.':'O turno continua após a entrega da carta.';
  }
  else if(reacting){
    const r=m.reaction;
    title=r.votes ? (r.votes%2?'Ação bloqueada':'Ação reativada') : name(r.actor)+' jogou '+(r.pair?'um par':cardInfo[r.card][0]);
    hint=(r.votes?name(r.last)+' usou Não. ':'')+'Tempo de turno pausado em '+clock(r.bank)+'.';
  }
  else if(m.attackLeft){
    title=(can?'Sua vez':'Vez de '+name(m.turn))+' · '+m.attackLeft+(m.attackLeft===1?' compra':' compras');
    hint=can?'Compre uma por vez. Pular tira uma. Ataque repassa '+(m.attackLeft+2)+'.':'A vez continua até quitar ou repassar as compras.';
  }
  else if(can){title='Sua vez';hint='Jogue quantas cartas quiser. Compre para encerrar.';}
  else {title='Vez de '+name(m.turn);hint='Você pode reagir quando alguém jogar uma ação.';}
  dn('headline').textContent=title;dn('hint').textContent=hint;
  if(dn('seatOrder').open) {
    if(!important) showOrder(m);
    else dn('seatOrder').close();
  }
  dn('dogChoice').hidden=!active || placing;
  dn('dogPosition').hidden=!placing;
  const buy=()=>{
    if(can && samePlay(dogRoom()?.match)===samePlay(m)) dogSend('draw',{matchId:m.id,round:m.round});
  };
  dn('drawPile').disabled=!can;
  dn('drawPile').onclick=buy;
  dn('buyCard').hidden=!can;
  dn('buyCard').disabled=!can;
  dn('buyCard').textContent=m.attackLeft===1?'Comprar a última':m.attackLeft?'Comprar 1 de '+m.attackLeft:'Comprar carta';
  dn('buyCard').onclick=buy;
  dn('givingNotice').hidden=!giving;
  if(giving) dn('givingNotice').textContent='Entregue uma carta a '+name(m.gift.to);
  dn('reactionBox').hidden=!reacting;
  if(reacting){
    const r=m.reaction,b=dn('sayNo');
    dn('playedPic').replaceChildren(dogArt(r.card));
    dn('playedTitle').textContent=(r.pair?'Par de ':'')+cardInfo[r.card][0];
    dn('playedDetail').textContent=r.draws?r.draws+' compras para '+name(r.target):r.target?'Alvo · '+name(r.target):r.votes?'Respostas · '+r.votes:name(r.actor);
    b.hidden=!reply;b.disabled=!reply;b.textContent=r.votes?'Rebater':'Não!';
    b.setAttribute('aria-label',r.votes?'Rebater com Não':'Jogar Não');
    b.onclick=()=>sendNo(m,user);
  }
  // A mão e a compra não dependem das animações ou do desenho dos avatares.
  paintHand(room,user,reply,can);
  drawBoard(m,user,name,active);
  if(placing){
    const key=samePlay(m);
    dn('range').textContent='(1 a '+(m.count+1)+')';
    if(placeKey!==key){
      placeKey=key;dn('mix').checked=false;setSpot(1);
      dn('dogPosition').scrollIntoView?.({block:'nearest'});
    } else updateSpot();
  }
  dn('deckCount').textContent=m.count+' no monte';
  if(change && m.peek) dn('dogPeek').scrollIntoView?.({block:'nearest'});
  if(change && giving) dn('givingNotice').scrollIntoView?.({block:'nearest'});
  if(change && reply && !dn('confirmBox').open) dn('reactionBox').scrollIntoView?.({block:'nearest'});
}
