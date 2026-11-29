// Work-order communication, facility history and usage recorded with a repair result.
(() => {
  const esc = escape;
  const summaryPanel = document.getElementById('operations-app');
  let catalogToken = '', catalogRequest = null, reportVersion = 0;
  const localMonth = () => new Intl.DateTimeFormat('sv-SE', {
    month:'2-digit',year:'numeric',timeZone:'Asia/Shanghai'
  }).format(new Date()).slice(0,7);

  function catalog() {
    if (!catalogRequest || catalogToken !== token) {
      catalogToken = token;
      catalogRequest = api('/workbench/catalog').catch(error => { catalogRequest = null; throw error; });
    }
    return catalogRequest;
  }

  function ticketLink(id) {
    selected = id;
    history.replaceState(null, '', '?ticket=' + encodeURIComponent(id));
    window.openStaffTab('tickets');
    return run(load);
  }

  function showComments(ticket, pane) {
    const section = document.createElement('section');
    section.className = 'ticket-extra';
    const canWrite = !['closed','cancelled'].includes(ticket.state);
    section.innerHTML = '<h3>工单沟通</h3>' + ((ticket.comments || []).map(c =>
      '<article class="work-message"><strong>'+esc(c.actor_name)+'</strong> <small>'+esc(stamp(c.created_at))+
      '</small><p>'+esc(c.text)+'</p></article>').join('') || '<p class="muted">暂无补充消息。</p>') +
      (canWrite ? '<form class="comment-form"><label for="extra-comment">补充情况或询问细节</label><textarea id="extra-comment" maxlength="1000" required></textarea><button>发送留言</button></form>' : '');
    pane.insertBefore(section, pane.querySelector('#actions'));
    const form = section.querySelector('form');
    if (!form) return;
    let sentText = '', requestId = '';
    form.onsubmit = event => {
      event.preventDefault();
      const message = form.querySelector('textarea').value.trim();
      if (!message) return;
      if (message !== sentText) { sentText = message; requestId = newRequestId(); }
      run(async () => {
        const updated = await api('/tickets/'+encodeURIComponent(ticket.id)+'/comments', {text:message,request_id:requestId});
        const index = tickets.findIndex(row => row.id === ticket.id);
        if (index >= 0) tickets[index] = updated;
        section.remove();
        showComments(updated, pane);
        notice.textContent = '留言已发送。';
      });
    };
  }

  function showMaterials(ticket, pane) {
    if (!ticket.asset && !ticket.materials?.length) return;
    const section = document.createElement('section');
    section.className = 'ticket-extra';
    const rows = (ticket.materials || []).map(m =>
      '<li>'+esc(m.name)+' · '+esc(m.quantity)+' '+esc(m.unit)+' <small>'+esc(stamp(m.created_at))+'</small></li>').join('');
    section.innerHTML = (ticket.asset ? '<h3>关联设施</h3><p>'+esc(ticket.asset.name)+' · '+esc(ticket.asset.id)+' · '+esc(ticket.asset.building)+'</p>':'')+
      (rows ? '<h3>耗材使用记录</h3><ul>'+rows+'</ul>':'');
    pane.insertBefore(section,pane.querySelector('#actions'));
  }

  function setupSupplyFields(ticket, pane, data) {
    const group = document.createElement('details');
    group.id = 'supply-fields'; group.className = 'supply-fields'; group.dataset.dirty='false';
    const option = (val, label) => '<option value="'+esc(val)+'">'+esc(label)+'</option>';
    const assets = data.assets.filter(a => a.campus === ticket.campus);
    group.innerHTML = '<summary>登记耗材或关联设施（选填）</summary><div class="form-row"><label>公共设施<select name="asset"><option value="">不关联设施</option>'+
      assets.map(a=>option(a.id,a.name+' · '+a.building+' '+a.location)).join('')+
      '</select></label><label>楼栋<input name="building" maxlength="80" placeholder="例如：教学二楼"></label></div>'+
      '<p class="muted">输入本次实际使用数量。单位按目录，留空即不登记。</p><div class="supplies-grid">'+
      data.materials.map(i => '<label>'+esc(i.name)+'（'+esc(i.unit)+'）<input type="number" min="0" max="9999" step="1" inputmode="numeric" data-item="'+esc(i.item_id)+'" placeholder="0"></label>').join('')+'</div>';
    const select = group.querySelector('[name="asset"]'), building = group.querySelector('[name="building"]');
    if (ticket.asset) {select.value=ticket.asset.id;select.disabled=true;}
    function syncBuilding() {
      const asset = assets.find(a=>a.id===select.value);
      if(asset) building.value=asset.building;
      building.readOnly=!!asset;
    }
    select.onchange=syncBuilding; syncBuilding();
    group.addEventListener('input',()=>group.dataset.dirty='true');
    pane.querySelector('#actions').insertBefore(group,pane.querySelector('#actions .buttons'));
  }
  window.collectRepairDetails = function(pane) {
    const fields=pane.querySelector('#supply-fields');
    if(!fields) return {};
    const supplies=[];
    fields.querySelectorAll('input[data-item]').forEach(input=>{
      if(!input.validity.valid) {fields.open=true;input.focus();throw Error('耗材数量应为 0 到 9999 的整数。');}
      if(Number(input.value)>0) supplies.push({item_id:input.dataset.item,quantity:Number(input.value)});
    });
    return {supplies,building:fields.querySelector('[name="building"]').value.trim(),asset_id:fields.querySelector('[name="asset"]').value||null};
  };

  window.addEventListener('campus:ticket-detail', async ({detail:{ticket,user,pane}}) => {
    if(!user || !pane.querySelector('#actions')) return;
    showComments(ticket,pane); showMaterials(ticket,pane);
    for(const f of ticket.attachments || []) {
      if(!['image/png','image/jpeg'].includes(f.mime)) continue;
      const button=document.createElement('button');
      button.type='button';
      button.textContent='查看图片 · '+f.name;
      pane.querySelector('#attachments').append(button);
      button.onclick=()=>run(async()=>{
        const response=await fetch('/api/attachments/'+encodeURIComponent(f.id),{headers:{Authorization:'Bearer '+token}});
        if(!response.ok) throw Error('暂时无法查看附件。');
        const img=new Image(),url=URL.createObjectURL(await response.blob()),dialog=document.createElement('dialog');
        img.alt=f.name;img.src=url;img.style.cssText='display:block;max-width:min(80vw,800px);max-height:70vh;object-fit:contain';
        const close=document.createElement('button');close.type='button';close.textContent='关闭图片';close.onclick=()=>dialog.close();
        dialog.append(img,close);dialog.addEventListener('close',()=>{URL.revokeObjectURL(url);dialog.remove()},{once:true});
        document.body.append(dialog);dialog.showModal();
      });
    }
    if(user.role==='staff') {
      const related=document.createElement('details');
      related.innerHTML='<summary>同地点处理记录</summary><div class="related-body">正在读取…</div>';
      related.className='supply-fields';
      pane.insertBefore(related,pane.querySelector('#actions'));
      related.ontoggle=async()=>{
        if(!related.open || related.dataset.loaded) return;
        const target=related.querySelector('.related-body');
        try {
          const rows=await api('/tickets/'+encodeURIComponent(ticket.id)+'/related');
          if(!related.isConnected)return;
          related.dataset.loaded='true';
          target.innerHTML=rows.map(r=>'<button data-id="'+esc(r.id)+'" class="follow-ticket"><span>'+esc(r.description)+'</span><small>'+esc(r.result||states[r.state])+' · 退回 '+r.reopens+' 次</small></button>').join('') || '<p class="muted">本部门暂无同校区、同地点的其他工单。</p>';
          target.querySelectorAll('button[data-id]').forEach(b=>b.onclick=()=>ticketLink(b.dataset.id));
        } catch(error) {target.textContent=error.message;}
      };
    }
    if(user.role!=='staff'||user.department!=='维修服务'||ticket.state!=='processing') return;
    try {
      const data=await catalog();
      if(me?.id===user.id && selected===ticket.id && pane.isConnected && pane.querySelector('[data-action="resolve"]') && !pane.querySelector('#supply-fields')) setupSupplyFields(ticket,pane,data);
    } catch(error) { notice.textContent='耗材目录未读取成功：'+error.message; }
  });

  function monthlyActivity(days) {
    if (!days?.length) return '';
    const peak = Math.max(1,...days.flatMap(day=>[day.new,day.closed]));
    const points = key => days.map((day,i)=>(20+560*i/Math.max(1,days.length-1)).toFixed(2)+','+(102-88*day[key]/peak).toFixed(2)).join(' ');
    return '<section class="ops-card trend-card"><h2>每日新增与办结</h2><p class="muted"><i class="new-series"></i>新增　<i class="closed-series"></i>办结 · 纵轴最高 '+peak+' 单</p>'+
      '<svg role="img" aria-label="本月每日新增与办结折线图" viewBox="0 0 600 124"><path d="M20 14V102H580" fill="none" stroke="#ddd"/>'+
      '<polyline points="'+points('new')+'" fill="none" stroke="#9d2235" stroke-width="3"/>'+
      '<polyline points="'+points('closed')+'" fill="none" stroke="#35716b" stroke-width="2" stroke-dasharray="5 3"/>'+
      '<text x="20" y="120" font-size="11">1 日</text><text x="580" y="120" text-anchor="end" font-size="11">'+days.length+' 日</text></svg>'+
      '<details><summary>逐日数据</summary><div class="table-scroll"><table><tr><th>日期</th><th>新增</th><th>办结</th></tr>'+
      days.map(d=>'<tr><td>'+esc(d.date)+'</td><td>'+d.new+'</td><td>'+d.closed+'</td></tr>').join('')+'</table></div></details></section>';
  }

  function decorateSummary(report, catalogData) {
    const stats=[['本月新增',report.created],['本月办结',report.closed],['当前待受理',report.states.submitted||0],['首次受理中位耗时',report.first_response_minutes===null?'暂无样本':report.first_response_minutes+' 分钟']];
    const phases=report.phases.map(p=>'<tr><td>'+esc(p.stage)+'</td><td>'+p.count+'</td><td>'+esc(p.median_minutes??'—')+'</td></tr>').join('');
    const totals=new Map();
    report.materials.forEach(row=>totals.set(row.item_id,{name:row.name,unit:row.unit,quantity:(totals.get(row.item_id)?.quantity||0)+row.quantity}));
    const rows=report.materials.map(m=>'<tr><td>'+esc(m.campus)+'</td><td>'+esc(m.building||'未登记')+'</td><td>'+esc(m.asset_name||'未关联')+'</td><td>'+esc(m.name)+'</td><td>'+esc(m.quantity)+' '+esc(m.unit)+'</td></tr>').join('');
    const pending=report.pending.map(row=>'<button class="follow-ticket" data-ticket="'+esc(row.id)+'"><span>'+esc(row.location)+' <small>'+esc(row.campus)+'</small></span><span>'+esc(states[row.state])+' · '+esc(stamp(row.updated_at))+'</span></button>').join('');
    const quantities=[...totals.values()].map(m=>'<span class="supply-tag">'+esc(m.name)+' <b>'+esc(m.quantity)+' '+esc(m.unit)+'</b></span>').join('');
    const stageRows=['submitted','accepted','processing','resolved','closed','cancelled'].map(key=>{
      const count=report.states[key]||0;
      return '<div class="stage-row"><span>'+esc(states[key])+'</span><meter min="0" max="'+Math.max(1,...Object.values(report.states))+'" value="'+count+'">'+count+'</meter><b>'+count+'</b></div>';
    }).join('');
    const assets=catalogData.assets.map(a=>'<button data-asset="'+esc(a.id)+'" class="follow-ticket"><span>'+esc(a.name)+' · '+esc(a.id)+'</span><small>'+esc(a.campus)+' / '+esc(a.building)+' / '+esc(a.location)+'</small></button>').join('');
    summaryPanel.innerHTML='<section class="ops-shell"><div class="heading"><div><h1>服务分析与耗材</h1><p>'+esc(report.department)+' · 本部门业务记录，月份按北京时间统计</p></div><label>统计月份<input type="month" id="report-month" value="'+esc(report.month)+'"></label></div>'+
      '<div class="ops-metrics">'+stats.map(([k,v])=>'<div><span>'+esc(k)+'</span><strong>'+esc(v)+'</strong></div>').join('')+'</div>'+
      '<p class="muted">首次受理按本月受理的 '+esc(report.first_response_samples)+' 张工单统计。</p>'+
      '<div class="ops-pair"><section><h2>当前工单分布</h2>'+stageRows+'</section><section><h2>待跟进工单</h2><p class="muted">按最近状态更新时间升序，最多显示 12 张。</p>'+ (pending||'<p>当前没有待跟进的工单。</p>')+'</section></div>'+
      '<div class="ops-pair trend-pair">'+monthlyActivity(report.trends)+'<section class="ops-card"><h2>办理环节耗时</h2><p class="muted">按本月完成相应环节的事件计算。</p><table><tr><th>环节</th><th>样本数</th><th>中位分钟</th></tr>'+phases+'</table></section></div>'+
      '<section class="ops-card"><h2>本月耗材</h2>'+(rows?'<div>'+quantities+'</div><div class="table-scroll"><table><thead><tr><th>校区</th><th>楼栋</th><th>设施</th><th>配件</th><th>使用数量</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<p class="muted">本部门本月暂无耗材登记。</p>')+'</section>'+
      (report.department==='维修服务'?'<section class="ops-card"><h2>公共设施台账</h2><p class="muted">课程模拟设施 · 点击查看关联维修记录。</p>'+assets+
      '<details class="supply-fields"><summary>登记设施</summary><form id="new-asset"><div class="form-row"><label>编号<input name="id" required maxlength="40" pattern="[A-Z0-9][A-Z0-9_\\-]{2,39}" placeholder="TZ-GX-102"></label><label>名称<input name="name" minlength="2" maxlength="80" required></label></div><div class="form-row"><label>校区<select name="campus"><option>通州校区</option><option>中关村校区</option><option>苏州校区</option></select></label><label>楼栋<input name="building" required minlength="2" maxlength="80"></label></div><label>具体位置<input name="location" required maxlength="80"></label><p role="alert" class="inline-error"></p><button>保存设施</button></form></details>'+
      '<div id="asset-history" aria-live="polite"></div></section>':'')+'</section>';
    const assetForm=summaryPanel.querySelector('#new-asset');
    if(assetForm) assetForm.onsubmit=async event=>{
      event.preventDefault();
      const button=assetForm.querySelector('button');
      button.disabled=true;
      try {
        await api('/workbench/assets',Object.fromEntries(new FormData(assetForm)));
        catalogRequest=null;
        await refreshReport(report.month);
      } catch(error) {assetForm.querySelector('[role="alert"]').textContent=error.message;}
      finally {button.disabled=false;}
    };
    document.getElementById('report-month').onchange=e=>refreshReport(e.target.value);
    summaryPanel.querySelectorAll('[data-ticket]').forEach(button=>button.onclick=()=>ticketLink(button.dataset.ticket));
    summaryPanel.querySelectorAll('[data-asset]').forEach(button=>button.onclick=()=>loadHistory(button.dataset.asset));
  }
  let historyVersion=0;
  async function loadHistory(id) {
    const area=document.getElementById('asset-history');
    if(!area) return;
    const version=++historyVersion, account=me?.id;
    area.textContent='正在读取设施记录…';
    try {
      const data=await api('/workbench/assets/'+encodeURIComponent(id)+'/history');
      if(version!==historyVersion||account!==me?.id||!area.isConnected) return;
      area.innerHTML='<h3>'+esc(data.asset.name)+' · 维修历史</h3>'+ (data.tickets.map(t=>'<button class="follow-ticket" data-tid="'+esc(t.id)+'"><span>'+esc(t.description)+'</span><small>'+esc(t.result||states[t.state])+'</small></button>').join('')||'<p class="muted">尚未关联维修工单。</p>');
      area.querySelectorAll('[data-tid]').forEach(button=>button.onclick=()=>ticketLink(button.dataset.tid));
    } catch(error) { if (area.isConnected && version===historyVersion) area.textContent=error.message; }
  }
  async function refreshReport(month) {
    const version=++reportVersion, account=me?.id;
    summaryPanel.textContent='正在读取服务分析…';
    try {
      const [report,items]=await Promise.all([api('/workbench/summary?month='+encodeURIComponent(month||localMonth())),catalog()]);
      if(version===reportVersion && account===me?.id && !summaryPanel.hidden) decorateSummary(report,items);
    } catch(error) { if(version===reportVersion && account===me?.id) summaryPanel.textContent=error.message; }
  }
  window.addEventListener('campus:staff-tab',event=>{
    if(event.detail==='operations') refreshReport(document.getElementById('report-month')?.value);
    else reportVersion++;
  });
})();
