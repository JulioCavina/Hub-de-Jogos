import { gameCard, participant, renderMatch, stopClock } from './game-ui.js';
import { API_ORIGIN } from './config.js';
import { credential, validPin, pinMessage } from './credencial.js?v=031';

const $ = id => document.getElementById(id);
const apiOrigin = location.hostname.endsWith('.github.io') ? API_ORIGIN : location.origin;
const key = 'hub-de-jogos.v1:' + location.pathname;
const remember = (name, value) => {
  try {
    if (value) sessionStorage.setItem(key + name, JSON.stringify(value));
    else sessionStorage.removeItem(key + name);
  } catch { /* Navegação sem armazenamento continua funcionando nesta página. */ }
};
const recall = name => {
  try { return JSON.parse(sessionStorage.getItem(key + name)); } catch { return null; }
};
let token = recall('token'), user, games, registering = false, busy = false;
let active = null, ws = null, current = null, retryTimer, connectionTimer, readyTimer, toastTimer;
let generation = 0, retrySince = 0, attempt = 0, sessionTimer, syncTimer;
let pendingInvite = readInvitation(), pendingPick = null;
let actionLocked=false,connected=false,saveSeen='',confirmAction;
const views = { auth:'Entrar', hub:'Início', join:'Entrar em uma sala', lobby:'Sala' };

function readInvitation() {
  const params = new URLSearchParams(location.hash.slice(1));
  const code = params.get('sala'), id = params.get('id');
  if (!/^\d{4}$/.test(code || '')) return null;
  return { code, id: /^[a-f0-9-]{36}$/.test(id || '') ? id : null };
}

function cleanHash() {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
}

function message(text = '') {
  $('message').textContent = text;
  $('message').hidden = !text;
  if (text) $('message').scrollIntoView?.({block:'nearest'});
}
function toast(text) {
  clearTimeout(toastTimer);
  $('toast').textContent = text;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => $('toast').hidden = true, 2400);
}

function show(view) {
  message();
  if ($('confirmBox').open) $('confirmBox').close();
  for (const id of Object.keys(views)) $(id).hidden = view !== id;
  $('panel').classList.toggle('inside', view !== 'auth');
  $('logout').hidden = view === 'auth' || view === 'lobby';
  $('leave').hidden = view !== 'lobby';
  document.title = 'Hub de Jogos · ' + views[view];
  window.scrollTo(0,0);
}

function setPasswordVisible(visible) {
  $('password').type = visible ? 'text' : 'password';
  $('reveal').querySelector('use').setAttribute('href',visible?'#hide':'#eye');
  $('reveal').setAttribute('aria-label',visible?'Ocultar senha':'Mostrar senha');
}
function mode(register) {
  registering = register;
  message();
  $('loginTab').setAttribute('aria-pressed',String(!register));
  $('registerTab').setAttribute('aria-pressed',String(register));
  document.title = 'Hub de Jogos · ' + (register ? 'Criar conta' : 'Entrar');
  $('nameField').hidden = !register;
  $('name').disabled = !register;
  $('name').placeholder='Apelido (opcional)';
  $('password').autocomplete = register ? 'new-password' : 'current-password';
  $('password').value = '';
  $('password').setCustomValidity('');
  $('password').placeholder = register ? 'Crie um PIN (3 dígitos)' : 'PIN de 3 dígitos';
  $('authenticate').textContent = register ? 'Criar e entrar' : 'Entrar';
  setPasswordVisible(false);
}
function signOut(text = '') {
  resetConnection();
  clearTimeout(sessionTimer);
  token = user = null;
  remember('token',null);
  $('credentials').reset();
  $('inviteNotice').hidden = !pendingInvite;
  if (pendingInvite) $('inviteNotice').textContent = 'Convite para a sala ' + pendingInvite.code;
  show('auth');
  mode(false);
  message(text);
}

async function api(path, body) {
  let response;
  try {
    response = await fetch(apiOrigin + '/api/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { ...(body && {'Content-Type':'application/json'}), ...(token && {Authorization:'Bearer ' + token}) },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store', redirect:'error', signal: AbortSignal.timeout(15000)
    });
  } catch {
    throw new Error('Não consegui conectar ao servidor. Confira a conexão e tente novamente.');
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('A API está indisponível. Tente novamente em instantes.');
  }
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error || 'Tente novamente.'), {status:response.status});
  return data;
}

