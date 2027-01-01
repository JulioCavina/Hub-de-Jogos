// O cliente só trabalha com a visão individual que o servidor entrega.
export const Villa=(()=>{
  const phases=['night','results','talk','vote','verdict','inherit'];
  const by=id=>document.getElementById(id);
  const el=(tag,cls='',value)=>{
    const x=document.createElement(tag);x.className=cls;
    if(value!=null) x.textContent=String(value);
    return x;
  };
  const button=(text,click,cls='secondary full')=>{
    const b=el('button',cls,text);b.type='button';b.onclick=click;return b;
  };
  const get=(m,u)=>m.seats.find(x=>x.username===u);
  const option=(b,yes)=>b.setAttribute('aria-pressed',String(yes));
  let state,username,send,key='',mode='',hidden=false,delayAdvance=0;
  function bind(room,user,dispatch){
    state=room;username=user;send=dispatch;by('vilaClose').onclick=close;
  }
  function art(){
    const wrap=el('span','hamletArt');
    wrap.innerHTML='<svg viewBox="0 0 240 145" aria-hidden="true"><use href="#hamlet"/></svg>';
    return wrap;
  }
  function face(n){
    const f=el('span','resident');
    f.setAttribute('aria-hidden','true');
    if(n==null){
      f.classList.add('unknown');
      f.innerHTML='<svg><use href="#user"/></svg>';
    }else{
      f.style.backgroundPosition=((n%9)*12.5)+'% '+(Math.floor(n/9)*20)+'%';
      f.dataset.face=String(n);
    }
    return f;
  }
  function dialog(title,kind=''){
    const d=by('vilaDialog'),body=by('vilaBody');
    mode=kind;body.replaceChildren();by('vilaTitle').textContent=title;
    if(!d.open) d.showModal();
    d.scrollTop=0;return body;
  }
  function close(){
    if(by('vilaDialog').open) by('vilaDialog').close();
    mode='';by('vilaBody').replaceChildren();
  }
  function reset(){
    close();hidden=false;key='';delayAdvance=0;
    by('vilaTable').replaceChildren();if(by('vilaLobby')) by('vilaLobby').hidden=true;
  }
  const explanation=timed=>timed?
    'Ações em 120 s e resultados em até 80 s. A conversa começa livre. A votação dura 30 s. O anfitrião também pode adiantar.':
    'Só o anfitrião avança cada etapa, mesmo com todos os OKs. As escolhas enviadas já valem.';
  function clockPicker(body,timed,change){
    const row=el('div','vModes'),hint=el('p','vTip');
    function select(flag){
      option(a,!flag);option(b,flag);hint.textContent=explanation(flag);change(flag);
    }
    const a=button('Teste sem relógio',()=>select(false),'vMode'),b=button('Com relógio',()=>select(true),'vMode');
    row.append(a,b);body.append(row,hint);select(timed);
  }
  function setup(game,create){
    const body=dialog('Lobisomem','setup');
    let n=8,timed=false;
    body.append(art(),el('p','vTip','Reúna de 8 a 18 pessoas no mesmo lugar. Cada uma joga no próprio celular. Quantas pessoas vão jogar?'));
    const row=el('div','vSizes');
    const submit=button('',()=>{close();create(n,timed);},'primary full');
    submit.id='vCreate';
    const set=k=>{
      n=k;for(const b of row.children) option(b,b.textContent===String(n));
      submit.textContent='Criar sala para '+n;
    };
    for(let i=game.min;i<=game.capacity;i++) row.append(button(i,()=>set(i),'vSize'));
    body.append(row);set(n);clockPicker(body,false,v=>timed=v);body.append(submit);
  }
  function pickFace(){
    const room=state();
    if(!room || room.match || !room.avatars.length) return;
    const body=dialog('Seu rosto na vila','face');
    body.append(el('p','vTip','Estes três rostos estão reservados para você. Se preferir, um deles será sorteado ao começar.'));
    const list=el('div','vFaces'),p=room.players.find(x=>x.username===username());
    for(const [i,n] of room.avatars.entries()){
      const b=button('Rosto '+(i+1),()=>{close();send('avatar',{value:n});},'vFace');
      b.prepend(face(n));option(b,p.avatar===n);list.append(b);
    }
    body.append(list);
  }
  function configure(room,admin){
    const {game:g}=room,roles=[...g.roles],body=dialog(admin?'Ajustar a vila':'Profissões da vila','config');
    let timed=g.timed;
    if(admin) clockPicker(body,timed,t=>timed=t);
    else body.append(el('p','vTip',explanation(timed)));
    body.append(el('p','vTip','O sorteio é secreto. Só Lobisomem e Fofoqueiro podem se repetir. As três reservas ficam no cemitério.'));
    const list=el('div','vLineup');
    const save=button('Salvar e pedir novo OK',()=>{
      close();send('configure',{roles,timed});
    },'primary full');
    const feedback=el('p','vTip');
    function draw(){
      list.replaceChildren();
      roles.forEach((role,i)=>{
        const label=el('label','vRoleRow');
        label.append(el('span','',String(i+1).padStart(2,'0')));
        if(admin){
          const select=el('select');select.setAttribute('aria-label','Profissão '+(i+1));
          for(const [id,name] of Object.entries(g.labels)){
            const o=el('option','',name);o.value=id;
            if(role===id) o.selected=true;
            if(!['lobo','fofoqueiro'].includes(id) && id!==role && roles.includes(id)) o.disabled=true;
            select.append(o);
          }
          select.onchange=()=>{roles[i]=select.value;draw();};label.append(select);
        }else label.append(el('b','',g.labels[role]));
        list.append(label);
      });
      save.disabled=!roles.includes('lobo') || roles.every(r=>['bobo','carrasco','lobo'].includes(r));
      feedback.textContent=save.disabled?'Inclua moradores da vila e pelo menos um lobo.':'Ao salvar, todos voltam a confirmar presença.';
    }
    draw();body.append(list);
    if(admin) body.append(feedback,save);
  }
  function lobby(room,user){
    const bar=by('vilaLobby'),{game}=room;
    bar.hidden=game.id!=='lobo';if(bar.hidden) return;
    if(mode==='config' && key!==room.host+'|'+game.roles.join()+game.timed) close();
    key=room.host+'|'+game.roles.join()+game.timed;
    const admin=room.host===user;
    const info=el('div','vLobbyInfo');
    info.append(el('b','',game.timed?'Com relógio':'Teste sem relógio'),el('small','',game.timed?'O anfitrião pode adiantar.':'Só o anfitrião avança.'));
    bar.replaceChildren(info,button(admin?'Ajustar vila':'Profissões',()=>configure(room,admin),'secondary small'));
  }
  function who(q){
    const body=dialog(q.name);
    const b=el('div','vIdentity');
    b.append(face(q.avatar),el('b','','@'+q.username));body.append(b);
    const traits=[q.dead?'Morreu':'Vivo',state().match.captain===q.username?'★ Capitão':'',!hidden && q.heart?'♥ Vínculo':'',!hidden && q.wolf?'Alcateia':'',q.role].filter(Boolean);
    body.append(el('p','vTip',traits.join(' · ')));
  }
  // A roda cresce para os lados e verticalmente em quatro fileiras de cantos
  // arredondados. Até 18 assentos e o celular sempre no centro da base.
  function coordinates(n){
    if(n<13) return Array.from({length:n},(_,i)=>{
      const a=2*Math.PI*i/n;return [50-41*Math.sin(a),50+40*Math.cos(a)];
    });
    const places=[[50,92],[30,91],[10,83],[9,66],[9,50],[9,34],[10,17],[30,9],[50,8],[70,9],[90,17],[91,34],[91,50],[91,66],[90,83],[70,91]];
    if(n>16){
      places.splice(11,3,[91,30],[91,43.5],[91,56.5],[91,70]);
      places.splice(3,3,[9,70],[9,56.5],[9,43.5],[9,30]);
    }
    if(n===13 || n===14){
      places.splice(11,3,[91,39],[91,61]);
      places.splice(3,3,[9,61],[9,39]);
    }
    if(n%2){
      const center=places.length/2;
      places.splice(center-1,3,[36,9],[64,9]);
    }
    return places;
  }
  function ring(m,u){
    const board=el('div','vRing'+(m.seats.length>12?' many':'')+(m.seats.length>16?' crowded':''));
    const center=el('div','vHeart');
    center.append(art());
    const cards=el('div','vReserves');
    for(let i=0;i<3;i++) cards.append(el('span','','✦'));
    center.append(cards,el('small','','Cemitério'));
    if(m.self){
      const jump=button('Meu painel ↓',()=>by('vilaTable').querySelector('.vPrivate')?.scrollIntoView?.({block:'start'}),'vJump');
      center.append(jump);
    }
    board.append(center);
    const mine=m.seats.findIndex(q=>q.username===u),spots=coordinates(m.seats.length);
    spots.forEach(([x,y],i)=>{
      const q=m.seats[(mine+i)%m.seats.length];
      const seat=button('',()=>who(q),'vSeat'+(q.username===u?' you':'')+(q.dead?' dead':''));
      seat.style.left=x+'%';seat.style.top=y+'%';
      seat.title=q.name+' · @'+q.username;
      seat.setAttribute('aria-label',seat.title+(q.dead?' · Morreu':'')+(m.captain===q.username?' · Capitão':''));
      const f=q.dead?el('span','vTomb','✝'):face(q.avatar);
      seat.append(f,el('span','vNick',q.username===u?'Você':q.name));
      const marks=el('span','vMarks');
      if(m.captain===q.username) marks.append(el('i','star','★'));
      if(!hidden && q.heart) marks.append(el('i','love','♥'));
      if(!hidden && q.wolf) marks.append(el('i','wolf','🐺'));
      seat.append(marks);board.append(seat);
    });
    return board;
  }
  function rowFace(q){
    const label=el('span','vFaceName');
    label.append(el('strong','',q.name),el('small','','@'+q.username));return [face(q.avatar),label];
  }
  function submit(m,o,targets){
    close();send('act',{id:o.id,targets,step:m.step,matchId:m.id});
  }
  function selectTargets(m,o,onPick){
    const body=dialog(o.label,'targets'),list=el('div','vTargets');
    const chosen=[];
    const description=el('p','vTip',o.count===2?'Toque em duas pessoas diferentes. A escolha vale no segundo toque.':'Toque em um rosto para enviar sua escolha.');
    body.append(description,list);
    for(const u of o.targets){
      const q=get(m,u);
      const b=button('',()=>{
        const i=chosen.indexOf(u);
        if(i===-1) chosen.push(u);else chosen.splice(i,1);
        option(b,chosen.includes(u));
        if(chosen.length===o.count){
          if(onPick){close();onPick(chosen[0]);}else submit(m,o,chosen);
        }else description.textContent=chosen.length?'Falta outra pessoa. Primeiro alvo • '+get(m,chosen[0]).name:'Toque em duas pessoas diferentes.';
      },'vTarget');
      b.append(...rowFace(q));b.dataset.target=u;list.append(b);
    }
  }
  function signals(m,u,o){
    const body=dialog('Sinais da alcateia','signals'),list=el('div','vSignals');
    const wolves=m.seats.filter(x=>x.signs);
    body.append(el('p','vTip','Toque no mesmo sinal para removê-lo. Só um ✓ por lobo. As marcações já valem sem OK.'),list);
    const vote=get(m,u).signs.find(s=>s.mark==='✓');
    for(const t of o.targets){
      const q=get(m,t),item=el('div','vSignal');
      const line=el('div','vSignalTop');line.append(...rowFace(q));
      const mine=get(m,u).signs.find(s=>s.target===t)?.mark;
      for(const mark of ['?','×','✓']){
        const b=button(mark,()=>{
          send('act',{id:'signal',step:m.step,matchId:m.id,targets:[t],mark:mine===mark?'':mark});
        },'vMark');
        option(b,mine===mark);b.disabled=mark==='✓' && vote && vote.target!==t;
        b.setAttribute('aria-label',mark+' em '+q.name);line.append(b);
      }
      item.append(line);
      const names=wolves.flatMap(w=>w.signs.filter(x=>x.target===t).map(x=>x.mark+' '+w.name));
      if(names.length) item.append(el('small','vMarked',names.join(' · ')));
      list.append(item);
    }
    body.append(button('Voltar à vila',close,'secondary full'));
  }
  function privatePanel(m,u){
    const panel=el('div','vPrivate');
    const q=get(m,u),me=m.self;
    const toggle=button(hidden?'Mostrar meu papel':'Ocultar',()=>{
      hidden=!hidden;paint(state(),u);
    },'vHide');
    const header=el('div','vHead');
    if(!hidden){
      const title=el('div','');title.append(el('small','',me.team+' · Só você vê'),el('h3','',me.role));
      header.append(face(q.avatar),title);
    }
    header.append(toggle);panel.append(header);
    if(hidden) return panel;
    if(me.changed) panel.append(el('p','vNote',me.changed));
    if(me.forecast) panel.append(el('p','vNote',me.forecast));
    if(me.warning){
      const t=get(m,me.warning),info=el('div','vWarning');
      info.append(face(t.avatar),el('div','','O Cupido pediu para ficar de olho em '+t.name+' (@'+t.username+').'));
      panel.append(info);
    }
    if(m.phase==='results' && !q.dead){
      for(const note of me.notes) panel.append(el('p','vNote',note));
      if(me.heal) panel.append(el('p','vNote','Os lobos atacaram '+get(m,me.heal).name+'. Quer salvar essa pessoa?'));
      else if(!me.notes.length && !me.warning) panel.append(el('p','vNote','Início do dia'));
    }
    if(m.phase==='night' && !q.dead) {
      for(const line of me.guide) panel.append(el('p','vLesson',line));
    }else{
      const d=el('details','vGuide');d.append(el('summary','','Relembrar minha profissão'));
      for(const line of me.guide) d.append(el('p','vLesson',line));
      panel.append(d);
    }
    if(q.dead && m.from!==u) panel.append(el('p','vLesson','Você morreu. Acompanhe a partida em silêncio.'));
    if(me.retarget){
      panel.append(button('Escolher nova mira',()=>selectTargets(m,{label:'Sua mira morreu',count:1,targets:me.retarget},
        target=>send('aimNow',{target,step:m.step,matchId:m.id})),'secondary full'));
    }
    const selected=me.action;
    if(selected){
      const names=selected.targets.map(t=>get(m,t).name).join(' + ');
      const label=me.options.find(o=>o.id===selected.id)?.label??(m.phase==='vote'?'Abstenção':'Passar');
      panel.append(el('p','vSaved','✓ '+label+(names?' · '+names:'')+' • Enviado'));
    }
    if(m.phase==='night' && q.wolf){
      const signs=m.seats.flatMap(w=>(w.signs??[]).map(v=>w.name+' '+v.mark+' '+get(m,v.target).name));
      if(signs.length) panel.append(el('p','vNote',signs.join('   ·   ')));
    }
    const controls=el('div','vActions');panel.append(controls);
    for(const o of me.options){
      const b=button(o.label,()=>{
        if(o.id==='signal') signals(m,u,o);
        else if(o.count) selectTargets(m,o);
        else submit(m,o,[]);
      },'vAction');
      if(o.tip) b.append(el('small','',o.tip));
      b.dataset.action=o.id;option(b,selected?.id===o.id);controls.append(b);
    }
    if(!q.dead && ['night','vote','results','talk'].includes(m.phase) && !me.heal){
      const row=el('div','vPersonal');
      if(['night','vote'].includes(m.phase) && me.options.length){
        const pass=button(m.phase==='night'?'Passar':'Abster-se',()=>submit(m,{id:'pass'},[]),'secondary');
        pass.dataset.action='pass';row.append(pass);
      }
      const ok=button(me.ok?'✓ Confirmado':m.phase==='talk'?(state().game.timed?'Iniciar votação':'Pronto para votar'):'Meu OK',()=>send('ok',{step:m.step,matchId:m.id}),'primary');
      ok.id='vPersonalOK';ok.disabled=me.ok;row.append(ok);panel.append(row);
    }
    if((selected || me.ok) && !state().game.timed) panel.append(el('small','vFoot','Só o anfitrião avança a etapa.'));
    return panel;
  }
  function paint(room,user){
    const m=room.match,phase=m.phase,over=phase==='finished',holder=by('vilaTable');
    const newKey=m.id+'|'+m.step+'|'+phase,changed=key!==newKey;
    if(changed){
      key=newKey;close();
      window.scrollTo(0,0);
    }else if(mode==='signals' && by('vilaDialog').open){
      const pos=by('vilaDialog').scrollTop;
      const o=m.self?.options.find(x=>x.id==='signal');
      if(o) signals(m,user,o);else close();
      by('vilaDialog').scrollTop=pos;
    }
    const titles={night:'Ações da noite',results:'Resultados e cura',talk:'Amanhecer e discussão',
      vote:(m.runoff?'Desempate • ':'')+(m.elect?'Eleger Capitão':'Votar para eliminar'),verdict:'Resultado da votação',
      inherit:'Sucessão do Capitão',paused:'Partida pausada',cancelled:'Partida encerrada',finished:m.reason};
    const details={
      night:m.round===1?'Primeira noite de preparação. Ninguém morre.':'As ações são simultâneas. Sua última escolha enviada vale.',
      results:'Confira seu resultado em particular.',
      talk:(m.news??'')+(m.round===1?' Façam campanha para Capitão.':' Conversem sem mostrar a tela.'),
      vote:m.elect?'Voto secreto. Você pode votar em si.':'Voto secreto. O voto do Capitão vale dois.',
      verdict:m.news,inherit:m.phase==='inherit'?get(m,m.from).name+' pode passar a estrela. Sem escolha, há nova eleição.':'',
      paused:'Aguardando '+room.players.filter(q=>!q.online&&!q.eliminated).map(q=>q.name).join(', ')+(m.dueAt==null?'. Espera sem limite.':'. Ao zerar, a partida termina sem pontuar.'),
      cancelled:'O prazo de reconexão acabou. As estatísticas não mudaram.',
      finished:m.winners?.map(u=>get(m,u).name).join(' · ') || 'A vila ficou sem vencedores.'
    };
    by('round').textContent=(['night','results'].includes(phase)?'Noite ':'Dia ')+m.round;
    by('goal').textContent=m.seats.filter(x=>!x.dead).length+' vivos';
    by('headline').textContent=titles[phase];by('headline').className=over && m.winners.includes(user)?'victory':'';
    by('hint').textContent=details[phase];
    const hand=el('div','vPanel');
    holder.replaceChildren(ring(m,user),hand);
    if(m.tally?.length){
      const v=el('div','vTotals');
      v.append(el('b','',phase==='vote'?'Primeira votação':'Total de votos'));
      for(const item of m.tally) v.append(el('span','',get(m,item.username).name+' · '+item.n));
      hand.append(v);
    }
    if(over){
      if(m.forecast) hand.append(el('p','vNote',m.forecast));
      const list=el('div','vEnd');
      for(const q of m.seats){
        const line=el('div','vEndLine');
        line.append(...rowFace(q),el('b','',(m.winners.includes(q.username)?'★ ':'')+q.role));list.append(line);
      }
      hand.append(list);
    }else if(m.self){
      hand.append(privatePanel(m,user));
      if(room.host===user){
        const host=el('div','vHost');
        const next=button('OK — avançar etapa',()=>{
          if(performance.now()<delayAdvance) return;
          delayAdvance=performance.now()+650;
          send('next',{step:m.step,matchId:m.id});
        },'full');
        next.id='vNext';host.append(el('small','','Anfitrião · Encerra esta etapa para todos'),next);
        hand.append(host);
      }
    }
  }
  return {phases,bind,art,setup,face,pickFace,lobby,paint,close,reset};
})();
