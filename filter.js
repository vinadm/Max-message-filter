(() => {
  const exclude='blockquote,.body,.text,[class*="message-body"],aside,nav,footer,[role="dialog"],[class*="reply" i],[class*="quote" i],[class*="forward" i],[class*="message-text"],[contenteditable="true"]'
  const wrapper='div.messageWrapper[role="presentation"]'
  const avatar=':scope > div.authorAvatar > button.header > div.avatarComposition > div.avatar'
  const mark='vpk-max-probe-023'
  const reasons=['годен','тип или роль wrapper','вложенный wrapper','цитата / пересылка / исключение','нет authorAvatar','несколько аватаров','нет button.header','несколько header','нет avatarComposition','несколько композиций','нет avatar','несколько avatar','невидим','центр вне окна','центр перекрыт']
  const validRoute=()=>location.origin==='https://web.max.ru' && /^\/-[1-9]\d*\/?$/.test(location.pathname)
  let path='',armed=false,started=false,timer,selected=null,last='',events={}
  function clear(){
    selected?.classList.remove(mark)
    selected=null
  }
  function stop(reason){
    clearTimeout(timer)
    clear()
    armed=false
    last=reason
  }
  const mute='vpk-muted-031', focus='vpk-focus-031'
  const notHeader=exclude+',.content,.messageBody,.messageText,[class*="attachment" i],[class*="repost" i],[class*="groupHeader" i],[class*="chatHeader" i],[class*="caption" i],[hidden],[aria-hidden="true"],[inert],a'
  const marked=new Set()
  let picking=false,pick='',expiry,frame,matchCount=0,stats=[],prefs={},epoch=0
  const key=()=>validRoute()?'names:'+location.pathname.split('/')[1]:''
  function cancelName(){
    picking=false
    pick=''
    clearTimeout(expiry)
  }
  // Only the visible sender's own header, never quote/forward authors.
  function header(box){
    if(!box?.matches(wrapper)||box.parentElement?.closest('.messageWrapper')||box.closest(exclude)||box.querySelector('.messageWrapper'))return [1]
    const buttons=box.querySelectorAll(':scope > div.message > div.message > div > div.bordersWrapper > div.bubble > div.bubbleContent > div.header > button.header')
    if(buttons.length!==1)return [2]
    const b=buttons[0]
    for(let n=b;n!==box;n=n.parentElement)if(n.matches(notHeader))return [3]
    const candidates=b.querySelectorAll(':scope > span.name > span.name')
    if(candidates.length!==1||b.querySelectorAll(':scope > span.name').length!==1)return [4]
    const n=candidates[0]
    // The verified sender header has exactly one direct span.text inside the inner span.name.
    const leaves=n.querySelectorAll(':scope > span.text')
    if(n.childElementCount!==1||leaves.length!==1||leaves[0].childElementCount||
       n.matches(notHeader)||n.parentElement.matches(notHeader))return [4]
    const leaf=leaves[0]
    if(!leaf.getClientRects().length||!leaf.checkVisibility({visibilityProperty:true,opacityProperty:true})||
       !leaf.getBoundingClientRect().width||!leaf.getBoundingClientRect().height)return [5]
    return [0,leaf,b]
  }

  const observer=new MutationObserver(queue)
  function queue(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint()})}
  function paint(audit=false){
    sync()
    observer.disconnect()
    for(const box of marked)box.classList.remove(mute,focus)
    marked.clear()
    stats=[0,0,0,0,0,0]
    matchCount=0
    const names=prefs.paused?[]:(prefs[key()]||[])
    if(key() && (audit||names.length||pick)){
      for(const box of document.querySelectorAll(wrapper)){
        const [why,node]=header(box)
        stats[why]++
        if(why||(!names.length&&!pick))continue
        const value=node.innerText
        if(!value.trim())continue
        const hit=value===pick
        if(hit)matchCount++
        if(hit||names.includes(value)){
          box.classList.add(hit?focus:mute)
          marked.add(box)
        }
      }
    }
    if(key() && (names.length||pick))observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden','aria-hidden','role','data-author-color','aria-label','inert']})
  }
  function choose(e){
    if(!picking||!e.isTrusted)return
    sync()
    if(!picking||!key())return
    const [why,node,button]=header(e.target.closest(wrapper))
    if(why||!(node.contains(e.target)||e.target===button||e.target===node.parentElement))return
    const value=node.innerText
    if(!value.trim()||value.length>256)return
    pick=value
    picking=false
    paint()
  }
  for(const type of ['pointerover','pointermove'])window.addEventListener(type,choose,{passive:true,capture:true})
  async function refresh(){
    const revision=++epoch
    const data=await chrome.storage.local.get(null)
    if(revision===epoch){prefs=data;paint()}
  }
  chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local')refresh()})
  window.addEventListener('pageshow',refresh)
  window.addEventListener('resize',queue)
  refresh()
  function sync(){
    if(path===location.pathname)return
    path=location.pathname
    cancelName()
    queue()
    stop('')
    started=false
    events={pointerover:0,pointermove:0,alt:0,outside:0,other:0,ignored:0,oldTarget:0}
  }
  function inspect(box){
    if(!box.matches(wrapper))return {reason:1}
    if(box.parentElement?.closest('.messageWrapper'))return {reason:2}
    if(box.closest(exclude))return {reason:3}
    let node=box, code=4
    for(const step of avatar.split(' > ').slice(1)){
      const matches=node.querySelectorAll(':scope > '+step)
      if(!matches.length)return {reason:code}
      if(matches.length!==1)return {reason:code+1}
      node=matches[0]
      if(node.matches(exclude))return {reason:3}
      code+=2
    }
    const button=node.parentElement.parentElement
    const head=button.parentElement
    const r=node.getBoundingClientRect()
    if(!r.width||!r.height||!node.checkVisibility({opacityProperty:true,visibilityProperty:true}))return {reason:12}
    const x=r.x+r.width/2,y=r.y+r.height/2
    if(x<0||x>=innerWidth||y<0||y>=innerHeight)return {reason:13}
    const hit=document.elementFromPoint(x,y)
    if(!hit || !button.contains(hit) || hit.closest('button')!==button || hit.closest(exclude+',a,input,textarea,[role="link"]'))return {reason:14}
    return {reason:0,head,button,node}
  }
  function hover(e){
    if(!armed)return
    sync()
    if(!armed)return
    if(!e.isTrusted){events.ignored++;return}
    events[e.type]++
    if(e.altKey)events.alt++
    const box=e.target.closest?.('.messageWrapper')
    if(!box){events.outside++;return}
    const {reason,head,button,node}=inspect(box)
    if(reason){last=reasons[reason];return}
    if((e.target!==head && e.target.closest('button')!==button)||e.target.closest(exclude+',a,input,textarea')){
      last='цель вне допустимой области аватара'
      events.other++
      return
    }
    if(e.target===head || !node.contains(e.target)) events.oldTarget++
    if(selected!==node){
      clear()
      selected=node
      selected.classList.add(mark)
    }
  }
  for(const type of ['pointerover','pointermove'])window.addEventListener(type,hover,{passive:true,capture:true})
  window.navigation?.addEventListener('currententrychange',sync)
  window.addEventListener('popstate',sync)
  window.addEventListener('pagehide',()=>stop('страница закрыта'))
  chrome.runtime.onMessage.addListener(({action},sender,reply)=>{
    sync()
    const group=validRoute()
    if(['arm','cancel','pick'].includes(action))cancelName()
    if(action==='pick' && group){
      stop('')
      picking=true
      expiry=setTimeout(()=>{cancelName();paint()},60000)
    }
    if(action==='arm' && group){
      path=''
      sync()
      armed=started=true
      timer=setTimeout(()=>stop('прошла минута'),60000)
    }
    if(action==='cancel')stop('отмена')
    paint(true)
    const counts=reasons.map(()=>0)
    let total=0,parent=0,legacy=0,loose=0
    if(group)for(const box of document.querySelectorAll('.messageWrapper')){
      const x=inspect(box)
      counts[x.reason]++
      total+=box.querySelectorAll(avatar).length
      loose+=box.querySelectorAll(':scope > .authorAvatar img.avatarImage').length
      if(box.parentElement?.closest('.message'))parent++
      if(box.parentElement?.closest('[data-message-id]'))legacy++
    }
    if(selected){
      const box=selected.closest('.messageWrapper')
      if(!selected.isConnected||!box||inspect(box).node!==selected){clear();last='элемент сменился'}
    }
    const boxes=counts.reduce((a,b)=>a+b,0)
    const status=!group?'Группа не распознана':selected?
      (getComputedStyle(selected).outlineStyle==='solid' && selected.getClientRects().length?'Рамка на аватаре':'Рамка задана, проверьте CSS или размер'):
      !boxes?'Нет messageWrapper':!counts[0]?'Отсев: '+reasons[counts.indexOf(Math.max(...counts))]:
      !started?'Проверка аватара не запущена':!armed?last:!events.pointerover&&!events.pointermove?'Нет событий мыши':
      last||(events.other?'Указатель вне области аватара':'События только вне wrapper')
    reply({version:"0.3.4",scope:key(),pick,picking,matchCount,stats,group,started,armed,status,last:last||(!selected&&events.outside?'вне wrapper':''),events:{...events},boxes,total,loose,parent,legacy,counts,labels:reasons})
  })
})()