async function action(fn, button, progress) {
  if (busy) return;
  busy = true;
  message();
  const buttons = Array.from(document.querySelectorAll('button:not(:disabled)')).filter(b=>!b.closest('#lobby'));
  for (const b of buttons) b.disabled = true;
  const original = button?.textContent;
  if (button) button.textContent = progress;
  try { await fn(); }
  catch (err) {
    if (err.status===401 && token) signOut(err.message);
    else message(err.message);
  } finally {
    if (button) button.textContent = original;
    for (const b of buttons) b.disabled = false;
    busy = false;
    if (!token) $('authenticate').textContent = registering?'Criar e entrar':'Entrar';
  }
}

function setupAccount(data) {
  token = data.token || token;
  remember('token',token);
  user = data.user;
  games = data.games;
  clearTimeout(sessionTimer);
  sessionTimer = setTimeout(() => signOut('Sua sessão expirou. Entre novamente.'), Math.max(0,data.expires-Date.now()));
  $('credentials').reset();
  $('password').setCustomValidity('');
  setPasswordVisible(false);
  $('welcome').textContent = 'Olá, ' + user.name + '!';
  $('games').replaceChildren(...games.map(gameButton));
}

function gameButton(game) {
  return gameCard(game,button=>action(async()=>{
    begin(await api('rooms',{gameId:game.id}),game);
  },button,'Criando…'));
}
async function refreshStats() {
  const owner=token;
  if(!owner) return;
  try {
    const data=await api('me');
    if (owner!==token) return;
    games=data.games;
    $('games').replaceChildren(...games.map(gameButton));
  } catch (e) {
    if (token!==owner) return;
    if (e.status===401) signOut(e.message);
    else if (!$('hub').hidden) message('Não foi possível atualizar as estatísticas. Recarregue para tentar novamente.');
  }
}
function returnKey(){return 'return:'+user.username;}
function invitationToResume(){
  const previous=recall(returnKey());
  if(!previous || previous.until<Date.now()) return null;
  return previous;
}

function openJoin() {
  show('join');
  pendingInvite ||= invitationToResume();
  $('joinCode').value = pendingInvite?.code || '';
  $('joinHint').textContent = pendingInvite ? 'Confirme o código do convite para entrar.' : 'Digite os 4 números do convite.';
  if (!pendingInvite) $('joinCode').focus();
}
function hub(text='') {
  const reload=!!active;
  resetConnection();
  pendingInvite = null;
  cleanHash();
  show('hub');
  if(reload) refreshStats();
  message(text);
}
async function enterRoom(code, id) {
  const reservation = await api('rooms/' + code, { roomId:id });
  begin(reservation);
}
function begin(reservation, game) {
  resetConnection();
  pendingInvite = null;
  cleanHash();
  active = { code:reservation.code, id:reservation.id };
  remember('room',active);
  remember(returnKey(),null);
  $('shareInvite').hidden=typeof navigator.share!=='function';
  $('manage').open=false;
  $('manage').hidden=true;
  $('waiting').hidden=false;
  $('arena').hidden=true;
  $('panel').classList.remove('playing');
  show('lobby');
  $('roomCode').textContent = active.code;
  $('copyCode').setAttribute('aria-label', 'Copiar código da sala '+active.code.split('').join(' '));
  $('gameTitle').textContent = game?.name || 'Sala';
  $('counter').textContent = '';
  $('players').replaceChildren();
  $('ready').textContent = 'Conectando…';
  $('ready').classList.remove('confirmed');
  $('ready').disabled = true;
  $('roomStatus').classList.remove('ok');
  $('roomStatus').textContent = 'Conectando à sala…';
  connect(reservation.ticket);
}

function resetConnection() {
  stopClock();
  connected=actionLocked=false;
  pendingPick=null;
  $('panel').classList.remove('playing');
  generation++;
  clearTimeout(syncTimer);
  clearTimeout(retryTimer);
  clearTimeout(connectionTimer);
  clearTimeout(readyTimer);
  retrySince = attempt = 0;
  const old = ws;
  ws = active = current = null;
  if (old && old.readyState<2) old.close(1000);
  remember('room',null);
}

