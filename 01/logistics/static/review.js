// Staff knowledge desk. Authentication and ticket visibility are verified by both services.
(() => {
  const api = window.CAMPUS_QA_API || location.protocol + '//' + location.hostname + ':8000/api/knowledge';
  const panel = document.getElementById('review-app');
  const count = document.getElementById('review-count');
  const campuses = ['通州校区', '中关村校区', '苏州校区'];
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  const date = value => value ? new Date(value).toLocaleString('zh-CN', {hour12:false}) : '';
  let records = {pending:[], reviewed:[], entries:[]};
  let session = '', reading = 0, editing = null;

  async function call(path, body) {
    const token = sessionStorage.getItem('logistics-token');
    const resp = await fetch(api + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type':'application/json', Authorization:'Bearer ' + token },
      ...(body ? {body: JSON.stringify(body)} : {}),
      signal: AbortSignal.timeout(30000)
    });
    const result = await resp.json().catch(() => null);
    if (!resp.ok) throw Error(result?.detail?.message || '读取失败，请刷新后重试。');
    if (sessionStorage.getItem('logistics-token') !== token) throw Error('登录状态已变更。');
    return result;
  }

  function sourceLinks(items) {
    return items.map(source => {
      let url = null;
      try { const u = new URL(source.url); if (u.protocol === 'https:') url = u.href; } catch {}
      const title = escape(source.title);
      return '<li>' + (url ? '<a href="' + escape(url) + '" target="_blank" rel="noopener noreferrer">' + title + '</a>' : title)
        + '<small>' + escape(source.date || source.published_at || '') + '</small></li>';
    }).join('');
  }

  function scopeOptions(selected) {
    return campuses.map(name => '<label class="kr-scope"><input type="checkbox" value="' + name + '"' +
      (selected.includes(name) ? ' checked' : '') + '> ' + name + '</label>').join('');
  }

  function history(versions) {
    if (!versions?.length) return '';
    return '<details class="kr-comparison"><summary>版本记录（' + versions.length + '）</summary>' +
      versions.map(v => '<article><strong>V' + v.version + ' · ' + escape(v.scope) + '</strong><small>' +
        escape(date(v.approved_at)) + ' · ' + escape(v.reviewer) +
        (v.retired_at ? ' · 已停用' : ' · 当前使用') + '</small><h4>' + escape(v.question) + '</h4><p>' +
        escape(v.answer) + '</p></article>').join('') + '</details>';
  }

  function editor(candidate, entry=null) {
    const question = entry?.question ?? candidate.question;
    const answer = entry?.answer ?? candidate.answer;
    return '<form class="kr-editor" data-id="' + escape(candidate.id) + '" data-qa="' + escape(entry?.qa_id || '') + '">' +
      '<label>可检索的问题<input name="question" class="rv-q" minlength="4" maxlength="300" required value="' + escape(question) + '"></label>' +
      '<label>拟发布答案<textarea name="answer" class="rv-a" minlength="10" maxlength="3000" required>' + escape(answer) + '</textarea></label>' +
      '<div class="rv-row"><fieldset><legend>适用校区</legend>' + scopeOptions(entry?.campuses || [candidate.campus]) +
      '</fieldset><div class="rv-src"><span>' + (candidate.source_kind === 'ticket' ? '经验来源' : '官网来源') +
      '</span><ul class="rv-sources">' + sourceLinks(candidate.sources) + '</ul></div></div>' +
      '<details class="kr-comparison"><summary>对照修改内容</summary><div class="kr-columns"><article><strong>' +
      (entry ? '当前版本' : '原始候选') + '</strong><h4>' + escape(question) + '</h4><p>' + escape(answer) +
      '</p></article><article><strong>拟发布内容</strong><h4 data-diff-q></h4><p data-diff-a></p></article></div></details>' +
      '<p class="inline-error rv-err" role="alert"></p><div class="buttons"><button type="submit" class="primary rv-approve">' +
      (entry ? '发布新版本' : '审核通过，加入知识库') + '</button>' + (entry ? '<button type="button" data-cancel-edit>取消编辑</button>'
          : '<button type="button" class="rv-reject">驳回</button>') + '</div></form>';
  }

  async function showCoverage(section) {
    if (!section.open || section.dataset.loaded) return;
    const target = section.querySelector('.kr-coverage-content');
    section.dataset.loaded = 'loading';
    target.textContent = '正在读取知识范围…';
    try {
      const {items} = await call('/coverage');
      const documents = new Map();
      for (const item of items) {
        for (const source of item.sources) {
          if (source.url && !documents.has(source.url)) documents.set(source.url, source.title);
        }
      }
      target.innerHTML = '<div class="kr-metrics">' + campuses.map(name => {
        const inScope = items.filter(item => item.campuses.includes(name));
        return '<button type="button" data-campus="' + name + '"><strong>' + name + '</strong><small>试用 ' +
          inScope.filter(x => x.kind === '初始试用').length + ' · 入库 ' +
          inScope.filter(x => x.kind === '审核入库').length + '</small></button>';
      }).join('') + '</div><label>来源文件<select class="kr-source"><option value="">全部文件</option>' +
        [...documents].map(([url, title]) => '<option value="' + escape(url) + '">' + escape(title) + '</option>').join('') +
        '</select></label><p class="kr-filters"></p><ul class="kr-matches"></ul>';
      let chosenCampus = '';
      const select = target.querySelector('.kr-source');
      function update() {
        const matched = items.filter(item => (!chosenCampus || item.campuses.includes(chosenCampus)) &&
          (!select.value || item.sources.some(x => x.url === select.value)));
        target.querySelector('.kr-filters').textContent = (chosenCampus || '全部校区') + ' · ' + matched.length + ' 条关联知识';
        target.querySelector('.kr-matches').innerHTML = matched.map(x => '<li><strong>' + escape(x.question) + '</strong><small>' +
          escape(x.kind + ' · ' + x.category + ' · ' + x.campuses.join('、')) + '</small></li>').join('');
        target.querySelectorAll('[data-campus]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.campus === chosenCampus)));
      }
      target.querySelectorAll('[data-campus]').forEach(b => b.onclick = () => {chosenCampus = chosenCampus === b.dataset.campus ? '' : b.dataset.campus; update();});
      select.onchange = update;
      update();
      section.dataset.loaded = 'ready';
    } catch (e) { target.textContent = e.message; delete section.dataset.loaded; }
  }

  function render(message='') {
    const pending = records.pending.map(c =>
      '<article class="rv-card" data-id="' + escape(c.id) + '"><div class="rv-meta"><strong>' +
      (c.source_kind === 'ticket' ? '后勤处理经验' : '官网联网回答') + '</strong><span>' + escape(c.campus) + '</span><span>' +
      (c.source_kind === 'ticket' ? escape(c.department) : '被问 ' + c.asked + ' 次') + '</span><span>' +
      escape(date(c.updated_at)) + '</span></div>' + editor(c) + history(c.versions) + '</article>').join('');
    const entries = records.entries.map(e => {
      const candidate = {id:e.candidate_id, sources:e.sources, source_kind:e.source_kind};
      return '<article class="rv-card done"><div class="rv-meta"><strong>' + (e.source_kind === 'ticket' ? '后勤处理经验' : '官网资料') +
        '</strong><span>' + escape(e.scope) + '</span><span>V' + (e.versions?.[0]?.version || 1) + ' · ' + escape(e.reviewer) +
        '</span></div>' + (editing === e.qa_id ? editor(candidate,e) :
          '<h3>' + escape(e.question) + '</h3><p>' + escape(e.answer) + '</p><ul class="rv-sources">' + sourceLinks(e.sources) +
          '</ul><div class="buttons"><button data-edit="' + escape(e.qa_id) + '">修订版本</button><button class="rv-withdraw" data-qa="' +
          escape(e.qa_id) + '">撤回入库</button></div>') + history(e.versions) + '</article>';
    }).join('');
    count.textContent = records.pending.length || '';
    panel.innerHTML = '<section class="review"><div class="rv-head"><div><h1>知识审核</h1><p>复核官网资料和本部门提交的通用排查经验，选择适用校区后发布。</p></div>' +
      '<button id="rv-refresh">刷新</button></div>' + (message ? '<p class="rv-flash" role="status">' + escape(message) + '</p>' : '') +
      '<details class="kr-coverage"><summary>知识覆盖与来源关联</summary><div class="kr-coverage-content"></div></details>' +
      '<h2>待审核 <span class="muted">' + records.pending.length + ' 条</span></h2>' + (pending || '<p class="rv-empty">暂无待审核资料。</p>') +
      '<h2>已入库知识 <span class="muted">' + records.entries.length + ' 条</span></h2>' +
      (entries || '<p class="rv-empty">还没有已入库的知识。</p>') + '<p class="inline-error kr-global-error" role="alert"></p></section>';
    const coverage = panel.querySelector('.kr-coverage');
    coverage.ontoggle = () => showCoverage(coverage);
    panel.querySelector('#rv-refresh').onclick = () => refresh();
    panel.querySelectorAll('.kr-editor').forEach(form => {
      const q = form.elements.question, a = form.elements.answer;
      const compare = () => {
        form.querySelector('[data-diff-q]').textContent = q.value;
        form.querySelector('[data-diff-a]').textContent = a.value;
      };
      q.oninput = a.oninput = compare;
      compare();
      const id = encodeURIComponent(form.dataset.id), qa = form.dataset.qa;
      form.onsubmit = event => {
        event.preventDefault();
        operate(form, async () => {
          const selected = [...form.querySelectorAll('input[type=checkbox]:checked')].map(x => x.value);
          if (!selected.length) throw Error('请选择适用校区。');
          records = await call('/review/' + id + '/approve', {question:q.value.trim(), answer:a.value.trim(),
            scope:selected, ...(qa ? {current_qa_id:qa} : {})});
          editing = null; render(qa ? '已发布新版本，后续咨询使用新版依据。' : '审核已通过，可在适用校区检索这条知识。');
        });
      };
      const reject = form.querySelector('.rv-reject');
      if (reject) reject.onclick = () => operate(form, async () => {records = await call('/review/' + id + '/reject', {}); render('已驳回候选。');});
      const cancel = form.querySelector('[data-cancel-edit]');
      if (cancel) cancel.onclick = () => {editing = null; render();};
    });
    panel.querySelectorAll('[data-edit]').forEach(button => button.onclick = () => {editing = button.dataset.edit; render();});
    panel.querySelectorAll('.rv-withdraw').forEach(button => button.onclick = () => operate(panel, async () => {
      records = await call('/entries/' + encodeURIComponent(button.dataset.qa) + '/withdraw', {});
      render('已撤回当前版本，原资料已回到待审核。');
    }));
  }

  async function operate(container, fn) {
    if (container.dataset.saving) return;
    container.dataset.saving = '1';
    const buttons = [...container.querySelectorAll('button')], error = container.querySelector('.rv-err, .kr-global-error');
    buttons.forEach(b => b.disabled = true);
    try { if (error) error.textContent = ''; await fn(); }
    catch (e) { if (error) error.textContent = e.message; }
    finally { buttons.forEach(b => b.disabled = false); delete container.dataset.saving; }
  }
  async function refresh() {
    syncSession();
    const sequence = ++reading;
    try { const data = await call('/review'); if (sequence === reading) {records = data; render();} }
    catch (e) { if (sequence === reading) panel.innerHTML = '<section class="review"><p class="inline-error">' + escape(e.message) + '</p><button>重试</button></section>';
      panel.querySelector('section>button')?.addEventListener('click', () => refresh(), {once:true}); }
  }

  // Keep the staff-authenticated source ticket on the business server. Authors compose a separate generic text here.
  let dialog = null;
  function compose(ticket) {
    syncSession();
    if (dialog) return;
    dialog = document.createElement('dialog'); dialog.className = 'rv-card kr-dialog';
    dialog.innerHTML = '<form><h2>整理为常见问题</h2><p>将通用现象和排查方法写入草稿，去掉姓名、房间和联系方式。审核后学生可在相应校区检索。</p>' +
      '<label>常见问题<input name="question" required minlength="4" maxlength="300" placeholder="例如：教室投影仪提示无信号怎么办？"></label>' +
      '<label>排查经验<textarea name="answer" required minlength="10" maxlength="3000" placeholder="填写可通用的检查步骤，以及需要联系维修人员的情形。"></textarea></label>' +
      '<p class="rv-err inline-error" role="alert"></p><div class="buttons"><button type="button" class="kr-close">取消</button><button class="primary">送交知识审核</button></div></form>';
    const root = dialog, form = root.querySelector('form');
    document.body.appendChild(root);
    root.addEventListener('close', () => {root.remove(); dialog = null;}, {once:true});
    root.querySelector('.kr-close').onclick = () => root.close();
    form.onsubmit = e => {e.preventDefault(); operate(form, async () => {
      const result = await call('/tickets/' + encodeURIComponent(ticket.id) + '/draft',
        {question:form.elements.question.value.trim(), answer:form.elements.answer.value.trim()});
      root.close();
      window.openStaffTab('review');
      records = result;
      ++reading; render(result.created ? '工单经验草稿已提交，请复核后入库。' : '这张工单已有知识记录。');
    });};
    root.showModal();
  }
  window.addEventListener('campus:ticket-detail', event => {
    const {ticket, user, pane} = event.detail;
    if (user?.role !== 'staff' || ticket.state !== 'closed' || ticket.category !== '设施报修' || pane.querySelector('.kr-from-ticket')) return;
    const button = document.createElement('button');
    button.className = 'kr-from-ticket'; button.textContent = '整理为常见问题';
    button.onclick = () => compose(ticket);
    pane.appendChild(button);
  });
  window.addEventListener('campus:staff-tab', event => { if (event.detail === 'review') void refresh(); });
  function syncSession() {
    const token = sessionStorage.getItem('logistics-token');
    if (token !== session) {
      dialog?.close(); editing = null; count.textContent = ''; ++reading; records = {pending:[],reviewed:[],entries:[]};
      panel.replaceChildren(); session = token;
    }
    return token;
  }
  async function updateCount() {
    const token = syncSession();
    if (!token || typeof me === 'undefined' || me?.role !== 'staff' || !panel.hidden || document.hidden) return;
    try { const data = await call('/review'); count.textContent = data.pending.length || ''; } catch { /* visible tab has an explicit retry */ }
  }
  setInterval(updateCount, 5000); void updateCount();
})();
