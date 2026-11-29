// 共通の部品と、症例一覧・症例詳細の画面
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  el.append(...children.filter(c => c != null && c !== false));
  return el;
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const formatDate = t => new Date(t).toLocaleDateString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit' });
const safeName = s => String(s).replace(/[\\/:*?"<>|]/g, '_');

const Stages = (() => {
  const list = [['before', 'ビフォア'], ['d0', '直後'], ['w1', '1週間後'], ['m1', '1ヶ月後'], ['m3', '3ヶ月後'], ['m6', '6ヶ月後'], ['y1', '1年後']];
  const name = id => (list.find(s => s[0] === id) || [id, id])[1];
  return { list, name, order: id => list.findIndex(s => s[0] === id), afterLabel: id => name(id) };
})();

// 共有メニュー(iPhone/Android)が使えれば使い、なければダウンロードする
async function deliver(blob, filename) {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [file] }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

const App = (() => {
  const root = document.getElementById('screen');
  let urls = [];
  const objectUrl = blob => { const u = URL.createObjectURL(blob); urls.push(u); return u; };
  const reset = () => { urls.forEach(u => URL.revokeObjectURL(u)); urls = []; window.scrollTo(0, 0); };

  async function backup() {
    const cases = await DB.cases(), photos = await DB.allPhotos();
    if (!cases.length) return alert('ダウンロードするデータがありません');
    const toData = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
    // 1行に1件ずつ書き、大きなデータでもメモリを節約する
    const parts = [JSON.stringify({ app: 'shorei-photos', version: 1, cases }) + '\n'];
    for (const p of photos) parts.push(new Blob([JSON.stringify({ ...p, blob: await toData(p.blob) }) + '\n']));
    await deliver(new Blob(parts, { type: 'application/json' }), `症例写真バックアップ_${new Date().toISOString().slice(0, 10)}.json`);
  }

  async function restore(file) {
    const lines = (await file.text()).split('\n').filter(Boolean);
    const head = JSON.parse(lines[0]);
    if (head.app !== 'shorei-photos' || !Array.isArray(head.cases)) throw new Error('このアプリのバックアップではありません');
    const photos = lines.slice(1).map(line => {
      const p = JSON.parse(line);
      const m = /^data:(image\/[a-z]+);base64,(.*)$/.exec(p.blob);
      if (!p.id || !p.caseId || !m) throw new Error('写真データが壊れています');
      const bin = atob(m[2]), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return { ...p, blob: new Blob([bytes], { type: m[1] }) };
    });
    if (!confirm(`症例 ${head.cases.length}件・写真 ${photos.length}枚を読み込みます。同じ症例は上書きされます。よろしいですか？`)) return;
    await DB.importAll(head.cases, photos);
    await home();
  }

  async function home() {
    reset();
    const cases = (await DB.cases()).sort((a, b) => b.createdAt - a.createdAt);
    const list = h('div', {});
    const search = h('input', { type: 'search', placeholder: 'ID・施術名で探す', oninput: () => render() });
    function render() {
      const q = search.value.trim().toLowerCase();
      const hit = cases.filter(c => `${c.code} ${c.procedure}`.toLowerCase().includes(q));
      list.replaceChildren(...hit.map(c => h('button', { class: 'case', onclick: () => detail(c.id) },
        h('strong', {}, c.code), h('span', { class: 'muted' }, `${c.procedure || '施術名なし'} ・ 登録 ${formatDate(c.createdAt)}`))),
        ...(hit.length ? [] : [h('p', { class: 'muted' }, cases.length ? '該当する症例がありません' : 'まだ症例がありません。上で追加してください。')]));
    }
    const code = h('input', { placeholder: '例: A-0001', maxlength: 40, required: true });
    const proc = h('input', { placeholder: '例: 二重埋没', maxlength: 80 });
    const form = h('form', { class: 'card', onsubmit: async e => {
      e.preventDefault();
      const value = code.value.trim();
      if (!value) return;
      if (cases.some(c => c.code === value)) return alert('同じ患者IDの症例があります。施術が違う場合は A-0001-2 のように分けてください。');
      const c = { id: uid(), code: value, procedure: proc.value.trim(), memo: '', consent: false, createdAt: Date.now() };
      await DB.putCase(c); detail(c.id);
    } },
      h('h2', {}, '新しい症例'),
      h('label', { class: 'field' }, '患者ID（氏名は入れない）', code),
      h('label', { class: 'field' }, '施術名', proc),
      h('button', { class: 'primary', type: 'submit' }, '追加する'));
    const restoreInput = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: e => {
      const f = e.target.files[0]; e.target.value = '';
      if (f) restore(f).catch(err => alert('読み込めませんでした: ' + err.message));
    } });
    root.replaceChildren(h('div', { class: 'page' },
      h('header', {}, h('h1', {}, '症例写真')),
      form, h('div', { class: 'card' }, h('h2', {}, `症例一覧（${cases.length}件）`), search, h('p', {}), list),
      Drive.panel(),
      h('div', { class: 'card' }, h('h2', {}, 'バックアップ'),
        h('p', { class: 'muted' }, '写真はこの端末のこのアプリ内に保存されます（Google ドライブ連携中は、ドライブにも送ります）。アプリやブラウザのデータを消すと失われるので、定期的にダウンロードしてください。ダウンロードしたファイルは暗号化されないため、保管場所に注意してください。'),
        h('div', { class: 'row' },
          h('button', { onclick: () => backup().catch(e => alert('ダウンロードできませんでした: ' + e.message)) }, 'バックアップをダウンロード'),
          h('button', { onclick: () => restoreInput.click() }, 'バックアップを読み込む'), restoreInput))));
    render();
  }

  async function detail(caseId) {
    reset();
    const kase = await DB.getCase(caseId);
    if (!kase) return home();
    const photos = (await DB.photos(caseId)).sort((a, b) => b.takenAt - a.takenAt);

    const shoot = (angleId, stage) => { reset(); Camera.open(root, { kase, angleId, stage, onClose: () => detail(caseId) }); };
    function viewPhoto(p) {
      const dlg = h('dialog', {});
      const done = () => { dlg.close(); dlg.remove(); };
      dlg.append(
        h('p', {}, `${Stages.name(p.stage)} / ${Guides.label(p.angleId, kase)} / ${formatDate(p.takenAt)}`),
        h('img', { src: objectUrl(p.blob), alt: '症例写真' }),
        h('div', { class: 'row' },
          h('button', { class: 'primary grow', onclick: () => { done(); shoot(p.angleId, p.stage); } }, 'もう一度撮る'),
          h('button', { onclick: () => deliver(p.blob, `${safeName(kase.code)}_${Stages.name(p.stage)}_${safeName(Guides.label(p.angleId, kase))}.jpg`) }, 'ダウンロード'),
          h('button', { class: 'danger', onclick: async () => {
            if (!confirm('この写真を削除します。元に戻せません。')) return;
            await DB.deletePhoto(p.id); done(); detail(caseId);
          } }, '削除'),
          h('button', { onclick: done }, '閉じる')));
      dlg.addEventListener('close', () => dlg.remove());
      root.append(dlg); dlg.showModal();
    }

    const angleCards = Guides.list.map(g => {
      const mine = photos.filter(p => p.angleId === g.id);
      const hasBefore = mine.some(p => p.stage === 'before'), hasAfter = mine.some(p => p.stage !== 'before');
      // ビフォアと撮影済みの時期に加え、次に撮る時期の選択欄を出す
      const used = Stages.list.filter(([id]) => id === 'before' || mine.some(p => p.stage === id));
      const thumbs = used.map(([id, name]) => {
        const p = mine.find(x => x.stage === id);
        return p
          ? h('button', { class: 'thumb', onclick: () => viewPhoto(p) }, h('img', { src: objectUrl(p.blob), alt: name }), name)
          : h('button', { class: 'thumb empty', onclick: () => shoot(g.id, id) }, h('div', { class: 'ph' }, '＋'), name);
      });
      const add = h('select', { onchange: e => e.target.value && shoot(g.id, e.target.value) },
        h('option', { value: '' }, 'アフターを撮る…'),
        ...Stages.list.slice(1).map(([id, name]) => h('option', { value: id }, name)));
      const title = h('h2', {}, Guides.label(g.id, kase));
      let rename = null;
      if (g.custom) {
        const input = h('input', { maxlength: 30, placeholder: '例: あご下、後ろ姿', onchange: () => {
          kase.labels = { ...kase.labels, [g.id]: input.value.trim() };
          title.textContent = Guides.label(g.id, kase);
          DB.putCase(kase).catch(e => alert('名前を保存できませんでした: ' + e.message));
        } });
        input.value = (kase.labels && kase.labels[g.id]) || '';
        rename = h('label', { class: 'field' }, '名前（自由に入力）', input);
      }
      return { g, count: mine.length, el: h('div', { class: 'card' },
        title, rename,
        h('div', { class: 'thumbs' }, ...thumbs),
        h('div', { class: 'row' },
          h('div', { class: 'grow' }, add),
          h('button', { class: 'primary', disabled: !(hasBefore && hasAfter), onclick: () => { reset(); Compare.open(root, { kase, angleId: g.id, onClose: () => detail(caseId) }); } }, '比較する'))) };
    });

    // 撮影した角度は常に表示し、残りは部位ごとに折りたたむ
    const taken = angleCards.filter(a => a.count);
    const groups = ['顔', '拡大', '体'].map(name => {
      const rest = angleCards.filter(a => !a.count && a.g.group === name);
      if (!rest.length) return null;
      return h('details', { class: 'card', open: !taken.length && name === '顔' }, h('summary', {}, `${name}の角度を追加（${rest.length}）`), h('p', {}), ...rest.map(a => a.el));
    });

    const procInput = h('input', { maxlength: 80 }); procInput.value = kase.procedure;
    const memo = h('textarea', { rows: 3, maxlength: 2000, placeholder: '照明の位置、撮影距離、立ち位置など' }); memo.value = kase.memo || '';
    const consent = h('input', { type: 'checkbox', style: 'width:auto;min-height:0;margin-right:8px' }); consent.checked = !!kase.consent;
    const persist = () => { Object.assign(kase, { procedure: procInput.value.trim(), memo: memo.value, consent: consent.checked }); DB.putCase(kase).catch(e => alert(e.message)); };
    [procInput, memo, consent].forEach(el => el.addEventListener('change', persist));

    root.replaceChildren(h('div', { class: 'page' },
      h('header', {}, h('button', { onclick: home }, '‹ 一覧'), h('h1', {}, kase.code)),
      h('div', { class: 'card' },
        h('label', { class: 'field' }, '施術名', procInput),
        h('label', { class: 'field' }, '撮影条件メモ', memo),
        h('label', {}, consent, '写真撮影・利用の同意を確認した')),
      Drive.panel(caseId),
      ...taken.map(a => a.el), ...groups.filter(Boolean),
      h('button', { class: 'danger', onclick: async () => {
        if (!confirm(`症例「${kase.code}」と写真${photos.length}枚を削除します。元に戻せません。`)) return;
        await DB.deleteCase(caseId); home();
      } }, 'この症例を削除')));
  }

  return { home, detail };
})();

if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
App.home().catch(e => { document.getElementById('screen').textContent = 'データを開けませんでした: ' + e.message; });
