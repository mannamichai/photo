// Google ドライブへの保存(任意)。端末内の保存はそのままで、追加の保存先として写真を送る。
// 権限は drive.file のみ = このアプリが作ったファイルだけを扱う。
const Drive = (() => {
  const SCOPE = 'https://www.googleapis.com/auth/drive.file';
  const API = 'https://www.googleapis.com/drive/v3';
  const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id';
  const FOLDER = 'application/vnd.google-apps.folder';
  const ROOT_NAME = '症例写真アプリ';
  const KEY = 'drive-settings';

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  let settings = load(); // { clientId, enabled(連携済み), dest(選んだ保存先), email, rootId }
  const save = patch => { settings = { ...settings, ...patch }; localStorage.setItem(KEY, JSON.stringify(settings)); };

  let token = '', expires = 0, folders = new Map(), running = null, message = '', scriptPromise = null;
  const listeners = new Set();
  const notify = (text) => { if (text !== undefined) message = text; listeners.forEach(f => f()); };

  const fixedClientId = () => (window.APP_CONFIG && window.APP_CONFIG.googleClientId) || '';
  const clientId = () => fixedClientId() || settings.clientId || '';
  const hasToken = () => !!token && Date.now() < expires;
  // 選んでいる保存先。連携済みでも「この端末」を選んでいる間は送らない
  const dest = () => settings.dest || (settings.enabled ? 'drive' : 'device');
  const active = () => !!settings.enabled && dest() === 'drive';

  // Google のログイン部品は、連携を設定した場合だけ読み込む
  function loadScript() {
    if (window.google && window.google.accounts) return Promise.resolve();
    if (!scriptPromise) scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.onload = () => resolve();
      s.onerror = () => { s.remove(); scriptPromise = null; reject(new Error('Google に接続できません。通信を確認してください')); };
      document.head.append(s);
    });
    return scriptPromise;
  }

  // ログイン画面はボタンを押した直後でないと開けないので、先に部品を読み込んでおく
  function requestToken() {
    return new Promise((resolve, reject) => {
      if (!(window.google && window.google.accounts)) {
        loadScript().then(() => notify('準備ができました。もう一度押してください'), e => notify(e.message));
        return reject(new Error('Google を準備中です。もう一度押してください'));
      }
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId(),
        scope: SCOPE,
        callback: r => {
          if (r.error || !r.access_token) return reject(new Error('ログインできませんでした'));
          if (window.google.accounts.oauth2.hasGrantedAllScopes && !window.google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) {
            return reject(new Error('ドライブへの保存が許可されていません'));
          }
          token = r.access_token;
          expires = Date.now() + ((+r.expires_in || 3600) - 60) * 1000;
          resolve();
        },
        error_callback: () => reject(new Error('ログイン画面が閉じられたか、開けませんでした'))
      });
      client.requestAccessToken();
    });
  }

  async function call(url, options = {}) {
    if (!hasToken()) throw new Error('Google へのログインが必要です');
    const res = await fetch(url, { ...options, headers: { ...options.headers, Authorization: 'Bearer ' + token } });
    if (res.status === 401) { token = ''; throw new Error('ログインの期限が切れました。もう一度「送る」を押してください'); }
    if (!res.ok) {
      if (res.status === 404) folders = new Map();
      let reason = '';
      try { reason = (await res.json()).error.message; } catch { /* 本文がない場合 */ }
      throw new Error(`Google ドライブのエラー(${res.status}) ${reason}`);
    }
    return res.json();
  }

  const quote = s => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  async function find(q) {
    const r = await call(`${API}/files?q=${encodeURIComponent(q + ' and trashed = false')}&fields=files(id)&orderBy=createdTime&pageSize=1`);
    return r.files[0] && r.files[0].id;
  }
  async function folder(name, parent) {
    const key = parent + '/' + name;
    if (folders.has(key)) return folders.get(key);
    let id = await find(`mimeType = ${quote(FOLDER)} and name = ${quote(name)} and ${quote(parent)} in parents`);
    if (!id) {
      id = (await call(`${API}/files?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: FOLDER, parents: [parent] }) })).id;
    }
    folders.set(key, id);
    return id;
  }

  // ログインして保存先フォルダを用意する。前回と違うアカウントなら確認する
  async function signIn() {
    await requestToken();
    folders = new Map();
    let email = '';
    try { email = (await call(`${API}/about?fields=user(emailAddress)`)).user.emailAddress || ''; } catch { /* 表示できなくても保存はできる */ }
    if (settings.enabled && settings.email && email !== settings.email &&
        !confirm(`前回と違うアカウントです。\n前回: ${settings.email}\n今回: ${email || '不明'}\nこのアカウントに患者さんの写真を保存しますか？`)) {
      token = '';
      throw new Error('ログインを取り消しました');
    }
    const rootId = await folder(ROOT_NAME, 'root');
    save({ enabled: true, email, rootId });
  }

  const isPending = p => active() && p.driveRoot !== settings.rootId;
  async function pending(caseId) {
    const list = caseId ? await DB.photos(caseId) : await DB.allPhotos();
    return list.filter(isPending).sort((a, b) => a.takenAt - b.takenAt);
  }

  const stamp = t => {
    const d = new Date(t), n = v => String(v).padStart(2, '0');
    return `${d.getFullYear()}${n(d.getMonth() + 1)}${n(d.getDate())}-${n(d.getHours())}${n(d.getMinutes())}${n(d.getSeconds())}`;
  };

  async function upload(photo) {
    const kase = await DB.getCase(photo.caseId);
    if (!kase) return;
    const rootId = settings.rootId;
    const parent = await folder(kase.code, rootId);
    // 前に送れていた場合は二重に作らない
    let id = await find(`appProperties has { key='photoId' and value=${quote(photo.id)} } and ${quote(parent)} in parents`);
    if (!id) {
      const meta = {
        name: `${safeName(kase.code)}_${Stages.name(photo.stage)}_${safeName(Guides.label(photo.angleId, kase))}_${stamp(photo.takenAt)}.jpg`,
        parents: [parent], appProperties: { photoId: photo.id }
      };
      const boundary = 'shorei' + uid();
      const body = new Blob([
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n`,
        `--${boundary}\r\nContent-Type: ${photo.blob.type || 'image/jpeg'}\r\n\r\n`, photo.blob, `\r\n--${boundary}--`
      ]);
      id = (await call(UPLOAD, { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + boundary }, body })).id;
    }
    await DB.patchPhoto(photo.id, { driveRoot: rootId, driveFileId: id });
  }

  // 未送信の写真を順に送る。同時に2回は走らせない
  function sync() {
    if (running) return running;
    if (!active() || !hasToken()) { notify(); return Promise.resolve(); }
    running = (async () => {
      let sent = 0;
      const tried = new Set();
      try {
        for (;;) {
          const list = (await pending()).filter(p => !tried.has(p.id));
          if (!list.length || !active()) break;
          notify(`ドライブに送信中… 残り${list.length}枚`);
          tried.add(list[0].id);
          await upload(list[0]);
          sent++;
        }
        notify(sent ? `${sent}枚をドライブに保存しました` : '');
      } catch (e) {
        notify('送信できませんでした: ' + e.message);
      }
    })().finally(() => { running = null; notify(); });
    return running;
  }

  // ボタンから呼ぶ。必要ならログインしてから送る
  async function connectAndSync() {
    try {
      if (!hasToken()) await signIn();
      notify('');
      await sync();
    } catch (e) { notify(e.message); }
  }

  function disconnect() {
    if (token && window.google && window.google.accounts) window.google.accounts.oauth2.revoke(token, () => {});
    token = ''; folders = new Map();
    save({ enabled: false, dest: 'device', email: '', rootId: '' });
    notify('連携を解除しました。ドライブに送った写真は残ります');
  }

  // 画面に置く部品。状態が変わると自分で描き直す
  function panel(caseId) {
    const box = h('div', { class: 'card' });
    let seq = 0, seen = false;
    async function render() {
      if (box.isConnected) seen = true;
      else if (seen) return listeners.delete(render);
      const mine = ++seq;
      const count = active() ? (await pending(caseId)).length : 0;
      if (mine !== seq) return;
      const note = message ? h('p', { class: 'muted', role: 'status' }, message) : null;
      // 症例の画面では、ドライブに保存している場合だけ状況を出す
      box.hidden = !!caseId && !active();
      const tab = (value, text) => h('button', { role: 'tab', class: dest() === value ? 'on' : '', 'aria-selected': String(dest() === value), onclick: () => {
        save({ dest: value });
        if (value === 'drive' && clientId()) loadScript().catch(e => notify(e.message));
        notify('');
      } }, text);
      const tabs = caseId ? null : h('div', { class: 'tabs', role: 'tablist' }, tab('device', 'この端末'), tab('drive', 'Google ドライブ'));
      const show = (...children) => box.replaceChildren(...[h('h2', {}, '保存先'), tabs, ...children, note].filter(Boolean));
      if (dest() === 'device') {
        show(h('p', { class: 'muted' }, '写真はこの端末のアプリ内だけに保存します。Google には送りません。アプリやブラウザのデータを消すと、写真は失われます。'));
        return;
      }
      if (!settings.enabled) {
        const input = h('input', { placeholder: '例: 1234-abcd.apps.googleusercontent.com', autocapitalize: 'off', autocomplete: 'off', onchange: e => {
          save({ clientId: e.target.value.trim() }); if (clientId()) loadScript().catch(err => notify(err.message)); notify('');
        } });
        input.value = settings.clientId || '';
        show(
          h('p', { class: 'muted' }, '端末に加えて Google ドライブにも写真を保存します。連携すると患者IDと写真が Google に送られます。勤務先で認められたアカウントを使ってください。'),
          fixedClientId() ? null : h('label', { class: 'field' }, 'Google クライアントID（設定担当者が入力）', input),
          h('button', { class: 'primary', disabled: !clientId(), onclick: connectAndSync }, 'Google にログインして連携'));
        return;
      }
      show(
        h('p', {}, 'この端末と Google ドライブの両方に保存します。'),
        h('p', { class: 'muted' }, `${settings.email || 'アカウント名を取得できません'} の「${ROOT_NAME}」フォルダ`),
        h('p', {}, count ? `ドライブに未送信: ${count}枚` : 'すべての写真をドライブに送信済み'),
        h('div', { class: 'row' },
          h('button', { class: count ? 'primary' : '', disabled: !count || !!running, onclick: connectAndSync }, hasToken() ? '未送信を送る' : 'ログインして送る'),
          caseId ? null : h('button', { onclick: () => { if (confirm('Google ドライブとの連携を解除します。よろしいですか？')) disconnect(); } }, '連携を解除')));
    }
    listeners.add(render);
    if (dest() === 'drive' && clientId()) loadScript().catch(() => {});
    render();
    return box;
  }

  return { panel, sync };
})();
