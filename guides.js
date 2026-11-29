// 撮影する角度の一覧と、画面に重ねる位置合わせの線。
// 座標は 縦長 300x400 / 横長 400x300。線は部位ごとに分けて、別々に調整できる。
const Guides = (() => {
  const L = (x1, y1, x2, y2, dash) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${dash ? ' stroke-dasharray="6 5"' : ''}/>`;
  const P = d => `<path d="${d}"/>`;
  const E = (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
  const T = (x, y, s) => `<text x="${x}" y="${y}">${s}</text>`;
  // 部位: id, 画面に出す名前, 拡大の中心, 線
  const part = (id, name, cx, cy, ...svg) => ({ id, name, c: [cx, cy], svg: svg.join('') });

  const front = [
    part('outline', '輪郭・中心線', 150, 195, E(150, 195, 92, 128), L(150, 30, 150, 370, true)),
    part('eye', '目', 150, 178, L(20, 178, 280, 178), T(22, 173, '目'), E(112, 178, 20, 9), E(188, 178, 20, 9)),
    part('nose', '鼻', 150, 218, P('M150 196 L137 226 Q150 240 163 226 Z'), L(60, 235, 240, 235, true), T(62, 249, '鼻下')),
    part('mouth', '口', 150, 268, P('M120 268 Q135 256 150 262 Q165 256 180 268 Q150 288 120 268 Z'), L(75, 268, 225, 268, true), T(22, 271, '口')),
    part('chin', 'あご', 150, 323, L(90, 323, 210, 323), T(215, 327, 'あご'))
  ];

  // 左向きの横顔。右向きは左右反転して使う
  const profile = [
    part('outline', '額の輪郭', 118, 118, P('M150 62 C105 66 88 100 90 140 C91 155 84 165 86 175')),
    part('back', '後頭部・首の輪郭', 220, 210, P('M150 62 C215 58 255 105 250 175 C246 220 225 245 228 290 L240 360')),
    part('center', '縦の中心線', 190, 200, L(190, 30, 190, 370, true)),
    part('slant', '斜めの基準線', 150, 182, L(40, 214, 260, 150, true)),
    part('eye', '目', 110, 178, L(20, 178, 280, 178), T(22, 173, '目')),
    part('nose', '鼻', 76, 210, P('M86 175 C84 188 62 212 62 222 C64 232 80 232 84 236')),
    part('mouth', '口', 84, 255, P('M84 236 C86 244 78 252 86 258 C80 264 84 270 90 274')),
    part('chin', 'あご', 120, 305, P('M90 274 C86 292 88 312 112 318 C135 322 160 312 178 296 L185 360'), L(50, 318, 250, 318, true), T(225, 333, 'あご')),
    part('ear', '耳', 190, 200, E(190, 200, 14, 27), T(180, 160, '耳'))
  ];

  // 左を向いた斜め45度
  const oblique = [
    part('outline', '顔の輪郭', 163, 195,
      P('M168 66 C115 66 82 100 80 150 C79 172 90 182 84 198 C80 220 86 262 112 296 C125 314 142 324 158 322 C190 316 225 285 238 245 C258 180 245 70 168 66')),
    part('center', '縦の中心線', 132, 200, L(132, 30, 132, 370, true)),
    part('eye', '目', 140, 178, L(20, 178, 280, 178), T(22, 173, '目'), E(108, 178, 13, 8), E(172, 178, 20, 9)),
    part('nose', '鼻', 125, 212, P('M128 178 C122 200 108 218 108 228 C112 236 124 236 132 232'), L(60, 232, 220, 232, true)),
    part('mouth', '口', 135, 268, P('M110 268 Q122 258 134 263 Q148 256 166 268 Q136 286 110 268 Z'), L(75, 268, 215, 268, true)),
    part('chin', 'あご', 152, 322, L(90, 322, 215, 322)),
    part('ear', '耳', 232, 200, E(232, 200, 10, 24))
  ];

  const eyes = [
    part('eyeL', '画面左の目', 122, 150, E(122, 150, 48, 22), E(122, 150, 14, 14), L(122, 70, 122, 230, true)),
    part('eyeR', '画面右の目', 278, 150, E(278, 150, 48, 22), E(278, 150, 14, 14), L(278, 70, 278, 230, true)),
    part('level', '水平線・中心線', 200, 150, L(20, 150, 380, 150), L(200, 20, 200, 280, true)),
    part('brow', '眉の線', 200, 95, L(40, 95, 360, 95, true))
  ];

  const nose = [
    part('nose', '鼻の形', 150, 175, P('M125 70 C122 150 110 205 90 240 C80 275 115 280 130 270 C140 290 160 290 170 270 C185 280 220 275 210 240 C190 205 178 150 175 70')),
    part('center', '中心線', 150, 200, L(150, 20, 150, 380, true)),
    part('canthus', '目頭の線', 150, 90, L(30, 90, 270, 90), T(32, 85, '目頭')),
    part('base', '鼻下の線', 150, 275, L(40, 275, 260, 275), T(42, 292, '鼻下'))
  ];

  const mouth = [
    part('lips', '唇', 200, 155, P('M105 150 C140 120 175 118 200 132 C225 118 260 120 295 150 C255 195 145 195 105 150 Z'), L(105, 150, 295, 150)),
    part('center', '中心線', 200, 150, L(200, 20, 200, 280, true)),
    part('nose', '鼻下の線', 200, 70, L(40, 70, 360, 70, true), T(42, 65, '鼻下')),
    part('chin', 'あご先の線', 200, 250, L(40, 250, 360, 250, true), T(42, 267, 'あご先'))
  ];

  const levels = [
    part('shoulder', '肩の線', 150, 130, L(30, 130, 270, 130), T(32, 125, '肩')),
    part('chest', '胸の線', 150, 200, L(30, 200, 270, 200, true), T(32, 195, '胸')),
    part('waist', '腰の線', 150, 295, L(30, 295, 270, 295), T(32, 290, '腰'))
  ];

  const bodyFront = [
    part('outline', '画面左の輪郭', 101, 235,
      P('M137 88 L135 105 C110 112 82 118 75 135 L65 240 M85 150 C95 200 108 235 105 262 C100 290 88 305 86 380')),
    part('outlineR', '画面右の輪郭', 199, 235,
      P('M163 88 L165 105 C190 112 218 118 225 135 L235 240 M215 150 C205 200 192 235 195 262 C200 290 212 305 214 380')),
    part('center', '縦の中心線', 150, 205, L(150, 20, 150, 390, true)),
    part('head', '頭', 150, 55, E(150, 55, 28, 34)),
    ...levels
  ];

  const bodySide = [
    part('outline', '体の前側の輪郭', 125, 235,
      P('M140 88 C135 110 140 118 128 130 C105 160 95 185 118 205 C128 235 118 262 125 300 L135 380')),
    part('outlineR', '体の後ろ側の輪郭', 185, 235,
      P('M168 85 C172 110 195 125 195 160 C195 205 175 230 178 260 C205 285 200 330 180 345 L178 380')),
    part('center', '縦の中心線', 155, 205, L(155, 20, 155, 390, true)),
    part('head', '頭', 150, 55, E(150, 55, 28, 34)),
    ...levels
  ];

  const P34 = [300, 400], L43 = [400, 300];
  const list = [
    { id: 'face-front', group: '顔', name: '正面', size: P34, parts: front },
    { id: 'face-l45', group: '顔', name: '左斜め45°', size: P34, parts: oblique, hint: '患者さんの左側が写る向き' },
    { id: 'face-r45', group: '顔', name: '右斜め45°', size: P34, parts: oblique, flip: true, hint: '患者さんの右側が写る向き' },
    { id: 'face-l90', group: '顔', name: '左横顔', size: P34, parts: profile, hint: '患者さんの左側が写る向き' },
    { id: 'face-r90', group: '顔', name: '右横顔', size: P34, parts: profile, flip: true, hint: '患者さんの右側が写る向き' },
    { id: 'eyes', group: '拡大', name: '目元', size: L43, parts: eyes },
    { id: 'nose', group: '拡大', name: '鼻', size: P34, parts: nose },
    { id: 'mouth', group: '拡大', name: '口元', size: L43, parts: mouth },
    { id: 'body-front', group: '体', name: '体・正面', size: P34, parts: bodyFront },
    { id: 'body-side', group: '体', name: '体・左側面', size: P34, parts: bodySide },
    { id: 'body-side-r', group: '体', name: '体・右側面', size: P34, parts: bodySide, flip: true }
  ];
  // 自由に使える「その他」の枠。名前は症例ごとに付けられる
  const free = (cx, cy, rx, ry, W, H) => [
    part('frame', '丸い枠', cx, cy, E(cx, cy, rx, ry)),
    part('vertical', '縦の中心線', cx, cy, L(cx, 20, cx, H - 20, true)),
    part('horizontal', '横の中心線', cx, cy, L(20, cy, W - 20, cy, true))
  ];
  for (const [key, group, size, rx, ry] of [['face', '顔', P34, 92, 128], ['zoom', '拡大', L43, 140, 95], ['body', '体', P34, 100, 160]]) {
    const [W, H] = size;
    for (let n = 1; n <= 3; n++) {
      list.push({ id: `${key}-other${n}`, group, name: `${group}・その他${n}`, size, parts: free(W / 2, H / 2, rx, ry, W, H), custom: true });
    }
  }

  const byId = id => list.find(g => g.id === id) || list[0];
  // 画面に出す名前。「その他」は症例に付けた名前を優先する
  const label = (id, kase) => (byId(id).custom && kase && kase.labels && kase.labels[id]) || byId(id).name;

  // 調整値。s=大きさ、w=横幅の比率、x・y=画面に対する位置のずれ
  const NEUTRAL = Object.freeze({ s: 1, w: 1, x: 0, y: 0 });
  const LIMITS = { s: [0.5, 3], w: [0.5, 1.5], x: [-0.4, 0.4], y: [-0.4, 0.4] };
  function cleanOne(a) {
    const out = { ...NEUTRAL };
    for (const k in LIMITS) {
      if (a && Number.isFinite(a[k])) out[k] = Math.max(LIMITS[k][0], Math.min(LIMITS[k][1], a[k]));
    }
    return out;
  }
  // 全体の調整値と、部位ごとの調整値(parts)
  function clean(a) {
    const parts = {};
    for (const [id, v] of Object.entries((a && a.parts) || {})) parts[id] = cleanOne(v);
    return { ...cleanOne(a), parts };
  }

  function overlay(id, adjust, selected) {
    const g = byId(id), a = clean(adjust);
    const [W, H] = g.size;
    // (cx, cy) を中心に拡大してから、ずらす
    const move = (v, cx, cy) => `translate(${cx + v.x * W} ${cy + v.y * H}) scale(${v.s * v.w} ${v.s}) translate(${-cx} ${-cy})`;
    const layer = back => g.parts.map(p => {
      const cx = g.flip ? W - p.c[0] : p.c[0];
      const color = p.id === selected ? '#ffe14a' : '#5ef2ff';
      let svg = p.svg;
      // 左右反転する角度では文字を出さない
      if (back || g.flip) svg = svg.replace(/<text[^>]*>[^<]*<\/text>/g, '');
      else svg = svg.replace(/<text /g, `<text fill="${color}" stroke="none" font-size="11" `);
      if (g.flip) svg = `<g transform="translate(${W} 0) scale(-1 1)">${svg}</g>`;
      const style = back ? 'stroke="#000" stroke-opacity=".45" stroke-width="2.6"' : `stroke="${color}" stroke-width="${p.id === selected ? 2 : 1.1}"`;
      return `<g transform="${move(a.parts[p.id] || NEUTRAL, cx, p.c[1])}" ${style}>${svg}</g>`;
    }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" height="100%">` +
      `<g fill="none" transform="${move(a, W / 2, H / 2)}">${layer(true)}${layer(false)}</g></svg>`;
  }

  return { list, byId, label, overlay, NEUTRAL, LIMITS, clean };
})();
