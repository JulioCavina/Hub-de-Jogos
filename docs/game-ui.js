import { Villa } from './vila-ui.js?v=070';
import { dogArt, paintDogs, closeDogUI, animalIcon, pickAnimal } from './dogs-ui.js?v=070';
// A interface mostra o estado individual recebido do Worker.
const node = id=>document.getElementById(id);
const captions = {pedra:'Pedra',papel:'Papel',tesoura:'Tesoura'};
const descriptions = {pedra:'Pedra quebra tesoura.',papel:'Papel cobre pedra.',tesoura:'Tesoura corta papel.'};

export function gameCard(game,open) {
  const b=document.createElement('button');
  b.className='game';
  b.innerHTML='<span class="shelf" aria-hidden="true"><i class="sprite pedra"></i><i class="sprite papel"></i><i class="sprite tesoura"></i></span>'+
    '<strong></strong><small><svg aria-hidden="true"><use href="#users"/></svg></small>'+
    '<span class="numbers"><span>Partidas <b class="played"></b></span><span>Vitórias <b class="wins"></b></span></span>'+
    '<span class="create">Criar sala</span>';
  b.querySelector('strong').textContent=game.name;
  if(game.id==='caes'){
    b.classList.add('puppyGame');
    b.querySelector('.shelf').replaceChildren(...[5,9,4].map(dogArt));
    b.querySelector('small').append('2 a 6 jogadores · Cartas');
  } else if(game.id==='lobo'){
    b.classList.add('villageGame');
    b.querySelector('.shelf').replaceChildren(Villa.art());
    b.querySelector('small').append('8 a 18 jogadores · Dedução');
  } else b.querySelector('small').append(game.capacity+' jogadores · Primeiro a '+game.goal+' pontos');
  b.querySelector('.played').textContent=game.played??0;
  b.querySelector('.wins').textContent=game.wins??0;
  b.addEventListener('click',()=>open(b.querySelector('.create')));
  return b;
}

function participant(p,user,host,act,expanded,village) {
  const row=document.createElement('li');
  row.className='player';
  const mine=p && p.username===user && 'avatar' in p;
  const avatar=document.createElement(mine?'button':'span');
  avatar.className='avatar';
  if(mine) {
    avatar.type='button';
    avatar.setAttribute('aria-label','Escolher seu personagem');
    avatar.classList.add('chooseAvatar');
    avatar.onclick=village?Villa.pickFace:pickAnimal;
  } else avatar.setAttribute('aria-hidden','true');
  row.append(avatar);
  if (!p) {
    avatar.textContent='+';
    row.append('Aguardando jogador…');
    row.classList.add('empty');
    return row;
  }
  if('avatar' in p) avatar.append(village?Villa.face(p.avatar):animalIcon(p.avatar));
  else avatar.textContent=p.name[0].toUpperCase();
  const who=document.createElement('span');
  who.className='who';
  const name=document.createElement('strong'), handle=document.createElement('small');
  name.textContent=p.name;
  name.title=p.name;
  handle.textContent=mine?'Toque na foto · Você':'@'+p.username+(p.username===user?' · Você':'');
  who.append(name,handle);
  const status=document.createElement('span');
  status.className='state';
  if (!p.online) status.textContent=p.joined?'Reconectando':'Conectando';
  else if (p.username===host) {status.textContent='Anfitrião';status.classList.add('host');}
  else if (p.ready) {status.textContent='✓ Pronto';status.classList.add('yes');}
  else status.textContent='Na sala';
  row.append(who,status);
  if (user!==host || p.username===user) return row;

  row.classList.add('actionable');
  const toggle=document.createElement('button');
  toggle.type='button';
  toggle.className='playerToggle';
  toggle.dataset.player=p.username;
  toggle.setAttribute('aria-label','Ações de '+p.name+' (@'+p.username+'), '+status.textContent);
  toggle.innerHTML='<svg aria-hidden="true"><use href="#expandIcon"/></svg>';
  toggle.prepend(avatar,who,status);
  const options=document.createElement('div');
  options.className='playerActions';
  options.id='actions-'+p.username;
  toggle.setAttribute('aria-controls',options.id);
  const transfer=document.createElement('button');
  transfer.type='button';
  transfer.className='secondary small';
  transfer.textContent='Passar anfitrião';
  transfer.disabled=!p.online;
  transfer.onclick=()=>act('transfer',p);
  const remove=document.createElement('button');
  remove.type='button';
  remove.className='danger small removePlayer';
  remove.innerHTML='<svg aria-hidden="true"><use href="#removeIcon"/></svg>Remover';
  remove.onclick=()=>act('kick',p);
  options.append(transfer,remove);
  row.append(toggle,options);
  setOpen(toggle,expanded===p.username);
  toggle.onclick=()=>{
    const open=options.hidden;
    for (const other of node('players').querySelectorAll('.playerToggle')) setOpen(other,open && other===toggle);
    if(open) options.scrollIntoView?.({block:'nearest'});
  };
  return row;
}
function setOpen(toggle,open) {
  toggle.setAttribute('aria-expanded',String(open));
  toggle.nextElementSibling.hidden=!open;
}

