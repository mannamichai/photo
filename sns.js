// SNS投稿画像。比較画像(左右並べ)を、背景と文字を付けた1枚の画像にする。画像は端末の中で作る。
const Sns = (() => {
  const KEY = 'sns-settings';
  const SIZES = { square: ['正方形', 1080, 1080], portrait: ['縦長 4:5', 1080, 1350], story: ['ストーリー 9:16', 1080, 1920] };
  const FONTS = {
    gothic: ['ゴシック体', '"Helvetica Neue", Arial, "Hiragino Sans", "Noto Sans JP", "Yu Gothic", sans-serif'],
    mincho: ['明朝体', '"Times New Roman", "Hiragino Mincho ProN", "Noto Serif JP", "Yu Mincho", serif']
  };
  const newText = y => ({ text: '', size: 56, color: '#000000', x: 0.5, y, font: 'gothic', band: false, align: 'center' });
  // タイトルと下の文字の欄は常に表示する(消せるのは追加した文字だけ)
  const FIXED = {
    title: { name: 'タイトル', placeholder: 'タイトルを入力（改行できます）', make: () => ({ ...newText(0.1), role: 'title' }) },
    bottom: { name: '下の文字', placeholder: '説明などを入力（改行できます）', make: () => ({ ...newText(0.9), size: 40, role: 'bottom' }) }
  };
  const defaults = () => ({ size: 'square', color: '#e9e7e3', grad: { from: '#f6e3dc', to: '#cdd8ea', dir: 'v' }, design: '', bg: '', scale: 0.94, y: 0.5, tall: {}, frame: false, frameColor: '#ffffff', frameWidth: 14, items: [], texts: Object.values(FIXED).map(f => f.make()) });
  // 背景デザインに合わせた色と書体
  const inked = (t, design) => DESIGNS[design] ? { ...t, color: DESIGNS[design].ink, font: DESIGNS[design].font } : t;

  // 用意してある背景デザイン。画像ファイルを使わず、どの形でも合うように描く
  function gradient(c, W, H, ...colors) {
    const g = c.createLinearGradient(0, 0, W, H);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  function line(c, color, width, ...points) {
    c.strokeStyle = color; c.lineWidth = width; c.beginPath();
    points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.stroke();
  }
  function box(c, color, width, inset, W, H) {
    c.strokeStyle = color; c.lineWidth = width; c.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
  }
  // 毎回同じ模様になる乱数
  function random(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

  // ink: そのデザインで読みやすい文字の色、font: 合う書体
  const DESIGNS = {
    noir: { name: 'ブラック×ゴールド', ink: '#e8d3a0', font: 'mincho', draw(c, W, H) {
      gradient(c, W, H, '#1d1b19', '#0b0b0b', '#1a1714');
      box(c, '#c9a961', 4, 26, W, H); box(c, 'rgba(201,169,97,.5)', 1.5, 42, W, H);
    } },
    marble: { name: '大理石', ink: '#2b2b2b', font: 'mincho', draw(c, W, H) {
      gradient(c, W, H, '#f7f5f2', '#ebe7e2', '#f5f3f0');
      const r = random(7);
      for (let i = 0; i < 26; i++) {
        let x = r() * W * 1.4 - W * 0.2, y = -40;
        const points = [[x, y]], drift = (r() - 0.5) * 90;
        while (y < H + 40) { y += 30 + r() * 50; x += drift + (r() - 0.5) * 80; points.push([x, y]); }
        line(c, `rgba(120,112,104,${0.05 + r() * 0.16})`, 0.6 + r() * (i % 6 ? 2 : 7), ...points);
      }
      box(c, '#b79a63', 2, 30, W, H);
    } },
    rose: { name: 'ローズベージュ', ink: '#6a4138', font: 'mincho', draw(c, W, H) {
      gradient(c, W, H, '#f8ece6', '#ecd3c9', '#f5e3da');
      for (const [x, y, radius] of [[0.92, 0.08, 0.34], [0.06, 0.94, 0.42], [0.1, 0.12, 0.1]]) {
        c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(W * x, H * y, W * radius, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(176,122,105,.5)'; c.lineWidth = 2; c.beginPath(); c.arc(W * x, H * y, W * radius + 18, 0, Math.PI * 2); c.stroke();
      }
    } },
    navy: { name: 'ネイビー', ink: '#ffffff', font: 'gothic', draw(c, W, H) {
      gradient(c, W, H, '#1c3258', '#0c1a33', '#152a4d');
      for (let i = -H; i < W; i += 46) line(c, 'rgba(255,255,255,.035)', 12, [i, H], [i + H, 0]);
      const k = W * 0.13, m = 30;
      line(c, '#d8b878', 5, [m, m + k], [m, m], [m + k, m]);
      line(c, '#d8b878', 5, [W - m - k, H - m], [W - m, H - m], [W - m, H - m - k]);
    } },
    mono: { name: 'モノトーン', ink: '#000000', font: 'gothic', draw(c, W, H) {
      c.fillStyle = '#e9e7e3'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#fff'; c.fillRect(30, 30, W - 60, H - 60);
      box(c, '#000', 2, 30, W, H);
      line(c, '#000', 8, [W / 2 - 60, 30], [W / 2 + 60, 30]);
      line(c, '#000', 8, [W / 2 - 60, H - 30], [W / 2 + 60, H - 30]);
    } }
  };

  // 2色のグラデーション背景。dir は色が変わる向き: v 上から下、h 左から右、d 左上から右下
  function paintGradient(c, W, H, { from, to, dir }) {
    const g = c.createLinearGradient(0, 0, dir === 'v' ? 0 : W, dir === 'h' ? 0 : H);
    g.addColorStop(0, from); g.addColorStop(1, to);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }

  // 保存した値の欠けや古い形式を補う
  function complete(saved) {
    const s = { ...defaults(), ...saved };
    if (!SIZES[s.size]) s.size = 'square';
    s.tall = { ...s.tall };
    s.grad = { ...defaults().grad, ...s.grad };
    s.texts = (Array.isArray(s.texts) ? s.texts : []).map(t => ({ ...newText(0.5), ...t }));
    for (const [role, f] of Object.entries(FIXED)) {
      if (s.texts.some(t => t.role === role)) continue;
      // 以前の保存内容は、上の文字をタイトル、下の文字を下の欄にする。無ければ空の欄を足す
      const old = s.texts.find(t => !t.role && (role === 'title' ? t.y < 0.5 : t.y >= 0.5));
      if (old) old.role = role;
      else s.texts.push(inked(f.make(), s.design));
    }
    const order = t => t.role === 'title' ? 0 : t.role === 'bottom' ? 1 : 2;
    s.texts.sort((a, b) => order(a) - order(b));
    s.items = (Array.isArray(s.items) ? s.items : [])
      .filter(it => it && (it.kind === 'rect' || (it.kind === 'image' && String(it.src).startsWith('data:image/'))))
      .map(it => ({ layer: 'over', x: 0.5, y: 0.5, w: 0.3, h: 0.1, color: '#000000', opacity: 1, ...it }));
    return s;
  }
  // 前に作ったときの背景・文字を、次も使う
  function load() {
    try { return complete(JSON.parse(localStorage.getItem(KEY))); } catch { return defaults(); }
  }

  function store(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); }
    catch { try { localStorage.setItem(KEY, JSON.stringify({ ...s, bg: '', items: s.items.filter(it => it.kind !== 'image') })); } catch { /* 保存できなくても作成は続ける */ } }
  }

  // 画像を画面いっぱいに敷く(はみ出す部分は切る)
  function cover(c, img, W, H) {
    const s = Math.max(W / img.width, H / img.height);
    c.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s);
  }
  // 文字を左右に寄せるときに、外枠との間に空ける幅(画像の横幅に対する割合)
  const MARGIN = 0.08;
  // align: 左寄せなら x は文字の左端、右寄せなら右端、中央なら中心の位置
  function drawText(c, t, W, H) {
    if (!t.text.trim()) return null;
    const lines = t.text.split('\n'), family = (FONTS[t.font] || FONTS.gothic)[1];
    const align = ['left', 'right'].includes(t.align) ? t.align : 'center';
    c.save();
    c.textAlign = align; c.textBaseline = 'middle';
    let size = t.size;
    c.font = `bold ${size}px ${family}`;
    const widest = () => Math.max(...lines.map(l => c.measureText(l).width));
    // 横にはみ出す場合は、左右に余白が残る大きさまで小さくする
    const room = W * (1 - MARGIN * 2);
    if (widest() > room) { size *= room / widest(); c.font = `bold ${size}px ${family}`; }
    const gap = size * 1.35, x = W * t.x, top = H * t.y - gap * (lines.length - 1) / 2;
    const width = widest(), left = align === 'left' ? x : align === 'right' ? x - width : x - width / 2;
    if (t.band) {
      const n = parseInt(t.color.slice(1), 16);
      const light = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 150;
      c.fillStyle = light ? 'rgba(0,0,0,.65)' : 'rgba(255,255,255,.8)';
      c.fillRect(left - size / 2, top - gap / 2 - size * 0.1, width + size, gap * lines.length + size * 0.2);
    }
    c.fillStyle = t.color;
    lines.forEach((line, i) => c.fillText(line, x, top + gap * i));
    c.restore();
    return { x: left, y: top - gap / 2, w: width, h: gap * lines.length }; // 指で動かすときの範囲
  }
  // 重ねる四角と画像。位置と大きさは仕上がりに対する割合
  function itemRect(it, W, H, img) {
    const w = W * it.w, height = it.kind === 'rect' ? H * it.h : img ? w * img.height / img.width : w;
    return { x: W * it.x - w / 2, y: H * it.y - height / 2, w, h: height };
  }
  function drawItem(c, it, W, H, picture) {
    const img = it.kind === 'image' ? picture(it.src) : null;
    if (it.kind === 'image' && !img) return;
    const a = itemRect(it, W, H, img);
    c.save(); c.globalAlpha = it.opacity;
    if (img) c.drawImage(img, a.x, a.y, a.w, a.h);
    else { c.fillStyle = it.color; c.fillRect(a.x, a.y, a.w, a.h); }
    c.restore();
  }
  // 写真の切り抜き。w・h は見せる範囲の割合、z は拡大、x・y は見せる位置(0〜1)。z・x・y はビフォアとアフターの順
  const GAP = 12;
  const noCrop = () => ({ w: 1, h: 1, linked: true, z: [1, 1], x: [0.5, 0.5], y: [0.5, 0.5] });
  // 2枚を切り抜いて左右に並べる。parts には、元の写真のどこを使ったかを残す
  function compose(canvas, { photos, labels, W, H, crop }) {
    const fw = Math.round(W * crop.w), fh = Math.round(H * crop.h);
    canvas.width = fw * 2 + GAP; canvas.height = fh;
    const c = canvas.getContext('2d');
    c.fillStyle = '#000'; c.fillRect(0, 0, canvas.width, fh);
    const parts = photos.map((photo, i) => {
      const z = crop.z[i], sw = fw / z, sh = fh / z, sx = (W - sw) * crop.x[i], sy = (H - sh) * crop.y[i];
      const k = photo.width / W, dx = i * (fw + GAP);
      c.drawImage(photo, sx * k, sy * k, sw * k, sh * k, dx, 0, fw, fh);
      const set = Labels.get();
      if (set.show) {
        let size = Math.max(24, Math.round(fw * 0.037)) * set.size;
        c.font = `bold ${size}px sans-serif`;
        // 左右を細く切っても、見出しが写真の幅に収まるようにする
        const fit = (fw - 40) / (c.measureText(labels[i]).width + size * 0.8);
        if (fit < 1) { size *= fit; c.font = `bold ${size}px sans-serif`; }
        const width = c.measureText(labels[i]).width + size * 0.8, at = Labels.place(dx, fw, fh, width, size * 1.5);
        c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(at.x, at.y, width, size * 1.5);
        c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(labels[i], at.x + size * 0.4, at.y + size * 0.77);
      }      return { z, sx, sy, dx };
    });
    return { canvas, parts, W, H, fw, full: W * 2 + GAP };
  }

  // 隠す部分。位置と大きさは切り抜く前の左右並べに対する割合なので、切り抜きや拡大をしても写真の同じ場所を隠す
  const MASKS = { circle: '●', square: '■', mosaic: 'モザイク' };
  const sideOf = (m, v) => m.x * v.full < v.W + GAP / 2 ? 0 : 1;
  // r: 仕上がりの中で写真を置いた範囲。clip はその写真1枚分の範囲
  function maskRect(m, r, v) {
    const side = sideOf(m, v), p = v.parts[side], k = r.w / v.canvas.width;
    const cx = r.x + (p.dx + (m.x * v.full - side * (v.W + GAP) - p.sx) * p.z) * k;
    const cy = r.y + (m.y * v.H - p.sy) * p.z * k;
    const w = m.w * v.full * p.z * k, height = m.type === 'circle' ? w : m.h * v.full * p.z * k;
    return { x: cx - w / 2, y: cy - height / 2, w, h: height, scale: p.z * k, clip: { x: r.x + p.dx * k, y: r.y, w: v.fw * k, h: r.h } };
  }
  function drawMask(c, m, r, v) {
    const a = maskRect(m, r, v);
    c.save(); c.beginPath(); c.rect(a.clip.x, a.clip.y, a.clip.w, a.clip.h); c.clip();
    if (m.type === 'circle') {
      c.fillStyle = m.color; c.beginPath(); c.arc(a.x + a.w / 2, a.y + a.h / 2, a.w / 2, 0, Math.PI * 2); c.fill();
    } else if (m.type === 'square') {
      c.fillStyle = m.color; c.fillRect(a.x, a.y, a.w, a.h);
    } else {
      // 小さく縮めてから拡大して戻すので、元の細部は画像に残らない
      const x = Math.max(0, Math.floor(Math.max(a.x, a.clip.x))), y = Math.max(0, Math.floor(Math.max(a.y, a.clip.y)));
      const w = Math.min(c.canvas.width, Math.ceil(Math.min(a.x + a.w, a.clip.x + a.clip.w))) - x;
      const height = Math.min(c.canvas.height, Math.ceil(Math.min(a.y + a.h, a.clip.y + a.clip.h))) - y;
      if (w > 0 && height > 0) {
        const small = document.createElement('canvas');
        small.width = Math.max(1, Math.round(w / m.block)); small.height = Math.max(1, Math.round(height / m.block));
        const sc = small.getContext('2d');
        sc.imageSmoothingQuality = 'high';
        sc.drawImage(c.canvas, x, y, w, height, 0, 0, small.width, small.height);
        c.imageSmoothingEnabled = false;
        c.drawImage(small, 0, 0, small.width, small.height, x, y, w, height);
      }
    }
    c.restore();
  }
  // 重なる順: 背景 → 写真の下の図形・画像 → 比較写真 → 隠す部分 → 写真の上の図形・画像 → 文字
  function render(canvas, s, view, bg, masks, picture) {
    const photo = view.canvas;
    const [, W, H] = SIZES[s.size];
    canvas.width = W; canvas.height = H;
    const c = canvas.getContext('2d');
    c.fillStyle = s.color; c.fillRect(0, 0, W, H);
    if (DESIGNS[s.design]) { c.save(); DESIGNS[s.design].draw(c, W, H); c.restore(); }
    else if (s.design === 'grad') paintGradient(c, W, H, s.grad);
    if (bg) cover(c, bg, W, H);
    let w = W * s.scale, h = w * photo.height / photo.width;
    if (h > H) { w *= H / h; h = H; }
    const x = (W - w) / 2, y = H * s.y - h / 2;
    s.items.filter(it => it.layer === 'under').forEach(it => drawItem(c, it, W, H, picture));
    const edge = s.frameWidth;
    if (s.frame) { c.fillStyle = s.frameColor; c.fillRect(x - edge, y - edge, w + edge * 2, h + edge * 2); }
    c.drawImage(photo, x, y, w, h);
    canvas.photoRect = { x, y, w, h };
    masks.forEach(m => drawMask(c, m, canvas.photoRect, view));
    s.items.filter(it => it.layer !== 'under').forEach(it => drawItem(c, it, W, H, picture));
    canvas.textBoxes = s.texts.map(t => ({ t, box: drawText(c, t, W, H) })).filter(b => b.box);
  }

  // args: photos(ビフォア・アフターの canvas)、labels、1枚の大きさ W・H、tone(明るさ・色味の読み書き)、
  // crop(切り抜き)と masks(隠す部分)はこの写真だけに使い、次には残さない
  function open(root, args) {
    const { filename, onClose, onHome, tone, masks = [], crop = noCrop() } = args;
    const source = { ...args, crop };
    const composed = document.createElement('canvas');
    let view = null;
    const s = load();
    let bg = null;
    const canvas = h('canvas', { class: 'sns-preview', role: 'img', 'aria-label': '投稿画像の仕上がり' });
    let tab = 'back';
    const pictures = new Map();
    // 重ねる画像は読み込みが終わってから描く
    function picture(src) {
      if (!pictures.has(src)) {
        const img = new Image();
        img.onload = () => draw();
        img.src = src;
        pictures.set(src, img);
      }
      const img = pictures.get(src);
      return img.complete && img.naturalWidth ? img : null;
    }
    function draw() {
      // 写真の高さを上げた分は、左右を切って縦長にする(2枚とも同じ。引き伸ばさない)
      view = compose(composed, { ...source, crop: { ...crop, w: crop.w / (s.tall[s.size] || 1) } });
      render(canvas, s, view, bg, masks, picture);
      // 開いているタブのものがあるときは、仕上がりの上を指でなぞって動かせるようにする
      canvas.classList.toggle('masking', tab === 'mask' ? masks.length > 0 : tab === 'items' ? s.items.length > 0 : tab === 'text' && canvas.textBoxes.length > 0);
    }
    let saveTimer = 0;
    const changed = () => { draw(); clearTimeout(saveTimer); saveTimer = setTimeout(() => store(s), 400); };
    function loadBg() {
      if (!s.bg) { bg = null; return draw(); }
      const img = new Image();
      img.onload = () => { bg = img; draw(); };
      img.src = s.bg;
    }

    const slider = (label, target, key, min, max, step) => {
      const input = h('input', { type: 'range', min, max, step, oninput: e => { target[key] = +e.target.value; changed(); } });
      input.value = target[key];
      return h('label', { class: 'slider' }, h('span', {}, label), input);
    };
    const toggle = (label, target, key) => h('button', { class: target[key] ? 'on' : '', 'aria-pressed': String(!!target[key]), onclick: e => {
      target[key] = !target[key];
      e.target.className = target[key] ? 'on' : '';
      e.target.setAttribute('aria-pressed', String(target[key]));
      changed();
    } }, label);
    const color = (label, target, key) => {
      const input = h('input', { type: 'color', oninput: e => { target[key] = e.target.value; changed(); } });
      input.value = target[key];
      return h('label', { class: 'field' }, label, input);
    };

    // 写真の高さは、画像の形ごとに覚える
    const tallInput = h('input', { type: 'range', min: 1, max: 2, step: 0.005, oninput: e => { s.tall[s.size] = +e.target.value; changed(); } });
    const syncTall = () => { tallInput.value = s.tall[s.size] || 1; };
    syncTall();

    const sizeButtons = Object.entries(SIZES).map(([id, [name]]) => h('button', { class: s.size === id ? 'on' : '', onclick: e => {
      s.size = id;
      syncTall();
      sizeButtons.forEach(b => { b.className = ''; });
      e.target.className = 'on';
      changed();
    } }, name));

    const bgInput = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async e => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
        const k = Math.min(1, 1920 / Math.max(bmp.width, bmp.height));
        const small = document.createElement('canvas');
        small.width = Math.round(bmp.width * k); small.height = Math.round(bmp.height * k);
        small.getContext('2d').drawImage(bmp, 0, 0, small.width, small.height);
        bmp.close();
        s.bg = small.toDataURL('image/jpeg', 0.85);
        removeBg.disabled = false;
        s.design = ''; markDesign();
        loadBg(); store(s);
      } catch (err) { alert('背景画像を読み込めませんでした: ' + err.message); }
    } });
    const removeBg = h('button', { disabled: !s.bg, onclick: () => { s.bg = ''; removeBg.disabled = true; markDesign(); loadBg(); store(s); } }, '背景画像を外す');

    // 背景デザインの見本。まだ入力も色・書体の選択もしていない文字欄だけ、読みやすい色と書体にする
    const designButtons = Object.entries(DESIGNS).map(([id, d]) => {
      const sample = h('canvas', { width: 216, height: 216, 'aria-hidden': 'true' });
      const c = sample.getContext('2d');
      c.scale(0.2, 0.2); d.draw(c, 1080, 1080);
      return h('button', { class: 'sns-design', 'data-design': id, onclick: () => {
        s.design = id; s.bg = ''; removeBg.disabled = true;
        s.texts.forEach(t => { if (!t.picked && !t.text.trim()) { t.color = d.ink; t.font = d.font; } });
        markDesign(); renderTexts(); loadBg(); changed();
      } }, sample, h('span', {}, d.name));
    });
    // 見本の最後は1色の背景。押すとその色にして、色を選ぶ画面を開く
    const solidSample = h('canvas', { width: 216, height: 216, 'aria-hidden': 'true' });
    function paintSolid() {
      const c = solidSample.getContext('2d');
      c.fillStyle = s.color; c.fillRect(0, 0, 216, 216);
      c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2; c.strokeRect(1, 1, 214, 214);
    }
    function useSolid() {
      s.design = ''; s.bg = ''; removeBg.disabled = true;
      paintSolid(); markDesign(); loadBg(); changed();
    }
    const solidInput = h('input', { type: 'color', class: 'sns-solid-input', tabindex: -1, 'aria-hidden': 'true', oninput: e => { s.color = e.target.value; useSolid(); } });
    solidInput.value = s.color;
    const solidButton = h('button', { class: 'sns-design', 'data-design': 'solid', onclick: () => { useSolid(); solidInput.click(); } },
      solidSample, h('span', {}, '背景を一色にする'));
    paintSolid();
    const solidTile = h('div', { class: 'sns-solid' }, solidButton, solidInput);
    // 2色のグラデーション。選んでいる間だけ、色と向きの設定を下に出す
    const gradSample = h('canvas', { width: 216, height: 216, 'aria-hidden': 'true' });
    const paintGradSample = () => paintGradient(gradSample.getContext('2d'), 216, 216, s.grad);
    function useGradient() {
      s.design = 'grad'; s.bg = ''; removeBg.disabled = true;
      paintGradSample(); markDesign(); loadBg(); changed();
    }
    const gradButton = h('button', { class: 'sns-design', 'data-design': 'grad', onclick: useGradient }, gradSample, h('span', {}, '2色のグラデーション'));
    const gradColor = (label, key) => {
      const input = h('input', { type: 'color', oninput: e => { s.grad[key] = e.target.value; useGradient(); } });
      input.value = s.grad[key];
      return h('label', { class: 'field' }, label, input);
    };
    const dirButtons = [['v', '上から下'], ['h', '左から右'], ['d', '斜め']].map(([dir, name]) =>
      h('button', { 'data-dir': dir, onclick: () => { s.grad.dir = dir; useGradient(); } }, name));
    const gradPanel = h('div', { class: 'sns-grad' },
      h('div', { class: 'sns-style' }, gradColor('色 1', 'from'), gradColor('色 2', 'to')),
      h('div', { class: 'sns-place' }, h('span', {}, '向き'), h('div', { class: 'tabs' }, ...dirButtons)));
    paintGradSample();
    function markDesign() {
      [...designButtons, solidButton, gradButton].forEach(b => {
        const on = b === solidButton ? !s.design && !s.bg : b.dataset.design === s.design;
        b.classList.toggle('chosen', on); b.setAttribute('aria-pressed', String(on));
      });
      gradPanel.hidden = s.design !== 'grad';
      dirButtons.forEach(b => {
        const on = b.dataset.dir === s.grad.dir;
        b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', String(on));
      });
    }

    // 置く位置。左・右は外枠から余白を空けて寄せる。上下や細かい位置は、仕上がりの上で動かす
    const PLACES = [['left', '左', MARGIN], ['center', '中央', 0.5], ['right', '右', 1 - MARGIN]];
    function placeButtons(t) {
      const buttons = PLACES.map(([value, name, x]) => h('button', { 'aria-pressed': String(t.align === value), class: t.align === value ? 'on' : '', onclick: () => {
        t.align = value; t.x = x;
        renderTexts(); changed();
      } }, name));
      return h('div', { class: 'sns-place' }, h('span', {}, '位置'), h('div', { class: 'tabs' }, ...buttons));
    }
    // 文字の高さのつまみ。右へ動かすほど上に置く
    function heightSlider(t) {
      const input = h('input', { type: 'range', min: 0.06, max: 0.94, step: 0.005, oninput: e => { t.y = 1 - e.target.value; changed(); } });
      input.value = 1 - t.y;
      return h('label', { class: 'slider' }, h('span', {}, '高さ'), input);
    }

    const textList = h('div', {});
    function renderTexts() {
      textList.replaceChildren(...s.texts.map((t, i) => {
        const fixed = FIXED[t.role];
        const area = h('textarea', { rows: 2, maxlength: 300, placeholder: fixed ? fixed.placeholder : '入れたい文字（改行できます）', oninput: e => { t.text = e.target.value; changed(); } });
        area.value = t.text;
        const font = h('select', { onchange: e => { t.font = e.target.value; t.picked = true; changed(); } },
          ...Object.entries(FONTS).map(([id, [name]]) => h('option', { value: id }, name)));
        font.value = t.font;
        const ink = color('色', t, 'color');
        ink.querySelector('input').addEventListener('input', () => { t.picked = true; });
        return h('div', { class: 'sns-text' },
          h('label', { class: 'field' }, fixed ? fixed.name : `追加の文字 ${i - 1}`, area),
          slider('大きさ', t, 'size', 20, 140, 1),
          heightSlider(t),
          placeButtons(t),
          h('div', { class: 'sns-style' }, ink, h('label', { class: 'field' }, '書体', font), toggle('文字の下に帯', t, 'band')),
          fixed ? null : h('div', { class: 'row' }, h('button', { class: 'danger', onclick: () => { s.texts.splice(i, 1); renderTexts(); changed(); } }, 'この文字を削除')));
      }));
    }

    const maskList = h('div', {});
    function renderMasks() {
      maskList.replaceChildren(...masks.map((m, i) => h('div', { class: 'sns-text' },
        h('h3', {}, `${i + 1}. ${MASKS[m.type]}`),
        slider(m.type === 'circle' ? '大きさ' : '横幅', m, 'w', 0.02, 0.5, 0.002),
        m.type === 'circle' ? null : slider('高さ', m, 'h', 0.02, 0.5, 0.002),
        m.type === 'mosaic' ? slider('粗さ', m, 'block', 12, 80, 1) : null,
        slider('左右', m, 'x', 0, 1, 0.002),
        slider('上下', m, 'y', 0, 1, 0.002),
        m.type === 'mosaic' ? null : color('色', m, 'color'),
        h('div', { class: 'row' },
          h('button', { onclick: () => {
            const shift = (view.W + GAP) / view.full;
            masks.push({ ...m, x: m.x + (sideOf(m, view) ? -shift : shift) }); renderMasks(); draw();
          } }, '反対側の写真にも付ける'),
          h('button', { class: 'danger', onclick: () => { masks.splice(i, 1); renderMasks(); draw(); } }, '削除')))));
    }
    const addMask = type => h('button', { onclick: () => {
      // 切り抜いていても見えるように、ビフォアの見えている範囲の中央に置く
      const p = view.parts[0], size = 1 / p.z * crop.w;
      masks.push({ type, x: (p.sx + view.fw / p.z / 2) / view.full, y: (p.sy + view.canvas.height / p.z / 2) / view.H,
        w: 0.1 * size, h: (type === 'mosaic' ? 0.08 : 0.05) * size, color: '#000000', block: 24 });
      renderMasks(); draw();
    } }, `${MASKS[type]}を追加`);

    // 写真の切り抜き
    const cropList = h('div', {});
    function renderCrop() {
      const range = (label, value, min, max, apply) => {
        const input = h('input', { type: 'range', min, max, step: 0.005, oninput: e => { apply(+e.target.value); draw(); } });
        input.value = value;
        return h('label', { class: 'slider' }, h('span', {}, label), input);
      };
      // まとめて: 2枚を同じ値で調整する(切り替えるとビフォアの値にそろう)。個別: 1枚ずつ調整する
      const mode = (linked, label) => h('button', { class: crop.linked === linked ? 'on' : '', 'aria-pressed': String(crop.linked === linked), onclick: () => {
        crop.linked = linked;
        if (linked) for (const key of ['z', 'x', 'y']) crop[key] = [crop[key][0], crop[key][0]];
        renderCrop(); draw();
      } }, label);      const one = i => ['z', 'x', 'y'].map((key, n) => range(['拡大', '左右の位置', '上下の位置'][n], crop[key][i], key === 'z' ? 1 : 0, key === 'z' ? 3 : 1,
        v => { if (crop.linked) crop[key] = [v, v]; else crop[key][i] = v; }));
      cropList.replaceChildren(
        range('見せる横幅', crop.w, 0.3, 1, v => { crop.w = v; }),
        range('見せる高さ', crop.h, 0.3, 1, v => { crop.h = v; }),
        h('div', { class: 'row' },
          mode(true, 'まとめて調整'), mode(false, '個別に調整'),
          h('button', { onclick: () => { Object.assign(crop, noCrop(), { linked: crop.linked }); renderCrop(); draw(); } }, '元に戻す')),
        ...(crop.linked ? one(0) : [h('h3', {}, 'ビフォア'), ...one(0), h('h3', {}, 'アフター'), ...one(1)]));
    }

    // 明るさ・色味。ビフォアとアフターをタブで切り替えて、別々に直す
    const toneList = h('div', {});
    let toneSide = 0;
    const waiting = new Set();
    // 写真全体を計算し直すので、続けて動かす間は画面の更新ごとに1回にまとめる
    function retone(i, values) {
      tone.set(i, values);
      if (!waiting.size) requestAnimationFrame(() => { waiting.forEach(n => tone.apply(n)); waiting.clear(); draw(); });
      waiting.add(i);
    }
    function renderTone() {
      const i = toneSide, name = ['BEFORE', 'AFTER'][i];
      const range = (label, key, min, max, step, fmt) => {
        const val = h('span', {}, fmt(tone.get(i)[key]));
        const input = h('input', { type: 'range', min, max, step, 'aria-label': `投稿画像の${name}の${label}`, oninput: e => { retone(i, { [key]: +e.target.value }); val.textContent = fmt(+e.target.value); } });
        input.value = tone.get(i)[key];
        return h('label', { class: 'slider' }, h('span', {}, label), input, val);
      };
      const tab = n => h('button', { role: 'tab', class: n === i ? 'on' : '', 'aria-selected': String(n === i), onclick: () => { toneSide = n; renderTone(); } }, ['BEFORE', 'AFTER'][n]);
      toneList.replaceChildren(
        h('div', { class: 'tabs', role: 'tablist' }, tab(0), tab(1)),
        range('明るさ', 'light', 0.8, 2, 0.01, v => Math.round(v * 100) + '%'),
        range('色味', 'warm', -40, 40, 1, v => v === 0 ? '0' : v > 0 ? `暖 ${v}` : `寒 ${-v}`),
        h('div', { class: 'row' }, h('button', { onclick: () => { retone(i, { light: 1, warm: 0 }); renderTone(); } }, `${name}を元の明るさ・色に戻す`)));
    }

    // 重ねる四角と画像
    const itemList = h('div', {});
    function renderItems() {
      itemList.replaceChildren(...s.items.map((it, i) => {
        const layer = h('select', { onchange: e => { it.layer = e.target.value; changed(); } },
          h('option', { value: 'over' }, '写真の上（文字の下）'), h('option', { value: 'under' }, '写真の下'));
        layer.value = it.layer;
        const rect = it.kind === 'rect';
        return h('div', { class: 'sns-text' },
          h('h3', {}, `${i + 1}. ${rect ? '■ 四角' : '画像'}`),
          slider(rect ? '横幅' : '大きさ', it, 'w', 0.03, 1, 0.002),
          rect ? slider('高さ', it, 'h', 0.01, 1, 0.002) : null,
          slider('左右', it, 'x', 0, 1, 0.002),
          slider('上下', it, 'y', 0, 1, 0.002),
          slider('濃さ', it, 'opacity', 0.1, 1, 0.01),
          // 色・重ねる場所・削除は1行に並べる(狭い画面では折り返す)
          h('div', { class: 'sns-itemrow' },
            rect ? color('色', it, 'color') : null,
            h('label', { class: 'field' }, '重ねる場所', layer),
            h('button', { class: 'danger', onclick: () => { s.items.splice(i, 1); renderItems(); changed(); } }, '削除')));
      }));
    }
    const addRect = h('button', { onclick: () => {
      s.items.push({ kind: 'rect', layer: 'over', x: 0.5, y: 0.5, w: 0.6, h: 0.1, color: '#000000', opacity: 0.7 });
      renderItems(); changed();
    } }, '■の四角を追加');
    const imageInput = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async e => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
        const k = Math.min(1, 800 / Math.max(bmp.width, bmp.height));
        const small = document.createElement('canvas');
        small.width = Math.max(1, Math.round(bmp.width * k)); small.height = Math.max(1, Math.round(bmp.height * k));
        small.getContext('2d').drawImage(bmp, 0, 0, small.width, small.height);
        bmp.close();
        // 透明な部分があるロゴなどは、透明のまま残す
        const src = /jpe?g|heic/i.test(f.type) ? small.toDataURL('image/jpeg', 0.9) : small.toDataURL('image/png');
        s.items.push({ kind: 'image', layer: 'over', x: 0.5, y: 0.5, w: 0.3, opacity: 1, src });
        renderItems(); changed();
      } catch (err) { alert('画像を読み込めませんでした: ' + err.message); }
    } });

    // 仕上がりの上で、開いているタブのもの(文字・図形と画像・隠す部分)を指で動かす
    let held = null;
    const point = e => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height };
    };
    const hit = (a, p, pad) => p.x >= a.x - pad && p.x <= a.x + a.w + pad && p.y >= a.y - pad && p.y <= a.y + a.h + pad;
    // 指の位置にあるもの。重なっているときは上にあるものを選ぶ
    function pickAt(p) {
      const W = canvas.width, H = canvas.height;
      if (tab === 'mask') {
        const m = [...masks].reverse().find(m => hit(maskRect(m, canvas.photoRect, view), p, 30));
        if (!m) return null;
        const { scale } = maskRect(m, canvas.photoRect, view);
        return { target: m, sx: scale * view.full, sy: scale * view.H };
      }
      if (tab === 'items') {
        const order = [...s.items.filter(it => it.layer === 'under'), ...s.items.filter(it => it.layer !== 'under')].reverse();
        const it = order.find(it => hit(itemRect(it, W, H, it.kind === 'image' ? picture(it.src) : null), p, 20));
        return it ? { target: it, sx: W, sy: H } : null;
      }
      if (tab === 'text') {
        const found = [...canvas.textBoxes].reverse().find(b => hit(b.box, p, 20));
        return found ? { target: found.t, sx: W, sy: H } : null;
      }
      return null;
    }
    canvas.addEventListener('pointerdown', e => {
      const p = point(e), found = pickAt(p);
      if (!found) return;
      held = { ...found, from: p, x: found.target.x, y: found.target.y };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (!held) return;
      const p = point(e), clamp = v => Math.max(0, Math.min(1, v));
      held.target.x = clamp(held.x + (p.x - held.from.x) / held.sx);
      held.target.y = clamp(held.y + (p.y - held.from.y) / held.sy);
      changed();
    });
    // 動かし終わったら、つまみの位置を合わせる
    const drop = () => {
      if (!held) return;
      held = null;
      if (tab === 'mask') renderMasks(); else if (tab === 'items') renderItems(); else renderTexts();
    };
    canvas.addEventListener('pointerup', drop);
    canvas.addEventListener('pointercancel', drop);


    // 枠の太さや色を触ったら、枠を付けた状態にする
    const frameWidth = slider('枠の太さ', s, 'frameWidth', 2, 60, 1), frameColor = color('枠の色', s, 'frameColor');
    const frameCheck = h('input', { type: 'checkbox', onchange: e => { s.frame = e.target.checked; changed(); } });
    frameCheck.checked = !!s.frame;
    for (const el of [frameWidth, frameColor]) el.querySelector('input').addEventListener('input', () => {
      if (s.frame) return;
      s.frame = true; frameCheck.checked = true;
      changed();
    });

    // 設定は、仕上がりのすぐ下のタブで切り替える
    const card = (title, ...children) => h('div', { class: 'card' }, h('h2', {}, title), ...children);
    const panels = {
      back: ['背景', h('div', {},
        card('画像の形', h('div', { class: 'row' }, ...sizeButtons)),
        card('背景',
          h('div', { class: 'sns-designs' }, ...designButtons, solidTile, gradButton),
          gradPanel,
          h('p', { class: 'muted' }, 'オリジナルの画像も使えます'),
          h('div', { class: 'row' }, h('button', { onclick: () => bgInput.click() }, '背景画像をアップロード'), removeBg, bgInput)))],
      photo: ['写真', h('div', {},
        card('写真の切り抜き',
          h('p', { class: 'muted' }, '余分な背景は「見せる横幅・高さ」で切り、拡大と位置で合わせます。比較として正しく伝わるよう、2枚は同じ倍率が基本です。'),
          cropList),
        card('比較写真全体の大きさ',
          slider('大きさ', s, 'scale', 0.4, 1, 0.005),
          h('label', { class: 'slider' }, h('span', {}, '高さ'), tallInput),
          slider('上下の位置', s, 'y', 0.2, 0.8, 0.005),
          h('p', { class: 'muted' }, '高さを上げると、写真の左右を切って縦長にします。顔の位置は上の「左右の位置」で合わせてください。'),
          h('label', { class: 'check' }, frameCheck, h('span', {}, '写真の枠を付ける')),
          h('div', { class: 'sns-frame' }, frameWidth, frameColor)),
        card('明るさ・色味',
          h('p', { class: 'muted' }, '比較画面の調整と同じ値です。ここで変えると比較画面にも反映されます。'),
          toneList))],
      items: ['画像', card('画像を重ねる',
        h('p', { class: 'muted' }, '四角は文字の後ろの帯などに使えます。画像はロゴなどを重ねられます。仕上がりの上で、指で動かせます。'),
        itemList, h('div', { class: 'row' }, addRect, h('button', { onclick: () => imageInput.click() }, '画像を重ねる'), imageInput))],
      text: ['文字', h('div', {}, card('タイトル・文字', h('p', { class: 'muted' }, '「高さ」と「位置」で置く場所を決めます。仕上がりの上で、指で動かすこともできます。'), textList,
        h('button', { onclick: () => { s.texts.push(inked(newText(0.5), s.design)); renderTexts(); changed(); } }, '文字を追加')),
        card('BEFORE・AFTERの文字',
          h('p', { class: 'muted' }, '写真に入る見出しです。比較画面と共通の設定です。'),
          Labels.controls(draw)))],
      mask: ['隠す', card('隠す',
        h('p', { class: 'muted' }, '仕上がりの画像の上で、指で動かせます。比較画面を閉じると消えます。'),
        maskList,
        h('div', { class: 'row' }, addMask('circle'), addMask('square'), addMask('mosaic')))]
    };
    const tabButtons = Object.entries(panels).map(([id, [name]]) => h('button', { role: 'tab', 'data-tab': id, onclick: () => { showTab(id); } }, name));
    function showTab(id) {
      tab = panels[id] ? id : 'back';
      tabButtons.forEach(b => {
        const on = b.dataset.tab === tab;
        b.className = on ? 'on' : ''; b.setAttribute('aria-selected', String(on));
      });
      Object.entries(panels).forEach(([key, [, el]]) => { el.hidden = key !== tab; });
      draw();
    }

    // 携帯は上から順に、広い画面は左に仕上がり、右にタブと設定を並べる
    const page = h('div', { class: 'page sns-page' },
      h('header', {}, h('button', { class: 'top-btn', onclick: () => { clearTimeout(saveTimer); store(s); onHome(); } }, 'TOP'), h('button', { onclick: () => { clearTimeout(saveTimer); store(s); page.remove(); onClose(); } }, '‹ 戻る'), h('h1', {}, 'SNS投稿画像')),
      h('div', { class: 'sns-layout' },
        h('div', { class: 'sns-stage' }, canvas, h('div', { class: 'sns-tabs', role: 'tablist' }, ...tabButtons)),
        h('div', { class: 'sns-side' },
          ...Object.values(panels).map(([, el]) => el),
          h('p', { class: 'muted' }, '投稿する前に、隠す部分がしっかり隠れているか、ご本人の同意と医療広告のルールを確認してください。'),
          h('button', { class: 'primary', onclick: () => canvas.toBlob(blob => {
            if (!blob) return alert('画像を作れませんでした');
            deliver(blob, filename).catch(e => alert(e.message));
          }, 'image/jpeg', 0.92) }, '投稿画像をダウンロード'))));
    draw();
    renderTexts(); renderCrop(); renderTone(); renderMasks(); renderItems(); markDesign(); showTab(tab);
    root.append(page);
    window.scrollTo(0, 0);
    loadBg();
  }
  return { open, noCrop };
})();
