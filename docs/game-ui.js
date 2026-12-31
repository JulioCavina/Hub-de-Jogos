// A mesma interface mostra o estado recebido do Worker e o da demonstração local.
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
  b.querySelector('small').append(game.capacity+' jogadores · Primeiro a '+game.goal+' pontos');
  b.querySelector('.played').textContent=game.played??0;
  b.querySelector('.wins').textContent=game.wins??0;
  b.addEventListener('click',()=>open(b.querySelector('.create')));
  return b;
}

export function participant(p,user,host) {
  const row=document.createElement('li');
  row.className='player';
  const avatar=document.createElement('span');
  avatar.className='avatar';
  avatar.setAttribute('aria-hidden','true');
  row.append(avatar);
  if (!p) {
    avatar.textContent='+';
    row.append('Aguardando jogador…');
    row.classList.add('empty');
    return row;
  }
  avatar.textContent=p.name[0].toUpperCase();
  const who=document.createElement('div');
  who.className='who';
  const name=document.createElement('strong'), handle=document.createElement('small');
  name.textContent=p.name;
  name.title=p.name;
  handle.textContent='@'+p.username+(p.username===user?' · Você':'');
  who.append(name,handle);
  const status=document.createElement('span');
  status.className='state';
  if (!p.online) status.textContent=p.joined?'Reconectando':'Conectando';
  else if (p.username===host) {status.textContent='Anfitrião';status.classList.add('host');}
  else if (p.ready) {status.textContent='✓ Pronto';status.classList.add('yes');}
  else status.textContent='Na sala';
  row.append(who,status);
  return row;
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
  const length=paused?300000:m.phase==='choose'?game.turnMs:game.revealMs;
  const arrived=performance.now();
  const paint=()=>{
    const left=m.dueAt==null ? (m.waitLeft||0) : Math.max(0,m.dueAt-now-(performance.now()-arrived));
    node('timer').textContent=m.dueAt==null ? (paused?'Pausado':'Fim') : clockString(left);
    node('remaining').style.width=(Math.min(1,left/length)*100)+'%';
    node('remaining').classList.toggle('short',paused || (m.phase==='choose' && left<5000));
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
  node('activeCode').textContent='Sala '+room.code+(host?' · Você é o anfitrião':'');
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
