'use strict';
const base='https://ifyocedyuatrojbnyoem.supabase.co';
const key="sb_publishable_tltSGgHSM1Tl48e7uJginQ_GC11AU4y";
const owner='dolzenkoanna90@gmail.com';
const appUrl=new URL('./',location.href);
const storageKey='neuromasterskaya-crm-auth-v1';
const $=id=>document.getElementById(id);
const channel={gmail:'Gmail',instagram:'Instagram'};
const categories={collaboration:'Сотрудничество',workshop:'Мастер-класс',materials:'Учебные материалы',media:'Медиа',other:'Другое'};
const date=new Intl.DateTimeFormat('ru-RU',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Moscow'});
const formatDate=value=>value&&!isNaN(Date.parse(value))?date.format(new Date(value)):'—';
const statuses={success:'проверено',partial:'проверено частично',error:'ошибка'};
let session=null,items=[];
const info=message=>{$('notice').textContent=message};
for (const button of document.querySelectorAll('.password-toggle')) {
  const field = $(button.getAttribute('aria-controls'));
  const label = field.labels[0].textContent;
  function setVisible(visible) {
    field.type = visible ? 'text' : 'password';
    button.textContent = visible ? 'Скрыть' : 'Показать';
    button.setAttribute('aria-label', button.textContent + ' — ' + label);
  }
  setVisible(false);
  button.addEventListener('click', () => setVisible(field.type === 'password'));
  $('logout').addEventListener('click', () => {
    field.value = '';
    setVisible(false);
  });
}
async function request(path,data,{token,method='POST',query=''}={}) {
  const headers={apikey:key,'Content-Type':'application/json'};
  if(token) headers.Authorization='Bearer '+token;
  const response=await fetch(base+path+query,{method,headers,cache:'no-store',body:method==='GET'?undefined:JSON.stringify(data??{})});
  const result=await response.json().catch(()=>({}));
  if(!response.ok){
    let message=result.msg??result.message??result.error_description??'Запрос не выполнен.';
    if(result.error_code==='over_email_send_rate_limit') message='Достигнут лимит писем. Попробуйте позже. Точное время восстановления Supabase не сообщил.';
    if(result.error_code==='otp_expired'||/Email link is invalid or has expired/i.test(message)) message='Эта ссылка уже использована или срок её действия закончился. Для входа потребуется новая ссылка.';
    const error=new Error(message);error.status=response.status;throw error;
  }
  return result;
}
function setSession(value){
 session=value;
 try{
  localStorage.removeItem(storageKey);sessionStorage.removeItem(storageKey);
  if(value){
   const storage=$('remember').checked?localStorage:sessionStorage;
   storage.setItem(storageKey,JSON.stringify(value));
  }
 }catch{}
}
async function rpc(args){
  if(!session?.access_token) throw new Error('Войдите в CRM.');
  try{return await request('/rest/v1/rpc/neuromasterskaya_owner_v1',args,{token:session.access_token})}
  catch(error){
    if(error.status!==401||!session.refresh_token) throw error;
    setSession(await request('/auth/v1/token',{refresh_token:session.refresh_token},{query:'?grant_type=refresh_token'}));
    return request('/rest/v1/rpc/neuromasterskaya_owner_v1',args,{token:session.access_token});
  }
}
function draw(){
 const query=$('search').value.toLowerCase().trim(),source=$('source').value,status=$('status').value;
 const results=items.filter(x=>(!source||x.source===source)&&(!status||x.status===status)&&[x.display_name,x.summary,categories[x.category]].join(' ').toLowerCase().includes(query));
 $('cards').replaceChildren();
 if(!results.length){$('cards').textContent=items.length?'По вашему запросу ничего не найдено.':'В CRM пока нет профессиональных обращений.';return}
 for(const item of results){
   const fragment=$('card').content.cloneNode(true),form=fragment.querySelector('form');
   fragment.querySelector('.meta').textContent=[channel[item.source],categories[item.category],formatDate(item.received_at),item.priority==='high'?'Высокий приоритет':''].filter(Boolean).join(' · ');
   fragment.querySelector('h3').textContent=item.display_name||'Входящее обращение';
   fragment.querySelector('.summary').textContent=item.summary||'';
   const statusInput=form.querySelector('select'),reply=form.querySelector('textarea');
   statusInput.value=['new','in_progress','answered','archived'].includes(item.status)?item.status:'new';
   reply.value=item.draft_reply||'';
   form.addEventListener('submit',async event=>{
     event.preventDefault();const button=form.querySelector('button');button.disabled=true;
     try {const values={operation:'update',card:item.id,new_status:statusInput.value,reply:reply.value};
       if(!(await rpc(values)).ok) throw new Error('Карточка недоступна.');
       item.status=values.new_status;item.draft_reply=values.reply;info('Изменения сохранены.');showMetrics();if($('status').value) draw();
     } catch(error){info('Не удалось сохранить обращение. '+error.message)} finally{button.disabled=false}
   });
   fragment.querySelector('.copy').addEventListener('click',async()=>{
     try{await navigator.clipboard.writeText(reply.value);info('Черновик скопирован.')}catch{reply.focus();reply.select();info('Выделила черновик для копирования.')}
   });
   $('cards').append(fragment);
 }
}
function showMetrics(){
 $('metrics').replaceChildren();
 for(const [label,value] of [['Последние 250',items.length],['Новые',items.filter(i=>i.status==='new').length],['В работе',items.filter(i=>i.status==='in_progress').length]]){
  const cell=document.createElement('div'),count=document.createElement('strong');cell.className='metric';count.textContent=value;cell.append(count,label);$('metrics').append(cell);
 }
}
async function load(){
 const result=await rpc({operation:'list'});
 items=result.items??[];
 const sync=result.sync??[];
 $('sync').textContent=Object.entries(channel).map(([id,label])=>{
  const run=sync.find(entry=>entry.source===id);
  return run?label+' · '+(statuses[run.status]??run.status)+' · '+formatDate(run.finished_at)+' МСК · новых: '+(run.imported_count??0):label+' · нет записей о синхронизации';
 }).join('\n');
 $('login').hidden=true;$('cabinet').hidden=false;$('logout').hidden=false;showMetrics();draw();
}
async function loginWith(value,setupPassword=false){
 setSession(value);
 try{
  await load();info('');
  if(setupPassword){$('cabinet').hidden=true;$('password-setup').hidden=false}
  return true;
 }catch(error){
  if(error.status===401||error.status===403) setSession(null);
  info('Вход в CRM не завершён. '+error.message);return false;
 }
}
$('password-login').onsubmit=async event=>{
 event.preventDefault();const button=event.currentTarget.querySelector('button[type="submit"]');button.disabled=true;
 try{
  const password=$('account-password').value;
  const value=await request('/auth/v1/token',{email:owner,password},{query:'?grant_type=password'});
  $('account-password').value='';await loginWith(value);
 }catch(error){info('Не удалось войти. '+(error.status===400?'Проверьте пароль. При первом входе сначала задайте его.':error.message))}
 finally{button.disabled=false}
};
$('set-password').onsubmit=async event=>{
 event.preventDefault();const button=event.currentTarget.querySelector('button[type="submit"]');
 if($('new-password').value!==$('confirm-password').value){info('Пароли не совпадают.');return}
 if(!session?.access_token){info('Подтвердите первоначальный вход.');return}
 button.disabled=true;
 try{
  await request('/auth/v1/user',{password:$('new-password').value},{token:session.access_token,method:'PUT'});
  $('new-password').value='';$('confirm-password').value='';
  $('password-setup').hidden=true;$('cabinet').hidden=false;
  info('Пароль сохранён. Теперь можно входить по Gmail и паролю.');
 }catch(error){info('Не удалось сохранить пароль. '+error.message)}
 finally{button.disabled=false}
};
$('magic').onclick=async()=>{
 $('magic').disabled=true;
 try{
  await request('/auth/v1/otp',{email:owner,create_user:false},{query:'?redirect_to='+encodeURIComponent(appUrl.href)});
  info('Письмо отправлено в Gmail. Откройте последнее письмо и нажмите Log In. Повторный запрос будет доступен через минуту.');
  setTimeout(()=>{$('magic').disabled=false},60000);
 }catch(error){info('Не удалось отправить ссылку. '+error.message);$('magic').disabled=false}
};
async function confirmEmailLink(value){
 const form=$('verify'),button=form.querySelector('button'),input=form.querySelector('textarea');
 button.disabled=true;$('paste-link').disabled=true;
 try{
  const url=new URL(value.trim());
  const fragment=new URLSearchParams(url.hash.slice(1));
  const directLink=url.origin===base&&url.pathname==='/auth/v1/verify';
  const token_hash=directLink?url.searchParams.get('token'):fragment.get('verify_token');
  const type=directLink?url.searchParams.get('type'):fragment.get('type');
  if(url.protocol!=='https:'||!/^[a-f0-9]{40,128}$/i.test(token_hash??'')||!['magiclink','signup','email','recovery'].includes(type)) throw new Error('Скопируйте полную ссылку для входа из письма.');
  input.value='';await loginWith(await request('/auth/v1/verify',{token_hash,type}),type==='recovery');
 }catch(error){info('Не удалось подтвердить вход. '+error.message)}finally{button.disabled=false;$('paste-link').disabled=false}
}
$('verify').onsubmit=event=>{
 event.preventDefault();confirmEmailLink(event.currentTarget.querySelector('textarea').value);
};
$('paste-link').onclick=async()=>{
 try{
  const value=await navigator.clipboard.readText();
  if(!value.trim()){info('Сначала скопируйте ссылку из последнего письма Gmail.');return}
  await confirmEmailLink(value);
 }catch{
  $('manual').open=true;
  $('verify').scrollIntoView({block:'center',behavior:'smooth'});
  info('Браузер не разрешил чтение буфера. В поле ниже нажмите и удерживайте, затем выберите «Вставить».');
 }
};
$('logout').onclick=async()=>{
 const token=session?.access_token;setSession(null);items=[];$('cards').replaceChildren();$('metrics').replaceChildren();$('sync').textContent='';$('cabinet').hidden=true;$('password-setup').hidden=true;$('logout').hidden=true;$('login').hidden=false;info('Вы вышли из CRM.');
 if(token)try{await request('/auth/v1/logout',{}, {token,query:'?scope=local'})}catch{}
};
$('reload').onclick=()=>load().then(()=>info('')).catch(error=>info('Не удалось обновить. '+error.message));
for(const id of ['search','source','status']) $(id).addEventListener(id==='search'?'input':'change',draw);
(async()=>{
 const fragment=new URLSearchParams(location.hash.slice(1)),access_token=fragment.get('access_token'),refresh_token=fragment.get('refresh_token');
 const token_hash=fragment.get('verify_token'),type=fragment.get('type');
 if(fragment.has('access_token')||fragment.has('verify_token')||fragment.has('error')) history.replaceState(null,'',appUrl.pathname);
 if(token_hash){
  info('Подтверждаю вход…');
  $('magic').disabled=true;
  try{
   if(!/^[a-f0-9]{40,128}$/i.test(token_hash)||!['magiclink','signup','email','recovery'].includes(type)) throw new Error('Проверьте ссылку из письма.');
   await loginWith(await request('/auth/v1/verify',{token_hash,type}),type==='recovery'||fragment.get('setup_password')==='1');
  }catch(error){info('Не удалось подтвердить вход. '+error.message)}
  finally{$('magic').disabled=false}
 }
 else if(access_token) await loginWith({access_token,refresh_token},type==='recovery');
 else{
  try{
   const saved=localStorage.getItem(storageKey);
   session=JSON.parse(saved||sessionStorage.getItem(storageKey));
   if(session?.access_token) $('remember').checked=!!saved;
  }catch{}
  if(session?.access_token) await loginWith(session);
  else if(fragment.has('error')) info('Ссылка Gmail недействительна или уже использована.');
 }
})();
