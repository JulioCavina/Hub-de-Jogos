// As ilustrações seguem as duas folhas de cartas. Os avatares ficam à parte.
const dn=id=>document.getElementById(id);
const cardInfo=[
  ['Festa surpresa','Evento · +3 de barulho no local escolhido.'],
  ['Latidão','Evento · +2 de barulho no local escolhido.'],
  ['Bolhinha','Evento · +1 de barulho no local escolhido.'],
  ['Banho frio','Evento · Reduza em 2 o barulho do local escolhido.'],
  ['Soneca','Pule a sua compra.'],
  ['Faro fino','Veja em segredo as próximas duas cartas antes de comprar.'],
  ['Capacete','Salva você de um Cachorro-bomba e permite devolvê-lo em segredo. É usado automaticamente. Não protege do barulho.'],
  ['Giro maluco','Embaralhe todo o monte antes de comprar. A posição das bombas também muda.'],
  ['Vai buscar!','Escolha quem joga depois de você. A ordem segue a partir dessa pessoa.'],
  ['Cachorro-bomba','Zere o barulho do local. Use um Capacete para devolver a bomba ou perca uma vida.'],
  ['Travesseirada','Ataque outra pessoa. A próxima compra dela faz +2 de barulho extra. O ataque não se acumula e termina na compra.'],
  ['Furta-meia','Escolha um jogador e roube uma carta aleatória da mão dele.'],
  ...['X-doguinho','Rosquinha','Taco-pug'].map(n=>[n,'Jogue uma para tirar 1 de barulho dos dois locais. Jogue duas iguais para roubar uma carta aleatória de alguém.'])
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
  const el=dogEl('span','dogArt'+(i>=9?' extraArt':''));
  const k=i%9;
  el.setAttribute('aria-hidden','true');
  el.style.backgroundPosition=(k%3*50)+'% '+(Math.floor(k/3)*(i>=9?100:50))+'%';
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
let dogRoom,dogUser,dogSend,detailKey,placeKey,previousPlay='';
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
  const total=game.copies.reduce((a,b)=>a+b,0)*n;
  dn('guideCount').textContent=total+' cartas para '+n+' pessoas';
  dn('cardCatalog').replaceChildren(...cardInfo.map(([title,text],i)=>{
    const row=dogEl('div','sample');
    const d=dogEl('div','');d.append(dogEl('b','',title+'  ·  '+game.copies[i]*n+'×'),dogEl('span','',text));
    row.append(dogArt(i),d);return row;
  }));
  dn('dogGuide').showModal();
  dn('dogGuide').scrollTop=0;
}
export function dogSetup(game,create) {
  let n=3;
  const change=k=>{
    n=k;
    for(const b of dn('dogSize').children) b.setAttribute('aria-pressed',String(b.value===String(n)));
    const total=game.copies.reduce((a,b)=>a+b,0)*n;
    dn('dogSizeInfo').textContent=total+' cartas · '+(total-5*n)+' no monte · 5 por pessoa';
    dn('dogCreate').textContent='Criar sala para '+n;
  };
  dn('setupArt').replaceChildren(...[10,9,11].map(dogArt));
  dn('dogSize').replaceChildren(...[3,4,5,6].map(k=>{
    const b=dogBtn(k,()=>change(k));b.value=String(k);return b;
  }));
  dn('dogCreate').onclick=()=>{dn('dogSetup').close();create(n);};
  dn('previewRules').onclick=()=>guide(game,n);
  change(n);dn('dogSetup').showModal();
}
export function closeDogUI(all=false) {
  for(const id of ['animalPick','dogDetails','dogGuide','seatOrder',...(all?['dogSetup']:[])]) if(dn(id)?.open) dn(id).close();
  placeKey=detailKey=null;
  previousPlay='';
}
function handDetail(c,room,user){
  const m=room.match;
  const count=m.hand.filter(k=>k===c).length;
  detailKey=[m.id,m.round,m.phase,m.used,m.turn].join('/');
  dn('cardName').textContent=cardInfo[c][0];dn('dogDesc').textContent=cardInfo[c][1];
  dn('dogPic').replaceChildren(dogArt(c));
  const actions=dn('dogActions');
  actions.replaceChildren();
  const can=m.phase==='play' && m.turn===user && m.used===null && c!==6;
  function use(pair=false,target=null){
    dn('dogDetails').close();
    const live=dogRoom()?.match;
    if(live?.id===m.id && live?.round===m.round && live.phase==='play' && live.turn===user && live.used===null)
      dogSend('trick',{card:c,pair,target,matchId:m.id,round:m.round});
  }
  if(can && ![8,10,11].includes(c)) actions.append(dogBtn(c>=12?'Usar uma para acalmar':'Jogar carta',()=>use(),'primary full'));
  if(can && ([8,10,11].includes(c) || (c>=12 && count>=2))){
    const label=c>=12?'Usar o par para roubar de quem?':c===11?'Roubar de quem?':c===10?'Atacar quem?':'Quem joga depois?';
    actions.append(dogEl('h3','',label));
    const others=m.seats.filter(q=>q.username!==user && q.lives && (!(c===11 || c>=12) || q.count) && (c!==10 || !q.bonus));
    if(!others.length) actions.append(dogEl('p','','Nenhum alvo disponível neste turno.'));
    for(const q of others) {
      const b=dogBtn(q.name+' · @'+q.username,()=>use(c>=12,q.username),'secondary full target');
      b.prepend(animalIcon(q.avatar));actions.append(b);
    }
  }
  if(c===6 || !can) actions.append(dogBtn('Voltar à mesa',()=>dn('dogDetails').close(),'primary full'));
  dn('dogDetails').showModal();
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
  dn('positionHelp').textContent=ok?'A posição 1 é a próxima compra. Só você vê sua escolha.':'Digite uma posição entre 1 e '+max+'.';
}
export function bindDogs(room,user,send) {
  dogRoom=room;dogUser=user;dogSend=send;
  for(const d of document.querySelectorAll('.dogDialog')) d.querySelector('.x').onclick=()=>d.close();
  dn('first').onclick=()=>setSpot(1);
  dn('last').onclick=()=>setSpot(dogRoom().match.count+1);
  dn('spot').oninput=updateSpot;
  dn('exact').onclick=()=>dogSend('place',{mode:'exact',position:Number(dn('spot').value),mix:dn('mix').checked});
  dn('random').onclick=()=>dogSend('place',{mode:'random',mix:dn('mix').checked});
  dn('dogHelp').onclick=()=>guide(dogRoom().game,dogRoom().game.capacity);
  dn('drawPile').onclick=()=>{
    const parks=dn('dogParks');
    parks.scrollIntoView?.({block:'nearest'});
    parks.querySelector('button:not(:disabled)')?.focus();
  };
}
const spots={
  3:[[50,84],[20,22],[80,22]],
  4:[[50,84],[14,50],[50,16],[86,50]],
  5:[[50,84],[14,59],[26,17],[74,17],[86,59]],
  6:[[50,84],[14,65],[14,28],[50,16],[86,28],[86,65]]
};
function dogNews(m,name){
  const e=m.log[0];
  if(!e) return 'A mesa foi sorteada. Boa partida!';
  const actor=name(e.actor);
  if(e.returned) return actor+' devolveu a bomba em segredo.';
  const what=e.card==null?'uma carta':cardInfo[e.card][0];
  if(e.park!=null) {
    const line=actor+' comprou '+what+(e.auto?' pelo tempo':'')+'.';
    return line+(e.out?' Sem vidas!':e.lost?' Perdeu 1 vida.':e.shield?' Capacete usado.':'');
  }
  const other=e.target?name(e.target):'';
  if(e.pair || e.card===11) return actor+' roubou uma carta de '+other+(e.pair?' com um par.':'.');
  if(e.card===10) return actor+' atacou '+other+' (+2).';
  if(e.card===8) return actor+' passou a vez seguinte para '+other+'.';
  return actor+' usou '+what+'.';
}
// Desloca a carta entre as coordenadas reais do assento e do monte.
// O verso esconde compras e roubos. A animação nunca recebe a mão de outro jogador.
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
  if(e.returned) flight(actor,deck,null);
  else if(e.park!=null){flight(deck,actor,null);if(e.card!=null) flight(actor,pile,e.card,330);}
  else {
    flight(actor,pile,e.card);
    if(e.pair) flight(actor,pile,e.card,100);
    if(e.pair || e.card===11) flight(loc(points.get(e.target)),actor,null,380);
  }
}
function showOrder(m){
  const k=m.seats.findIndex(q=>q.username===m.turn);
  const circle=[...m.seats.slice(k),...m.seats.slice(0,k)];
  const active=circle.filter(q=>q.lives);
  const first=active.shift();
  const next=active.findIndex(q=>q.username===m.next);
  const rows=[first,...active.slice(Math.max(next,0)),...active.slice(0,Math.max(next,0)),...circle.filter(q=>!q.lives)];
  dn('orderList').replaceChildren(...rows.filter(Boolean).map((p,i)=>{
    const row=dogEl('div','orderRow');
    const text=dogEl('span','');
    const state=!p.lives?'Eliminado':m.winner===p.username?'Venceu':m.phase==='cancelled'?'Encerrada':i===0?'Agora':i===1?'A seguir':(i+1)+'º';
    text.append(dogEl('strong','',p.name+' · @'+p.username),
      dogEl('small','',state+' · '+p.lives+(p.lives===1?' vida':' vidas')+' · '+p.count+(p.count===1?' carta':' cartas')+(p.bonus?' · Ataque +2':'')));
    row.append(animalIcon(p.avatar),text);
    return row;
  }));
  if(!dn('seatOrder').open) dn('seatOrder').showModal();
}
function drawBoard(m,user,name,active){
  const seats=m.seats,base=seats.findIndex(q=>q.username===user);
  const start=seats.findIndex(q=>q.username===m.turn);
  const next=m.next || Array.from({length:seats.length},(_,i)=>seats[(start+i+1)%seats.length]).find(q=>q.lives)?.username;
  const points=new Map();
  dn('dogSeats').replaceChildren(...seats.map((q,i)=>{
    const now=active && q.username===m.turn;
    const then=active && !now && q.username===next;
    const [x,y]=spots[seats.length][(i-base+seats.length)%seats.length];
    const b=dogEl('button','dogSeat'+(now?' turn':'')+(then?' next':'')+(q.lives?'':' out'));
    b.style.left=x+'%';b.style.top=y+'%';
    const tag=!q.lives?'Fora':now?'Sua vez':then?'A seguir':(i+1)+'º';
    const line=now && user!==q.username?'Jogando':tag;
    const info=dogEl('small','',line+(q.lives?' · '+'♥'.repeat(q.lives):''));
    const pic=animalIcon(q.avatar);
    pic.append(dogEl('i','',q.bonus?'+2':q.count));
    b.append(pic,dogEl('strong','',name(q.username)),info);
    if(q.username===user) b.querySelector('strong').textContent='Você';
    b.title=q.name+' (@'+q.username+') · '+q.lives+' vidas · '+q.count+' cartas'+(q.bonus?' · Sob ataque':'');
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
  cardMotion(m,points);
}
export function paintDogs(room,user,clock) {
  const m=room.match;
  const me=m.seats.find(q=>q.username===user);
  const active=['play','place'].includes(m.phase),myTurn=m.turn===user;
  const placing=m.phase==='place' && myTurn, can=m.phase==='play' && myTurn;
  const name=u=>u===user?'Você':m.seats.find(q=>q.username===u)?.name || u;
  const actual=u=>u===user?'Você':(m.seats.find(q=>q.username===u)?.name || u);
  if(dn('animalPick').open) dn('animalPick').close();
  if(dn('dogDetails').open && detailKey!==[m.id,m.round,m.phase,m.used,m.turn].join('/')) dn('dogDetails').close();
  if(dn('dogGuide').open && (!active || placing)) dn('dogGuide').close();
  dn('round').textContent='Turno '+m.round;
  dn('goal').textContent='Barulho até 5';
  dn('headline').className='';
  let title,hint;
  if(m.phase==='paused'){
    title='Aguardando '+room.players.filter(q=>!q.online && !q.eliminated).map(q=>q.name).join(', ');
    hint='Turno pausado em '+clock(m.frozenMs)+'. '+(m.dueAt==null?'Espera sem limite.':'Ao zerar, a partida termina sem resultado.');
  } else if(m.phase==='finished'){
    title=m.winner===user?'Você venceu!':name(m.winner)+' venceu!';
    hint='Só um cachorrinho ficou de pé.';if(m.winner===user) dn('headline').className='victory';
  } else if(!active){title='Partida encerrada';hint='O tempo de espera acabou. As estatísticas não mudaram.';}
  else if(!me.lives){title='Você está fora';hint='Continue assistindo ou saia sem interromper a partida.';}
  else if(placing){title='O Capacete salvou você!';hint='Devolva o Cachorro-bomba em segredo.';}
  else if(m.phase==='place'){title=name(m.turn)+' escapou!';hint='Aguardando a devolução da bomba.';}
  else if(can){title='Sua vez'+(me.bonus?' · Ataque +2':'');hint=m.used===null?'Use até um truque e toque em um local para comprar.':'Escolha o local da compra.';}
  else {title='Vez de '+name(m.turn);hint='Acompanhe a mesa ou toque nas suas cartas para ler.';}
  dn('headline').textContent=title;dn('hint').textContent=hint;
  dn('dogChoice').hidden=!active || placing || !me.lives;
  dn('dogPosition').hidden=!placing;
  dn('drawPile').disabled=!can;
  if(dn('seatOrder').open) {
    if(active && !placing) showOrder(m);
    else dn('seatOrder').close();
  }
  drawBoard(m,user,actual,active);
  if(placing) {
    const key=m.id+'-'+m.round;
    dn('range').textContent='(1 a '+(m.count+1)+')';
    if(placeKey!==key){
      placeKey=key;dn('mix').checked=false;setSpot(1);
      dn('dogPosition').scrollIntoView?.({block:'nearest'});
    } else updateSpot();
  }
  dn('dogParks').replaceChildren(...['Parque','Quintal'].map((t,i)=>{
    const b=dogBtn('',()=>dogSend('draw',{park:i,matchId:m.id,round:m.round}),'park');
    b.disabled=!can;
    const n=m.levels[i],meter=dogEl('span','volume');
    for(let k=0;k<5;k++) meter.append(dogEl('i',k<n?'lit':''));
    b.classList.toggle('loud',n>=4);
    b.append(dogEl('span','',t+' · '+n+'/5'),meter,dogEl('small','',can?'Comprar':'Barulho'));
    return b;
  }));
  dn('deckCount').textContent=m.count+' no monte';
  dn('handTitle').textContent='Sua mão · '+m.hand.length;
  dn('dogPeek').hidden=!m.peek;
  dn('dogPeek').textContent=m.peek?'Só você vê o topo · '+m.peek.map((c,i)=>(i+1)+'ª '+cardInfo[c][0]).join(' · '):'';
  dn('dogHand').replaceChildren(...[...new Set(m.hand)].map(c=>{
    const num=m.hand.filter(k=>k===c).length;
    const b=dogBtn('',()=>handDetail(c,room,user),'miniCard');
    b.append(dogArt(c),dogEl('strong','',cardInfo[c][0]));
    if(num>1) b.append(dogEl('i','',num+'×'));
    if(c>=12 && num>=2) b.classList.add('paired');
    return b;
  }));
  if(!m.hand.length) dn('dogHand').textContent='Sem cartas na mão.';
}
