// 比較画面。左右並べ・スライド切替・重ね合わせと、ビフォア・アフターの位置微調整。
const Compare = (() => {
  // post が true なら、開いてすぐ SNS投稿画像の画面にする
  async function open(root, { kase, angleId, onClose, post }) {
    const guide = Guides.byId(angleId);
    const photos = (await DB.photos(kase.id)).filter(p => p.angleId === angleId).sort((a, b) => b.takenAt - a.takenAt);
    const befores = photos.filter(p => p.stage === 'before');
    const afters = photos.filter(p => p.stage !== 'before'); // 新しく撮った順
    if (!befores.length || !afters.length) return onClose();
    Route.set('compare', kase.id, angleId);

    const W = guide.size[0] * 4, H = guide.size[1] * 4;
    let before = befores[0], after = afters[0], bBmp, aBmp, bAdj, adj;
    let mode = 'side', mix = 0.5, loadSeq = 0;
    const canvas = h('canvas', {});
    const ctx = canvas.getContext('2d');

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
      panel(c, bBmp, bAdj, 0);
      panel(c, aBmp, adj, W + 12);
      label(c, 'BEFORE', 20);
      label(c, 'AFTER ' + Stages.afterLabel(after.stage), W + 32);
    }
    function draw() {
      if (!bBmp || !aBmp) return;
      canvas.width = mode === 'side' ? W * 2 + 12 : W;
      canvas.height = H;
      if (mode === 'side') return sideBySide(ctx);
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      paint(ctx, bBmp, bAdj);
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
    }

    async function load() {
      const seq = ++loadSeq;
      const [b, a] = await Promise.all([createImageBitmap(before.blob), createImageBitmap(after.blob)]);
      if (seq !== loadSeq) return;
      bBmp = b; aBmp = a;
      bAdj = { ...NONE, ...before.align };
      // アフターの微調整値は、合わせた相手のビフォアが同じときだけ使う
      adj = after.align && after.align.beforeId === before.id ? { ...after.align } : { ...NONE };
      syncSliders(); draw();
    }

    // 調整値は写真ごとに保存する。続けて動かす間は待って、まとめて書き込む
    let saveTimer = 0;
    const unsaved = new Map();
    function flush() {
      clearTimeout(saveTimer);
      const list = [...unsaved];
      unsaved.clear();
      return Promise.all(list.map(([id, align]) => DB.patchPhoto(id, { align }))).catch(e => alert('位置調整を保存できませんでした: ' + e.message));
    }
    function changed(side) {
      draw();
      const photo = side === 'before' ? before : after;
      photo.align = side === 'before' ? { ...bAdj } : { ...adj, beforeId: before.id };
      unsaved.set(photo.id, photo.align);
      clearTimeout(saveTimer);
      saveTimer = setTimeout(flush, 500);
    }

    const sliders = [];
    const syncSliders = () => sliders.forEach(f => f());
    // side: 'before' か 'after'
    function adjustCard(side, title) {
      const value = () => side === 'before' ? bAdj : adj;
      const slider = (label, key, min, max, step, fmt) => {
        const val = h('span', {});
        const input = h('input', { type: 'range', min, max, step, 'aria-label': `${title}の${label}`, oninput: e => { value()[key] = +e.target.value; val.textContent = fmt(value()[key]); changed(side); } });
        sliders.push(() => { if (!value()) return; input.value = value()[key]; val.textContent = fmt(value()[key]); });
        return h('label', { class: 'slider' }, h('span', {}, label), input, val);
      };
      return h('div', { class: 'card' },
        h('h2', {}, `${title}の位置を微調整`),
        // 広い画面では、左に大きさ・回転、右に左右・上下を並べる
        h('div', { class: 'adjust-grid' },
          slider('大きさ', 'scale', 0.7, 1.4, 0.005, v => Math.round(v * 100) + '%'),
          slider('回転', 'rot', -15, 15, 0.1, v => v.toFixed(1) + '°'),
          slider('左右', 'x', -0.5, 0.5, 0.002, v => (v * 100).toFixed(1)),
          slider('上下', 'y', -0.5, 0.5, 0.002, v => (v * 100).toFixed(1))));
    }
    // 開いているタブの側だけを元に戻す
    let adjusting = 'after';
    const resetBtn = h('button', { onclick: () => {
      if (adjusting === 'before') bAdj = { ...NONE }; else adj = { ...NONE };
      syncSliders(); changed(adjusting);
    } }, '調整をリセット');
    const mixInput = h('input', { type: 'range', min: 0, max: 1, step: 0.01, oninput: e => { mix = +e.target.value; draw(); } });
    mixInput.value = mix;
    const mixRow = h('label', { class: 'slider', hidden: true }, h('span', {}, 'B ⇔ A'), mixInput);

    const modeBtns = [['side', '左右に並べる'], ['wipe', 'スライド比較'], ['over', '重ねる']].map(([m, text]) =>
      h('button', { class: m === mode ? 'on' : '', onclick: e => {
        mode = m; modeBtns.forEach(b => { b.className = ''; }); e.target.className = 'on';
        mixRow.hidden = m === 'side'; canvas.classList.toggle('swipe', m !== 'side');
        draw();
      } }, text));

    // 写真の上を左右になぞると「B ⇔ A」のつまみと同じように動く。写真の位置は変えない
    let swiping = false;
    function follow(e) {
      const r = canvas.getBoundingClientRect();
      mix = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      mixInput.value = mix; draw();
    }
    canvas.addEventListener('pointerdown', e => { if (mode === 'side') return; swiping = true; canvas.setPointerCapture(e.pointerId); follow(e); });
    canvas.addEventListener('pointermove', e => { if (swiping) follow(e); });
    canvas.addEventListener('pointerup', () => { swiping = false; });
    canvas.addEventListener('pointercancel', () => { swiping = false; });

    const optionText = p => `${Stages.numbered(p, photos)} ${new Date(p.takenAt).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
    const picker = (list, onPick) => h('select', { onchange: e => onPick(list.find(p => p.id === e.target.value)) },
      ...list.map(p => h('option', { value: p.id }, optionText(p))));

    async function exportImage() {
      const c = document.createElement('canvas');
      c.width = W * 2 + 12; c.height = H;
      sideBySide(c.getContext('2d'));
      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92));
      await deliver(blob, `${safeName(kase.code)}_${safeName(Guides.label(angleId, kase))}_比較.jpg`);
    }

    // 今の比較(左右並べ)を使って、SNS投稿画像を作る画面を開く。戻ると選んだ写真のまま
    // 切り抜きと隠す部分は、同じ写真の組み合わせの間は残す
    let masks = [], crop, madeFor = '', masksPlaced = '';
    function makePost() {
      if (!bBmp || !aBmp) return;
      flush();
      // 拡大して切り抜いても粗くならないように、文字なしの写真を2倍の大きさで渡す
      const single = (bmp, a) => {
        const c = document.createElement('canvas');
        c.width = W * 2; c.height = H * 2;
        const x = c.getContext('2d');
        x.scale(2, 2); x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
        panel(x, bmp, a, 0);
        return c;
      };
      const photos = [single(bBmp, bAdj), single(aBmp, adj)];
      const page = root.firstElementChild;
      page.hidden = true;
      if (madeFor !== before.id + after.id) { masks = []; crop = undefined; madeFor = before.id + after.id; }
      // 位置を調整し直すと隠す場所がずれるので、隠す部分は付け直してもらう
      const placed = JSON.stringify([bAdj.x, bAdj.y, bAdj.scale, bAdj.rot, adj.x, adj.y, adj.scale, adj.rot]);
      if (placed !== masksPlaced) { masks = []; masksPlaced = placed; }
      crop = crop || Sns.noCrop();
      Route.set('sns', kase.id, angleId);
      Sns.open(root, { photos, labels: ['BEFORE', 'AFTER ' + Stages.afterLabel(after.stage)], W, H, crop, masks, filename:`${safeName(kase.code)}_${safeName(Guides.label(angleId, kase))}_SNS.jpg`,
        onClose: () => { page.hidden = false; Route.set('compare', kase.id, angleId); } });
    }

    // 位置の微調整は、BEFORE と AFTER をタブで切り替える
    const adjustPanels = { before: adjustCard('before', 'BEFORE'), after: adjustCard('after', 'AFTER') };
    const adjustTabs = Object.keys(adjustPanels).map(side => h('button', { role: 'tab', 'data-side': side, onclick: () => showAdjust(side) }, `${side.toUpperCase()} を調整`));
    function showAdjust(side) {
      adjusting = side;
      adjustTabs.forEach(b => {
        const on = b.dataset.side === side;
        b.className = on ? 'on' : ''; b.setAttribute('aria-selected', String(on));
      });
      for (const [key, panel] of Object.entries(adjustPanels)) panel.hidden = key !== side;
    }
    showAdjust('after');

    // 写真の枠は左右に並べたときの形に固定する。スライドと重ね合わせも同じ高さになる
    const frame = h('div', { class: 'cmp' }, canvas);
    frame.style.setProperty('--ratio', (W * 2 + 12) / H);

    root.replaceChildren(h('div', { class: 'page cmp-page' },
      h('header', {}, h('button', { onclick: async () => { await flush(); onClose(); } }, '‹ 戻る'), h('h1', {}, `比較 / ${Guides.label(angleId, kase)}`)),
      h('div', { class: 'row' },
        h('label', { class: 'field grow' }, 'BEFORE', picker(befores, p => { flush(); before = p; load(); })),
        h('label', { class: 'field grow' }, 'AFTER', picker(afters, p => { flush(); after = p; load(); }))),
      h('div', { class: 'row' }, ...modeBtns),
      // 下の調整をしている間も写真が見えるように、画面の上に残す
      h('div', { class: 'cmp-stage' }, frame, mixRow),
      h('div', { class: 'adjust-head' }, h('div', { class: 'tabs adjust-tabs', role: 'tablist' }, ...adjustTabs), resetBtn),
      ...Object.values(adjustPanels),
      h('div', { class: 'row cmp-actions' },
        h('button', { class: 'primary', onclick: () => exportImage().catch(e => alert(e.message)) }, '比較画像をダウンロード'),
        h('button', { class: 'primary', onclick: makePost }, 'SNS投稿画像を作る')),
      h('p', { class: 'muted cmp-note' }, '調整するのは位置・大きさ・回転だけです。形や色は加工しません。')));
    await load();
    if (post) makePost();
  }
  return { open };
})();
