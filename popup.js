const $=s=>document.querySelector(s)
async function show(action){
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
    const d=await chrome.tabs.sendMessage(tab.id,{action})
    if(d?.version!=='0.3.4') throw Error()
    await controls(d,tab.id)
    const e=d.events
    $('#report').textContent=[
      'Скрипт 0.3.4 загружен · Группа '+(+d.group)+' · запуск (arm) '+(+d.started)+' · активен '+(+d.armed),
      'Имена: годны / вложены / нет одного автора / контекст / структура / невидимы',
      d.stats.join(' / '),
      'Name mode: '+(+d.picking)+' | selected: '+(+!!d.pick)+' | matched: '+d.matchCount,
      'Wrapper '+d.boxes+' · IMG '+d.loose+' · цепочек '+d.total+' · видимых '+d.counts[0],
      'Родитель .message '+d.parent+' · с атрибутом сообщения '+d.legacy,
      'Отсев по первой причине',
      ...d.labels.slice(1).map((name,i)=>name+'  '+d.counts[i+1]),
      'pointerover '+e.pointerover+' · pointermove '+e.pointermove+' · Alt '+e.alt,
      'Вне строк '+e.outside+' · мимо аватара '+e.other+' · недоверенных '+e.ignored,
      'Цель вне блока avatar  '+e.oldTarget,
      'Последний отказ — '+(d.last||'нет')
    ].join('\n')
    $('#status').textContent=d.status
    $('#arm').disabled=!d.group
    $('#cancel').disabled=!(d.armed||d.picking||d.pick)
    if((action==='arm'&&d.armed)||(action==='pick'&&d.picking))window.close()
  }catch{
    $('#hint').textContent='Обновите вкладку группы MAX.'
    $('#pick').disabled=true
    $('#preview').hidden=true
    $('#status').textContent='Скрипт 0.3.4 не отвечает. Обновите вкладку MAX.'
    $('#report').textContent='Запуск (arm) 0'
    $('#arm').disabled=$('#cancel').disabled=true
  }
}
for(const action of ['check','arm','cancel','pick'])$('#'+action).onclick=()=>show(action)
show('check')
const store=chrome.storage.local
async function controls(d,id){
  const data=await store.get(null)
  const key=d.scope
  const names=data[key]||[]
  $('#pick').disabled=!key
  $('#preview').hidden=!d.pick
  $('#who').textContent=d.pick
  $('#count').textContent='Совпадений среди загруженных сообщений: '+d.matchCount
  $('#hide').disabled=!d.matchCount||!d.pick||!!data.paused
  $('#hint').textContent=!key?'Откройте общую группу MAX.':data.paused?'Фильтр отключён во всех группах.':
    d.picking?'Выбор активен одну минуту. Если рамки нет, откройте диагностику.':
    'Нажмите «Выбрать имя», наведите на имя без щелчка и снова откройте расширение.'
  $('#hide').onclick=async()=>{
    const now=await chrome.tabs.sendMessage(id,{action:'check'})
    if(!key||!d.pick||!d.matchCount||now.scope!==key||now.pick!==d.pick||now.matchCount!==d.matchCount)return show('check')
    const current=await store.get(null)
    if(!current.paused)await store.set({[key]:[...new Set([...(current[key]||[]),d.pick])]})
    await show('cancel')
  }
  const list=$('section')
  list.replaceChildren()
  if(!names.length)list.textContent='Нет правил'
  for(const value of names){
    const line=document.createElement('div'),text=document.createElement('bdi'),button=document.createElement('button')
    text.textContent=value
    button.textContent='Восстановить'
    button.onclick=async()=>{
      const keep=((await store.get(null))[key]||[]).filter(x=>x!==value)
      if(keep.length)await store.set({[key]:keep})
      else await store.remove(key)
      await show('cancel')
    }
    line.append(button,text)
    list.append(line)
  }
  $('#pause').textContent=data.paused?'Включить фильтр':'Отключить фильтр'
}
$('#pause').onclick=async()=>{
  if((await store.get(null)).paused)await store.remove('paused')
  else await store.set({paused:true})
  await show('cancel')
}
$('#wipe').onclick=()=>{$('#warn').hidden=!$('#warn').hidden}
$('#yes').onclick=async()=>{
  await store.remove(Object.keys(await store.get(null)))
  $('#warn').hidden=true
  await show('cancel')
}
