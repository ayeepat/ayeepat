import {assets,names,systems,detect,override,blocked,methods,manager,parseRelease,assetURL,verifyFolder,prepareInParent} from './logic.mjs?v=zip3';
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
function instructions(kind,folderName,reused=false) {
  const addr=manager(env.browser,kind);
  $('steps').replaceChildren();
  $('next-title').textContent=reused ? 'Файлы уже на месте и проверены' :
    kind==='folder' ? 'Папка готова. Добавьте расширение' : 'Как установить из ZIP';
  const windows=env.os==='windows';
  if (kind==='zip') step('down',windows
    ? 'В «Загрузках» нажмите правой кнопкой на TestPad.zip → «Извлечь всё…» → «Извлечь». Оставьте предложенную папку. Обычно это «Загрузки → TestPad».'
    : 'Распакуйте TestPad.zip через меню файла. Откройте получившуюся папку; не удаляйте её после установки.');
  step('window','Введите этот адрес в строке браузера. Если разрешено, включите «Режим разработчика».',addr);
  const folder=folderName ? 'папку «'+folderName+'»' : 'распакованную папку';
  step('folder','Нажмите «Загрузить распакованное расширение» и выберите '+folder+
    ', где лежит manifest.json. Не заходите во вложенную папку extension и не удаляйте распакованную папку после установки.');
  if (windows) {
    const li=$('steps').lastElementChild;
    const help=document.createElement('details'), summary=document.createElement('summary'), text=document.createElement('p');
    summary.textContent='Как сразу перейти в нужную папку';
    text.textContent='В Проводнике откройте папку с manifest.json. Нажмите Alt+D, затем Ctrl+C, чтобы скопировать путь. В окне выбора папки браузера нажмите Alt+D, Ctrl+V, Enter, затем подтвердите выбор.';
    help.append(summary,text);li.append(help);
  }
  step('check','Откройте TestPad Pocket в меню расширений. Введите пароль только там.');
  $('next').hidden=false;
  $('again').textContent=kind==='folder' ? 'Выбрать другую папку' : 'Скачать ZIP ещё раз';
  $('next-title').focus({preventScroll:true});
  $('next').scrollIntoView({block:'nearest'});
}
async function act(kind) {
  active=kind;
  $('error').textContent='';
  $('folder-fallback').hidden=true;
  if (kind!=='folder') {
    const link=document.createElement('a');
    link.href=assetURL(release,kind);
    link.download=assets[kind];
    link.rel='noopener noreferrer'; link.target='_blank';
    document.body.append(link); link.click(); link.remove();
    instructions(kind);
    return;
  }
  $('next').hidden=true;
  $('edit').disabled=true; $('manual').hidden=true; $('edit').setAttribute('aria-expanded','false');
  const buttons=$('choice').querySelectorAll('button');
  buttons.forEach(b=>b.disabled=true);
  $('summary').textContent='Выберите, где создать папку TestPad Pocket. Существующие файлы не заменим.';
  let phase='picker';
  try {
    const parent=await showDirectoryPicker({mode:'readwrite'});
    phase='verify';
    $('summary').textContent='Скачиваем и проверяем файлы…';
    const bytes=await (await load('./files-'+release.version+'.json')).arrayBuffer();
    const files=await verifyFolder(bytes,release);
    phase='write';
    $('summary').textContent='Готовим папку…';
    const {folder,reused}=await prepareInParent(parent,files);
    instructions('folder',folder.name,reused);
  } catch(e) {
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
  $('primary').onclick=()=>act(first);
  $('file').textContent='Версия '+release.version+' · '+size(release[first==='folder'?'bundle':first]);
  $('notice').textContent='Скачайте и распакуйте. Как добавить папку в браузер, покажем дальше.';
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
  env=auto=detect(navigator.userAgent,hints||h||{},navigator.maxTouchPoints);
  release=await metadata;
  $('edit').disabled=false;render();
}
init();
