// 撮影する角度の一覧と、画面に重ねる位置合わせの線。
// 座標は 縦長 300x400 / 横長 400x300。
const Guides = (() => {
  const L = (x1, y1, x2, y2, dash) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${dash ? ' stroke-dasharray="6 5"' : ''}/>`;
  const P = d => `<path d="${d}"/>`;
  const E = (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
  const T = (x, y, s) => `<text x="${x}" y="${y}">${s}</text>`;

  const front =
    E(150, 195, 92, 128) + L(150, 30, 150, 370, true) +
    L(20, 178, 280, 178) + T(22, 173, '目') +
    L(60, 235, 240, 235, true) + T(22, 238, '鼻下') +
    L(75, 268, 225, 268, true) + T(22, 271, '口') +
    E(112, 178, 20, 9) + E(188, 178, 20, 9) +
    L(90, 323, 210, 323) + T(215, 327, 'あご');

  // 左向きの横顔。右向きは左右反転して使う
  const profile =
    P('M150 62 C105 66 88 100 90 140 C91 155 84 165 86 175 C84 188 62 212 62 222 C64 232 80 232 84 236 C86 244 78 252 86 258 C80 264 84 270 90 274 C86 292 88 312 112 318 C135 322 160 312 178 296 L185 360') +
    P('M150 62 C215 58 255 105 250 175 C246 220 225 245 228 290 L240 360') +
    E(190, 200, 14, 27) + T(180, 160, '耳') +
    L(20, 178, 280, 178) + T(22, 173, '目') +
    L(40, 214, 260, 150, true) +
    L(50, 318, 250, 318, true) + T(225, 333, 'あご') +
    L(190, 30, 190, 370, true);

  // 左を向いた斜め45度
  const oblique =
    P('M168 66 C115 66 82 100 80 150 C79 172 90 182 84 198 C80 220 86 262 112 296 C125 314 142 324 158 322 C190 316 225 285 238 245 C258 180 245 70 168 66') +
    P('M128 178 C122 200 108 218 108 228 C112 236 124 236 132 232') +
    E(108, 178, 13, 8) + E(172, 178, 20, 9) + E(232, 200, 10, 24) +
    L(20, 178, 280, 178) + T(22, 173, '目') +
    L(60, 232, 220, 232, true) + L(75, 268, 215, 268, true) +
    L(132, 30, 132, 370, true) + L(90, 322, 215, 322);

  const flip = (s, w) => `<g transform="translate(${w} 0) scale(-1 1)">${s.replace(/<text[^>]*>[^<]*<\/text>/g, '')}</g>`;

  const eyes =
    E(122, 150, 48, 22) + E(278, 150, 48, 22) + E(122, 150, 14, 14) + E(278, 150, 14, 14) +
    L(20, 150, 380, 150) + L(200, 20, 200, 280, true) +
    L(122, 70, 122, 230, true) + L(278, 70, 278, 230, true) + L(40, 95, 360, 95, true);

  const noseGuide =
    P('M125 70 C122 150 110 205 90 240 C80 275 115 280 130 270 C140 290 160 290 170 270 C185 280 220 275 210 240 C190 205 178 150 175 70') +
    L(150, 20, 150, 380, true) + L(30, 90, 270, 90) + T(32, 85, '目頭') + L(40, 275, 260, 275) + T(42, 292, '鼻下');

  const mouth =
    P('M105 150 C140 120 175 118 200 132 C225 118 260 120 295 150 C255 195 145 195 105 150 Z') +
    L(105, 150, 295, 150) + L(200, 20, 200, 280, true) + L(40, 70, 360, 70, true) + T(42, 65, '鼻下') +
    L(40, 250, 360, 250, true) + T(42, 267, 'あご先');

  const bodyFront =
    E(150, 55, 28, 34) +
    P('M137 88 L135 105 C110 112 82 118 75 135 L65 240 M85 150 C95 200 108 235 105 262 C100 290 88 305 86 380') +
    P('M163 88 L165 105 C190 112 218 118 225 135 L235 240 M215 150 C205 200 192 235 195 262 C200 290 212 305 214 380') +
    L(150, 20, 150, 390, true) + L(30, 130, 270, 130) + T(32, 125, '肩') +
    L(30, 200, 270, 200, true) + T(32, 195, '胸') + L(30, 295, 270, 295) + T(32, 290, '腰');

  const bodySide =
    E(150, 55, 28, 34) +
    P('M140 88 C135 110 140 118 128 130 C105 160 95 185 118 205 C128 235 118 262 125 300 L135 380') +
    P('M168 85 C172 110 195 125 195 160 C195 205 175 230 178 260 C205 285 200 330 180 345 L178 380') +
    L(155, 20, 155, 390, true) + L(30, 130, 270, 130) + T(32, 125, '肩') +
    L(30, 200, 270, 200, true) + T(32, 195, '胸') + L(30, 295, 270, 295) + T(32, 290, '腰');

  const P34 = [300, 400], L43 = [400, 300];
  const list = [
    { id: 'face-front', group: '顔', name: '正面', size: P34, svg: front },
    { id: 'face-l45', group: '顔', name: '左斜め45°', size: P34, svg: oblique, hint: '患者さんの左側が写る向き' },
    { id: 'face-r45', group: '顔', name: '右斜め45°', size: P34, svg: flip(oblique, 300), hint: '患者さんの右側が写る向き' },
    { id: 'face-l90', group: '顔', name: '左横顔', size: P34, svg: profile, hint: '患者さんの左側が写る向き' },
    { id: 'face-r90', group: '顔', name: '右横顔', size: P34, svg: flip(profile, 300), hint: '患者さんの右側が写る向き' },
    { id: 'eyes', group: '拡大', name: '目元', size: L43, svg: eyes },
    { id: 'nose', group: '拡大', name: '鼻', size: P34, svg: noseGuide },
    { id: 'mouth', group: '拡大', name: '口元', size: L43, svg: mouth },
    { id: 'body-front', group: '体', name: '体・正面', size: P34, svg: bodyFront },
    { id: 'body-side', group: '体', name: '体・左側面', size: P34, svg: bodySide },
    { id: 'body-side-r', group: '体', name: '体・右側面', size: P34, svg: flip(bodySide, 300) }
  ];

  function overlay(id) {
    const g = byId(id);
    const [w, h] = g.size;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" height="100%">` +
      `<g fill="none" stroke="#000" stroke-opacity=".45" stroke-width="2.6">${g.svg.replace(/<text[^>]*>[^<]*<\/text>/g, '')}</g>` +
      `<g fill="none" stroke="#5ef2ff" stroke-width="1.1">${g.svg.replace(/<text /g, '<text fill="#5ef2ff" stroke="none" font-size="11" ')}</g></svg>`;
  }
  const byId = id => list.find(g => g.id === id) || list[0];
  // ガイド線の調整値。s=大きさ、w=横幅の比率、x・y=画面に対する位置のずれ
  const NEUTRAL = Object.freeze({ s: 1, w: 1, x: 0, y: 0 });
  const LIMITS = { s: [0.5, 2], w: [0.7, 1.3], x: [-0.4, 0.4], y: [-0.4, 0.4] };
  function clean(a) {
    const out = { ...NEUTRAL };
    for (const k in LIMITS) {
      if (a && Number.isFinite(a[k])) out[k] = Math.max(LIMITS[k][0], Math.min(LIMITS[k][1], a[k]));
    }
    return out;
  }

  return { list, byId, overlay, NEUTRAL, LIMITS, clean };
})();
