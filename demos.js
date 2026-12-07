/* ============================================================
   组件交互形态演示（原型）
   ------------------------------------------------------------
   说明：除 lume-quiz 外，组件库尚未实现；这里的演示是按
   《组件状态契约》还原「学生端能做什么、教师端看到什么」，
   不是运行时实例。每个演示都标注了 teacherView 聚合形态。
   ============================================================ */
(() => {
  'use strict';

  /* ── 小工具 ─────────────────────────────────────────── */
  const h = (tag, attrs = {}, ...kids) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'html') node.innerHTML = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v);
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return node;
  };

  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

  /* 确定性伪随机，保证每次渲染的图一致 */
  const seeded = (seed) => {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };

  /* ── 演示容器与教师端聚合条 ────────────────────────── */
  function mount(root) {
    const stage = h('div', { class: 'demo-stage' });
    const label = h('span', { class: 'tv-label' });
    const body = h('div', { class: 'tv-body' });
    const bar = h('div', { class: 'demo-bar' }, label, body);
    root.append(stage, bar);
    return {
      stage,
      tv(text, kind, data) {
        label.textContent = text;
        body.replaceChildren();
        drawTV(body, kind, data);
      },
    };
  }

  function drawTV(node, kind, data) {
    if (kind === 'histogram') {
      const max = Math.max(1, ...data);
      const bars = data.map((value) => h(
        'i',
        {
          style: `height:${Math.round((value / max) * 100)}%`,
          title: `${value} 人`,
        },
      ));
      node.append(h('div', { class: 'tv-hist' }, ...bars));
      return;
    }
    if (kind === 'list') {
      node.append(h('ul', { class: 'tv-list' },
        ...data.map((item) => h('li', { class: `is-${item.state || 'ok'}` },
          h('b', { text: item.text }), item.meta ? h('span', { text: item.meta }) : null))));
      return;
    }
    if (kind === 'thumbs') {
      node.append(h('div', { class: 'tv-thumbs' },
        ...data.map((filled) => h('i', { class: filled ? 'is-on' : '' }))));
      return;
    }
    if (kind === 'scatter') {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 100 40');
      svg.setAttribute('class', 'tv-scatter');
      for (const [x, y] of data) {
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        dot.setAttribute('cx', (x * 96 + 2).toFixed(1));
        dot.setAttribute('cy', (40 - y * 36 - 2).toFixed(1));
        dot.setAttribute('r', '1.6');
        svg.append(dot);
      }
      node.append(svg);
    }
  }

  const btn = (text, onClick, cls = 'mini') => h('button', { class: cls, type: 'button', onclick: onClick, text });

  /* ══════════════════ 1. lume-code ══════════════════ */
  function code(root) {
    const api = mount(root);
    const src = [
      'def total(n):',
      '    s = 0',
      '    for i in range(n):',
      '      s += i',
      '    return s',
    ];
    let broken = true;

    const pre = h('pre', { class: 'code-edit', 'aria-label': '代码编辑区' });
    const render = () => {
      pre.replaceChildren(...src.map((line, i) => h('span', {
        class: `code-line${broken && i === 3 ? ' is-bad' : ''}${broken && i === 4 ? ' is-err' : ''}`,
        'data-line': i + 1,
      }, h('em', { text: String(i + 1) }), line)));
    };
    render();

    const note = h('p', { class: 'demo-note', role: 'status' });
    const update = () => {
      note.textContent = broken
        ? '第 4 行缩进 6 空格，块内应为 8 → IndentationError'
        : '缩进已对齐，语法检查通过';
      note.className = `demo-note${broken ? ' is-bad' : ' is-ok'}`;
      api.tv('教师端 · list 聚合（class 状态的分类）', 'list', [
        { text: '小组 A', meta: broken ? '卡在第 4 行' : '已通过', state: broken ? 'warn' : 'ok' },
        { text: '小组 B', meta: '已通过', state: 'ok' },
        { text: '小组 C', meta: '未开始', state: 'idle' },
      ]);
    };

    const controls = h('div', { class: 'demo-controls' },
      btn('检查语法', () => { broken = true; render(); update(); }),
      btn('按规则修正', () => { broken = false; render(); update(); }),
    );

    api.stage.append(pre, controls, note);
    update();
  }

  /* ══════════════════ 2. lume-run ══════════════════ */
  function run(root) {
    const api = mount(root);
    const tests = [
      { name: 'total(3) == 3', pass: true },
      { name: 'total(5) == 10', pass: true },
      { name: 'total(0) == 0', pass: true },
      { name: 'total(-1) 抛 ValueError', pass: false },
    ];
    let shown = 0;
    let timer = null;

    const list = h('ul', { class: 'run-list', 'aria-live': 'polite' });
    const summary = h('p', { class: 'demo-note' });

    const render = () => {
      list.replaceChildren(...(shown
        ? tests.slice(0, shown).map((t) => h('li', { class: t.pass ? 'is-ok' : 'is-fail' },
          h('span', { class: 'run-mark', text: t.pass ? '✓' : '✗' }),
          h('code', { text: t.name })))
        : [h('li', { class: 'run-empty' }, h('span', { class: 'run-mark', text: '›' }),
          h('code', { text: '点「运行测试」看四条用例的执行结果' }))]));
      if (shown < tests.length) {
        summary.textContent = `已运行 ${shown}/${tests.length}`;
        summary.className = 'demo-note';
      } else {
        const passed = tests.filter((t) => t.pass).length;
        summary.textContent = `${passed}/${tests.length} 通过 · 1 个用例失败`;
        summary.className = 'demo-note is-bad';
      }
      api.tv('教师端 · list 聚合（通过 / 失败 / 报错）', 'list', [
        { text: '通过 27 人', state: 'ok' },
        { text: '失败 11 人', state: 'warn' },
        { text: '未提交 2 人', state: 'idle' },
      ]);
    };

    const start = () => {
      clearInterval(timer);
      shown = 0;
      render();
      timer = setInterval(() => {
        shown += 1;
        render();
        if (shown >= tests.length) clearInterval(timer);
      }, 420);
    };

    api.stage.append(h('div', { class: 'demo-controls' }, btn('运行测试', start), btn('重置', () => {
      clearInterval(timer); shown = 0; render();
    })), list, summary);
    render();
  }

  /* ══════════════════ 3. lume-terminal ══════════════════ */
  function terminal(root) {
    const api = mount(root);
    const log = h('div', { class: 'term-log', 'aria-live': 'polite' });
    const input = h('input', { class: 'term-input', placeholder: '输入命令后回车（help）', 'aria-label': '终端输入' });
    let history = ['lume@class:~$ '];

    const push = (line, cls = '') => {
      log.append(h('div', { class: `term-line ${cls}`, text: line }));
      log.scrollTop = log.scrollHeight;
      history.push(line);
      api.tv('教师端 · list 聚合（命令频次）', 'list', [
        { text: 'print(', meta: '18 次', state: 'ok' },
        { text: 'range(', meta: '12 次', state: 'ok' },
        { text: 'help', meta: '19 次', state: 'warn' },
      ]);
    };

    const answers = {
      help: ['可用命令：help、ls、python --version、clear', ''],
      ls: ['manifest.json  scenes/  interactions/  assets/', ''],
      'python --version': ['Python 3.11.6', ''],
    };

    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const cmd = input.value.trim();
      input.value = '';
      if (!cmd) return;
      push(`lume@class:~$ ${cmd}`, 'is-cmd');
      if (cmd === 'clear') { log.replaceChildren(); return; }
      const answer = answers[cmd];
      if (answer) answer.forEach((line) => line && push(line));
      else push(`bash: ${cmd}: 未找到命令`, 'is-fail');
    });

    api.stage.append(h('div', { class: 'term' }, log, h('div', { class: 'term-prompt' }, h('span', { text: 'lume@class:~$' }), input)));
    push('Lume 课件终端 · 状态会作为 snapshot 上报', 'is-dim');
  }

  /* ══════════════════ 4. lume-blocks ══════════════════ */
  function blocks(root) {
    const api = mount(root);
    const palette = [
      { id: 'for', text: '重复 5 次' },
      { id: 'add', text: '把 i 加到 total' },
      { id: 'print', text: '输出 total' },
    ];
    let seq = [];

    const canvas = h('div', { class: 'blocks-seq' });
    const pal = h('div', { class: 'blocks-pal' });

    const render = () => {
      pal.replaceChildren(...palette.map((b) => h('button', {
        class: 'block', type: 'button', onclick: () => { seq.push(b); render(); },
      }, h('em', { text: '＋' }), b.text)));

      canvas.replaceChildren(...(seq.length
        ? seq.map((b, i) => h('button', {
          class: 'block is-placed', type: 'button', title: '点击移除',
          onclick: () => { seq.splice(i, 1); render(); },
        }, h('em', { text: String(i + 1) }), b.text))
        : [h('span', { class: 'blocks-empty', text: '点上方积木加入序列' })]));

      api.tv('教师端 · histogram（已拼接块数分布）', 'histogram',
        [0, 1, 3, 7, 12, 9].map((v, i) => (i === clamp(seq.length, 0, 5) ? v + 2 : v)));
    };

    api.stage.append(pal, canvas);
    render();
  }

  /* ══════════════════ 5. lume-vars ══════════════════ */
  function vars(root) {
    const api = mount(root);
    const initial = { step: 0, vars: { i: '—', total: 0 }, trace: [] };
    let state = structuredClone(initial);
    let timer = null;

    const table = h('table', { class: 'vars-table' });
    const trace = h('div', { class: 'vars-trace' });

    const render = () => {
      table.replaceChildren(
        h('thead', {}, h('tr', {}, h('th', { text: 'step' }), h('th', { text: '变量' }), h('th', { text: '值' }))),
        h('tbody', {},
          h('tr', {}, h('td', { text: String(state.step) }), h('td', { text: 'i' }), h('td', { text: String(state.vars.i) })),
          h('tr', {}, h('td', {}), h('td', { text: 'total' }), h('td', { text: String(state.vars.total) }))),
      );
      trace.replaceChildren(...state.trace.slice(-3).map((t) => h('div', { class: 'vars-step', text: t })));
      api.tv('教师端 · histogram（全班执行到第几步）', 'histogram',
        [2, 5, 9, 18, 8, 4].map((v, i) => (i === clamp(state.step, 0, 5) ? v + 3 : v)));
    };

    const step = () => {
      if (state.step >= 5) return;
      state.step += 1;
      state.vars.i = state.step;
      state.vars.total += state.step;
      state.trace.push(`step ${state.step}：i=${state.step}，total=${state.vars.total}`);
      render();
    };

    api.stage.append(
      h('div', { class: 'demo-controls' },
        btn('单步 step()', step),
        btn('连续运行', () => {
          clearInterval(timer);
          timer = setInterval(() => {
            if (state.step >= 5) { clearInterval(timer); return; }
            step();
          }, 620);
        }),
        btn('重置', () => { clearInterval(timer); state = structuredClone(initial); render(); })),
      table, trace,
      h('p', { class: 'demo-note is-dim', text: 'reduce(state, step) 是纯函数；snapshot 只留 step / vars / 最近 5 条 trace（约 300 B）' }),
    );
    render();
  }

  /* ══════════════════ 6. lume-sheet ══════════════════ */
  function sheet(root) {
    const api = mount(root);
    const cols = 4;
    const rows = 3;
    const cells = new Array(rows * cols).fill('');

    const grid = h('div', { class: 'sheet-grid', style: `grid-template-columns:repeat(${cols},1fr)` });
    const status = h('p', { class: 'demo-note' });

    // 单元格只创建一次：每次输入都重建会让光标丢失
    const inputs = cells.map((_, i) => {
      const input = h('input', {
        class: 'sheet-cell',
        value: '',
        'aria-label': `第 ${Math.floor(i / cols) + 1} 行第 ${(i % cols) + 1} 列`,
      });
      input.addEventListener('input', () => {
        cells[i] = input.value;
        input.classList.toggle('is-filled', Boolean(input.value));
        sync();
      });
      return input;
    });
    grid.append(...inputs);

    const sync = () => {
      const filled = cells.filter(Boolean).length;
      status.textContent = `已填 ${filled}/${cells.length} 格 · snapshot 只上报 filledCells 与 changedRange`;
      api.tv('教师端 · thumbnail（版面填充缩略）', 'thumbs',
        cells.map((v) => Boolean(v)).concat(new Array(4).fill(false)));
    };

    api.stage.append(grid, status);
    sync();
  }

  /* ══════════════════ 7. lume-chart ══════════════════ */
  function chart(root) {
    const api = mount(root);
    const canvas = h('canvas', { class: 'demo-canvas', width: 640, height: 260, role: 'img', 'aria-label': '散点图：随相关系数变化的样本分布与拟合线' });
    const ctx = canvas.getContext('2d');
    const range = h('input', { type: 'range', min: '-100', max: '100', value: '72', 'aria-label': '相关系数' });
    const readout = h('span', { class: 'demo-readout' });

    const draw = () => {
      const r = Number(range.value) / 100;
      const w = canvas.width;
      const ht = canvas.height;
      ctx.clearRect(0, 0, w, ht);
      ctx.fillStyle = 'rgba(233,230,223,.04)';
      ctx.fillRect(0, 0, w, ht);
      ctx.strokeStyle = 'rgba(233,230,223,.12)';
      ctx.beginPath(); ctx.moveTo(40, 10); ctx.lineTo(40, ht - 24); ctx.lineTo(w - 10, ht - 24); ctx.stroke();

      const rand = seeded(20261207);
      const pts = [];
      for (let i = 0; i < 46; i += 1) {
        const x = (i + rand() * 0.9) / 46;
        const noise = (rand() - 0.5) * 1.5;
        const y = clamp(0.5 + r * (x - 0.5) * 1.5 + noise * 0.28, 0.04, 0.96);
        pts.push([x, y]);
      }
      const px = (x) => 40 + x * (w - 60);
      const py = (y) => (ht - 24) - y * (ht - 44);
      ctx.fillStyle = 'rgba(232,130,42,.85)';
      for (const [x, y] of pts) {
        ctx.beginPath(); ctx.arc(px(x), py(y), 3.1, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(122,103,200,.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i <= 40; i += 1) {
        const x = i / 40;
        const y = clamp(0.5 + r * (x - 0.5) * 1.5, 0.04, 0.96);
        if (i === 0) ctx.moveTo(px(x), py(y)); else ctx.lineTo(px(x), py(y));
      }
      ctx.stroke();

      readout.textContent = `r = ${r.toFixed(2)} · 46 个样本`;
      api.tv('教师端 · scatter（两组指标的相关性）', 'scatter', pts.filter((_, i) => i % 3 === 0));
    };

    range.addEventListener('input', draw);
    api.stage.append(h('div', { class: 'demo-controls' }, h('label', { class: 'demo-slider' }, '相关系数 r', range, readout)), canvas);
    draw();
  }

  /* ══════════════════ 8. lume-graph ══════════════════ */
  function graph(root) {
    const api = mount(root);
    const nodes = [
      { id: 'A', x: 40, y: 34 },
      { id: 'B', x: 132, y: 20 },
      { id: 'C', x: 132, y: 78 },
      { id: 'D', x: 224, y: 34 },
      { id: 'E', x: 300, y: 60 },
    ];
    const edges = [['A', 'B'], ['A', 'C'], ['B', 'D'], ['C', 'D'], ['D', 'E']];
    const order = ['A', 'B', 'C', 'D', 'E'];
    let visited = 0;
    let timer = null;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 340 100');
    svg.setAttribute('class', 'graph-svg');

    const render = () => {
      svg.replaceChildren();
      for (const [a, b] of edges) {
        const na = nodes.find((n) => n.id === a);
        const nb = nodes.find((n) => n.id === b);
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', na.x); line.setAttribute('y1', na.y);
        line.setAttribute('x2', nb.x); line.setAttribute('y2', nb.y);
        line.setAttribute('class', 'graph-edge');
        svg.append(line);
      }
      nodes.forEach((n, i) => {
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', n.x); circle.setAttribute('cy', n.y); circle.setAttribute('r', '11');
        circle.setAttribute('class', `graph-node${i < visited ? ' is-visited' : ''}`);
        const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        label.setAttribute('x', n.x); label.setAttribute('y', n.y + 4);
        label.setAttribute('text-anchor', 'middle');
        label.setAttribute('class', 'graph-label');
        label.textContent = n.id;
        svg.append(circle, label);
      });
      api.tv('教师端 · list（访问顺序与当前位置）', 'list',
        nodes.map((n, i) => ({
          text: n.id,
          meta: i < visited ? '已访问' : '待访问',
          state: i < visited ? 'ok' : 'idle',
        })));
    };

    const start = () => {
      clearInterval(timer);
      visited = 0;
      render();
      timer = setInterval(() => {
        visited += 1;
        render();
        if (visited >= nodes.length) clearInterval(timer);
      }, 520);
    };

    api.stage.append(svg, h('div', { class: 'demo-controls' }, btn('执行 BFS', start), btn('重置', () => {
      clearInterval(timer); visited = 0; render();
    })), h('p', { class: 'demo-note is-dim', text: '访问顺序 A → B → C → D → E；教师端只需顺序与当前位置，不需要 60 个画面' }));
    render();
  }

  /* ══════════════════ 9. lume-3d ══════════════════ */
  function three(root) {
    const api = mount(root);
    let rx = -18;
    let ry = 28;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const cube = h('div', { class: 'cube' },
      ...['front', 'back', 'left', 'right', 'top', 'bottom'].map((face) => h('div', { class: `cube-face is-${face}` })));
    const scene = h('div', { class: 'cube-scene' }, cube);

    const apply = () => {
      cube.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
      api.tv('教师端 · thumbnail（三维视角缩略）', 'thumbs', [true, true, false, true, false, false]);
    };

    scene.addEventListener('pointerdown', (e) => {
      dragging = true; lastX = e.clientX; lastY = e.clientY;
      scene.setPointerCapture(e.pointerId);
    });
    scene.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      ry += (e.clientX - lastX) * 0.6;
      rx = clamp(rx - (e.clientY - lastY) * 0.5, -80, 80);
      lastX = e.clientX; lastY = e.clientY;
      apply();
    });
    scene.addEventListener('pointerup', () => { dragging = false; });
    scene.addEventListener('pointercancel', () => { dragging = false; });

    api.stage.append(scene, h('p', { class: 'demo-note is-dim', text: '拖动旋转 · 视角方向上报为 snapshot { rx, ry }，不传视频帧' }));
    apply();
  }

  /* ══════════════════ 10. lume-sim ══════════════════ */
  function sim(root) {
    const api = mount(root);
    const canvas = h('canvas', { class: 'demo-canvas', width: 640, height: 260, role: 'img', 'aria-label': '抛体运动轨迹：随初速度与发射角变化' });
    const ctx = canvas.getContext('2d');
    const speed = h('input', { type: 'range', min: '10', max: '30', value: '18', 'aria-label': '初速度' });
    const angle = h('input', { type: 'range', min: '20', max: '70', value: '42', 'aria-label': '发射角' });
    const readout = h('span', { class: 'demo-readout' });

    const draw = () => {
      const v0 = Number(speed.value);
      const deg = Number(angle.value);
      const rad = (deg * Math.PI) / 180;
      const g = 9.8;
      const w = canvas.width;
      const ht = canvas.height;
      const tMax = (2 * v0 * Math.sin(rad)) / g;
      const xMax = v0 * Math.cos(rad) * tMax;
      const yMax = (v0 * Math.sin(rad)) ** 2 / (2 * g);
      const scale = Math.min((w - 90) / Math.max(xMax, 1), (ht - 60) / Math.max(yMax, 1));

      ctx.clearRect(0, 0, w, ht);
      ctx.fillStyle = 'rgba(233,230,223,.04)';
      ctx.fillRect(0, 0, w, ht);
      ctx.strokeStyle = 'rgba(233,230,223,.14)';
      ctx.beginPath(); ctx.moveTo(50, ht - 30); ctx.lineTo(w - 20, ht - 30); ctx.stroke();

      ctx.strokeStyle = 'rgba(232,130,42,.9)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i <= 80; i += 1) {
        const t = (tMax * i) / 80;
        const x = 50 + v0 * Math.cos(rad) * t * scale;
        const y = ht - 30 - (v0 * Math.sin(rad) * t - 0.5 * g * t * t) * scale;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      const peakX = 50 + (xMax / 2) * scale;
      const peakY = ht - 30 - yMax * scale;
      ctx.fillStyle = 'rgba(122,103,200,.9)';
      ctx.beginPath(); ctx.arc(peakX, peakY, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(233,230,223,.55)';
      ctx.font = '12px ui-monospace, monospace';
      ctx.fillText(`顶点 ${yMax.toFixed(1)} m`, peakX + 8, peakY - 6);
      ctx.fillText(`射程 ${xMax.toFixed(1)} m`, 54, ht - 10);

      readout.textContent = `v₀=${v0} m/s · θ=${deg}°`;
      const bucket = clamp(Math.floor(xMax / 12), 0, 5);
      api.tv('教师端 · histogram（射程分布）', 'histogram',
        [1, 4, 9, 14, 7, 3].map((v, i) => (i === bucket ? v + 4 : v)));
    };

    speed.addEventListener('input', draw);
    angle.addEventListener('input', draw);
    api.stage.append(
      h('div', { class: 'demo-controls' },
        h('label', { class: 'demo-slider' }, '初速度', speed),
        h('label', { class: 'demo-slider' }, '发射角', angle, readout)),
      canvas);
    draw();
  }

  /* ══════════════════ 11. lume-quiz ══════════════════ */
  function quiz(root) {
    const api = mount(root);
    const options = [
      { key: 'A', text: '每次都执行固定次数' },
      { key: 'B', text: '只在特定条件下重复执行' },
      { key: 'C', text: '先执行一次再判断条件' },
    ];
    const answerKey = 'B';
    let picked = null;
    let submitted = false;

    const optionsBox = h('div', { class: 'quiz-options' });
    const result = h('p', { class: 'demo-note', role: 'status' });

    const render = () => {
      optionsBox.replaceChildren(...options.map((o) => h('button', {
        class: `quiz-option${picked === o.key ? ' is-picked' : ''}${submitted && o.key === answerKey ? ' is-answer' : ''}`,
        type: 'button',
        onclick: () => { if (!submitted) { picked = o.key; render(); } },
      }, h('em', { text: o.key }), o.text)));

      if (!submitted) {
        result.textContent = picked ? '已选择，点「提交」交给服务端判分' : '学生端只拿到题干与选项，拿不到 answerHash';
        result.className = 'demo-note';
      } else {
        const ok = picked === answerKey;
        result.textContent = ok
          ? '正确：while 循环按条件重复，次数由条件决定。'
          : '错误：这是 for 循环的特征。while 只在条件成立时重复执行。';
        result.className = `demo-note ${ok ? 'is-ok' : 'is-bad'}`;
      }

      api.tv('教师端 · histogram（答案分布 · 40 人）', 'histogram',
        [7, 26, 7].map((v, i) => (options[i].key === picked ? v + (submitted ? 0 : 1) : v)));
    };

    api.stage.append(
      h('p', { class: 'quiz-stem', text: '哪一项是 while 循环区别于 for 循环的关键特征？' }),
      optionsBox,
      h('div', { class: 'demo-controls' },
        btn('提交', () => {
          if (!picked) { result.textContent = '先选择一个选项'; return; }
          submitted = true; render();
        }),
        btn('换一个学生', () => { picked = null; submitted = false; render(); })),
      result,
    );
    render();
  }

  /* ══════════════════ 12. lume-doc ══════════════════ */
  function doc(root) {
    const api = mount(root);
    const area = h('div', {
      class: 'doc-area',
      contenteditable: 'true',
      role: 'textbox',
      'aria-label': '方案文档',
      'aria-multiline': 'true',
      text: '我们的方案：\n1. 用二分查找把范围每次减半\n2. 退出条件是 left > right\n3. 边界：空数组直接返回 -1',
    });
    const meta = h('p', { class: 'demo-note' });

    const update = () => {
      const chars = area.textContent.replace(/\s/g, '').length;
      const lines = area.textContent.split('\n').filter((l) => l.trim()).length;
      meta.textContent = `${chars} 字 · ${lines} 段 · snapshot 只上报 { chars, lines, outline }`;
      api.tv('教师端 · thumbnail（产出缩略网格）', 'thumbs', [true, true, false, true, true, false]);
    };

    area.addEventListener('input', update);
    api.stage.append(h('p', { class: 'demo-hint', text: '直接在框内编辑，产物与课件一起分发' }), area, meta);
    update();
  }

  /* ══════════════════ 13. lume-board ══════════════════ */
  function board(root) {
    const api = mount(root);
    const columns = [
      { id: 'todo', title: '待做' },
      { id: 'doing', title: '进行中' },
      { id: 'done', title: '已完成' },
    ];
    let cards = [
      { id: 1, text: '拆解问题', col: 'todo' },
      { id: 2, text: '设计度量', col: 'todo' },
      { id: 3, text: '采集数据', col: 'doing' },
      { id: 4, text: '写出结论', col: 'done' },
    ];

    const grid = h('div', { class: 'board-grid' });

    const render = () => {
      grid.replaceChildren(...columns.map((col) => h('div', { class: 'board-col' },
        h('h6', {}, col.title, h('em', { text: String(cards.filter((c) => c.col === col.id).length) })),
        ...cards.filter((c) => c.col === col.id).map((card) => h('button', {
          class: 'board-card',
          type: 'button',
          title: '点击推进到下一列',
          onclick: () => {
            const idx = columns.findIndex((c) => c.id === card.col);
            card.col = columns[(idx + 1) % columns.length].id;
            render();
          },
        }, card.text)))));
      api.tv('教师端 · list（里程碑状态）', 'list', [
        { text: `已完成 ${cards.filter((c) => c.col === 'done').length}/4`, state: 'ok' },
        { text: `进行中 ${cards.filter((c) => c.col === 'doing').length}`, state: 'warn' },
        { text: `未开始 ${cards.filter((c) => c.col === 'todo').length}`, state: 'idle' },
      ]);
    };

    api.stage.append(grid, h('p', { class: 'demo-note is-dim', text: '点卡片推进到下一列；pbl 场景要求 2–5 个里程碑与明确交付物' }));
    render();
  }

  /* ══════════════════ 14. lume-hotspot ══════════════════ */
  function hotspot(root) {
    const api = mount(root);
    const spots = [
      { id: 'cpu', x: 78, y: 52, label: 'CPU：取指与执行' },
      { id: 'mem', x: 150, y: 44, label: '内存：存放指令与数据' },
      { id: 'io', x: 214, y: 62, label: 'I/O：与外设交换数据' },
    ];
    const found = new Set();
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 300 110');
    svg.setAttribute('class', 'hotspot-svg');
    const caption = h('p', { class: 'demo-note' });

    const render = () => {
      svg.replaceChildren();
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', '20'); rect.setAttribute('y', '14');
      rect.setAttribute('width', '260'); rect.setAttribute('height', '82');
      rect.setAttribute('rx', '8'); rect.setAttribute('class', 'hs-frame');
      svg.append(rect);

      for (const s of spots) {
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('cx', s.x); c.setAttribute('cy', s.y); c.setAttribute('r', found.has(s.id) ? '9' : '11');
        c.setAttribute('class', `hs-dot${found.has(s.id) ? ' is-found' : ''}`);
        c.style.cursor = 'pointer';
        c.addEventListener('click', () => { found.add(s.id); render(); });
        svg.append(c);
        if (found.has(s.id)) {
          const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          t.setAttribute('x', s.x); t.setAttribute('y', s.y + 26);
          t.setAttribute('text-anchor', 'middle');
          t.setAttribute('class', 'hs-label');
          t.textContent = s.label.split('：')[0];
          svg.append(t);
        }
      }
      caption.textContent = found.size
        ? `已标注 ${found.size}/${spots.length}：${[...found].map((id) => spots.find((s) => s.id === id).label).join('；')}`
        : '点击图中的圆点完成标注';
      api.tv('教师端 · list（标注完成情况）', 'list', [
        { text: `已标 ${found.size} 处`, state: found.size === spots.length ? 'ok' : 'warn' },
        { text: '未标注', meta: String(spots.length - found.size), state: 'idle' },
      ]);
    };

    api.stage.append(svg, caption);
    render();
  }

  /* ══════════════════ 15. lume-timer ══════════════════ */
  function timer(root) {
    const api = mount(root);
    const total = 60;
    let left = total;
    let running = false;
    let handle = null;

    const clock = h('div', { class: 'timer-clock', text: '01:00' });
    const bar = h('div', { class: 'timer-bar' }, h('i'));
    const barFill = bar.firstElementChild;

    const render = () => {
      const mm = String(Math.floor(left / 60)).padStart(2, '0');
      const ss = String(left % 60).padStart(2, '0');
      clock.textContent = `${mm}:${ss}`;
      clock.className = `timer-clock${left <= 10 ? ' is-urgent' : ''}`;
      barFill.style.width = `${(left / total) * 100}%`;
      api.tv('教师端 · histogram（剩余时间分布）', 'histogram',
        [2, 6, 11, 15, 7, 3].map((v, i) => (i === clamp(Math.floor((left / total) * 5), 0, 5) ? v + 3 : v)));
    };

    const tick = () => {
      left = Math.max(0, left - 1);
      render();
      if (left === 0) { running = false; clearInterval(handle); }
    };

    api.stage.append(clock, bar, h('div', { class: 'demo-controls' },
      btn('开始', () => {
        if (running || left === 0) return;
        running = true;
        clearInterval(handle);
        handle = setInterval(tick, 1000);
      }),
      btn('暂停', () => { running = false; clearInterval(handle); }),
      btn('重置', () => { running = false; clearInterval(handle); left = total; render(); })));
    render();
  }

  /* ══════════════════ 16. lume-ai ══════════════════ */
  function ai(root) {
    const api = mount(root);
    const input = h('input', { class: 'ai-input', placeholder: '问一句，例如：为什么右边界不包含？', 'aria-label': '向课堂 AI 提问' });
    const steps = h('ol', { class: 'ai-steps' });
    const whitelist = h('input', { type: 'checkbox', checked: 'checked' });
    let stage = 0;

    const labels = [
      '学生提问，写入课件事件',
      'Hub 校验场景是否在 ai.sceneAi 白名单',
      '教师授权后生成回答（不直连外网）',
    ];

    const render = () => {
      steps.replaceChildren(...labels.map((text, i) => h('li', {
        class: i < stage ? 'is-done' : i === stage ? 'is-now' : '',
      }, h('em', { text: String(i + 1) }), text)));
      api.tv('教师端 · list（课堂 AI 使用情况）', 'list', [
        { text: '已提问 6 次', state: 'ok' },
        { text: '待授权 1 次', state: stage > 0 ? 'warn' : 'idle' },
        { text: '被拒绝 2 次', state: whitelist.checked ? 'idle' : 'warn' },
      ]);
    };

    const submit = () => {
      if (!input.value.trim()) return;
      stage = 1;
      render();
      setTimeout(() => {
        stage = whitelist.checked ? 3 : 0;
        render();
      }, 900);
    };

    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });

    api.stage.append(
      h('div', { class: 'ai-row' }, input, btn('发送', submit)),
      h('label', { class: 'ai-toggle' }, whitelist, '本场景已列入 ai.sceneAi 白名单'),
      steps,
      h('p', { class: 'demo-note is-dim', text: '未列入白名单时 Hub 直接拒绝（L016）；ai.mode=off 时组件不生效' }),
    );
    render();
  }

  /* ── 挂载 ─────────────────────────────────────────── */
  const REGISTRY = { code, run, terminal, blocks, vars, sheet, chart, graph, three, sim, quiz, doc, board, hotspot, timer, ai };

  document.querySelectorAll('[data-demo]').forEach((node) => {
    const fn = REGISTRY[node.dataset.demo];
    if (!fn) return;
    try {
      fn(node);
    } catch (error) {
      node.append(h('p', { class: 'demo-note is-bad', text: `演示加载失败：${error.message}` }));
      console.error(error);
    }
  });
})();
