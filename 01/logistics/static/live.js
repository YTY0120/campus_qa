// Staff workbench live refresh: picks up new tickets and student confirmations without a reload.
// Uses app.js globals (token, me, tickets, busy, load, notice). Never re-renders while staff is typing.
(function () {
  const sig = list => list.map(t => t.id + ':' + t.version + ':' + (t.rating ? t.rating.score : '') + ':' + (t.comments?.length || 0) + ':' + (t.attachments?.length || 0)).join(',');
  async function poll() {
    if (document.hidden || !token || !me || busy || document.querySelector('#app')?.hidden) return;
    const note = document.querySelector('#note'), assignee = document.querySelector('#assignee');
    const typing = (note && (note.value.trim() || document.activeElement === note)) ||
                   (assignee && (assignee.value.trim() || document.activeElement === assignee)) ||
                   document.querySelector('#create-form') ||
                   document.querySelector('#extra-comment')?.value.trim() ||
                   document.querySelector('#supply-fields')?.dataset.dirty === 'true';
    try {
      const r = await fetch('/api/tickets', { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(8000) });
      if (!r.ok) return;
      const next = await r.json();
      if (!Array.isArray(next) || sig(next) === sig(tickets)) return;
      const fresh = next.filter(t => !tickets.some(o => o.id === t.id));
      const changed = next.filter(t => tickets.some(o => o.id === t.id && o.version !== t.version));
      const rated = next.find(t => t.rating && tickets.some(o => o.id === t.id && !o.rating));
      if (typing) { notice.textContent = '有新的工单动态，完成当前填写后点击工单即可查看。'; return; }
      await load();
      if (fresh.length) notice.textContent = '收到新工单：' + fresh[0].location;
      else if (rated) notice.textContent = '学生已评价：' + rated.location + ' ' + '★'.repeat(rated.rating.score);
      else if (changed.length) notice.textContent = '学生端已更新工单：' + changed[0].location + '（' + changed[0].state_label + '）';
    } catch { /* next tick retries */ }
  }
  setInterval(poll, 3000);
})();