export function renderPlayers(room,user,act) {
  const {players,host,game}=room;
  node('waiting').classList.toggle('pack',['caes','lobo'].includes(game.id));
  node('waiting').classList.toggle('villageWaiting',game.id==='lobo');
  const list=node('players');
  const expanded=list.querySelector('.playerToggle[aria-expanded="true"]')?.dataset.player;
  node('playerHint').hidden=host!==user || players.length<2;
  node('counter').textContent=players.length+' / '+game.capacity;
  node('closeRoom').hidden=host!==user;
  const village=game.id==='lobo';
  const roster=village?[...players].sort((a,b)=>Number(b.username===user)-Number(a.username===user)):players;
  const n=village?Math.min(players.length+1,game.capacity):game.capacity;
  list.replaceChildren(...Array.from({length:n},(_,i)=>participant(roster[i],user,host,act,expanded,village)));
  if(village && game.capacity>players.length+1) list.lastElementChild.lastChild.textContent=(game.capacity-players.length)+' vagas abertas';
}

// Lembrar o alvo evita aplicar uma confirmação antiga a uma nova partida ou pessoa.
let promptAction;
export function ask(title,detail,label,run,valid=()=>true) {
  if(!valid()) return;
  promptAction={run,valid};
  node('confirmTitle').textContent=title;
  node('confirmText').textContent=detail;
  node('accept').textContent=label;
  node('confirmBox').showModal();
}
export function validatePrompt() {
  if (node('confirmBox').open && !promptAction?.valid()) node('confirmBox').close();
}
export function bindHostActions(getRoom,getUser,send) {
  const host=()=>!!getRoom() && getRoom().host===getUser();
  const inLobby=()=>host() && !getRoom().match;
  node('dismiss').onclick=()=>node('confirmBox').close();
  node('accept').onclick=()=>{
    const action=promptAction;
    node('confirmBox').close();
    if(action?.valid()) action.run();
  };
  node('closeRoom').onclick=()=>ask('Encerrar sala?','Todos voltarão ao hub. O convite deixará de funcionar.','Encerrar',()=>send('close'),inLobby);
  node('cancel').onclick=()=>{
    const matchId=getRoom()?.match?.id;
    const valid=()=>host() && !!matchId && getRoom().match?.id===matchId &&
      [...Villa.phases,'choose','reveal','paused','play','place','react','gift'].includes(getRoom().match.phase);
    ask('Encerrar partida?','Todos voltam ao lobby da sala '+getRoom().code+'. Esta partida não conta nas estatísticas.','Encerrar',
      ()=>send('cancel',{matchId}),valid);
  };
  return (type,p)=>{
    const username=p.username;
    const valid=()=>inLobby() && username!==getUser() &&
      getRoom().players.some(q=>q.username===username && (type==='kick' || q.online));
    const label=p.name+' (@'+username+')';
    if(type==='kick') ask('Remover jogador?',label+' vai sair da sala. A vaga fica livre agora. A pessoa poderá entrar de novo com o código.',
      'Remover',()=>send('kick',{username}),valid);
    if(type==='transfer') ask('Passar anfitrião?',label+' poderá iniciar e encerrar partidas, remover jogadores e encerrar a sala.',
      'Transferir',()=>send('transfer',{username}),valid);
  };
}

function hand(id,p,winner) {
  const el=node(id);
  const nick=el.querySelector('.nick');
  nick.textContent=id==='self'?'Você':p.name;
  nick.title=p.name+' (@'+p.username+')';
  const icon=el.querySelector('.hand');
  icon.replaceChildren();
  if (p.choice) {
    const sprite=document.createElement('span');
    sprite.className='sprite '+p.choice;
    icon.append(sprite);
  } else icon.textContent=p.locked?'✓':'?';
  el.querySelector('.pickName').textContent=p.choice ? captions[p.choice] : p.locked?'Confirmado':'A escolher';
  el.classList.toggle('winner',!!winner && p.username===winner);
  el.classList.toggle('picked',!!p.choice || p.locked);
}

function clockString(ms) {
  const seconds=Math.max(0,Math.ceil(ms/1000));
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}
let ticker;
export function stopClock() { clearInterval(ticker); }
function renderClock(m,game,now) {
  stopClock();
  const paused=m.phase==='paused';
  const length=paused?300000:game.id==='lobo'?(m.duration||1):m.phase==='gift'?game.giftMs:m.phase==='react'?game.responseMs:m.phase==='reveal'?game.revealMs:game.turnMs;
  const arrived=performance.now();
  const paint=()=>{
    const left=m.dueAt==null ? (m.waitLeft||0) : Math.max(0,m.dueAt-now-(performance.now()-arrived));
    if (m.phase==='react') {
      node('replyLeft').style.width=Math.min(100,100*left/length)+'%';
      node('replyTime').textContent=(left/1000).toFixed(1).replace('.',',')+' s';
    }
    node('timer').textContent=m.dueAt==null ? (paused?'Pausado':game.id==='lobo' && Villa.phases.includes(m.phase)?'Sem relógio':'Fim') : clockString(left);
    node('remaining').style.width=(Math.min(1,left/length)*100)+'%';
    node('remaining').classList.toggle('short',paused || (['choose','play','place','react','gift'].includes(m.phase) && left<5000));
    if (!left) stopClock();
  };
  paint();
  if (m.dueAt!=null) ticker=setInterval(paint,120);
}

