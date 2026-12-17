import {helpers,version} from './setup.mjs?v=2.6.2';
import {checkBytes,desktop,assets,names,systems,detect,override,blocked,methods,manager,parseRelease,assetURL,verifyFolder,prepareInParent} from './logic.mjs?v=2.6.2';
const $ = id => document.getElementById(id);
let env,auto,release,active,pending=false;
const picker = window.isSecureContext && typeof window.showDirectoryPicker==='function';
const local = ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
const size = a => (a.size/1048576).toLocaleString('ru',{maximumFractionDigits:2})+' МБ';
const svg = name => {
  const s = document.createElementNS('http://www.w3.org/2000/svg','svg');
  const u = document.createElementNS(s.namespaceURI,'use');
  s.setAttribute('aria-hidden','true');
  u.setAttribute('href','#'+name); s.append(u); return s;
};
async function load(path) {
  const res = await fetch(path,{cache:'no-cache',signal:AbortSignal.timeout(15000)});
  if (!res.ok) throw Error('Сервер временно недоступен. Попробуйте ещё раз.');
  return res;
}
function step(icon,text,addr) {
  const item=document.createElement('li');
  item.append(svg(icon),text);
  if (addr) {
    const code=document.createElement('code'), button=document.createElement('button');
    code.textContent=addr;
    button.textContent='Скопировать адрес';
    button.onclick=async()=>{
      try { await navigator.clipboard.writeText(addr); button.textContent='Адрес скопирован'; }
      catch { const range=document.createRange(); range.selectNodeContents(code); getSelection().removeAllRanges(); getSelection().addRange(range);button.textContent='Скопируйте выделенный адрес вручную'; }
    };
    item.append(code,button);
  }
  $('steps').append(item);
}
function extra(title,body) {
  const details=document.createElement('details'), summary=document.createElement('summary'), p=document.createElement('p');
  summary.textContent=title; p.textContent=body;
  details.append(summary,p); $('steps').lastElementChild.append(details);
}
function instructions(kind,folderName,reused=false,copied=false) {
  const addr=manager(env.browser,kind);
  const windows=env.os==='windows', mac=env.os==='mac', helper=kind==='helper';
  const drag=env.browser==='chrome'||env.browser==='chromium';
  const platform=desktop(env);
  const extract=windows ? 'Нажмите правой кнопкой на TestPad.zip → «Извлечь всё…» → «Извлечь».' :
    mac ? 'Дважды нажмите TestPad.zip в Finder.' : 'В файловом менеджере извлеките TestPad.zip в отдельную папку.';
  const loadFolder='Нажмите «Загрузить распакованное расширение» и выберите '+(folderName ? 'папку «'+folderName+'»' : 'папку с manifest.json')+'. Вложенная папка extension не подходит. Сохраните выбранную папку после установки.';
  $('steps').replaceChildren();
  $('next-title').textContent=reused ? 'Файлы уже на месте и проверены' :
    kind==='folder' ? 'Папка готова' : helper ? 'Как запустить помощник' : 'Добавьте TestPad Pocket';
  if (helper) {
    step('down',windows ? 'Откройте TestPad-Windows.zip и запустите TestPad-Prepare.exe. Если Проводник предложит извлечь файлы, сделайте это и запустите программу из папки.' :
      'Извлеките весь архив TestPad-'+platform.system+'.zip в новую папку. Оставьте TestPad.zip рядом с '+platform.file+'. '+(mac ?
        'Откройте TestPad-Prepare.command в Finder.' : 'Откройте терминал в этой папке и выполните sh ./TestPad-Prepare.sh (нужен unzip).'));
    extra('Если система блокирует запуск','Не отключайте защиту. Вернитесь к обычному ZIP или выберите распаковку на сайте.');
  } else if (kind==='zip'&&!drag) step('down',extract);
  const key=mac?'⌘':'Ctrl+';
  step('window',(copied?'Адрес скопирован. Нажмите '+key+'T, затем '+key+'V и Enter.':'Скопируйте адрес и откройте его в новой вкладке.')+
    ' Если разрешено, включите «Режим разработчика» справа вверху.',addr);
  if (kind==='zip'&&drag) {
    step('folder','В загрузках браузера нажмите «Показать в папке» рядом с TestPad.zip. Перетащите сам ZIP из '+(windows?'Проводника':mac?'Finder':'файлового менеджера')+' на страницу расширений. Браузер распакует его.');
    extra('Если ZIP не принимается',extract+' '+loadFolder);
  } else if (helper) {
    step('folder',(drag?'Перетащите выделенную папку TestPad Pocket на страницу расширений. ':'')+
      (drag?'Можно также выбрать её через «Загрузить распакованное расширение».':'Нажмите «Загрузить распакованное расширение» и выберите папку TestPad Pocket с manifest.json.')+' Не удаляйте эту папку.');
    extra('Если папка не выделена',(windows?'Введите %LOCALAPPDATA% в адресной строке Проводника.':'Откройте домашнюю папку.')+' Найдите последнюю созданную папку с именем TestPad Pocket-… и файлом manifest.json.');
  } else {
    step('folder',loadFolder);
    if (windows) extra('Как сразу перейти в нужную папку','Откройте папку в Проводнике. Нажмите Alt+D, затем Ctrl+C. В окне выбора папки нажмите Alt+D, Ctrl+V, Enter и подтвердите выбор.');
  }
  step('check','В меню расширений откройте AdBlocker Ultimate+ Pro с красным значком. Введите пароль TestPad Pocket, чтобы увидеть панель на OnlineTestPad.');
  $('next').hidden=false;
  $('again').textContent=kind==='folder' ? 'Выбрать другую папку' : helper?'Скачать помощник ещё раз':'Скачать ZIP ещё раз';
  $('next-title').focus({preventScroll:true});
  $('next').scrollIntoView({block:'nearest'});
}
async function download(kind) {
  const helper=kind==='helper';
  const info=helper ? helpers[desktop(env).system] : release.zip;
  const name=helper ? info.name : assets.zip;
  const link=document.createElement('a');
  link.download=name;
  if (release.version===version && release.channel==='stable') {
    const bytes=await (await load('./setup-'+version+'/'+name)).arrayBuffer();
    await checkBytes(bytes,info);
    link.href=URL.createObjectURL(new Blob([bytes],{type:'application/zip'}));
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  } else {
    link.href=assetURL(release,kind);
    link.rel='noopener noreferrer'; link.target='_blank';
  }
  document.body.append(link); link.click(); link.remove();
}
async function act(kind,copy=false) {
  active=kind;
  $('error').textContent='';
  $('folder-fallback').hidden=true;
  $('next').hidden=true;
  $('edit').disabled=true; $('manual').hidden=true; $('edit').setAttribute('aria-expanded','false');
  const buttons=$('choice').querySelectorAll('button');
  buttons.forEach(b=>b.disabled=true);
  let phase='picker';
  try {
    if (kind!=='folder') {
      phase='download';
      $('summary').textContent='Проверяем загрузку…';
      let copied=false;
      if (copy) {
        try { await navigator.clipboard.writeText(manager(env.browser,kind)); copied=true; }
        catch { /* A separate copy button stays available. */ }
      }
      await download(kind);
      instructions(kind,null,false,copied);
      return;
    }
    $('summary').textContent='Выберите, где создать папку TestPad Pocket. Существующие файлы не заменим.';
    const parent=await showDirectoryPicker({id:'testpad',mode:'readwrite'});
    phase='verify';
    $('summary').textContent='Скачиваем и проверяем файлы…';
    const bytes=await (await load('./files-'+release.version+'.json')).arrayBuffer();
    const files=await verifyFolder(bytes,release);
    phase='write';
    $('summary').textContent='Готовим папку…';
    const {folder,reused}=await prepareInParent(parent,files);
    instructions('folder',folder.name,reused);
  } catch(e) {
    if (phase==='download') {
      $('error').textContent='Не удалось скачать и проверить архив. Повторите попытку или выберите другой способ установки.';
      $('others').open=true;
      $('folder-fallback').hidden=kind==='zip';
      return;
    }
    const denied=e.name==='NotAllowedError'||e.name==='SecurityError';
    $('error').textContent = phase==='picker' ?
      (e.name==='AbortError'?'Папка не выбрана. Можно скачать ZIP.':
        denied?'Браузер не открыл выбор папки. Скачайте ZIP и распакуйте его через меню файла.':
          'Не удалось выбрать папку. Скачайте ZIP.') :
      phase==='verify'?'Не удалось скачать и проверить файлы для распаковки. Попробуйте скачать ZIP.' :
      denied?'Браузер не разрешил запись. Скачайте ZIP и распакуйте его через меню файла.' :
      e.message.startsWith('Папка не пуста.')?e.message :
      'Не удалось завершить распаковку. Не подключайте недописанную папку. Скачайте ZIP и распакуйте его через меню файла.';
    $('folder-fallback').hidden=!release.zip;
    $('others').open=true;
  } finally {
    buttons.forEach(b=>b.disabled=false); $('edit').disabled=false;
    $('summary').textContent='';
  }
}
function label(k) {
  return k==='folder' ? 'Распаковать в выбранную папку' : 'Скачать ZIP';
}
function render() {
  $('platform').textContent=env.mobile ? 'Мобильное устройство' : systems[env.os]+' · '+names[env.browser];
  $('platform').title=[env.version,env.engine?'Chromium '+env.engine:'',env.arch!=='unknown'?env.arch:''].filter(Boolean).join(' · ');
  $('choice').hidden=$('manual').hidden=$('next').hidden=true;
  $('edit').setAttribute('aria-expanded','false');
  $('error').textContent='';
  $('folder-fallback').hidden=true;
  $('summary').textContent=blocked(env)||(pending?'Установка пока недоступна. Дождитесь публикации проверенной версии.':!release?'Загрузка сейчас недоступна. Проверьте соединение и обновите страницу.':'');
  const [first,...more]=methods(env,release,picker);
  if (!first) return;
  $('choice').hidden=false;
  $('primary').replaceChildren(svg(first==='folder'?'folder':'down'),label(first));
  const fast=env.browser==='chrome'||env.browser==='chromium';
  const canCopy=!!navigator.clipboard?.writeText;
  if (canCopy) $('primary').replaceChildren(svg('down'),'Скачать ZIP и скопировать адрес');
  $('primary').onclick=()=>act(first,canCopy);
  const platform=desktop(env);
  const helper=release.channel==='stable' && release.version===version && helpers[platform.system];
  $('helper').hidden=!helper;
  if (helper) {
    $('prepare').replaceChildren(svg('folder'),'Скачать ZIP с помощником для '+platform.system);
    $('prepare').onclick=()=>act('helper',canCopy);
    $('prepare-info').textContent='После запуска '+platform.file+' распакует расширение и откроет '+platform.manager+'. '+
      (platform.system==='Linux'?'Нужны терминал и unzip. ':'')+'Помощник без цифровой подписи.'+
      (canCopy?' При скачивании скопируем '+manager(env.browser,'helper')+'.':'');
  }
  $('file').textContent='Версия '+release.version+' · '+size(release[first==='folder'?'bundle':first]);
  $('notice').textContent=(canCopy?'В буфер обмена попадёт '+manager(env.browser,first)+'. ':'')+
    (fast?'Перетащите ZIP на страницу расширений в режиме разработчика.':'Как распаковать и добавить расширение, покажем дальше.');
  $('others').hidden=more.length===0;
  $('others').open=false;
  $('alternatives').replaceChildren();
  for (const k of more) {
    const b=document.createElement('button');
    b.append(svg(k==='folder'?'folder':'down'),label(k)+(k==='folder'?'':' · '+size(release[k])));
    b.onclick=()=>act(k);
    $('alternatives').append(b);
  }
}
for (const [id,options] of [['os',systems],['browser',names]]) {
  for (const [value,name] of Object.entries(options)) $(id).add(new Option(name,value));
}
$('edit').disabled=true;
$('edit').onclick=()=>{
  for (const id of ['os','browser']) $(id).value=env[id];
  $('manual').hidden=!$('manual').hidden;
  $('edit').setAttribute('aria-expanded',String(!$('manual').hidden));
};
$('manual').onsubmit=e=>{e.preventDefault();env=override(auto,$('os').value,$('browser').value,auto.arch);render();};
$('auto').onclick=()=>{env=auto;render();};
$('again').onclick=()=>act(active);
$('folder-fallback').onclick=()=>act('zip');
$('restricted').onclick=()=>{$('restriction').hidden=false;};
if (location.hash==='#help') $('help').open=true;
async function init() {
  const h=navigator.userAgentData;
  const metadata=load('./release.json').then(r=>r.json()).then(d=>{pending=d?.channel==='pending'; return pending?null:parseRelease(d,local);}).catch(()=>null);
  const hints=await h?.getHighEntropyValues?.(['architecture','bitness','wow64']).catch(()=>null);
  env=auto=detect(navigator.userAgent,{brands:h?.brands,platform:h?.platform,mobile:h?.mobile,...hints},navigator.maxTouchPoints);
  release=await metadata;
  $('edit').disabled=false;render();
}
init();
