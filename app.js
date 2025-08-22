/* Green Timer — core logic */
(() => {
  const display = document.getElementById('display');
  const startPauseBtn = document.getElementById('startPauseBtn');
  const saveBtn = document.getElementById('saveBtn');
  const resetBtn = document.getElementById('resetBtn');
  const rows = document.getElementById('rows');
  const bestEl = document.getElementById('best');
  const avgEl = document.getElementById('avg');
  const countEl = document.getElementById('count');
  const clearBtn = document.getElementById('clearBtn');
  const exportBtn = document.getElementById('exportBtn');

  const LS_KEY = 'greenTimer.sessions.v1';

  let ticking = false;
  let startAt = 0;
  let elapsed = 0;
  let rafId = null;

  const pad2 = (n) => n.toString().padStart(2, '0');
  const fmt = (ms) => {
    const total = Math.floor(ms / 10); // centiseconds
    const cs = total % 100;
    const s = Math.floor(total / 100) % 60;
    const m = Math.floor(total / 6000);
    return `${pad2(m)}:${pad2(s)}.${pad2(cs)}`;
  };

  const now = () => performance.now();

  const renderTime = () => { display.textContent = fmt(elapsed); };

  const step = () => {
    elapsed = now() - startAt;
    renderTime();
    rafId = requestAnimationFrame(step);
  };

  function start() {
    if (ticking) return;
    ticking = true;
    startAt = now() - elapsed;
    startPauseBtn.querySelector('.label').textContent = 'หยุดชั่วคราว';
    startPauseBtn.setAttribute('aria-pressed', 'true');
    saveBtn.disabled = false;
    resetBtn.disabled = false;
    rafId = requestAnimationFrame(step);
  }

  function pause() {
    if (!ticking) return;
    ticking = false;
    cancelAnimationFrame(rafId);
    startPauseBtn.querySelector('.label').textContent = 'เริ่ม';
    startPauseBtn.setAttribute('aria-pressed', 'false');
  }

  function reset() {
    pause();
    elapsed = 0;
    renderTime();
    saveBtn.disabled = true;
    resetBtn.disabled = true;
  }

  function loadSessions() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.warn('Failed to parse sessions', e);
      return [];
    }
  }

  function saveSessions(list) {
    localStorage.setItem(LS_KEY, JSON.stringify(list));
  }

  function calcSummary(list) {
    if (list.length === 0) {
      bestEl.textContent = '—';
      avgEl.textContent = '—';
      countEl.textContent = '0';
      return;
    }
    const times = list.map(x => x.ms);
    const best = Math.min(...times);
    const avg = Math.round(times.reduce((a,b)=>a+b,0) / times.length);
    bestEl.textContent = fmt(best);
    avgEl.textContent = fmt(avg);
    countEl.textContent = String(list.length);
  }

  function renderTable(list) {
    rows.innerHTML = '';
    list.forEach((it, idx) => {
      const tr = document.createElement('tr');
      const n = document.createElement('td');
      n.textContent = String(list.length - idx);
      const t = document.createElement('td');
      t.innerHTML = `<span class="badge">${fmt(it.ms)}</span>`;
      const d = document.createElement('td');
      const dt = new Date(it.at);
      d.textContent = dt.toLocaleString(undefined, {
        year:'numeric', month:'short', day:'2-digit',
        hour:'2-digit', minute:'2-digit'
      });
      const act = document.createElement('td');
      act.className = 'cell-actions';
      const del = document.createElement('button');
      del.className = 'btn small icon-only';
      del.innerHTML = 'ลบ';
      del.addEventListener('click', () => {
        const updated = loadSessions().filter(x => x.id !== it.id);
        saveSessions(updated);
        hydrate();
      });
      act.appendChild(del);

      tr.append(n, t, d, act);
      rows.appendChild(tr);
    });
  }

  function exportCSV(list) {
    if (!list.length) { alert('ยังไม่มีข้อมูลสำหรับส่งออก'); return; }
    const header = ['no','time_text','time_ms','recorded_at_iso'];
    const lines = [header.join(',')];
    list.forEach((it, idx) => {
      lines.push([
        idx + 1,
        fmt(it.ms),
        it.ms,
        it.at
      ].join(','));
    });
    const blob = new Blob([lines.join('\n')], {type:'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'green-timer-stats.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function hydrate() {
    const list = loadSessions().sort((a,b)=> new Date(b.at) - new Date(a.at));
    renderTable(list);
    calcSummary(list);
  }

  // Event wiring
  startPauseBtn.addEventListener('click', () => {
    if (!ticking) start(); else pause();
  });
  saveBtn.addEventListener('click', () => {
    const ms = Math.max(0, Math.round(elapsed));
    if (ms === 0) return;
    const list = loadSessions();
    list.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2,6),
                ms, at: new Date().toISOString() });
    saveSessions(list);
    hydrate();
    reset();
  });
  resetBtn.addEventListener('click', reset);
  clearBtn.addEventListener('click', () => {
    if (!confirm('ยืนยันล้างสถิติทั้งหมด?')) return;
    saveSessions([]);
    hydrate();
    reset();
  });
  exportBtn.addEventListener('click', () => exportCSV(loadSessions()));

  // Initial render
  renderTime();
  hydrate();
})();