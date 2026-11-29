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
  // 同じ時期に複数枚あるときは、撮った順に番号を付ける(photos は同じ角度の写真)
  const numbered = (photo, photos) => {
    const same = photos.filter(p => p.stage === photo.stage).sort((a, b) => a.takenAt - b.takenAt);
    return same.length > 1 ? `${name(photo.stage)} ${same.findIndex(p => p.id === photo.id) + 1}` : name(photo.stage);
  };
  // 入力された時期。以前の選択肢と同じ言葉は同じ時期として扱い、それ以外は入力した言葉をそのまま使う
  const fromText = text => {
    const value = text.trim();
    return (list.find(s => s[1] === value || s[0] === value) || [value])[0];
  };
  return { list, name, numbered, fromText, afterLabel: id => name(id) };
})();

// 画像に入る BEFORE・AFTER の文字の設定(大きさ・位置・表示するか)。比較画面と投稿画像で共通で、端末に覚える
const Labels = (() => {
  const KEY = 'label-style', FIRST = { size: 1.5, show: true, v: 'top', h: 'left' };
  let value = { ...FIRST };
  try { value = { ...FIRST, size: +localStorage.getItem('label-size') || FIRST.size, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* 覚えていなければ初めの設定 */ }
  function set(patch) {
    value = { ...value, ...patch };
    try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* 覚えられなくても反映はする */ }
  }
  // 見出しの箱(幅 w、高さ height)を、左端 x0・幅 W・高さ H の写真のどこに置くか。side を渡すと左右はそれに固定する
  const place = (x0, W, H, w, height, side = value.h) => ({
    x: x0 + (side === 'left' ? 20 : side === 'right' ? W - w - 20 : (W - w) / 2),
    y: value.v === 'top' ? 20 : H - height - 20
  });
  // 設定の部品。changed は変えるたびに呼ぶ。sync() で今の設定に合わせ直せる
  function controls(changed) {
    const syncs = [];
    const sync = () => syncs.forEach(f => f());
    const apply = patch => { set(patch); sync(); changed(); };
    const choice = (title, key, options) => {
      const buttons = options.map(([v, name]) => h('button', { onclick: () => apply({ [key]: v }) }, name));
      syncs.push(() => buttons.forEach((b, i) => {
        const on = value[key] === options[i][0];
        b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', String(on));
      }));
      return h('div', { class: 'sns-place' }, h('span', {}, title), h('div', { class: 'tabs' }, ...buttons));
    };
    const val = h('span', {});
    const input = h('input', { type: 'range', min: 0.8, max: 3, step: 0.05, 'aria-label': 'BEFORE・AFTERの文字の大きさ', oninput: e => apply({ size: +e.target.value }) });
    syncs.push(() => { input.value = value.size; val.textContent = Math.round(value.size * 100) + '%'; });
    const el = h('div', { class: 'label-controls' },
      choice('表示', 'show', [[true, 'する'], [false, 'しない']]),
      h('label', { class: 'slider' }, h('span', {}, '大きさ'), input, val),
      choice('上下', 'v', [['top', '上'], ['bottom', '下']]),
      choice('左右', 'h', [['left', '左'], ['center', '中央'], ['right', '右']]));
    el.sync = sync;
    sync();
    return el;
  }
  return { get: () => value, place, controls };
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

// 開いている画面をアドレスの # 以降に残し、ページを更新しても同じ画面を開く。
// 入るのはアプリ内部の番号と時期の言葉だけで、サーバーには送られない
const Route = {
  set(...parts) { history.replaceState(null, '', parts.length ? '#/' + parts.map(encodeURIComponent).join('/') : location.pathname + location.search); },
  get() {
    try { return location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent); }
    catch { return []; }
  }
};

const App = (() => {
  const root = document.getElementById('screen');
  // 症例ごとに、選んだ部位とパーツを覚えておく(ページを更新しても残る)
  const remembered = (() => { try { return JSON.parse(sessionStorage.getItem('chosen')) || {}; } catch { return {}; } })();
  const chosenGroup = { ...remembered.group }, chosenPart = { ...remembered.part };
  const remember = () => { try { sessionStorage.setItem('chosen', JSON.stringify({ group: chosenGroup, part: chosenPart })); } catch { /* 覚えられなくても表示は続ける */ } };
  // 部位を選ぶボタンの絵(顔・目・体の線画)
  const ICONS = {
    '顔': '<ellipse cx="32" cy="29" rx="18" ry="22"/><path d="M26 39q6 5 12 0"/><path d="M9 40q8 20 23 20t23-20" stroke-dasharray="1 7"/>',
    'パーツ': '<path d="M5 32q27-30 54 0q-27 30-54 0z"/><circle cx="32" cy="32" r="11"/><circle cx="32" cy="32" r="3"/>',
    '体': '<path d="M23 6v13c-5 2-8 7-6 13c3 8 4 14-1 26q16 5 32 0c-5-12-4-18-1-26c2-6-1-11-6-13V6"/><path d="M23 19q9 11 18 0"/><path d="M32 31v1M32 40v1M32 49v1"/>'
  };
  // トップの題字。CASE は山なり、PHOTO は谷なりの線に沿わせてずらし、間に日本語名を置く
  const TITLE = '<svg viewBox="0 16 320 124" role="img" aria-label="Case Photo 症例写真">'
    + '<path id="arc-case" d="M30 92Q96 2 176 66" fill="none"/><path id="arc-photo" d="M104 108Q200 178 296 70" fill="none"/>'
    + '<text class="word"><textPath href="#arc-case" startOffset="50%">CASE</textPath></text>'
    + '<text class="word"><textPath href="#arc-photo" startOffset="50%">PHOTO</textPath></text>'
    + '<text class="sub" x="150" y="83">症例写真</text></svg>';
  let urls = [];
  const objectUrl = blob => { const u = URL.createObjectURL(blob); urls.push(u); return u; };
  const reset = () => { urls.forEach(u => URL.revokeObjectURL(u)); urls = []; window.scrollTo(0, 0); };

  async function home() {
    reset();
    Route.set();
    const cases = (await DB.cases()).sort((a, b) => b.createdAt - a.createdAt);
    const list = h('div', {});
    const search = h('input', { type: 'search', placeholder: '患者IDで探す', oninput: () => render() });
    function render() {
      const q = search.value.trim().toLowerCase();
      const hit = cases.filter(c => c.code.toLowerCase().includes(q));
      list.replaceChildren(...hit.map(c => h('button', { class: 'case', onclick: () => detail(c.id) },
        h('strong', {}, c.code), h('span', { class: 'muted' }, `登録 ${formatDate(c.createdAt)}`))),
        ...(hit.length ? [] : [h('p', { class: 'muted' }, cases.length ? '該当する症例がありません' : 'まだ症例がありません。上で追加してください。')]));
    }
    const code = h('input', { placeholder: '例: A-0001', maxlength: 40, required: true });
    const form = h('form', { class: 'hero-form', onsubmit: async e => {
      e.preventDefault();
      const value = code.value.trim();
      if (!value) return;
      if (cases.some(c => c.code === value)) return alert('同じ患者IDの症例があります。別の症例にする場合は A-0001-2 のように分けてください。');
      const c = { id: uid(), code: value, createdAt: Date.now() };
      await DB.putCase(c); detail(c.id);
    } },
      h('h2', {}, '新しい症例'),
      h('label', { class: 'field' }, '患者ID（氏名は入れない）', code),
      h('button', { class: 'primary', type: 'submit' }, '追加する'));
    const title = h('h1', {});
    title.innerHTML = TITLE;
    root.replaceChildren(h('div', { class: 'page home' },
      h('header', { class: 'hero' }, title),
      form, h('div', { class: 'card' }, h('h2', {}, `症例一覧（${cases.length}件）`), search, h('p', {}), list),
      Drive.panel()));
    render();
  }

  async function detail(caseId) {
    reset();
    const kase = await DB.getCase(caseId);
    if (!kase) return home();
    Route.set('case', caseId);
    const photos = (await DB.photos(caseId)).sort((a, b) => b.takenAt - a.takenAt);

    const shoot = (angleId, stage) => openCamera(kase, angleId, stage);
    function viewPhoto(p) {
      const dlg = h('dialog', {});
      const done = () => { dlg.close(); dlg.remove(); };
      const stage = Stages.numbered(p, photos.filter(x => x.angleId === p.angleId));
      dlg.append(
        h('p', {}, `${stage} / ${Guides.label(p.angleId, kase)} / ${formatDate(p.takenAt)}`),
        h('img', { src: objectUrl(p.blob), alt: '症例写真' }),
        h('div', { class: 'row' },
          h('button', { class: 'primary grow', onclick: () => { done(); shoot(p.angleId, p.stage); } }, '同じ時期にもう1枚撮る'),
          h('button', { onclick: () => deliver(p.blob, `${safeName(kase.code)}_${safeName(stage).replace(' ', '-')}_${safeName(Guides.label(p.angleId, kase))}.jpg`) }, 'ダウンロード'),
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
      // アフターは、その時期を最初に撮った順に並べる
      const afterStages = [...mine].sort((a, b) => a.takenAt - b.takenAt).map(p => p.stage).filter(s => s !== 'before');
      const used = ['before', ...new Set(afterStages)].map(id => [id, Stages.name(id)]);
      // 時期ごとに、撮った順の写真と、もう1枚追加する枠を並べる
      const thumbs = used.flatMap(([id, name]) => {
        const shots = mine.filter(p => p.stage === id).sort((a, b) => a.takenAt - b.takenAt).map(p => {
          const text = Stages.numbered(p, mine);
          return h('button', { class: 'thumb', onclick: () => viewPhoto(p) }, h('img', { src: objectUrl(p.blob), alt: text }), text);
        });
        return [...shots, h('button', { class: 'thumb empty', onclick: () => shoot(g.id, id) }, h('div', { class: 'ph' }, '＋'), shots.length ? `${name}を追加` : name)];
      });
      // アフターの時期は自由に入力する。この症例で使った言葉は候補に出す
      const when = h('input', { maxlength: 20, placeholder: '時期を入力（例: 10日後）', 'aria-label': 'アフターの時期', list: 'stage-names', enterkeyhint: 'go' });
      const add = h('form', { class: 'row after-form', onsubmit: e => {
        e.preventDefault();
        const stage = Stages.fromText(when.value);
        if (!stage) { when.focus(); return alert('アフターの時期を入力してください（例: 直後、10日後、抜糸後）'); }
        if (stage === 'before') return alert('ビフォアは「ビフォア」の ＋ から撮影してください');
        shoot(g.id, stage);
      } }, h('div', { class: 'grow' }, when), h('button', { type: 'submit' }, 'アフターを撮る'));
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
        h('div', { class: 'actions' }, add,
          h('button', { class: 'primary', disabled: !(hasBefore && hasAfter), onclick: () => { reset(); Compare.open(root, { kase, angleId: g.id, onClose: () => detail(caseId) }); } }, '比較する'))) };
    });

    // 上のアイコンで 顔・パーツ・体 を選び、その角度だけを表示する。はじめは最後に撮った写真の部位
    const latest = photos.length ? Guides.byId(photos[0].angleId) : null;
    const shown = h('div', {});
    // パーツは数が多いので、プルダウンで目・鼻などに絞る
    const families = [...new Set(Guides.list.filter(g => g.group === 'パーツ').map(g => g.family))];
    const pick = h('select', { onchange: e => { chosenPart[caseId] = e.target.value; remember(); showGroup(); } },
      ...families.map(f => h('option', { value: f }, f)));
    pick.value = chosenPart[caseId] || (latest && latest.group === 'パーツ' ? latest.family : families[0]);
    const picker = h('label', { class: 'field' }, 'パーツを選ぶ', pick);
    const tabs = Object.keys(ICONS).map(name => {
      const count = photos.filter(p => Guides.byId(p.angleId).group === name).length;
      const icon = h('span', { class: 'icon', 'aria-hidden': 'true' });
      icon.innerHTML = `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
      return h('button', { role: 'tab', 'data-group': name, onclick: () => { chosenGroup[caseId] = name; remember(); showGroup(); } },
        icon, h('span', {}, name), count ? h('small', { 'aria-label': `写真${count}枚` }, String(count)) : null);
    });
    function showGroup() {
      const current = chosenGroup[caseId] || (latest ? latest.group : '顔');
      tabs.forEach(b => {
        const on = b.dataset.group === current;
        b.className = on ? 'on' : ''; b.setAttribute('aria-selected', String(on));
      });
      const list = angleCards.filter(a => a.g.group === current && (current !== 'パーツ' || a.g.family === pick.value));
      shown.replaceChildren(...[current === 'パーツ' ? picker : null, ...list.map(a => a.el)].filter(Boolean));
    }
    showGroup();

    root.replaceChildren(h('div', { class: 'page' },
      h('header', { class: 'case-head' }, h('button', { class: 'top-btn', onclick: home }, 'TOP'), h('h1', {}, kase.code),
        h('div', { class: 'groups', role: 'tablist' }, ...tabs)),
      Drive.panel(caseId), shown,
      h('datalist', { id: 'stage-names' }, ...[...new Set(photos.map(p => p.stage).filter(s => s !== 'before'))].map(s => h('option', { value: Stages.name(s) }))),
      h('button', { class: 'danger', onclick: async () => {
        if (!confirm(`症例「${kase.code}」と写真${photos.length}枚を削除します。元に戻せません。`)) return;
        await DB.deleteCase(caseId); home();
      } }, 'この症例を削除')));
  }

  function openCamera(kase, angleId, stage) {
    reset();
    Route.set('shoot', kase.id, angleId, stage);
    Camera.open(root, { kase, angleId, stage, onClose: () => detail(kase.id) });
  }

  // アドレスに残っている画面を開く。症例や角度が見つからなければ一覧にする
  async function start() {
    const [page, caseId, angleId, stage] = Route.get();
    const kase = caseId ? await DB.getCase(caseId) : null;
    if (!kase) return home();
    const known = Guides.list.some(g => g.id === angleId);
    if (page === 'shoot' && known && stage) return openCamera(kase, angleId, stage);
    if ((page === 'compare' || page === 'sns') && known) {
      reset();
      return Compare.open(root, { kase, angleId, post: page === 'sns', onClose: () => detail(caseId) });
    }
    return detail(caseId);
  }

  return { home, detail, start };
})();

if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
App.start().catch(e => { document.getElementById('screen').textContent = 'データを開けませんでした: ' + e.message; });