function online(flag) {
  connected=flag;
  if (!flag) {
    for(const b of $('lobby').querySelectorAll('button')) {
      if (!['leave','copyLink','copyCode','shareInvite'].includes(b.id)) b.disabled=true;
    }
  }

  $('connection').classList.toggle('on',flag);
  $('connection').textContent = flag ? 'Ao vivo' : (attempt?'Reconectando':'Conectando');
  $('ready').disabled = !flag;
}
function endConnection(code) {
  if (code===4003) signOut('Sua sessão expirou. Entre novamente.');
  else if (code===4004) hub('O anfitrião removeu você da sala.');
  else if (code===4005) hub('O anfitrião encerrou a sala.');
  else if (code===4001) hub('Esta sala foi aberta em outra aba.');
  else if (code===4008) hub('Muitas ações de uma vez. Aguarde para entrar de novo.');
  else hub();
}
function retry() {
  if (!active) return;
  // Uma queda ou o limite de resposta encerra a espera pelo envio.
  if (finishPick()) return;
  if (!retrySince) retrySince = Date.now();
  if (Date.now()-retrySince>=300000) return hub('Conexão perdida. Tente entrar novamente pelo código.');
  attempt++;
  online(false);
  $('roomStatus').classList.remove('ok');
  $('roomStatus').textContent = 'A conexão caiu. Tentando voltar à sala…';
  if (current?.match) {
    stopClock();
    $('headline').textContent='Conexão perdida';
    $('hint').textContent='Tentando voltar à sala…';
  }
  clearTimeout(syncTimer);
  const stamp = generation;
  clearTimeout(retryTimer);
  retryTimer = setTimeout(async () => {
    const dest = active;
    if (!dest || stamp!==generation) return;
    try {
      const result = await api('rooms/'+dest.code,{roomId:dest.id});
      if (stamp===generation) connect(result.ticket);
    } catch (error) {
      if (stamp!==generation) return;
      if (error.status===401) signOut(error.message);
      else if (error.status && error.status!==429 && error.status < 500) hub(error.message);
      else retry();
    }
  },Math.min(600 * 2**(attempt-1),10000));
}

function connect(ticket) {
  const url = new URL('/api/socket/'+active.code,apiOrigin);
  url.protocol = url.protocol==='https:'?'wss:':'ws:';
  online(false);
  let socket;
  try {
    socket = new WebSocket(url, ['hub-de-jogos.v1','t.' + ticket]);
  } catch { return retry(); }
  ws = socket;
  connectionTimer = setTimeout(() => {
    if (ws!==socket) return;
    ws=null;
    socket.close();
    retry();
  },9000);
  socket.onmessage = event => {
    if (socket!==ws) return;
    const data = JSON.parse(event.data);
    if (data.type==='end') return endConnection(data.code);
    if (data.type==='error') {
      clearTimeout(readyTimer);
      actionLocked=false;
      if (finishPick()) return;
      if (current) renderLobby();
      return toast(data.message);
    }
    if (data.type!=='state' || data.room.id!==active?.id) return;
    clearTimeout(connectionTimer);
    clearTimeout(syncTimer);
    retrySince = attempt = 0;
    current = data.room;
    // A mensagem pode ser da outra pessoa ou uma sincronização mais antiga.
    // Só a própria escolha confirmada (ou o fim da rodada) libera o envio.
    const match=current.match;
    const waiting=pendingPick && match?.id===pendingPick.id &&
      match.round===pendingPick.round && match.phase==='choose' &&
      !match.seats.find(seat=>seat.username===user.username)?.locked;
    if (!waiting) {
      clearTimeout(readyTimer);
      actionLocked=false;
      if (finishPick()) return;
    }
    online(true);
    renderLobby();
    if (waiting) showSending();
  };
  socket.onclose = event => {
    if (ws!==socket) return;
    clearTimeout(connectionTimer);
    clearTimeout(readyTimer);
    clearTimeout(syncTimer);
    ws=null;
    if ([4000,4001,4003,4004,4005,4008].includes(event.code)) endConnection(event.code);
    else retry();
  };
}

