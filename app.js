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
  return { list, name, numbered, order: id => list.findIndex(s => s[0] === id), afterLabel: id => name(id) };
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
  const chosenPart = {}; // 症例ごとに、プルダウンで選んだパーツを覚えておく
  let urls = [];
  const objectUrl = blob => { const u = URL.createObjectURL(blob); urls.push(u); return u; };
  const reset = () => { urls.forEach(u => URL.revokeObjectURL(u)); urls = []; window.scrollTo(0, 0); };

  async function home() {
    reset();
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
    root.replaceChildren(h('div', { class: 'page' },
      h('header', { class: 'hero' }, h('h1', {}, 'Case Photo'), h('p', {}, '症例写真')),
      form, h('div', { class: 'card' }, h('h2', {}, `症例一覧（${cases.length}件）`), search, h('p', {}), list),
      Drive.panel()));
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
      const stage = Stages.numbered(p, photos.filter(x => x.angleId === p.angleId));
      dlg.append(
        h('p', {}, `${stage} / ${Guides.label(p.angleId, kase)} / ${formatDate(p.takenAt)}`),
        h('img', { src: objectUrl(p.blob), alt: '症例写真' }),
        h('div', { class: 'row' },
          h('button', { class: 'primary grow', onclick: () => { done(); shoot(p.angleId, p.stage); } }, '同じ時期にもう1枚撮る'),
          h('button', { onclick: () => deliver(p.blob, `${safeName(kase.code)}_${stage.replace(' ', '-')}_${safeName(Guides.label(p.angleId, kase))}.jpg`) }, 'ダウンロード'),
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
      // 時期ごとに、撮った順の写真と、もう1枚追加する枠を並べる
      const thumbs = used.flatMap(([id, name]) => {
        const shots = mine.filter(p => p.stage === id).sort((a, b) => a.takenAt - b.takenAt).map(p => {
          const text = Stages.numbered(p, mine);
          return h('button', { class: 'thumb', onclick: () => viewPhoto(p) }, h('img', { src: objectUrl(p.blob), alt: text }), text);
        });
        return [...shots, h('button', { class: 'thumb empty', onclick: () => shoot(g.id, id) }, h('div', { class: 'ph' }, '＋'), shots.length ? `${name}を追加` : name)];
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
    const groups = ['顔', 'パーツ', '体'].map(name => {
      const rest = angleCards.filter(a => !a.count && a.g.group === name);
      if (!rest.length) return null;
      const summary = h('summary', {}, `${name}の角度を追加（${rest.length}）`);
      if (name !== 'パーツ') return h('details', { class: 'card', open: !taken.length && name === '顔' }, summary, h('p', {}), ...rest.map(a => a.el));
      // パーツは数が多いので、プルダウンで選んだ部位の角度だけを出す
      const shown = h('div', {});
      const show = family => {
        const hit = rest.filter(a => a.g.family === family);
        shown.replaceChildren(...hit.map(a => a.el),
          ...(family && !hit.length ? [h('p', { class: 'muted' }, 'この部位の角度はすべて撮影済みで、上に表示しています。')] : []));
      };
      const pick = h('select', { onchange: e => { chosenPart[caseId] = e.target.value; show(e.target.value); } },
        h('option', { value: '' }, '選んでください'),
        ...[...new Set(Guides.list.filter(g => g.group === name).map(g => g.family))].map(f => h('option', { value: f }, f)));
      pick.value = chosenPart[caseId] || '';
      show(pick.value);
      return h('details', { class: 'card', open: !!pick.value }, summary, h('p', {}), h('label', { class: 'field' }, 'パーツを選ぶ', pick), shown);
    });

    root.replaceChildren(h('div', { class: 'page' },
      h('header', {}, h('button', { onclick: home }, '‹ 一覧'), h('h1', {}, kase.code)),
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
