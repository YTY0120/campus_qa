// Department-scoped editors. The student-facing page reads the same service records.
(() => {
  const panel = document.getElementById('services-app')
  if (!panel) return
  const campusNames = ['通州校区', '中关村校区', '苏州校区']
  const types = ['供水', '供电', '网络', '设施', '校园卡']
  const apiRoot = (window.CAMPUS_QA_BASE || location.protocol + '//' + location.hostname + ':8000') + '/api/services/staff'
  const today = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
  let date = today(), mode = 'incidents', editing = null, heading = '', pending = false, generation = 0
  let records = {incidents:[],duties:[]}
  const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
  const options = (xs,value) => xs.map(x=>'<option'+(x===value?' selected':'')+'>'+esc(x)+'</option>').join('')
  const field = (label,key,value,extra='') => '<label>'+label+'<input required name="'+key+'" value="'+esc(value)+'" '+extra+'></label>'
  function errorText(data) {
    const d = data?.detail
    if (typeof d === 'string') return d
    if (d?.message) return d.message
    if (Array.isArray(d) && d.length) return '请检查输入格式、字段长度及起止时间。'
    return '操作失败，请重新读取。'
  }
  async function call(path,body) {
    const token=sessionStorage.getItem('logistics-token')
    if(!token) throw Error('请重新登录。')
    const response=await fetch(apiRoot+path,{
      method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)
    })
    const data=await response.json().catch(()=>null)
    if(!response.ok) throw Error(errorText(data))
    return data
  }
  function form() {
    if (!editing) return ''
    const row=editing
    const common='<label>校区<select name="campus">'+options(campusNames,row.campus || campusNames[0])+'</select></label>'
    const fields=mode==='incidents' ? common+
      '<label>故障类别<select name="kind">'+options(types,row.kind || types[0])+'</select></label>'+
      field('影响楼栋或区域','area',row.area,'minlength="2" maxlength="80" placeholder="例如：学宿1号楼"')+
      field('通报标题','title',row.title,'minlength="3" maxlength="100"')+
      '<label class="svc-wide">处理进展<textarea required name="detail" minlength="5" maxlength="800">'+esc(row.detail)+'</textarea></label>'
      : common+field('值班日期','day',row.day||date,'type="date"')+
      field('值班岗位','role',row.role,'minlength="2" maxlength="60"')+
      field('公开服务地点','location',row.location,'minlength="2" maxlength="90"')+
      field('开始时间','start',row.start||'09:00','type="time"')+
      field('结束时间','end',row.end||'17:00','type="time"')+
      field('公开联络渠道','channel',row.channel,'minlength="2" maxlength="100"')+
      field('受理事项','tasks',row.tasks,'minlength="2" maxlength="180"')
    return '<form class="svc-form" id="svc-form"><h3 class="svc-wide">'+(row.id?'编辑':'新增')+(mode==='incidents'?'故障通报':'值班安排')+'</h3>'+fields+
      '<div class="svc-wide buttons"><button class="primary" type="submit">'+(row.id?'保存修改':'发布')+'</button><button type="button" data-cancel>取消编辑</button></div></form>'
  }
  function draw(message='') {
    const list=records[mode]
    panel.innerHTML='<section class="svc-section"><div class="svc-title"><div><h1>校园运行</h1><p>'+esc(heading)+' · 学生可查看已发布的演示通报与值班安排</p></div>'+
      '<button data-refresh>刷新</button></div><div class="svc-tools">'+
      '<button data-mode="incidents" aria-pressed="'+(mode==='incidents')+'">故障通报</button>'+
      '<button data-mode="duties" aria-pressed="'+(mode==='duties')+'">服务值班</button>'+
      (mode==='duties'?field('查询日期','filter',date,'type="date"'):'')+
      '<button class="primary" data-new>新增'+(mode==='incidents'?'通报':'排班')+'</button></div>'+
      '<p class="svc-feedback" role="status">'+esc(message)+'</p>'+form()+
      (list.length?list.map(r=>'<article class="svc-card"><div class="svc-info">'+esc(r.campus)+' · '+esc(mode==='incidents'?r.kind+' · '+(r.status==='active'?'处理中':'已恢复'):r.day+' · '+r.start+'–'+r.end)+'</div>'+
        '<h3>'+esc(r.title||r.role)+'</h3><p>'+esc(r.area||r.location)+' · '+esc(r.detail||r.tasks)+'</p>'+
        (r.channel?'<p>联络渠道　'+esc(r.channel)+'</p>':'')+
        (r.status==='resolved'?'':'<div class="buttons"><button data-edit="'+esc(r.id)+'">编辑</button><button data-close="'+esc(r.id)+'">'+(mode==='incidents'?'标记已恢复':'撤下排班')+'</button></div>')+
        '</article>').join(''):'<p>暂无本部门记录。</p>')+'</section>'
  }
  function feedback(text) {
    const p=panel.querySelector('.svc-feedback')
    if(p) p.textContent=text
  }
  async function load(message='') {
    const request=++generation, token=sessionStorage.getItem('logistics-token')
    try {
      const data=await call('/records?day='+encodeURIComponent(date))
      if(request!==generation||token!==sessionStorage.getItem('logistics-token'))return
      heading=data.department;records=data;draw(message)
    } catch(e) {
      if(request!==generation)return
      records={incidents:[],duties:[]};heading='';editing=null;draw(e.message)
    }
  }
  async function mutate(path,body,nextDate) {
    if(pending)return
    pending=true
    panel.querySelectorAll('button').forEach(b=>b.disabled=true)
    try {
      await call(path,body)
      if(nextDate) date=nextDate
      editing=null;await load('已更新，学生端可刷新查看。')
    } catch(e) {feedback(e.message)}
    finally{pending=false;panel.querySelectorAll('button').forEach(b=>b.disabled=false)}
  }
  panel.addEventListener('click',e=>{
    const btn=e.target.closest('button')
    if(!btn || pending || btn.type==='submit'&&btn.closest('form'))return
    if(btn.dataset.mode){mode=btn.dataset.mode;editing=null;draw()}
    else if(btn.hasAttribute('data-refresh')){editing=null;void load()}
    else if(btn.hasAttribute('data-new')){editing={};draw();panel.querySelector('form')?.scrollIntoView({block:'nearest'})}
    else if(btn.hasAttribute('data-cancel')){editing=null;draw()}
    else if(btn.dataset.edit){editing=records[mode].find(r=>r.id===btn.dataset.edit);draw();panel.querySelector('form')?.scrollIntoView({block:'nearest'})}
    else if(btn.dataset.close){
      const row=records[mode].find(r=>r.id===btn.dataset.close)
      if(!row||!window.confirm(mode==='incidents'?'确认这条故障已恢复？':'确认撤下这条值班安排？'))return
      void mutate('/'+mode+'/'+encodeURIComponent(row.id)+'/'+(mode==='incidents'?'resolve':'remove'),{version:row.version})
    }
  })
  panel.addEventListener('submit',e=>{
    e.preventDefault()
    if(pending||!editing)return
    const data=Object.fromEntries(new FormData(e.target).entries())
    if(mode==='duties' && data.end<=data.start){feedback('结束时间须晚于开始时间。');return}
    const endpoint='/'+mode+(editing.id?'/'+encodeURIComponent(editing.id)+'/edit':'')
    if(editing.id)data.version=editing.version
    void mutate(endpoint,data,mode==='duties'? data.day:null)
  })
  panel.addEventListener('change',e=>{
    if(e.target.name==='filter' && e.target.value){date=e.target.value;editing=null;void load()}
  })
  window.addEventListener('campus:staff-tab',e=>{
    if(e.detail==='services'){editing=null;records={incidents:[],duties:[]};heading='';draw('正在读取…');void load()}
    else generation++
  })
})()