function isPlaying(){
  return ['choose','reveal','paused'].includes(current?.match?.phase);
}
function renderLobby(){
  const {game,players,host,match}=current;
  const admin=user.username===host;
  const me=players.find(p=>p.username===user.username);
  const other=players.find(p=>p!==me);
  $('gameTitle').textContent=game.name;
  const changedScreen = $('waiting').hidden!==!!match;
  $('waiting').hidden=!!match;
  if (changedScreen) {
    $('manage').open=false;
    window.scrollTo(0,0);
  }
  $('arena').hidden=!match;
  $('panel').classList.toggle('playing',!!match);
  if ($('confirmBox').open && confirmAction?.phase!==match?.phase) $('confirmBox').close();
  for (const id of ['again','wait','cancel','closeRoom']) $(id).disabled=!connected;
  if(match) {
    renderMatch(current,user.username);
    if(match.record==='saved' && saveSeen!==match.id) {
      saveSeen=match.id;
      refreshStats();
    }
    return;
  }
  stopClock();
  $('counter').textContent=players.length+' / '+game.capacity;
  $('players').replaceChildren(...Array.from({length:game.capacity},(_,i)=>participant(players[i],user.username,host)));
  $('manage').hidden=!admin;
  if(!admin) $('manage').open=false;
  $('kick').disabled=!other;
  $('transfer').disabled=!other?.online;
  $('roomStatus').classList.toggle('ok',current.canStart);
  $('roomStatus').textContent=players.length<game.capacity ? 'Envie o código ou o link para convidar alguém.' :
    !players.every(p=>p.online)?'Aguardando o outro jogador se conectar…':
    admin ? (current.canStart?'Tudo pronto para começar!':'Aguardando a confirmação do convidado…') :
    me.ready?'Aguardando o anfitrião iniciar…':'Confirme quando estiver pronto.';
  $('ready').classList.toggle('confirmed',!admin && me.ready);
  $('ready').disabled=admin ? !current.canStart : !other?.online;
  $('ready').textContent=admin?'Iniciar partida':me.ready?'Cancelar confirmação':'Estou pronto';
}

async function copy(value, success) {
  try {
    await navigator.clipboard.writeText(value);
    toast(success);
  } catch {
    window.prompt('Copie o convite abaixo',value);
  }
}

