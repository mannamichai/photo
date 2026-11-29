// 比較画面。左右並べ・スライド切替・重ね合わせと、アフターの位置微調整。
const Compare = (() => {
  async function open(root, { kase, angleId, onClose }) {
    const guide = Guides.byId(angleId);
    const photos = (await DB.photos(kase.id)).filter(p => p.angleId === angleId).sort((a, b) => b.takenAt - a.takenAt);
    const befores = photos.filter(p => p.stage === 'before');
    const afters = photos.filter(p => p.stage !== 'before').sort((a, b) => Stages.order(b.stage) - Stages.order(a.stage) || b.takenAt - a.takenAt);
    if (!befores.length || !afters.length) return onClose();

    const W = guide.size[0] * 4, H = guide.size[1] * 4;
    let before = befores[0], after = afters[0], bBmp, aBmp, adj;
    let mode = 'side', mix = 0.5, showGuide = false, loadSeq = 0;
    const canvas = h('canvas', {});
    const ctx = canvas.getContext('2d');
    const guideImg = new Image();
    guideImg.onload = () => draw();
    guideImg.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(Guides.overlay(angleId).replace('width="100%" height="100%"', `width="${W}" height="${H}"`));

    function paint(c, bmp, a, dx = 0) {
      const s = Math.max(W / bmp.width, H / bmp.height);
      c.save();
      c.translate(dx + W / 2 + a.x * W, H / 2 + a.y * H);
      c.rotate(a.rot * Math.PI / 180);
      c.scale(s * a.scale, s * a.scale);
      c.drawImage(bmp, -bmp.width / 2, -bmp.height / 2);
      c.restore();
    }
    const NONE = { x: 0, y: 0, scale: 1, rot: 0 };
    function panel(c, bmp, a, dx) {
      c.save(); c.beginPath(); c.rect(dx, 0, W, H); c.clip();
      paint(c, bmp, a, dx);
      c.restore();
    }
    function label(c, text, x) {
      c.font = 'bold 44px sans-serif';
      const w = c.measureText(text).width + 36;
      c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(x, 20, w, 66);
      c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(text, x + 18, 54);
    }
    function sideBySide(c) {
      c.fillStyle = '#000'; c.fillRect(0, 0, W * 2 + 12, H);
      panel(c, bBmp, NONE, 0);
      panel(c, aBmp, adj, W + 12);
      label(c, 'BEFORE', 20);
      label(c, 'AFTER ' + Stages.afterLabel(after.stage), W + 32);
    }
    // ガイド線は、ビフォア撮影時に調整した大きさ・位置で重ねる
    function paintGuide(c, dx = 0) {
      const g = Guides.clean(before.guide);
      c.save(); c.beginPath(); c.rect(dx, 0, W, H); c.clip();
      c.translate(dx + W / 2 + g.x * W, H / 2 + g.y * H);
      c.scale(g.s * g.w, g.s);
      c.drawImage(guideImg, -W / 2, -H / 2, W, H);
      c.restore();
    }
    function draw() {
      if (!bBmp || !aBmp) return;
      canvas.width = mode === 'side' ? W * 2 + 12 : W;
      canvas.height = H;
      if (mode === 'side') {
        sideBySide(ctx);
        if (showGuide && guideImg.complete) { paintGuide(ctx); paintGuide(ctx, W + 12); }
        return;
      }
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      paint(ctx, bBmp, NONE);
      ctx.save();
      if (mode === 'wipe') {
        ctx.beginPath(); ctx.rect(W * mix, 0, W * (1 - mix), H); ctx.clip();
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      } else ctx.globalAlpha = mix;
      paint(ctx, aBmp, adj);
      ctx.restore();
      if (mode === 'wipe') {
        ctx.fillStyle = '#fff'; ctx.fillRect(W * mix - 3, 0, 6, H);
        label(ctx, 'BEFORE', 20);
        ctx.font = 'bold 44px sans-serif';
        label(ctx, 'AFTER', W - ctx.measureText('AFTER').width - 56);
      }
      if (showGuide && guideImg.complete) paintGuide(ctx);
    }

    async function load() {
      const seq = ++loadSeq;
      const [b, a] = await Promise.all([createImageBitmap(before.blob), createImageBitmap(after.blob)]);
      if (seq !== loadSeq) return;
      bBmp = b; aBmp = a;
      // 微調整値は、合わせた相手のビフォアが同じときだけ使う
      adj = after.align && after.align.beforeId === before.id ? { ...after.align } : { ...NONE };
      syncSliders(); draw();
    }

    let saveTimer = 0, pending = null;
    function flush() {
      clearTimeout(saveTimer);
      if (!pending) return Promise.resolve();
      const p = pending; pending = null;
      return DB.putPhoto(p).catch(e => alert('位置調整を保存できませんでした: ' + e.message));
    }
    function changed() {
      draw();
      if (pending && pending !== after) flush();
      after.align = { ...adj, beforeId: before.id };
      pending = after;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(flush, 500);
    }

    const sliders = {};
    function slider(label, key, min, max, step, fmt) {
      const val = h('span', {});
      const input = h('input', { type: 'range', min, max, step, oninput: e => { adj[key] = +e.target.value; val.textContent = fmt(adj[key]); changed(); } });
      sliders[key] = () => { input.value = adj[key]; val.textContent = fmt(adj[key]); };
      return h('label', { class: 'slider' }, h('span', {}, label), input, val);
    }
    const syncSliders = () => Object.values(sliders).forEach(f => f());

    const mixInput = h('input', { type: 'range', min: 0, max: 1, step: 0.01, oninput: e => { mix = +e.target.value; draw(); } });
    mixInput.value = mix;
    const mixRow = h('label', { class: 'slider', hidden: true }, h('span', {}, 'B ⇔ A'), mixInput);

    const modeBtns = [['side', '左右に並べる'], ['wipe', 'スライド比較'], ['over', '重ねる']].map(([m, text]) =>
      h('button', { class: m === mode ? 'on' : '', onclick: e => {
        mode = m; modeBtns.forEach(b => { b.className = ''; }); e.target.className = 'on';
        mixRow.hidden = m === 'side'; draw();
      } }, text));

    // 画像を指でドラッグしてアフターの位置を合わせる
    let drag = null;
    canvas.addEventListener('pointerdown', e => { if (!adj) return; drag = { x: e.clientX, y: e.clientY, ax: adj.x, ay: adj.y }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      if (!drag) return;
      const k = canvas.width / canvas.clientWidth;
      const clamp = v => Math.max(-0.5, Math.min(0.5, v));
      adj.x = clamp(drag.ax + (e.clientX - drag.x) * k / W);
      adj.y = clamp(drag.ay + (e.clientY - drag.y) * k / H);
      syncSliders(); changed();
    });
    canvas.addEventListener('pointerup', () => { drag = null; });
    canvas.addEventListener('pointercancel', () => { drag = null; });

    const optionText = p => `${Stages.name(p.stage)} ${formatDate(p.takenAt)}`;
    const picker = (list, onPick) => h('select', { onchange: e => onPick(list.find(p => p.id === e.target.value)) },
      ...list.map(p => h('option', { value: p.id }, optionText(p))));

    async function exportImage() {
      const c = document.createElement('canvas');
      c.width = W * 2 + 12; c.height = H;
      sideBySide(c.getContext('2d'));
      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92));
      await deliver(blob, `${safeName(kase.code)}_${guide.name}_比較.jpg`);
    }

    root.replaceChildren(h('div', { class: 'page' },
      h('header', {}, h('button', { onclick: async () => { await flush(); onClose(); } }, '‹ 戻る'), h('h1', {}, `比較 / ${guide.name}`)),
      h('div', { class: 'row' },
        h('label', { class: 'field grow' }, 'BEFORE', picker(befores, p => { flush(); before = p; load(); })),
        h('label', { class: 'field grow' }, 'AFTER', picker(afters, p => { flush(); after = p; load(); }))),
      h('div', { class: 'row' }, ...modeBtns,
        h('button', { onclick: e => { showGuide = !showGuide; e.target.className = showGuide ? 'on' : ''; draw(); } }, 'ガイド線')),
      h('p', {}),
      h('div', { class: 'cmp' }, canvas),
      mixRow,
      h('div', { class: 'card' },
        h('h2', {}, 'AFTERの位置を微調整（画像のドラッグでも動きます）'),
        slider('大きさ', 'scale', 0.7, 1.4, 0.005, v => Math.round(v * 100) + '%'),
        slider('回転', 'rot', -15, 15, 0.1, v => v.toFixed(1) + '°'),
        slider('左右', 'x', -0.5, 0.5, 0.002, v => (v * 100).toFixed(1)),
        slider('上下', 'y', -0.5, 0.5, 0.002, v => (v * 100).toFixed(1)),
        h('div', { class: 'row' }, h('button', { onclick: () => { adj = { ...NONE }; syncSliders(); changed(); } }, '調整をリセット'))),
      h('button', { class: 'primary', onclick: () => exportImage().catch(e => alert(e.message)) }, '比較画像を書き出す'),
      h('p', { class: 'muted' }, '調整するのは位置・大きさ・回転だけです。形や色は加工しません。')));
    await load();
  }
  return { open };
})();
