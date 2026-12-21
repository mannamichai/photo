// 撮影する角度の一覧と、画面に重ねる位置合わせの線。
// 線の座標は 縦長 300x400 / 横長 400x300。顔と体は写真を 9:16(300x533)の縦長にして、線は上下の中央に置く。線は部位ごとに分けて、別々に調整できる。
const Guides = (() => {
  const L = (x1, y1, x2, y2, dash) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${dash ? ' stroke-dasharray="6 5"' : ''}/>`;
  const P = d => `<path d="${d}"/>`;
  const E = (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
  const T = (x, y, s) => `<text x="${x}" y="${y}">${s}</text>`;
  // 部位: id, 画面に出す名前, 拡大の中心, 線
  const part = (id, name, cx, cy, ...svg) => ({ id, name, c: [cx, cy], svg: svg.join('') });

  // まとまり(parent)を動かすと中の部位も一緒に動き、中の部位は別々にも動かせる
  const child = (parent, ...args) => ({ ...part(...args), parent });

  const front = [
    part('outline', '輪郭・中心線（全体）', 150, 195),
    child('outline', 'outlineTL', '輪郭 左上', 150, 195, P('M58 195 A92 128 0 0 1 150 67')),
    child('outline', 'outlineTR', '輪郭 右上', 150, 195, P('M150 67 A92 128 0 0 1 242 195')),
    child('outline', 'outlineBL', '輪郭 左下', 150, 195, P('M150 323 A92 128 0 0 1 58 195')),
    child('outline', 'outlineBR', '輪郭 右下', 150, 195, P('M242 195 A92 128 0 0 1 150 323')),
    child('outline', 'center', '縦の中心線', 150, 200, L(150, 30, 150, 370, true)),
    part('eye', '目（両方と線）', 150, 178, L(20, 178, 280, 178), T(22, 173, '目')),
    child('eye', 'eyeL', '画面左の目', 112, 178, E(112, 178, 20, 9)),
    child('eye', 'eyeR', '画面右の目', 188, 178, E(188, 178, 20, 9)),
    part('ear', '耳（両方）', 150, 202),
    child('ear', 'earL', '画面左の耳', 50, 202, E(50, 202, 8, 26)),
    child('ear', 'earR', '画面右の耳', 250, 202, E(250, 202, 8, 26)),
    part('nose', '鼻', 150, 218, P('M150 196 L137 226 Q150 240 163 226 Z'), L(60, 235, 240, 235, true), T(62, 249, '鼻下')),
    part('mouth', '口', 150, 268, P('M120 268 Q135 256 150 262 Q165 256 180 268 Q150 288 120 268 Z'), L(75, 268, 225, 268, true), T(22, 271, '口')),
    part('chin', 'あご', 150, 323, L(90, 323, 210, 323), T(215, 327, 'あご'))
  ];

  // 左向きの横顔。右向きは左右反転して使う
  const profile = [
    part('outline', '額の輪郭', 118, 118, P('M150 62 C105 66 88 100 90 140 C91 155 84 165 86 175')),
    part('back', '後頭部・首（両方）', 220, 210),
    child('back', 'backHead', '後頭部の輪郭', 205, 175, P('M150 62 C215 58 255 105 250 175 C246 220 225 245 228 290')),
    child('back', 'backNeck', '首の輪郭', 234, 325, P('M228 290 L240 360')),
    part('center', '縦の中心線', 190, 200, L(190, 30, 190, 370, true)),
    part('slant', '斜めの基準線', 150, 182, L(40, 214, 260, 150, true)),
    part('eye', '目（形と線）', 110, 178, L(20, 178, 280, 178), T(22, 173, '目')),
    child('eye', 'eyeShape', '目の形', 108, 178, P('M100 170 Q113 171 124 179 Q113 186 100 186 M103 170 Q95 178 103 186')),
    part('nose', '鼻', 76, 210, P('M86 175 C84 188 62 212 62 222 C64 232 80 232 84 236')),
    part('mouth', '口', 84, 255, P('M84 236 C86 244 78 252 86 258 C80 264 84 270 90 274')),
    part('chin', 'あご', 120, 305, P('M90 274 C86 292 88 312 112 318 C135 322 160 312 178 296 L185 360'), L(50, 318, 250, 318, true), T(225, 333, 'あご')),
    part('ear', '耳', 190, 200, E(190, 200, 14, 27), T(180, 160, '耳'))
  ];

  // 左を向いた斜め45度
  const oblique = [
    part('outline', '顔の輪郭（全体）', 163, 195),
    child('outline', 'outlineFarTop', '奥側の上の輪郭', 163, 195, P('M168 66 C115 66 82 100 80 150 C79 172 90 182 84 198')),
    child('outline', 'outlineFarBottom', '奥側の下の輪郭', 163, 195, P('M84 198 C80 220 86 262 112 296 C125 314 142 324 158 322')),
    child('outline', 'outlineNearTop', '手前の上の輪郭', 163, 195, P('M238 245 C258 180 245 70 168 66')),
    child('outline', 'outlineNearBottom', '手前の下の輪郭', 163, 195, P('M158 322 C190 316 225 285 238 245')),
    part('center', '縦の中心線', 132, 200, L(132, 30, 132, 370, true)),
    part('eye', '目（両方と線）', 140, 178, L(20, 178, 280, 178), T(22, 173, '目')),
    child('eye', 'eyeFar', '奥の目', 108, 178, E(108, 178, 13, 8)),
    child('eye', 'eyeNear', '手前の目', 172, 178, E(172, 178, 20, 9)),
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

  // 目と鼻の斜め45度・真横。左向きに描き、右向きは左右反転して使う
  const eyesOblique = [
    part('eyeFar', '奥の目', 118, 150, E(118, 150, 34, 19), E(112, 150, 11, 11)),
    part('eyeNear', '手前の目', 270, 150, E(270, 150, 52, 22), E(263, 150, 14, 14)),
    part('bridge', '鼻すじ', 175, 170, P('M185 100 C180 135 160 175 145 205 C142 215 150 220 160 218')),
    part('center', '中心線', 182, 150, L(182, 20, 182, 280, true)),
    part('level', '水平線', 200, 150, L(20, 150, 380, 150)),
    part('brow', '眉の線', 200, 95, L(40, 95, 360, 95, true))
  ];

  const eyesProfile = [
    // 横から見た目は、目尻(耳の側)が閉じて、前側に黒目のふくらみがある
    part('eye', '目の形', 205, 150, P('M165 126 Q215 128 262 152 Q215 176 165 174'), P('M175 128 Q150 150 175 172')),
    part('brow', '眉', 210, 90, P('M140 100 Q200 70 290 90')),
    part('bridge', '額から鼻すじの輪郭', 112, 150, P('M135 30 C132 65 146 95 128 125 C112 155 92 185 68 225')),
    part('level', '水平線', 200, 150, L(20, 150, 380, 150, true)),
    part('front', '目の前の縦線', 155, 150, L(155, 20, 155, 280, true))
  ];

  const noseOblique = [
    part('nose', '鼻の形', 155, 175, P('M168 70 C160 130 128 205 106 240 C94 262 118 276 138 268 C148 288 176 288 190 270 C212 278 232 262 220 238 C204 205 192 130 195 70')),
    part('center', '中心線', 138, 200, L(138, 20, 138, 380, true)),
    part('canthus', '目頭の線', 150, 90, L(30, 90, 270, 90), T(32, 85, '目頭')),
    part('base', '鼻下の線', 150, 285, L(40, 285, 260, 285), T(42, 302, '鼻下'))
  ];

  const noseProfile = [
    part('nose', '鼻すじから鼻下の輪郭', 135, 200, P('M178 55 C172 85 182 95 170 120 C150 165 120 195 88 232 C78 248 90 262 110 264 C132 266 150 272 164 285 C170 298 164 312 172 330')),
    part('ala', '小鼻', 162, 250, P('M138 262 C146 228 192 230 190 255 C190 275 168 280 156 270')),
    part('wing', '小鼻の後ろの縦線', 190, 200, L(190, 20, 190, 380, true)),
    part('canthus', '目頭の線', 150, 90, L(30, 90, 270, 90), T(222, 85, '目頭')),
    part('base', '鼻下の線', 150, 285, L(40, 285, 260, 285, true), T(222, 302, '鼻下'))
  ];

  const mouth = [
    part('lips', '唇', 200, 155, P('M105 150 C140 120 175 118 200 132 C225 118 260 120 295 150 C255 195 145 195 105 150 Z'), L(105, 150, 295, 150)),
    part('center', '中心線', 200, 150, L(200, 20, 200, 280, true)),
    part('nose', '鼻下の線', 200, 70, L(40, 70, 360, 70, true), T(42, 65, '鼻下')),
    part('chin', 'あご先の線', 200, 250, L(40, 250, 360, 250, true), T(42, 267, 'あご先'))
  ];

  // 肩・胸・腰の高さの線は、上下にだけ動かす
  const level = (...args) => ({ ...part(...args), yOnly: true });
  const levels = [
    level('shoulder', '肩の線', 150, 130, L(30, 130, 270, 130), T(32, 125, '肩')),
    level('chest', '胸の線', 150, 200, L(30, 200, 270, 200, true), T(32, 195, '胸')),
    level('waist', '腰の線', 150, 295, L(30, 295, 270, 295), T(32, 290, '腰'))
  ];

  // 曲げられる輪郭。線(M・L・C)を細かい点に分け、指定した場所の近くを引っぱる点にする。
  // 同じ座標を指定した点は、つながった線どうしで一緒に動く
  function trace(d) {
    const tokens = d.match(/[MLC]|-?[\d.]+/g);
    const points = [];
    let i = 0, cmd = '', last;
    const next = () => [+tokens[i++], +tokens[i++]];
    while (i < tokens.length) {
      if (/[MLC]/.test(tokens[i])) cmd = tokens[i++];
      if (cmd === 'M') { last = next(); points.push(last); continue; }
      const p0 = last, c = cmd === 'C' ? [next(), next(), next()] : [next()];
      for (let n = 1; n <= 24; n++) {
        const t = n / 24, u = 1 - t;
        points.push(cmd === 'C'
          ? [0, 1].map(k => u * u * u * p0[k] + 3 * u * u * t * c[0][k] + 3 * u * t * t * c[1][k] + t * t * t * c[2][k])
          : [0, 1].map(k => u * p0[k] + t * c[0][k]));
      }
      last = c[c.length - 1];
    }
    return points;
  }
  function bend(parent, id, name, cx, cy, d, grips) {
    const points = trace(d);
    const length = [0];
    for (let i = 1; i < points.length; i++) length.push(length[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    const dist = (p, g) => Math.hypot(p[0] - g[0], p[1] - g[1]);
    const handles = grips.map(g => ({ key: g.join(','), i: points.reduce((best, p, i) => dist(p, g) < dist(points[best], g) ? i : best, 0) }));
    return { ...child(parent, id, name, cx, cy), points, length, handles };
  }
  // 点を引っぱった量を、となりの点までなめらかに伝えて線を作る
  function shaped(p, shape) {
    const off = h => shape[h.key] || [0, 0];
    let k = 0;
    return P(p.points.map((pt, i) => {
      while (k < p.handles.length - 2 && i > p.handles[k + 1].i) k++;
      const a = p.handles[k], b = p.handles[k + 1];
      const t = Math.max(0, Math.min(1, (p.length[i] - p.length[a.i]) / (p.length[b.i] - p.length[a.i] || 1)));
      const w = t * t * (3 - 2 * t);
      const [x, y] = [0, 1].map(n => (pt[n] + off(a)[n] + (off(b)[n] - off(a)[n]) * w).toFixed(1));
      return (i ? 'L' : 'M') + x + ' ' + y;
    }).join(' '));
  }

  // 体の左右半分の輪郭と肩・腕は、左右にだけ動かす(大きさ・横幅・上下は使わない)。形は黄色の点で変える
  const sideways = p => ({ ...p, xOnly: true });
  const bodyFront = [
    sideways(part('outline', '画面左の輪郭（全体）', 101, 235)),
    sideways(bend('outline', 'armL', '左の肩・腕', 101, 165, 'M137 88 L135 105 C110 112 82 118 75 135 L65 240',
      [[137, 88], [135, 105], [104, 114], [75, 135], [70, 188], [65, 240]])),
    bend('outline', 'trunkL', '左の胸・胴・脚', 96, 265, 'M85 150 C95 200 108 235 105 262 C100 290 88 305 86 380',
      [[85, 150], [96, 198], [105, 255], [94, 305], [86, 380]]),
    sideways(part('outlineR', '画面右の輪郭（全体）', 199, 235)),
    sideways(bend('outlineR', 'armR', '右の肩・腕', 199, 165, 'M163 88 L165 105 C190 112 218 118 225 135 L235 240',
      [[163, 88], [165, 105], [196, 114], [225, 135], [230, 188], [235, 240]])),
    bend('outlineR', 'trunkR', '右の胸・胴・脚', 204, 265, 'M215 150 C205 200 192 235 195 262 C200 290 212 305 214 380',
      [[215, 150], [204, 198], [195, 255], [206, 305], [214, 380]]),
    part('center', '縦の中心線', 150, 205, L(150, 20, 150, 390, true)),
    part('head', '頭', 150, 55, E(150, 55, 28, 34)),
    ...levels
  ];

  const bodySide = [
    sideways(part('outline', '体の前側の輪郭（全体）', 125, 235)),
    bend('outline', 'frontUp', '前側の上（胸）', 120, 147, 'M140 88 C135 110 140 118 128 130 C105 160 95 185 118 205',
      [[140, 88], [128, 130], [108, 172], [118, 205]]),
    bend('outline', 'frontDown', '前側の下', 126, 292, 'M118 205 C128 235 118 262 125 300 L135 380',
      [[118, 205], [123, 250], [125, 300], [135, 380]]),
    sideways(part('outlineR', '体の後ろ側の輪郭（全体）', 185, 235)),
    bend('outlineR', 'backUp', '後ろ側の上', 182, 172, 'M168 85 C172 110 195 125 195 160 C195 205 175 230 178 260',
      [[168, 85], [190, 128], [194, 175], [180, 225], [178, 260]]),
    bend('outlineR', 'backDown', '後ろ側の下', 188, 320, 'M178 260 C205 285 200 330 180 345 L178 380',
      [[178, 260], [197, 308], [180, 345], [178, 380]]),
    part('center', '縦の中心線', 155, 205, L(155, 20, 155, 390, true)),
    part('head', '頭', 150, 55, E(150, 55, 28, 34)),
    ...levels
  ];

  // 左を向いた体の斜め45度。右向きは左右反転して使う
  const bodyOblique = [
    sideways(part('outline', '奥側の輪郭（全体）', 105, 235)),
    bend('outline', 'frontUp', '奥側の上（胸）', 105, 147, 'M135 88 L133 105 C122 112 104 118 98 135 C92 150 84 168 86 182 C89 197 100 204 112 206',
      [[135, 88], [133, 105], [98, 135], [86, 182], [112, 206]]),
    bend('outline', 'frontDown', '奥側の下', 106, 292, 'M112 206 C112 225 106 245 106 262 C105 290 98 305 103 380',
      [[112, 206], [106, 262], [101, 308], [103, 380]]),
    sideways(part('outlineR', '手前の輪郭（全体）', 205, 235)),
    sideways(bend('outlineR', 'armR', '手前の肩・腕', 205, 165, 'M165 87 L170 104 C192 110 214 118 224 138 L234 245',
      [[165, 87], [170, 104], [205, 116], [224, 138], [229, 192], [234, 245]])),
    bend('outlineR', 'trunkR', '手前の胸・胴・脚', 198, 265, 'M200 158 C198 195 186 235 190 262 C196 290 212 308 205 380',
      [[200, 158], [194, 205], [190, 262], [203, 308], [205, 380]]),
    part('center', '縦の中心線', 135, 205, L(135, 20, 135, 390, true)),
    part('head', '頭', 148, 55, E(148, 55, 28, 34)),
    ...levels
  ];

  const P34 = [300, 400], L43 = [400, 300];
  // 顔と体の写真の形(9:16)。線は 300x400 のまま、上下に余白を足して中央に置く
  const TALL = [300, 533], DY = (TALL[1] - P34[1]) / 2;
  // パーツ1つ分の、正面・左右の斜め45度・左右の真横。正面の id は以前の写真と同じにする
  function angles(id, family, title, size, straight, oblique45, side) {
    const one = (suffix, name, parts, flip, dir) => ({
      id: id + suffix, group: 'パーツ', family, name: `${title}・${name}`, size, parts,
      ...(flip ? { flip } : {}), ...(dir ? { hint: `患者さんの${dir}側が写る向き` } : {})
    });
    return [
      one('', '正面', straight),
      one('-l45', '左斜め45°', oblique45, false, '左'), one('-r45', '右斜め45°', oblique45, true, '右'),
      one('-l90', '左横', side, false, '左'), one('-r90', '右横', side, true, '右')
    ];
  }
  const list = [
    { id: 'face-front', group: '顔', name: '正面', size: P34, parts: front },
    { id: 'face-l45', group: '顔', name: '左斜め45°', size: P34, parts: oblique, hint: '患者さんの左側が写る向き' },
    { id: 'face-r45', group: '顔', name: '右斜め45°', size: P34, parts: oblique, flip: true, hint: '患者さんの右側が写る向き' },
    { id: 'face-l90', group: '顔', name: '左横顔', size: P34, parts: profile, hint: '患者さんの左側が写る向き' },
    { id: 'face-r90', group: '顔', name: '右横顔', size: P34, parts: profile, flip: true, hint: '患者さんの右側が写る向き' },
    ...angles('eyes', '目', '目元', L43, eyes, eyesOblique, eyesProfile),
    ...angles('nose', '鼻', '鼻', P34, nose, noseOblique, noseProfile),
    { id: 'mouth', group: 'パーツ', family: '口元', name: '口元', size: L43, parts: mouth },
    { id: 'body-front', group: '体', name: '体・正面', size: P34, parts: bodyFront },
    { id: 'body-l45', group: '体', name: '体・左斜め45°', size: P34, parts: bodyOblique, hint: '患者さんの左側が写る向き' },
    { id: 'body-r45', group: '体', name: '体・右斜め45°', size: P34, parts: bodyOblique, flip: true, hint: '患者さんの右側が写る向き' },
    { id: 'body-side', group: '体', name: '体・左側面', size: P34, parts: bodySide },
    { id: 'body-side-r', group: '体', name: '体・右側面', size: P34, parts: bodySide, flip: true }
  ];
  // 自由に使える「その他」の枠。輪郭は出さず、縦と横の線だけ。名前は症例ごとに付けられる
  // 縦の線は左右にだけ、横の線は上下にだけ動かす
  const free = (W, H) => {
    const upright = (id, name, x, dash) => ({ ...part(id, name, x, H / 2, L(x, 20, x, H - 20, dash)), xOnly: true });
    const across = (id, name, y, dash) => level(id, name, W / 2, y, L(20, y, W - 20, y, dash));
    return [
      upright('vLeft', '縦の線（左）', W / 4), upright('vertical', '縦の中心線', W / 2, true), upright('vRight', '縦の線（右）', W * 3 / 4),
      across('hTop', '横の線（上）', H / 4), across('horizontal', '横の中心線', H / 2, true), across('hBottom', '横の線（下）', H * 3 / 4)
    ];
  };
  for (const g of list) if (g.group === '顔' || g.group === '体') { g.size = TALL; g.dy = DY; }
  for (const [key, group, size] of [['face', '顔', TALL], ['zoom', 'パーツ', L43], ['body', '体', TALL]]) {
    for (let n = 1; n <= 3; n++) {
      list.push({ id: `${key}-other${n}`, group, family: 'その他', name:`${group}・その他${n}`, size, parts: free(...size), custom: true });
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
  // 全体の調整値と、部位ごとの調整値(parts)、輪郭の点を引っぱった量(shape)
  const BEND = 80;
  function clean(a) {
    const parts = {}, shape = {};
    for (const [id, v] of Object.entries((a && a.parts) || {})) parts[id] = cleanOne(v);
    for (const [key, v] of Object.entries((a && a.shape) || {})) {
      if (/^\d+,\d+$/.test(key) && Array.isArray(v) && v.length === 2 && v.every(Number.isFinite)) shape[key] = v.map(n => Math.max(-BEND, Math.min(BEND, n)));
    }
    return { ...cleanOne(a), parts, shape };
  }
  // 部位の調整値。上下だけ・左右だけの線は、ほかの値を使わない
  const valueOf = (a, p) => {
    const v = a.parts[p.id] || NEUTRAL;
    if (p.yOnly) return { ...NEUTRAL, y: v.y };
    return p.xOnly ? { ...NEUTRAL, x: v.x } : v;
  };

  // 引っぱれる点の、画面上の位置(線の座標系)と、拡大率。selected があればその線の点だけ
  function handles(id, adjust, selected) {
    const g = byId(id), a = clean(adjust);
    const [W, H] = g.size;
    const found = new Map();
    for (const p of g.parts) {
      if (!p.handles || (selected && p.id !== selected && p.parent !== selected)) continue;
      const chain = [p, g.parts.find(q => q.id === p.parent)].filter(Boolean).map(q => ({ v: valueOf(a, q), c: q.c }));
      chain.push({ v: a, c: [W / 2, H / 2] });
      for (const grip of p.handles) {
        if (found.has(grip.key)) continue;
        const o = a.shape[grip.key] || [0, 0];
        let x = p.points[grip.i][0] + o[0], y = p.points[grip.i][1] + o[1], kx = 1, ky = 1;
        if (g.flip) x = W - x;
        chain.forEach(({ v, c }, n) => {
          if (n === chain.length - 1) y += g.dy || 0; // 全体の調整の前に、線を縦長の中央へ寄せる
          const cx = g.flip && n < chain.length - 1 ? W - c[0] : c[0];
          x = cx + v.x * W + v.s * v.w * (x - cx); y = c[1] + v.y * H + v.s * (y - c[1]);
          kx *= v.s * v.w; ky *= v.s;
        });
        found.set(grip.key, { key: grip.key, x, y, kx: g.flip ? -kx : kx, ky });
      }
    }
    return [...found.values()];
  }

  // grips が true なら、引っぱれる点も描く(線の調整中)
  function overlay(id, adjust, selected, grips) {
    const g = byId(id), a = clean(adjust);
    const [W, H] = g.size;
    // (cx, cy) を中心に拡大してから、ずらす
    const move = (v, cx, cy) => `translate(${cx + v.x * W} ${cy + v.y * H}) scale(${v.s * v.w} ${v.s}) translate(${-cx} ${-cy})`;
    const place = p => move(valueOf(a, p), g.flip ? W - p.c[0] : p.c[0], p.c[1]);
    const layer = back => g.parts.map(p => {
      const parent = p.parent && g.parts.find(q => q.id === p.parent);
      const on = !!selected && (p.id === selected || p.parent === selected);
      const color = on ? '#ffe14a' : '#5ef2ff';
      let svg = p.points ? shaped(p, a.shape) : p.svg;
      // 左右反転する角度では文字を出さない
      if (back || g.flip) svg = svg.replace(/<text[^>]*>[^<]*<\/text>/g, '');
      else svg = svg.replace(/<text /g, `<text fill="${color}" stroke="none" font-size="11" `);
      if (g.flip) svg = `<g transform="translate(${W} 0) scale(-1 1)">${svg}</g>`;
      const style = back ? 'stroke="#000" stroke-opacity=".45" stroke-width="2.6"' : `stroke="${color}" stroke-width="${on ? 2 : 1.1}"`;
      return `<g transform="${parent ? place(parent) + ' ' : ''}${place(p)}" ${style}>${svg}</g>`;
    }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" height="100%">` +
      `<g fill="none" transform="${move(a, W / 2, H / 2)}"><g transform="translate(0 ${g.dy || 0})">${layer(true)}${layer(false)}</g></g>` +
      (grips ? handles(id, a, selected).map(h => `<circle cx="${h.x.toFixed(1)}" cy="${h.y.toFixed(1)}" r="5" fill="#ffe14a" stroke="#000" stroke-width="1"/>`).join('') : '') +
      '</svg>';
  }

  return { list, byId, label, overlay, handles, NEUTRAL, LIMITS, clean };
})();