// A tecla Próximo do teclado avança nos campos, sem enviar antes da senha.
for (const id of ['username','name']) {
  $(id).addEventListener('keydown',event=>{
    if (event.key!=='Enter' || event.isComposing) return;
    event.preventDefault();
    $(id==='username' && registering?'name':'password').focus();
  });
}
$('joinCode').addEventListener('paste',event=>{
  const pasted=event.clipboardData?.getData('text')?.trim();
  if (!pasted) return;
  let code, id;
  if (/^[0-9 -]+$/.test(pasted)) code=pasted.replace(/\D/g,'');
  else {
    try {
      const url=new URL(pasted);
      if (url.origin!==location.origin || url.pathname!==location.pathname) return;
      const params=new URLSearchParams(url.hash.slice(1));
      code=params.get('sala');
      if (/^[a-f0-9-]{36}$/.test(params.get('id')||'')) id=params.get('id');
    } catch {return;}
  }
  if (!/^\d{4}$/.test(code||'')) return;
  event.preventDefault();
  $('joinCode').value=code;
  if (id) pendingInvite={code,id};
  message();
});
// Evita que o maxlength transforme um PIN colado de quatro dígitos em outro de três.
const pinInput=$('password');
function rejectInvalidInsertion(event, text) {
  if (typeof text!=='string') return;
  const candidate=pinInput.value.slice(0,pinInput.selectionStart)+text+pinInput.value.slice(pinInput.selectionEnd);
  if (!/^[0-9]{0,3}$/.test(candidate)) {
    event.preventDefault();
    pinInput.setCustomValidity(pinMessage);
    message(pinMessage);
    pinInput.select();
  }
}
pinInput.addEventListener('paste', event=>rejectInvalidInsertion(event,event.clipboardData?.getData('text')));
pinInput.addEventListener('beforeinput',event=>{
  if (event.cancelable && event.inputType?.startsWith('insert')) rejectInvalidInsertion(event,event.data);
});
pinInput.addEventListener('input',()=>{
  pinInput.setCustomValidity(validPin(pinInput.value) ? '' : pinMessage);
  message();
});
pinInput.addEventListener('invalid',()=>pinInput.setCustomValidity(pinMessage));
$('registerTab').onclick = () => mode(true);
$('loginTab').onclick = () => mode(false);
$('reveal').onclick = () => setPasswordVisible($('password').type==='password');
$('credentials').onsubmit = event => {
  event.preventDefault();
  action(async () => {
    const username = $('username').value.trim().toLowerCase();
    const pin = pinInput.value;
    if (!/^[a-z0-9_][a-z0-9_.-]{2,19}$/.test(username)) throw new Error('Use de 3 a 20 caracteres no usuário, sem espaços nem acentos.');
    if (!validPin(pin)) throw new Error(pinMessage);
    const body = {username, name:$('name').value.trim(), pin, proof:await credential(username,pin)};
    const data = await api(registering?'register':'login',body);
    setupAccount(data);
    if (pendingInvite) openJoin();
    else hub();
  },$('authenticate'),registering?'Criando conta…':'Entrando…');
};
$('showJoin').onclick = openJoin;
$('backHub').onclick = () => hub();
$('joinCode').oninput = () => {
  $('joinCode').value = $('joinCode').value.replace(/\D/g,'').slice(0,4);
  message();
};
$('joinForm').onsubmit = event => {
  event.preventDefault();
  action(async () => {
    const code = $('joinCode').value;
    if (!/^\d{4}$/.test(code)) throw new Error('O código da sala tem 4 números.');
    await enterRoom(code, pendingInvite?.code===code ? pendingInvite.id : null);
  },event.submitter,'Entrando…');
};
$('copyCode').onclick = () => copy(active.code,'Código copiado!');
function inviteLink() {
  const link = new URL(location.href);
  link.hash = new URLSearchParams({sala:active.code,id:active.id}).toString();
  return link.href;
}
$('copyLink').onclick = () => copy(inviteLink(),'Link copiado!');
$('shareInvite').onclick = async () => {
  if (!active) return;
  const url=inviteLink();
  try {
    await navigator.share({title:'Hub de Jogos',text:'Vamos jogar? Entre na sala '+active.code+' do Hub de Jogos.',url});
  } catch (e) {
    if (e.name!=='AbortError') await copy(url,'Link copiado! Cole na conversa.');
  }
};
function showSending() {
  $('headline').textContent='Enviando jogada…';
  $('moves').setAttribute('aria-busy','true');
  for (const button of $('moves').querySelectorAll('button')) button.disabled=true;
}
function finishPick() {
  const leave=pendingPick?.leave;
  pendingPick=null;
  if (!leave || !active) return false;
  leaveRoom();
  return true;
}
function send(type,params={}) {
  if (!current || !connected || ws?.readyState!==WebSocket.OPEN || busy || actionLocked) return;
  actionLocked=true;
  const m=current.match;
  if (type==='pick') {
    if (m?.phase!=='choose' || m.seats.find(seat=>seat.username===user.username)?.locked) {
      actionLocked=false;
      return;
    }
    pendingPick={id:m.id,round:m.round,leave:false};
    showSending();
  }
  ws.send(JSON.stringify({type,matchId:m?.id,round:m?.round,...params}));
  clearTimeout(readyTimer);
  readyTimer=setTimeout(()=>{
    if (!ws) return;
    const stuck=ws;
    ws=null;
    stuck.close();
    retry();
  },6500);
}
function ask(title,detail,label,run) {
  confirmAction={run,phase:current?.match?.phase};
  $('confirmTitle').textContent=title;
  $('confirmText').textContent=detail;
  $('accept').textContent=label;
  $('confirmBox').showModal();
}
$('dismiss').onclick=()=>$('confirmBox').close();
$('accept').onclick=()=>{
  $('confirmBox').close();
  confirmAction?.run();
};
$('ready').onclick=()=>{
  if(!current) return;
  const me=current.players.find(p=>p.username===user.username);
  if (current.host===user.username) send('start');
  else send('ready',{value:!me.ready});
};
const opponent=()=>current?.players.find(p=>p.username!==user.username);
$('transfer').onclick=()=>{
  const to=opponent();
  if (to) ask('Passar a sala?',to.name+' poderá iniciar partidas, remover jogadores e encerrar a sala.','Transferir',()=>send('transfer',{username:to.username}));
};
$('kick').onclick=()=>{
  const to=opponent();
  if(to) ask('Remover jogador?',to.name+' vai sair da sala. A vaga ficará livre.','Remover',()=>send('kick',{username:to.username}));
};
$('closeRoom').onclick=()=>ask('Encerrar sala?','Todos voltarão ao hub. O convite deixará de funcionar.','Encerrar',()=>send('close'));
for (const button of $('moves').querySelectorAll('button')) {
  button.onclick=()=>send('pick',{choice:button.dataset.move});
}
$('wait').onclick=()=>send(current.match.dueAt==null?'countdown':'wait');
$('cancel').onclick=()=>ask('Encerrar partida?','A partida será cancelada para todos e não entrará nas estatísticas.','Encerrar',()=>send('cancel'));
$('again').onclick=()=>send('lobby');