export function renderMatch(room,username) {
  const m=room.match;
  const host=room.host===username;
  const me=m.seats.find(q=>q.username===username);
  const them=m.seats.find(q=>q.username!==username);
  const choosing=m.phase==='choose', paused=m.phase==='paused', finished=m.phase==='finished';
  const over=finished || m.phase==='cancelled';
  node('arena').dataset.phase=m.phase;
  node('activeCode').textContent='Sala '+room.code;
  node('cancel').hidden=!host || over;
  const dogs=room.game.id==='caes';
  const village=room.game.id==='lobo';
  node('vilaTable').hidden=!village;
  node('arena').classList.toggle('village',village);
  node('duel').hidden=dogs || village;
  node('arena').classList.toggle('dogs',dogs);
  node('dogTable').hidden=!dogs;
  if(dogs || village) {
    node('moves').hidden=true;
    node('pauseTools').hidden=!(paused && host);
    node('wait').textContent=m.dueAt==null?'Retomar contagem':'Esperar sem limite';
    node('afterGame').hidden=!over;
    node('again').hidden=!host;
    node('waitingHost').hidden=host;
    node('saved').hidden=!finished;
    node('saved').textContent=m.record==='saved'?'Resultado salvo na sua conta.':m.record==='pending'?'O servidor vai tentar salvar de novo.':'Salvando resultado…';
    if(village) Villa.paint(room,username);
    else paintDogs(room,username,clockString);
    renderClock(m,room.game,room.now);
    return;
  }
  closeDogUI();
  node('round').textContent='Rodada '+m.round;
  node('goal').textContent='Até '+room.game.goal+' pontos';
  node('myScore').textContent=me.score;
  node('theirScore').textContent=them.score;
  hand('self',me,m.roundWinner);
  hand('rival',them,m.roundWinner);
  renderClock(m,room.game,room.now);
  node('moves').hidden=!(choosing || m.phase==='reveal');
  node('moves').setAttribute('aria-busy',String(choosing && me.locked));
  for (const b of node('moves').querySelectorAll('button')) {
    b.disabled=!choosing || me.locked;
    b.setAttribute('aria-pressed',String(b.dataset.move===me.choice));
    b.classList.toggle('selected',b.dataset.move===me.choice);
  }
  node('pauseTools').hidden=!(paused && host);
  node('afterGame').hidden=!over;
  node('again').hidden=!host;
  node('waitingHost').hidden=host;
  node('saved').hidden=!finished;
  node('headline').className='';
  let title, hint;
  if (choosing) {
    title=me.locked?'Jogada confirmada':'Escolha sua jogada';
    hint=me.locked?'Aguardando a outra jogada…':them.locked?'O outro jogador já escolheu. Sua vez!':'Sua escolha fica em segredo até a revelação.';

  } else if (paused) {
    const names=room.players.filter(q=>!q.online && !q.eliminated).map(q=>q.name).join(', ');
    title='Aguardando '+names;
    hint='Rodada pausada em '+clockString(m.frozenMs)+'. '+(m.dueAt==null
      ?'Espera sem limite. Restam '+clockString(m.waitLeft)+' se a contagem voltar.'
      :'Se o tempo acabar, a partida termina sem resultado.');
    node('wait').textContent=m.dueAt==null?'Retomar contagem':'Esperar sem limite';
  } else if (m.phase==='cancelled') {
    title='Partida encerrada';
    hint=({inactive:'Ninguém jogou a tempo.',expired:'O prazo de 5 minutos acabou.',host:'O anfitrião encerrou a partida.'}[m.reason]||'')+' As estatísticas não mudaram.';
  } else {
    const won=m.roundWinner===username;
    title=finished?(won?'Você venceu!':them.name+' venceu!'):!m.roundWinner?'Empate!':won?'Ponto para você!':'Ponto para '+them.name;
    hint=!m.roundWinner?'Jogadas iguais. Ninguém pontua.':m.byTime?'O tempo de uma das jogadas acabou.':descriptions[(won?me:them).choice];
    if (!finished) hint+=' Próxima rodada em instantes.';
    if (won) node('headline').className='victory';
    node('saved').textContent=m.record==='saved'?'Resultado salvo na sua conta.':m.record==='pending'?'O servidor vai tentar salvar de novo.':'Salvando resultado…';
  }
  node('headline').textContent=title;
  node('hint').textContent=hint;
}
