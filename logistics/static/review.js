// Knowledge review tab for staff: approve web-sourced answers into the Q&A knowledge base.
// Talks to the Q&A backend (port 8000) with the same staff token.
(function () {
  const API = location.protocol + '//' + location.hostname + ':8000/api/knowledge';
  const tabs = document.querySelector('#tabs'), app = document.querySelector('#app'), panel = document.querySelector('#review-app');
  const countEl = document.querySelector('#review-count');
  let data = { pending: [], reviewed: [], entries: [] }, lastToken = null, role = null, working = false;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safe = u => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : '' } catch { return '' } };

  async function call(path, body) {
    const t = sessionStorage.getItem('logistics-token');
    const r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(30000) });
    const d = await r.json().catch(() => null);
    if (!r.ok) throw Error(d?.detail?.message || (r.status >= 500 ? '无法连接问答后端（8000），请确认服务已启动。' : '请求失败，请重试。'));
    return d;
  }
  function show(tab) {
    const review = tab === 'review';
    app.hidden = review; panel.hidden = !review;
    tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    if (review) void refresh();
  }
  tabs.querySelectorAll('button').forEach(b => b.onclick = () => show(b.dataset.tab));

  async function refresh(message) {
    try { data = await call('/review'); render(message); }
    catch (e) { panel.innerHTML = `<section class="review"><p class="inline-error">${esc(e.message)}</p></section>`; }
  }
  function sources(list) {
    return list.length ? `<ul class="rv-sources">${list.map(s => `<li>${safe(s.url) ? `<a href="${esc(safe(s.url))}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a>` : esc(s.title)}${s.date || s.published_at ? `<small>${esc(s.date || s.published_at)}</small>` : ''}</li>`).join('')}</ul>` : '<p class="muted">无来源</p>';
  }
  function render(message) {
    countEl.textContent = data.pending.length ? data.pending.length : '';
    panel.innerHTML = `<section class="review">
      <div class="rv-head"><div><h1>知识审核</h1><p>学生提问时本地知识库没有答案、由人大官网联网检索生成的回答会进入这里。审核通过后写入知识库，之后同类问题会直接作为正式依据回答。</p></div><button id="rv-refresh">刷新</button></div>
      ${message ? `<p class="rv-flash" role="status">${esc(message)}</p>` : ''}
      <h2>待审核 <span class="muted">${data.pending.length} 条</span></h2>
      ${data.pending.length ? data.pending.map(c => `<article class="rv-card" data-id="${esc(c.id)}">
        <div class="rv-meta"><span>学生提问于 ${esc(c.campus)}</span><span>被问 ${c.asked} 次</span><span>${esc(new Date(c.updated_at).toLocaleString('zh-CN'))}</span></div>
        <label>问题（可修改为更通用的问法）<input class="rv-q" maxlength="300" value="${esc(c.question)}"></label>
        <label>答案（可修改、删减不确定的内容）<textarea class="rv-a" maxlength="3000">${esc(c.answer)}</textarea></label>
        <div class="rv-row"><label>适用校区<select class="rv-scope"><option>全部校区</option><option>通州校区</option><option>中关村校区</option><option>苏州校区</option></select></label>
          <div class="rv-src"><span>官网来源</span>${sources(c.sources)}</div></div>
        <p class="inline-error rv-err" role="alert"></p>
        <div class="buttons"><button class="primary rv-approve">审核通过，加入知识库</button><button class="rv-reject">驳回</button></div>
      </article>`).join('') : '<p class="muted rv-empty">暂无待审核内容。可在学生端提问一个知识库没有的问题（例如“介绍一下人大图灵班”）来产生候选。</p>'}
      <h2>已入库知识 <span class="muted">${data.entries.length} 条</span></h2>
      ${data.entries.length ? data.entries.map(e => `<article class="rv-card done"><div class="rv-meta"><span>${esc(e.scope)}</span><span>审核人 ${esc(e.reviewer || '')}</span><span>${esc(new Date(e.created_at).toLocaleString('zh-CN'))}</span><span class="rv-id">${esc(e.qa_id)}</span></div><h3>${esc(e.question)}</h3><p>${esc(e.answer)}</p>${sources(e.sources)}<div class="buttons"><button class="rv-withdraw" data-qa="${esc(e.qa_id)}">撤回入库</button></div></article>`).join('') : '<p class="muted rv-empty">还没有入库的知识。</p>'}
    </section>`;
    panel.querySelector('#rv-refresh').onclick = () => refresh();
    panel.querySelectorAll('.rv-card[data-id]').forEach(card => {
      const id = card.dataset.id, err = card.querySelector('.rv-err');
      card.querySelector('.rv-approve').onclick = () => act(err, async () => {
        const question = card.querySelector('.rv-q').value.trim(), answer = card.querySelector('.rv-a').value.trim();
        if (question.length < 4) throw Error('问题至少4个字。');
        if (answer.length < 10) throw Error('答案至少10个字。');
        const d = await call('/review/' + encodeURIComponent(id) + '/approve', { question, answer, scope: card.querySelector('.rv-scope').value });
        data = d; render('已加入知识库（' + d.qa_id + '），学生再次提问时将直接命中。');
      });
      card.querySelector('.rv-reject').onclick = () => act(err, async () => { data = await call('/review/' + encodeURIComponent(id) + '/reject', {}); render('已驳回。'); });
    });
    panel.querySelectorAll('.rv-withdraw').forEach(b => b.onclick = () => act(null, async () => { data = await call('/entries/' + encodeURIComponent(b.dataset.qa) + '/withdraw', {}); render('已撤回，该条重新回到待审核。'); }));
  }
  async function act(err, fn) {
    if (working) return; working = true;
    panel.querySelectorAll('button').forEach(b => b.disabled = true);
    try { await fn(); } catch (e) { if (err) err.textContent = e.message; else notice.textContent = e.message; }
    finally { working = false; panel.querySelectorAll('button').forEach(b => b.disabled = false); }
  }
  // Show the tabs only for a signed-in staff account; follow login/logout done by app.js.
  async function watch() {
    const t = sessionStorage.getItem('logistics-token');
    if (t === lastToken) return;
    lastToken = t; role = null;
    if (t) { try { const r = await fetch('/api/me', { headers: { Authorization: 'Bearer ' + t } }); if (r.ok) role = (await r.json()).role; } catch { /* retry on next change */ } }
    tabs.hidden = role !== 'staff';
    if (role !== 'staff') { panel.hidden = true; app.hidden = false; }
    else { try { data = await call('/review'); countEl.textContent = data.pending.length || ''; } catch { /* backend may be down */ } }
  }
  setInterval(watch, 1500); void watch();
  setInterval(async () => { if (role === 'staff' && panel.hidden && !document.hidden) { try { data = await call('/review'); countEl.textContent = data.pending.length || ''; } catch { } } }, 10000);
})();