function leaveRoom() {
  // O pedido HTTP para sair pode ultrapassar a jogada enviada por WebSocket.
  // Aguarde a confirmação ou a falha de conexão antes de liberar a sala.
  if (pendingPick) {
    pendingPick.leave=true;
    toast('Aguardando a jogada antes de sair…');
    return;
  }
  action(async()=>{
    const leaving=active;
    const ongoing=isPlaying();
    if(ongoing) remember(returnKey(),{...leaving,until:Date.now()+300000});
    hub();
    if (ongoing) toast('Volte com o código '+leaving.code+'.');
    if(leaving) await api('leave',{roomId:leaving.id});
  });
}
function logout() {
  action(async()=>{
    try {await api('logout',{});signOut();}
    catch (err) {signOut(err.status===401?'':'Você saiu neste aparelho. Não foi possível confirmar a saída no servidor.');}
  });
}
function leaving(fn) {
  if (!isPlaying()) return fn();
  const code=active.code;
  ask('Sair durante a partida?', 'A rodada ficará pausada. Para voltar, entre na sala '+code+' com a mesma conta antes do fim da espera.','Sair',fn);
}
$('leave').onclick=()=>leaving(leaveRoom);
$('logout').onclick=()=>leaving(logout);
// Uma troca de rede pode deixar o socket anterior sem resposta no navegador.
window.addEventListener('offline',()=>{
  if (!active || !ws) return;
  const lost=ws;
  ws=null;
  clearTimeout(connectionTimer);
  clearTimeout(readyTimer);
  lost.close();
  retry();
});
// No celular a página pode ficar suspensa mesmo com o WebSocket aparentemente aberto.
// Ao voltar, pede uma atualização privada. Sem consultas periódicas em segundo plano.
let lastSync=0;
function refreshRoom() {
  if (!active || document.hidden) return;
  if (!ws && retrySince) {attempt=0;retry();return;}
  if (!connected || !current || ws?.readyState!==WebSocket.OPEN || Date.now()-lastSync<700) return;
  lastSync=Date.now();
  const original=ws;
  clearTimeout(syncTimer);
  syncTimer=setTimeout(()=>{
    if (ws!==original) return;
    clearTimeout(readyTimer);
    ws=null;
    original.close();
    retry();
  },4500);
  try {original.send(JSON.stringify({type:'sync'}));} catch { /* O prazo acima cuida da reconexão. */ }
}
window.addEventListener('online',refreshRoom);
window.addEventListener('pageshow',e=>{if(e.persisted) refreshRoom();});
document.addEventListener('visibilitychange',refreshRoom);

async function start() {
  mode(false);
  const last = recall('room');
  if (!token) return signOut();
  await action(async () => {
    try {
      setupAccount(await api('me'));
      if (pendingInvite) openJoin();
      else if (last?.code && last?.id) {
        try { await enterRoom(last.code,last.id); }
        catch (err) { if (err.status===401) throw err; hub(err.message); }
      } else hub();
    } catch (err) { signOut(err.message); }
  });
}
// Também cobre o convite colado na barra de endereço de uma aba já aberta.
window.addEventListener('hashchange', () => {
  const invite = readInvitation();
  if (!invite) return;
  if (active || busy) {
    cleanHash();
    toast(active?'Saia da sala atual antes de abrir outro convite.':'Aguarde e abra o convite de novo.');
    return;
  }
  pendingInvite = invite;
  if (user) openJoin();
  else {
    $('inviteNotice').hidden = false;
    $('inviteNotice').textContent = 'Convite para a sala ' + invite.code;
  }
});
start();
