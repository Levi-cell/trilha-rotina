(() => {
'use strict';
const $ = s => document.querySelector(s);
const bridge = window.Trilha;
const read = key => { try { return JSON.parse(localStorage.getItem('trilha.'+key)) } catch (_) { return null } };
const save = (key,value) => { try { localStorage.setItem('trilha.'+key, JSON.stringify(value)); return true } catch (_) { return false } };
const h = text => String(text || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const two = n => String(n).padStart(2,'0');
function brasil() { return new Date(Date.now()-10800000).toISOString().slice(0,10) }
const dateObj = day => new Date(day+'T12:00:00Z');
const add = (day,n) => new Date(+dateObj(day)+86400000*n).toISOString().slice(0,10);
const diff = (a,b) => Math.round((dateObj(a)-dateObj(b))/86400000);
const dow = day => dateObj(day).getUTCDay();
const monday = day => add(day,-((dow(day)+6)%7));
const examStart = '2027-01-03';
const wk = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const full = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
const months = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const num = day => +day.slice(8);
const nice = d => num(d)+' de '+months[+d.slice(5,7)-1];
const elapsed = time => Number(time.slice(0,2))*60 + Number(time.slice(-2));
const duration = t => t.start ? (elapsed(t.end)-elapsed(t.start)+1440)%1440 : 0;
const clock = sec => two(Math.floor(sec/60))+':'+two(sec%60);
function hours(n) { return n<60?n+' min':Math.floor(n/60)+'h'+(n%60?two(n%60):'') }
const format = n => n.toLocaleString('pt-BR');
const art = {
  today:'M4 5h16v16H4zM8 3v5m8-5v5M4 11h16M9 16l2 2 4-4',
  progress:'M4 20v-7h3v7zm7 0V4h3v16zm7 0V9h3v11z',
  settings:'M4 6h4m4 0h8M4 12h10m4 0h2M4 18h2m4 0h10M8 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m-8 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  check:'m5 12 4.5 4.5L19 7',
  bell:'M5.5 10a6.5 6.5 0 1 1 13 0c0 3 .9 5 2.5 7H3c1.6-2 2.5-4 2.5-7zm4.5 10q2 3 4 0M12 2v1',
  flame:'M12 2c4 3 7 8 7 12.5a7 7 0 0 1-14 0q0-3.5 3-6.5c-.5 2 1 3.5 1 3.5S13 8 12 2Z',
  left:'m14.5 6-6 6 6 6',right:'m9 6 6 6-6 6',close:'m6 6 12 12M6 18 18 6',
  timer:'M4 13a8 8 0 1 1 16 0 8 8 0 1 1-16 0ZM10 2h4m-2 1v2m6 2 2-2m-8 4v4l3 2',
  sync:'M20 4v5h-5M4 20v-5h5M4 9a8 8 0 0 1 15.5-1M20 15A8 8 0 0 1 4.5 16',
  cloud:'M7 18a5 5 0 0 1-1-10 7 7 0 0 1 13 2 4 4 0 0 1 0 8M9 16l2 2 4-5',
  book:'M12 6c-3-2-7-2-10-1v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14',
  star:'M12 2C13 9 15 11 22 12 15 13 13 15 12 22 11 15 9 13 2 12 9 11 11 9 12 2Zm7 0v4m-2-2h4',
  walk:'M13 4a1.65 1.65 0 1 1 3.3 0A1.65 1.65 0 1 1 13 4Zm-8 8 2-3 5-1.5 4 4h4m-8-4-2 6 5 2 1 6M10 14l-2 5-4 2',
  cup:'M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zm13 1h2a3 3 0 0 1 0 6h-2M7 3v3m4-3v3m4-3v3',
  moon:'M20.5 14A9 9 0 1 1 10 3a8.5 8.5 0 0 0 10.5 11Z',
  sun:'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0m5-10v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  heart:'M12 21 3.6 12A5.4 5.4 0 0 1 12 5.5 5.4 5.4 0 0 1 20.4 12Z',
  flag:'M5 22V4q3-2 7 0t8 0v10q-4 2-8 0t-7 0',
  play:'M6 3 20 12 6 21Z',
  pause:'M8 5v14m8-14v14',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m4 4v3'
};
const icon = (id,size=20,fill=false) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="${id==='check'?2.6:1.85}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${art[id] || art.star}"/></svg>`;
const logo = '<svg width="33" height="30" viewBox="0 0 36 31" aria-hidden="true"><path fill="#61ebc5" d="m1 27 11-19 4 7-7 12zm13 0L24 9l11 18h-7l-4-7-4 7z"/><circle cx="20" cy="4.5" r="3" fill="#ffd27d"/></svg>';
const types = {
  concurso:['Concurso','book','#84baff','#203859'], supera:['SUPERA','star','#c0adff','#342e54'],
  caminhada:['Caminhada','walk','#71e5cc','#173c3e'], refeicao:['Refeição','cup','#ffd081','#3d342a'],
  pessoal:['Rotina','sun','#81dfff','#203a50'], lazer:['Lazer','heart','#ffa6bc','#462d44'],
  sono:['Sono','moon','#abadff','#2d3052'], simulado:['Simulado','flag','#ffd27d','#433725']
};
const chip = (k,big=false) => {const [,i,c,b]=types[k]||types.pessoal;return `<span class="slot ${big?'big':''}" style="--accent:${c};--chip:${b}">${icon(i,big?25:19)}</span>`};
const meter = (pct,color) => `<div class="meter" aria-hidden="true"><i style="width:${Math.min(100,Math.max(0,pct))}%;--fill:${color||'var(--mint)'}"></i></div>`;
let routine=[], byId={}, selected='', tab='today', state={}, xp=0, currentStreak=0, overlay=null;
let timer=read('timer'), noticeId, toastUndo, weekStart, lastFocus;
const lv = () => Math.floor(xp/500)+1;
const ranks = ['Explorador','Aprendiz','Caminhante','Aventureiro','Montanhista','Estrategista','Especialista','Mestre da trilha'];
const rank=()=>ranks[Math.min(ranks.length-1,Math.floor((lv()-1)/4))];
const checked = (d,id) => (state.done[d]||[]).includes(id);
const schedule = d => routine.filter(t => t.days==='daily' || t.days==='weekday' && dow(d)>0 && dow(d)<6 || t.days==='saturday' && dow(d)===6 || t.days==='fortnight' && d>=examStart && diff(d,examStart)%14===0);
const total = (tasks,kind) => tasks.reduce((n,t) => n+(t.kind===kind?duration(t):0),0);
const doneTasks = d => schedule(d).filter(t=>checked(d,t.id));
const preview = () => ({today:brasil(),done:read('demo')||{},configured:false,pending:0,connected:false,notifications:false,permission:false});
function apply(s) {
  state=s;
  state.done=state.done||{};
  state.today=state.today||brasil();
  xp=Object.values(state.done).reduce((n,list)=>n+list.reduce((p,id)=>p+(byId[id]?byId[id].xp:0),0),0);
  currentStreak=0;
  let d=state.today;
  if(!doneTasks(d).length)d=add(d,-1);
  while(doneTasks(d).length) { currentStreak++; d=add(d,-1) }
}
function message(s,undo) {
  clearTimeout(noticeId);
  toastUndo=undo;
  const box=$('#toast');
  box.innerHTML=h(s)+(undo?'<button data-act="undo">Desfazer</button>':'');
  box.className='on';
  noticeId=setTimeout(()=>{box.className=''; box.textContent=''; toastUndo=null},undo?4400:2900);
}
function header() {
  return `<button class="brand" data-act="home">${logo}Trilha</button>
  <button class="streak" data-act="level">${icon('flame',16,true)}${currentStreak} dia${currentStreak===1?'':'s'}</button>
  <button class="ic" aria-label="Configurar lembretes" data-act="alerts">${icon('bell',22)}${state.permission&&state.notifications?'<i class="dot"></i>':''}</button>`;
}
function hero() {
  return `<section class="hero">
    <div class="label">${icon('flag',15)} Nível ${lv()}</div>
    <strong>${rank()}</strong>
    ${meter((xp%500)/5)}
    <small>${xp%500} de 500 XP</small>
    <button class="go" data-act="level" aria-label="Detalhes do nível e da sequência"></button>
  </section>`;
}
const nav = () => [['today','Hoje'],['progress','Progresso'],['settings','Ajustes']].map(([k,name])=>
  `<button data-act="tab" data-tab="${k}" class="${tab===k?'active':''}" ${tab===k?'aria-current="page"':''}><span>${icon(k,22)}</span>${name}</button>`).join('');
function arrows() {
  return `<div class="pick">${(tab==='today'?selected!==state.today:weekStart!==monday(state.today))?'<button class="todaylink" data-act="now">Hoje</button>':''}
  <button class="step" data-act="prev" aria-label="Semana anterior">${icon('left',19)}</button><button class="step" data-act="next" aria-label="Próxima semana">${icon('right',19)}</button></div>`;
}
function week() {
  let days='';
  for(let i=0;i<7;i++){
    const d=add(monday(selected),i),exam=schedule(d).some(t=>t.kind==='simulado');
    days+=`<button data-act="date" data-date="${d}" aria-label="${full[dow(d)]}, ${nice(d)}${exam?', simulado':''}" aria-pressed="${d===selected}" class="day ${d===selected?'active':''} ${d===state.today?'now':''}"><small>${wk[dow(d)]}</small><b>${num(d)}</b><i class="${exam?'exam':doneTasks(d).length?'mark':''}"></i></button>`;
  }
  return `<div class="week"><div class="weekhead"><button class="row" data-act="calendar">${full[dow(selected)]}, ${nice(selected)}${icon('today',16)}</button>${arrows()}</div><div class="days">${days}</div></div>`;
}
function label(t) {
  const n=t.id.split('-').pop();
  const title=h(t.title).replace(/^(?:Concurso|SUPERA)\s*\d+\/\d+\s*[·–—-]\s*/i,'');
  const group=t.kind==='concurso'||t.kind==='supera'?types[t.kind][0]+' '+n+'/'+(t.kind==='concurso'?6:4):'';
  return {title,group};
}
function taskRow(t,now) {
  const done=checked(selected,t.id), future=selected>state.today;
  const live=!done && selected===state.today && t.start && now>=t.start && (t.end<=t.start || now<t.end);
  const {title,group}=label(t);
  const summary=[live?'Agora':'',group,t.start?hours(duration(t)):'Sem horário fixo'].filter(Boolean).join(' · ');
  const times=t.start?`<span class="times">${t.start}<small>${t.end}</small></span>`:'<span class="times">Livre</span>';
  return `<div id="r-${t.id}" class="rowtask ${done?'done':live?'live':''}">
  <button data-act="detail" data-id="${t.id}" class="taskbody">${times}${chip(t.kind)}<span class="grow"><span class="tasktitle">${title}</span><span class="desc">${summary}</span></span></button>
  <button class="check" data-act="toggle" data-id="${t.id}" aria-label="${done?'Desmarcar':'Concluir'} ${title}" aria-pressed="${done}" ${future?'disabled':''}><span>${done?icon('check',18):future?icon('lock',13):''}</span></button></div>`
}
function today() {
  const agenda=schedule(selected), n=doneTasks(selected).length, pct=Math.round(n*100/agenda.length);
  const now=new Date(Date.now()-10800000).toISOString().slice(11,16);
  const groups=[['Simulado','flag',t=>!t.start],['Manhã','sun',t=>t.start && t.start<'12:00'],['Tarde','sun',t=>t.start>='12:00' && t.start<'18:00'],['Noite','moon',t=>t.start>='18:00']];
  let cards='';
  for(const [g,i,rule] of groups){
    const items=agenda.filter(rule); if(!items.length)continue;
    cards+=`<div class="subhead"><span class="row">${icon(i,16)}${g}</span><small>${items.filter(t=>checked(selected,t.id)).length} de ${items.length}</small></div>
      <div class="list">${items.map(t=>taskRow(t,now)).join('')}</div>`;
  }
  return hero()+week()+`<div class="score"><div class="between"><h2>${pct===100?'Dia completo!':'Rotina do dia'}</h2><span class="mini"><b>${n} de ${agenda.length}</b> tarefas</span></div>${meter(pct)}</div>
  ${selected>state.today?'<p class="subtle">Você poderá marcar estas tarefas quando o dia chegar.</p>':''}
  ${bridge && (!state.configured||state.pending||!state.connected)?`<button data-act="connection" class="status">${icon('sync',15)}${syncText()}${icon('right',14)}</button>`:''}
  ${cards}<button data-act="connection" class="sync row">${icon('cloud',17)}${syncText()}</button>`;
}

function progress() {
  const days=Array.from({length:7},(_,i)=>add(weekStart,i));
  const all=Object.values(state.done).flat().map(key=>byId[key]).filter(Boolean);
  const weekTasks=days.flatMap(schedule),weekChecks=days.flatMap(doneTasks);
  const stats=days.map(d=>Math.round(doneTasks(d).length*100/schedule(d).length));
  const bars=stats.map((v,i)=>`<button aria-label="${nice(days[i])}, ${v}% concluído" class="${days[i]===state.today?'active':''}" data-act="date" data-date="${days[i]}"><span class="mini">${days[i]>state.today?'–':v+'%'}</span><i><span style="height:${v}%"></span></i><small>${wk[dow(days[i])]}</small></button>`).join('');
  const kinds=['concurso','supera','caminhada','lazer','sono'];
  const lines=kinds.map(k=>{
    const plan=total(weekTasks,k),done=total(weekChecks,k);
    return `<div class="barline"><div class="between"><span class="row"><span style="color:${types[k][2]}">${icon(types[k][1],17)}</span>${types[k][0]}</span><span class="mini"><b>${hours(done)}</b> / ${hours(plan)}</span></div>${meter(done*100/plan,types[k][2])}</div>`
  }).join('');
  const history=kinds.map(k=>`<div class="between total"><span>${types[k][0]}</span><b>${hours(total(all,k))}</b></div>`).join('');
  const taskDays=Object.keys(state.done).filter(d=>doneTasks(d).length);
  const fullDays=taskDays.filter(d=>doneTasks(d).length===schedule(d).length).length;
  const examDays=taskDays.filter(d=>doneTasks(d).some(t=>t.kind==='simulado')).length;
  const totalStudy=total(all,'concurso')+total(all,'supera');
  const badges=[['Primeiro passo','Conclua uma tarefa.',all.length>0],['Dia perfeito','Complete um dia inteiro.',fullDays>0],['Ritmo firme','Some 10 horas de estudo.',totalStudy>=600],['Prova de fogo','Faça um simulado.',examDays>0],['No topo','Some 100 horas de estudo.',totalStudy>=6000]];
  return `<h1 class="pagehead">Meu progresso</h1>
  <div class="panel kpis"><div><b class="mint">${format(xp)}</b><small>XP total</small></div><div><b>${all.length}</b><small>Tarefas</small></div><div><b class="gold">${currentStreak}</b><small>Dias seguidos</small></div></div>
  <div class="between"><h2>${nice(days[0])} a ${nice(days[6])}</h2>${arrows()}</div>
  <div class="panel" style="margin-top:3px"><div class="between"><h3>Tarefas da semana</h3><span class="mini">${weekChecks.length} de ${weekTasks.length}</span></div><div class="bars">${bars}</div><p class="subtle">Toque no dia para ver a rotina.</p></div>
  <div class="panel"><h3>Metas da semana</h3>${lines}<p class="subtle divider">Cada tarefa marcada conta pelo tempo previsto. As pausas ficam fora das horas de estudo.</p></div>
  <div class="panel"><h3>Desde o início</h3>${history}
  <div class="between total"><span>Simulados</span><b>${examDays}</b></div>
  <div class="between total"><span>Dias completos</span><b>${fullDays}</b></div>
  <div class="between total mint divider"><strong>Estudo total</strong><b>${hours(totalStudy)}</b></div></div>
  <div class="panel"><div class="between"><h3>Conquistas</h3><span class="mini">${badges.filter(b=>b[2]).length} de ${badges.length}</span></div>
  ${badges.map(([name,text,won])=>`<div class="setting"><span class="slot ${won?'gold':'mini'}">${icon(won?'star':'lock',20)}</span><div class="grow"><b>${name}</b><span class="desc">${text}</span></div>${won?icon('check'):''}</div>`).join('')}</div>`;
}
function syncText() {
  if(!bridge) return 'Prévia local';
  if(!state.configured) return 'Conectar ao servidor';
  if(state.pending) return state.pending===1?'1 alteração pendente':state.pending+' alterações pendentes';
  return state.connected?'Sincronizado':'Sem conexão com o servidor';
}
function settings() {
  const on=state.notifications&&state.permission;
  const wait=state.configured?'As marcações ficam salvas no celular. Quando há conexão, o app envia as alterações ao servidor.':'Conecte seu celular para guardar os registros também no servidor. Até lá, o progresso fica neste aparelho.';
  const next=add(examStart,Math.max(0,Math.ceil(diff(state.today,examStart)/14))*14);
  return `<h1 class="pagehead">Ajustes</h1>
    <section class="panel">
    <button class="setting" data-act="notify" role="switch" aria-checked="${!!on}"><span class="slot">${icon('bell')}</span><span class="grow"><b>Lembretes da rotina</b><span class="desc">${on?'Ativos no celular':'Toque para ativar'}</span></span><span class="toggle ${on?'on':''}"><i></i></span></button>
    <p class="subtle">Receba notificações das atividades no Android. Os alertas podem atrasar se a economia de bateria estiver ativa.</p>
    ${state.notifications&&!state.permission?'<p class="subtle gold">Verifique a permissão de notificações do Trilha nos ajustes do Android.</p>':''}
    </section>
    <section class="panel"><div class="pair"><span class="slot">${icon('cloud')}</span><div><h3>${syncText()}</h3><span class="desc">Progresso pessoal</span></div></div>
    <p class="subtle">${wait}</p>
    ${state.configured?'<button class="cta secondary" data-act="sync">Sincronizar agora</button>':''}
    <button class="cta ${state.configured?'secondary':''}" data-act="setup">${state.configured?'Configurar acesso':'Conectar ao servidor'}</button></section>
    <section class="panel"><h3>Minha semana</h3>
    <p class="subtle">De segunda a sexta, faça seis blocos de concurso e quatro de SUPERA. No sábado, revise o concurso pela manhã. Cada bloco dura 30 minutos.</p>
    <p class="subtle">No domingo, descanse. A cada duas semanas, faça o simulado no horário que preferir.</p>
    <button class="cta secondary" data-act="date" data-date="${next}">${icon('flag')} Simulado de ${nice(next)} ${icon('right',17)}</button>
    <div class="row mini divider">${icon('timer',16)} Horários de Brasília</div></section>
    <section class="panel">
    <button class="setting" data-act="level"><span class="slot gold">${icon('star')}</span><span class="grow"><b>XP e sequência</b><span class="desc">Como o progresso é calculado</span></span>${icon('right')}</button>
    <button class="setting" data-act="help"><span class="slot">${icon('book')}</span><span class="grow"><b>Como usar o Trilha</b><span class="desc">Check-ins, histórico e Pomodoro</span></span>${icon('right')}</button>
    </section>`;
}
const cta=(act,label,id,alt=false)=>`<button class="cta ${alt?'secondary':''}" data-act="${act}" data-id="${id||''}">${label}</button>`;
function card(t,d) {
  const done=checked(d,t.id),future=d>state.today;
  const isTimer=timer&&timer.id===t.id&&timer.day===d;
  const canStart=!future&&!done&&d===state.today&&['concurso','supera'].includes(t.kind);
  const {title,group}=label(t);
  const heading=group||types[t.kind][0];
  const stamp=t.start?t.start+' – '+t.end+' · '+hours(duration(t)):'Horário livre';
  let block='';
  if(isTimer){
    const remaining=secondsLeft();
    block=`<div class="clockbox"><span class="over">${!remaining?'Tempo concluído':timer.until?'Pomodoro':'Pausado'}</span>
      <div class="clock">${clock(remaining)}</div>${meter((timer.length-remaining)*100/timer.length)}
      <div class="row">${remaining?`<button class="cta small" data-act="pause">${icon(timer.until?'pause':'play',16)}${timer.until?'Pausar':'Retomar'}</button>`:''}
      <button class="cta secondary small" data-act="stop">${remaining?'Encerrar':'Fechar cronômetro'}</button></div></div>`;
  } else if(canStart) {
    block=timer?cta('focus',icon('timer')+' Ver Pomodoro atual','',true):cta('begin',icon('timer')+' Iniciar Pomodoro de 30 min',t.id,true);
  }
  return `<div class="pair">${chip(t.kind,true)}<div><h3>${heading}</h3><span class="desc gold">${t.xp} XP</span></div></div>
    <h2>${title}</h2><span class="mini">${nice(d)} · ${stamp}</span>
    <p class="detail">${h(t.detail)}</p>${block}
    ${future?'<p class="subtle">O check-in será liberado no dia da atividade.</p>':cta('toggle',done?'Desfazer check-in':icon('check')+' Concluir tarefa',t.id,done)}`;
}
function sheet(type,id,day=selected) {
  const body=$('#modal');
  if(!overlay)lastFocus=document.activeElement;
  overlay={type,id,day};
  let html='';
  if(type==='detail')html=card(byId[id],day);
  if(type==='level')html=`<div class="row gold">${icon('flag')} Nível ${lv()}</div><h2>${rank()}</h2>
    <p>${format(xp)} XP no total. Faltam ${500-xp%500} XP para o próximo nível.</p>${meter((xp%500)/5)}
    <p>Você sobe de nível a cada 500 XP. Cada check-in soma os pontos da tarefa uma única vez. Se desfizer, os pontos são descontados.</p>
    <p>A sequência conta dias seguidos com pelo menos um check-in. Ela continua valendo até o fim de hoje.</p>
    ${cta('progress','Ver meu progresso')}`;
  if(type==='help')html=`<div class="row mint">${icon('book')} Trilha</div><h2>Um passo por vez</h2>
    <p>Toque no círculo à direita de cada atividade para marcar ou desmarcar. Toque no nome para ver orientações e pontos.</p>
    <p>Em um bloco de estudo de hoje, inicie o Pomodoro. Ao terminar os 30 minutos, confirme a conclusão para registrar o progresso.</p>
    <p>Navegue pelas setas da semana e toque em um dia para revisar os registros. Para corrigir uma tarefa de ontem, selecione a data e ajuste o check-in.</p>
    ${cta('home','Ver a rotina de hoje')}`;
  if(type==='calendar')html=`<span class="over">Calendário</span><h2>Ver uma data</h2>
    <p><input id="dayvalue" type="date" aria-label="Escolher data" min="2000-01-01" max="2100-12-31" value="${selected}"></p>
    ${cta('pick','Ver rotina')+cta('home','Voltar para hoje','',true)}`;
  body.innerHTML=`<section class="sheet" role="dialog" aria-modal="true" aria-label="Detalhes"><button class="ic" style="float:right" aria-label="Fechar" data-act="close">${icon('close',18)}</button>${html}</section>`;
  body.hidden=false;
  document.body.classList.add('lock');
  $('#app').setAttribute('aria-hidden','true');
  body.querySelector('button').focus({preventScroll:true});
}
function closeSheet() {
  if(!overlay)return;
  overlay=null;
  document.body.classList.remove('lock');
  $('#modal').hidden=true;
  $('#modal').innerHTML='';
  $('#app').removeAttribute('aria-hidden');
  if(lastFocus&&lastFocus.isConnected)lastFocus.focus({preventScroll:true});
}

function secondsLeft(){ return timer?Math.max(0,timer.until?Math.ceil((timer.until-Date.now())/1000):timer.remaining):0 }
function updateClock(){
  const box=$('#float');
  if(!timer || !byId[timer.id]){
    document.getElementById('app').classList.remove('timing');
    box.innerHTML='';return;
  }
  const left=secondsLeft();
  if(!left && !timer.finished){
    timer.finished=true;
    save('timer',timer);
    if(overlay && overlay.id===timer.id && overlay.day===timer.day) sheet('detail',timer.id,timer.day);
    message('Pomodoro concluído. Confirme o check-in.');
  }
  $('#app').classList.add('timing');
  if(!box.querySelector('button')) box.innerHTML=`<button data-act="focus">${icon('timer')}<span class="grow"></span><b></b>${icon('right',18)}</button>`;
  box.querySelector('.grow').textContent=left?(timer.until?'Pomodoro em curso':'Pomodoro pausado'):'Concluir bloco';
  box.querySelector('b').textContent=clock(left);
  if($('.clock')){
    $('.clock').textContent=clock(left);
    $('.clockbox .meter i').style.width=(100-left*100/timer.length)+'%';
  }
}
function saveTimer(){
  save('timer',timer);
  if(bridge) bridge.timer(timer&&timer.until?timer.until:0);
  updateClock();
}
function render(){
  $('#header').innerHTML=header();
  $('#nav').innerHTML=nav();
  $('#content').innerHTML=tab==='today'?today():tab==='progress'?progress():settings();
  updateClock();
}
function moveTo(view,day) {
  closeSheet();
  tab=view;
  if(day)selected=day;
  if(tab==='progress')weekStart=monday(selected);
  render();window.scrollTo(0,0);
}
function refresh(){
  const old=state.today;
  apply(bridge?JSON.parse(bridge.state()):preview());
  if(old!==state.today&&selected===old&&!overlay) selected=state.today;
  if(timer && checked(timer.day,timer.id)) {timer=null;saveTimer()}
  render();
}
function check(day,id,allowUndo=true) {
  const task=byId[id];
  if(!task || day>state.today || !schedule(day).includes(task))return;
  const mark=!checked(day,id),before=lv();
  if(bridge)apply(JSON.parse(bridge.check(day,id,mark)));
  else {
    const list=(state.done[day]||[]).filter(key=>key!==id);
    if(mark)list.push(id);
    state.done[day]=list;
    save('demo',state.done);apply(state);
  }
  if(checked(day,id)!==mark) {message('Não foi possível registrar. Tente novamente.');return}
  if(mark&&timer&&timer.day===day&&timer.id===id) { timer=null;saveTimer() }
  closeSheet();render();
  const label=mark?(before<lv()?'Nível '+lv()+'!':'Concluída')+' · +'+task.xp+' XP':'Check-in desfeito';
  message(label,allowUndo?()=>check(day,id,false):null);
}
function interact(e) {
  if(e.target===$('#modal')) {closeSheet();return}
  const b=e.target.closest('button[data-act]');
  if(!b||b.disabled)return;
  const {act,id,date}=b.dataset;
  if(act==='undo'){if(toastUndo) toastUndo();return}
  if(act!=='toggle'){ $('#toast').className='';$('#toast').textContent='';toastUndo=null }
  switch(act) {
    case 'tab':moveTo(b.dataset.tab,b.dataset.tab==='today'?state.today:null);break;
    case 'home':moveTo('today',state.today);break;
    case 'progress':moveTo('progress');break;
    case 'alerts':case 'connection':moveTo('settings');break;
    case 'prev':case 'next':case 'now':{
      const offset=act==='next'?7:-7;
      if(tab==='progress')weekStart=act==='now'?monday(state.today):add(weekStart,offset);
      else selected=act==='now'?state.today:add(selected,offset);
      render();break;
    }
    case 'date':if(tab==='today'){selected=date; render()}else moveTo('today',date); break;
    case 'calendar':case 'level':case 'detail':case 'help':sheet(act,id);break;
    case 'pick':{
      const input=$('#dayvalue');
      if(!input.value||!input.validity.valid)message('Escolha uma data válida.');
      else moveTo('today',input.value);break;
    }
    case 'close':closeSheet();break;
    case 'toggle':check(overlay?overlay.day:selected,id);break;
    case 'begin':
      if(timer||!overlay||overlay.day!==state.today||checked(overlay.day,id))break;
      timer={id,day:overlay.day,length:1800,until:Date.now()+1800000};
      saveTimer();sheet('detail',id,timer.day);break;
    case 'focus':if(timer)sheet('detail',timer.id,timer.day);break;
    case 'pause':
      if(!timer||!secondsLeft())break;
      if(timer.until){timer.remaining=secondsLeft();timer.until=0}
      else timer.until=Date.now()+timer.remaining*1000;
      saveTimer();sheet('detail',timer.id,timer.day);break;
    case 'stop':
      timer=null;saveTimer();closeSheet();break;
    case 'sync':if(bridge){bridge.sync();message('Verificando a conexão…')} break;
    case 'setup':if(bridge)bridge.setup();else message('Conexão disponível no app Android.');break;
    case 'notify':
      if(bridge) { bridge.notifications(!(state.permission&&state.notifications)); setTimeout(refresh,500) }
      else message('Lembretes disponíveis no app Android.');
      break;
  }
}
function back(){
  if(overlay){closeSheet();return true}
  if(tab!=='today'||selected!==state.today){moveTo('today',state.today);return true}
  return false;
}
function init(data) {
  routine=data; byId=Object.fromEntries(routine.map(t=>[t.id,t]));
  apply(bridge?JSON.parse(bridge.state()):preview());
  selected=state.today;
  weekStart=monday(selected);
  if(timer&&(!byId[timer.id]||checked(timer.day,timer.id)))timer=null;
  render();
  document.addEventListener('click',evt=>{try{ interact(evt) } catch(error){console.error(error);message('Falha ao salvar. Tente novamente.')}});
  document.addEventListener('keydown',evt=>{ if(evt.key==='Escape')back() });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
  window.onTrilhaUpdate=refresh;
  window.onTrilhaBack=back;
  setInterval(()=>{if(timer&&!document.hidden)updateClock()},1000);
  setInterval(()=>{if(!document.hidden&&tab==='today'&&!overlay)refresh()},60000);
}
function fail(error) {
  console.error(error);
  $('#content').innerHTML='<div class="panel"><h2>Não foi possível abrir a rotina</h2><p class="subtle">Feche e abra o Trilha novamente.</p></div>';
}
try {
  if (bridge) init(JSON.parse(bridge.routine()));
  else if (window.TRILHA_PREVIEW) init(window.TRILHA_PREVIEW);
  else $('#content').innerHTML='<p class="loading">Abra o aplicativo Trilha no Android.</p>';
} catch(error){fail(error)}
})();
