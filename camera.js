// 撮影画面。ガイド線・ビフォア重ね表示・傾き・明るさのチェック。
const Camera = (() => {
  const prefs = { guide: true, grid: false, ghost: 'alpha', alpha: 0.4 };
  let motionAllowed = false;

  // 画像の明るさ・色味・左右差を数値にする
  function stats(source, w, h) {
    const c = document.createElement('canvas');
    c.width = 48; c.height = 64;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(source, ...(w || [0, 0, source.width, source.height]), 0, 0, 48, 64);
    const d = x.getImageData(0, 0, 48, 64).data;
    let lum = 0, r = 0, b = 0, left = 0, right = 0;
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      lum += l; r += d[i]; b += d[i + 2];
      if ((i / 4) % 48 < 24) left += l; else right += l;
    }
    const n = d.length / 4;
    return { lum: lum / n, warm: (r + 1) / (b + 1), balance: (left - right) / (lum + 1) };
  }

  // ビフォア写真の輪郭線だけを緑で抜き出す
  function edges(bmp) {
    const w = 360, h = Math.round(360 * bmp.height / bmp.width);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.filter = 'blur(1px)';
    x.drawImage(bmp, 0, 0, w, h);
    const src = x.getImageData(0, 0, w, h).data;
    const g = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) g[i] = 0.2126 * src[i * 4] + 0.7152 * src[i * 4 + 1] + 0.0722 * src[i * 4 + 2];
    const out = x.createImageData(w, h);
    for (let y = 1; y < h - 1; y++) for (let X = 1; X < w - 1; X++) {
      const i = y * w + X;
      const gx = g[i - w + 1] + 2 * g[i + 1] + g[i + w + 1] - g[i - w - 1] - 2 * g[i - 1] - g[i + w - 1];
      const gy = g[i + w - 1] + 2 * g[i + w] + g[i + w + 1] - g[i - w - 1] - 2 * g[i - w] - g[i - w + 1];
      const m = Math.hypot(gx, gy);
      if (m > 40) out.data.set([80, 255, 120, Math.min(255, m * 2.5)], i * 4);
    }
    x.putImageData(out, 0, 0);
    return c;
  }

  // 端末の向きから、左右の傾き(roll)と上下の傾き(pitch)を度で求める
  function tiltFrom(beta, gamma, screenAngle) {
    const rad = Math.PI / 180, b = beta * rad, g = gamma * rad, s = screenAngle * rad;
    const ux = -Math.cos(b) * Math.sin(g), uy = Math.sin(b), uz = Math.cos(b) * Math.cos(g);
    const sx = ux * Math.cos(s) - uy * Math.sin(s), sy = ux * Math.sin(s) + uy * Math.cos(s);
    return { roll: Math.atan2(sx, sy) / rad, pitch: Math.asin(Math.max(-1, Math.min(1, uz))) / rad };
  }

  async function open(root, { kase, angleId, stage, onClose }) {
    const guide = Guides.byId(angleId);
    const [gw, gh] = guide.size;
    const photos = (await DB.photos(kase.id)).filter(p => p.angleId === angleId);
    // 見本にする写真: 一番新しいビフォア
    const ref = photos.filter(p => p.stage === 'before').sort((a, b) => b.takenAt - a.takenAt)[0];
    const refBmp = ref ? await createImageBitmap(ref.blob) : null;
    const refStats = refBmp ? stats(refBmp) : null;
    const useRef = ref && stage !== 'before';

    const facing = 'environment'; // 背面カメラだけを使う
    let stream = null, tilt = null, zoom = (useRef && ref.zoom) || 1;
    let alive = true, timer = 0, startSeq = 0;
    // ガイド線の調整。アフターはビフォア撮影時と同じ、それ以外は角度ごとに前回の値
    const guideKey = 'guide:' + angleId;
    const stored = () => { try { return JSON.parse(localStorage.getItem(guideKey)); } catch { return null; } };
    let adj = Guides.clean(useRef && ref.guide ? ref.guide : stored());
    let adjusting = false;

    const video = h('video', { autoplay: true, playsinline: true, muted: true });
    video.muted = true;
    const ghostLayer = h('canvas', { class: 'layer' });
    const guideLayer = h('div', { class: 'layer' });
    const gridLayer = h('div', { class: 'layer' });
    const stageBox = h('div', { class: 'stage' }, video, ghostLayer, guideLayer, gridLayer);
    const msg = h('div', { class: 'cam-msg', hidden: true });
    const wrap = h('div', { class: 'stage-wrap' }, stageBox, msg);
    const meters = h('div', { class: 'meters' });

    gridLayer.innerHTML = `<svg viewBox="0 0 6 8" preserveAspectRatio="none" width="100%" height="100%">${[1, 2, 3, 4, 5].map(i => `<line x1="${i}" y1="0" x2="${i}" y2="8" stroke="#fff" stroke-opacity=".35" stroke-width="1" vector-effect="non-scaling-stroke"/>`).join('')}${[1, 2, 3, 4, 5, 6, 7].map(i => `<line x1="0" y1="${i}" x2="6" y2="${i}" stroke="#fff" stroke-opacity=".35" stroke-width="1" vector-effect="non-scaling-stroke"/>`).join('')}</svg>`;

    let edgeCache = null;
    function drawGhost() {
      const mode = refBmp ? prefs.ghost : 'off';
      ghostLayer.hidden = mode === 'off';
      if (mode === 'off') return;
      const img = mode === 'edge' ? (edgeCache || (edgeCache = edges(refBmp))) : refBmp;
      ghostLayer.width = img.width; ghostLayer.height = img.height;
      ghostLayer.getContext('2d').drawImage(img, 0, 0);
      ghostLayer.style.opacity = mode === 'edge' ? Math.min(1, prefs.alpha * 2) : prefs.alpha;
    }

    function layout() {
      const W = wrap.clientWidth, H = wrap.clientHeight;
      const s = Math.min(W / gw, H / gh);
      stageBox.style.width = gw * s + 'px';
      stageBox.style.height = gh * s + 'px';
    }

    // 画面に見えている範囲(中央切り抜き+拡大)を映像の座標で返す
    function cropRect() {
      const vw = video.videoWidth, vh = video.videoHeight, a = gw / gh;
      let cw = vw, ch = vw / a;
      if (ch > vh) { ch = vh; cw = vh * a; }
      cw /= zoom; ch /= zoom;
      return [(vw - cw) / 2, (vh - ch) / 2, cw, ch];
    }

    function stop() {
      if (stream) stream.getTracks().forEach(t => t.stop());
      stream = null;
    }
    async function start() {
      const seq = ++startSeq;
      stop();
      msg.hidden = true;
      shutter.disabled = true;
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('この開き方ではカメラを使えません(https のアドレスで開いてください)');
        const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 4032 }, height: { ideal: 3024 } } });
        if (!alive || seq !== startSeq) { s.getTracks().forEach(t => t.stop()); return; }
        stream = s;
        video.srcObject = s;
        await video.play();
        shutter.disabled = false;
      } catch (e) {
        if (!alive || seq !== startSeq) return;
        msg.hidden = false;
        msg.textContent = 'カメラを起動できません。ブラウザのカメラ許可を確認するか、「写真を取り込む」を使ってください。(' + e.message + ')';
      }
    }

    function onOrient(e) {
      if (e.beta == null || e.gamma == null) return;
      const angle = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0;
      tilt = tiltFrom(e.beta, e.gamma, angle);
    }
    function listenMotion() {
      window.addEventListener('deviceorientation', onOrient);
      motionAllowed = true;
      levelBtn.hidden = true;
    }

    function chip(text, ok) { return h('span', { class: 'chip' + (ok === undefined ? '' : ok ? ' ok' : ' ng') }, text); }
    function updateMeters() {
      const out = [];
      if (tilt) {
        const target = useRef && ref.tilt ? ref.tilt : { roll: 0, pitch: 0 };
        let dr = tilt.roll - target.roll;
        dr = ((dr + 540) % 360) - 180;
        const dp = tilt.pitch - target.pitch;
        out.push(chip(Math.abs(dr) <= 2 ? '左右の傾き OK' : `端末が${dr > 0 ? '左' : '右'}に${Math.abs(dr).toFixed(0)}°傾き`, Math.abs(dr) <= 2));
        // pitch が正 = 画面が上向き = 背面カメラは下向き
        const camDown = dp > 0;
        out.push(chip(Math.abs(dp) <= 3 ? '上下の角度 OK' : `カメラが${camDown ? '下' : '上'}向き ${Math.abs(dp).toFixed(0)}°`, Math.abs(dp) <= 3));
      }
      if (stream && video.videoWidth) {
        const now = stats(video, cropRect());
        if (useRef) {
          const dl = (now.lum - refStats.lum) / (refStats.lum + 1);
          out.push(chip(Math.abs(dl) <= 0.1 ? '明るさ OK' : dl > 0 ? 'ビフォアより明るい' : 'ビフォアより暗い', Math.abs(dl) <= 0.1));
          const dw = now.warm / refStats.warm - 1;
          out.push(chip(Math.abs(dw) <= 0.1 ? '色味 OK' : dw > 0 ? '色味が黄色・赤寄り' : '色味が青寄り', Math.abs(dw) <= 0.1));
          const db = now.balance - refStats.balance;
          out.push(chip(Math.abs(db) <= 0.06 ? '光の向き OK' : `${db > 0 ? '左' : '右'}側がビフォアより明るい`, Math.abs(db) <= 0.06));
        } else {
          const okL = now.lum > 70 && now.lum < 200;
          out.push(chip(okL ? '明るさ OK' : now.lum <= 70 ? '暗すぎます' : '明るすぎます', okL));
          const okB = Math.abs(now.balance) <= 0.08;
          out.push(chip(okB ? '左右の光 均一' : `画面の${now.balance > 0 ? '左' : '右'}側が明るい`, okB));
        }
      }
      meters.replaceChildren(...out);
    }

    async function save(source, rect, extra) {
      const maxSide = 2400;
      const s = Math.min(1, maxSide / Math.max(rect[2], rect[3]));
      const c = document.createElement('canvas');
      c.width = Math.round(rect[2] * s); c.height = Math.round(rect[3] * s);
      c.getContext('2d').drawImage(source, ...rect, 0, 0, c.width, c.height);
      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92));
      if (!blob) throw new Error('画像を作れませんでした');
      return { id: uid(), caseId: kase.id, angleId, stage, takenAt: Date.now(), blob, ...extra };
    }

    function review(photo) {
      const url = URL.createObjectURL(photo.blob);
      const dlg = h('dialog', {});
      const done = () => { dlg.close(); dlg.remove(); URL.revokeObjectURL(url); };
      dlg.append(
        h('img', { src: url, alt: '撮影した写真' }),
        h('div', { class: 'row' },
          h('button', { class: 'grow', onclick: done }, '撮り直す'),
          h('button', { class: 'grow primary', onclick: async e => {
            e.target.disabled = true;
            try { await DB.putPhoto(photo); done(); close(); Drive.sync(); }
            catch (err) { e.target.disabled = false; alert('保存できませんでした: ' + err.message); }
          } }, 'この写真を保存')));
      dlg.addEventListener('cancel', e => { e.preventDefault(); done(); });
      root.append(dlg);
      dlg.showModal();
    }

    async function capture() {
      if (!stream || !video.videoWidth) return;
      try { review(await save(video, cropRect(), { zoom, facing, tilt: tilt && { ...tilt }, guide: { ...adj } })); }
      catch (e) { alert(e.message); }
    }
    const fileInput = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async e => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
        const a = gw / gh;
        let cw = bmp.width, ch = bmp.width / a;
        if (ch > bmp.height) { ch = bmp.height; cw = ch * a; }
        review(await save(bmp, [(bmp.width - cw) / 2, (bmp.height - ch) / 2, cw, ch], { imported: true, guide: { ...adj } }));
      } catch (err) { alert('取り込めませんでした: ' + err.message); }
    } });

    const shutter = h('button', { class: 'shutter', 'aria-label': 'シャッター', onclick: capture });
    const levelBtn = h('button', { hidden: true, onclick: async () => {
      try {
        if (await DeviceOrientationEvent.requestPermission() === 'granted') listenMotion();
        else alert('傾きセンサーが許可されませんでした');
      } catch (e) { alert(e.message); }
    } }, '傾き表示をオン');

    const toggle = (label, key, apply) => {
      const b = h('button', { class: prefs[key] ? 'on' : '', onclick: () => { prefs[key] = !prefs[key]; b.className = prefs[key] ? 'on' : ''; apply(); } }, label);
      apply();
      return b;
    };
    const ghostNames = { alpha: '重ね: 半透明', edge: '重ね: 輪郭線', off: '重ね: なし' };
    const ghostBtn = h('button', { disabled: !refBmp, onclick: () => {
      prefs.ghost = { alpha: 'edge', edge: 'off', off: 'alpha' }[prefs.ghost];
      ghostBtn.textContent = ghostNames[prefs.ghost];
      drawGhost();
    } }, refBmp ? ghostNames[prefs.ghost] : '重ね: ビフォア未撮影');

    const slider = (label, attrs, fmt, apply) => {
      const val = h('span', {}, fmt(+attrs.value));
      const input = h('input', { type: 'range', ...attrs, oninput: e => { val.textContent = fmt(+e.target.value); apply(+e.target.value); } });
      input.value = attrs.value;
      return h('label', { class: 'slider' }, h('span', {}, label), input, val);
    };
    const applyZoom = v => { zoom = v; video.style.transform = `scale(${v})`; };
    applyZoom(zoom);

    // ガイド線の拡大・移動
    const adjSliders = [];
    let target = ''; // 空なら全体、それ以外は部位のid
    const current = () => target ? adj.parts[target] || Guides.NEUTRAL : adj;
    function applyGuide() {
      guideLayer.innerHTML = Guides.overlay(angleId, adj, adjusting ? target : '', adjusting);
    }
    // 選んでいる線が1方向にだけ動く場合は 'x' か 'y'、そうでなければ ''
    const partOf = id => guide.parts.find(p => p.id === id);
    const only = () => { const p = partOf(target); return p && p.yOnly ? 'y' : p && p.xOnly ? 'x' : ''; };
    // 選んだ線の位置と、曲げた形を元に戻す
    function resetTarget() {
      const shape = { ...adj.shape };
      if (target) Guides.handles(angleId, adj, target).forEach(h => { delete shape[h.key]; });
      const parts = { ...adj.parts };
      delete parts[target];
      setGuide(target ? { ...adj, parts, shape } : { ...adj, ...Guides.NEUTRAL });
    }
    // 選んでいる対象(全体か部位)の値を変える
    function change(patch) {
      setGuide(target ? { ...adj, parts: { ...adj.parts, [target]: { ...current(), ...patch } } } : { ...adj, ...patch });
    }
    function setGuide(next) {
      adj = Guides.clean(next);
      applyGuide();
      adjSliders.forEach(sync => sync());
      // アフターでの一時的な変更は、次のビフォア用の設定に残さない
      if (!(useRef && ref.guide)) {
        try { localStorage.setItem(guideKey, JSON.stringify(adj)); } catch { /* 保存できなくても撮影は続ける */ }
      }
    }
    function guideSlider(label, key, fmt) {
      const val = h('span', {});
      const [min, max] = Guides.LIMITS[key];
      const input = h('input', { type: 'range', min, max, step: 0.01, oninput: e => change({ [key]: +e.target.value }) });
      const row = h('label', { class: 'slider' }, h('span', {}, label), input, val);
      const sync = () => {
        input.value = current()[key]; val.textContent = fmt(current()[key]);
        row.hidden = !!only() && key !== only();
      };
      adjSliders.push(sync); sync();
      return row;
    }
    const percent = v => Math.round(v * 100) + '%';
    const offset = v => String(Math.round(v * 100));
    const targetSelect = h('select', { onchange: e => { target = e.target.value; setGuide(adj); } },
      h('option', { value: '' }, '全体'), ...guide.parts.map(p => h('option', { value: p.id }, (p.parent ? '└ ' : '') + p.name)));
    const adjustPanel = h('div', { hidden: true },
      h('label', { class: 'field' }, '動かす線（選んだ線は黄色になります）', targetSelect),
      h('div', { class: 'muted' }, '画面を2本指で拡大・縮小、1本指で移動もできます'),
      guide.parts.some(p => p.handles) ? h('div', { class: 'muted' }, '黄色の丸い点を指で引っぱると、輪郭の形を変えられます') : null,
      guideSlider('線の大きさ', 's', percent),
      guideSlider('線の横幅', 'w', percent),
      guideSlider('線の左右', 'x', offset),
      guideSlider('線の上下', 'y', offset),
      h('div', { class: 'row' },
        h('button', { onclick: resetTarget }, '選んだ線を戻す'),
        h('button', { onclick: () => setGuide(Guides.NEUTRAL) }, 'すべて戻す')));
    const adjustBtn = h('button', { onclick: () => {
      adjusting = !adjusting;
      adjustBtn.className = adjusting ? 'on' : '';
      adjustBtn.textContent = adjusting ? '調整を終える' : '線を調整';
      adjustPanel.hidden = !adjusting;
      stageBox.classList.toggle('adjusting', adjusting);
      pointers.clear();
      applyGuide();
      if (adjusting && !prefs.guide) guideBtn.click();
    } }, '線を調整');

    // いつでも使える、ガイド全体の大きさ
    const sizeVal = h('span', {});
    const sizeInput = h('input', { type: 'range', min: Guides.LIMITS.s[0], max: Guides.LIMITS.s[1], step: 0.01, oninput: e => setGuide({ ...adj, s: +e.target.value }) });
    const syncSize = () => { sizeInput.value = adj.s; sizeVal.textContent = percent(adj.s); };
    adjSliders.push(syncSize); syncSize();
    const sizeRow = h('label', { class: 'slider' }, h('span', {}, 'ガイドの大きさ'), sizeInput, sizeVal);

    // 2本指の拡大はいつでも、1本指の移動は「線を調整」中だけ(撮影中の誤操作を防ぐ)
    const pointers = new Map();
    let grab = null; // 引っぱっている輪郭の点
    // 指の位置の近く(24px以内)にある、引っぱれる点を返す
    function handleAt(x, y) {
      const r = stageBox.getBoundingClientRect(), u = r.width / gw;
      let best = null, near = 24;
      for (const p of Guides.handles(angleId, adj, target)) {
        const d = Math.hypot(r.left + p.x * u - x, r.top + p.y * u - y);
        if (d < near) { near = d; best = p; }
      }
      return best;
    }
    stageBox.addEventListener('pointerdown', e => {
      grab = adjusting && !pointers.size ? handleAt(e.clientX, e.clientY) : null;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      stageBox.setPointerCapture(e.pointerId);
    });
    stageBox.addEventListener('pointermove', e => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const now = { x: e.clientX, y: e.clientY };
      const other = [...pointers].find(([id]) => id !== e.pointerId);
      pointers.set(e.pointerId, now);
      if (!other) {
        if (!adjusting) return;
        if (grab) {
          const u = stageBox.clientWidth / gw, o = adj.shape[grab.key] || [0, 0];
          setGuide({ ...adj, shape: { ...adj.shape, [grab.key]: [o[0] + (now.x - prev.x) / u / grab.kx, o[1] + (now.y - prev.y) / u / grab.ky] } });
          return;
        }
        // 部位は全体の拡大の内側にあるので、その分を割って指の動きに合わせる
        const part = guide.parts.find(p => p.id === target);
        const up = (part && part.parent && adj.parts[part.parent]) || Guides.NEUTRAL;
        const kx = target ? adj.s * adj.w * up.s * up.w : 1, ky = target ? adj.s * up.s : 1;
        const x = only() === 'y' ? current().x : current().x + (now.x - prev.x) / stageBox.clientWidth / kx;
        const y = only() === 'x' ? current().y : current().y + (now.y - prev.y) / stageBox.clientHeight / ky;
        change({ x, y });
        return;
      }
      grab = null;
      const o = other[1];
      const before = Math.hypot(prev.x - o.x, prev.y - o.y), after = Math.hypot(now.x - o.x, now.y - o.y);
      if (before <= 10) return;
      if (adjusting) { if (!only()) change({ s: current().s * after / before }); }
      else setGuide({ ...adj, s: adj.s * after / before });
    });
    const release = e => { pointers.delete(e.pointerId); grab = null; };
    stageBox.addEventListener('pointerup', release);
    stageBox.addEventListener('pointercancel', release);

    // goHome が true なら、撮影を終えてトップへ。そうでなければ前の画面へ戻る
    function close(goHome) {
      alive = false;
      clearInterval(timer);
      stop();
      window.removeEventListener('deviceorientation', onOrient);
      window.removeEventListener('resize', layout);
      document.removeEventListener('visibilitychange', onVisible);
      observer.disconnect();
      if (refBmp) refBmp.close();
      if (goHome === true) App.home(); else onClose();
    }
    const onVisible = () => { if (document.hidden) stop(); else start(); };

    const guideBtn = toggle('ガイド線', 'guide', () => { guideLayer.hidden = !prefs.guide; });
    applyGuide();

    // スライダー類はふだん閉じておき、撮影中の映像を大きく見せる
    const morePanel = h('div', { hidden: true },
      refBmp ? slider('重ねの濃さ', { min: 0.1, max: 0.8, step: 0.05, value: prefs.alpha }, v => Math.round(v * 100) + '%', v => { prefs.alpha = v; drawGhost(); }) : null,
      sizeRow,
      slider('写真の拡大', { min: 1, max: 3, step: 0.1, value: zoom }, v => v.toFixed(1) + '倍', applyZoom),
      h('div', { class: 'row' }, levelBtn));
    const moreBtn = h('button', { onclick: () => {
      morePanel.hidden = !morePanel.hidden;
      moreBtn.className = morePanel.hidden ? '' : 'on';
    } }, '設定');
    const stageName = Stages.name(stage);
    root.replaceChildren(h('div', { class: 'cam' },
      h('div', { class: 'cam-top' },
        h('button', { class: 'top-btn', onclick: () => close(true) }, 'TOP'),
        h('button', { onclick: () => close() }, '‹ 戻る'),
        h('div', { class: 'title' }, `${stageName} / ${Guides.label(angleId, kase)}`, guide.hint ? h('div', { class: 'muted' }, guide.hint) : null),
        h('button', { onclick: () => fileInput.click() }, '写真を取り込む'), fileInput),
      wrap, meters,
      h('div', { class: 'cam-panel' },
        h('div', { class: 'row cam-tools' }, ghostBtn,
          guideBtn,
          toggle('マス目', 'grid', () => { gridLayer.hidden = !prefs.grid; }),
          adjustBtn,
          moreBtn),
        h('div', { class: 'row' }, shutter),
        adjustPanel,
        morePanel)));

    const observer = new ResizeObserver(layout);
    observer.observe(wrap);
    window.addEventListener('resize', layout);
    document.addEventListener('visibilitychange', onVisible);
    layout();
    drawGhost();

    if (window.DeviceOrientationEvent) {
      // iPhone/iPad はボタンを押して許可する必要がある
      if (typeof DeviceOrientationEvent.requestPermission === 'function' && !motionAllowed) levelBtn.hidden = false;
      else listenMotion();
    }
    timer = setInterval(updateMeters, 400);
    start();
    return close;
  }

  return { open, tiltFrom, stats };
})();
