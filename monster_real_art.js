/**
 * monster_real_art.js
 * @version v5.0 (Plan A: Real Icon Monster - Phase 3)
 * @changes
 *   - [v5.0] 1匹だけのリアル怪物(realMonster: 異質な化け物)用の高精細オフスクリーン焼き込みアートモジュールを新規作成
 *   - [v5.0] import.meta.url クエリ自動伝播(_Q + Top-Level await import)対応により、main.js の APP_VER からキャッシュ統一を自動継承
 *   - [v5.0] 起動初回のみ 384x576px のオフスクリーンCanvasへ2ポーズ(approach: 接近両腕垂下 / glass: 5本指をガラス窓へ静かに添えるポーズ)を高精細焼き込みキャッシュ（合計VRAM 約1.76MB・描画時GCゼロ）
 *   - [v5.0] 傾いた卵型漆黒頭部・冷たく光る極小の2つの白目・浮き出た鎖骨＆7対の立体肋骨・痩身骨盤・濡れた青白いリムライト・肘と体側から滴る黒い雫・ピクセル単位の監視カメラ風フィルムグレインを実装（ctx.shadowBlur完全不使用・try-finally保護）
 *
 * 責務：リアル怪物(realMonster)のデフォルト高精細テクスチャ（接近ポーズ／ガラス前5本指ポーズ）の1回限り生成・キャッシュ提供
 */

const _Q = new URL(import.meta.url).search;
const { clamp } = await import(`./constants.js${_Q}`);

/** 焼き込みテクスチャの固定解像度（384 x 576 px ≒ 0.88 MB / 枚） */
export const REAL_ART_WIDTH = 384;
export const REAL_ART_HEIGHT = 576;

/** monster_real.js が足元接地・ジャンプスケア顔ズーム中心を精密計算するための基準アンカー比率 */
export const REAL_ART_ANCHOR = Object.freeze({
    footYRatio: 558 / 576,
    headXRatio: 205 / 384,
    headYRatio: 106 / 576,
    headTiltRad: 0.36
});

/** 1回限り生成して使い回すキャッシュ（毎フレームのCanvas生成・GCを完全防止） */
let cachedArtBundle = null;

/**
 * 決定論的疑似乱数生成器（xorshift32：毎起動で安定した高品質グレインを生成）
 * @param {number} seed
 * @returns {() => number} 0..1
 */
function createSeededRng(seed) {
    let s = (seed | 0) || 1337;
    return () => {
        s ^= s << 13;
        s ^= s >>> 17;
        s ^= s << 5;
        return ((s >>> 0) / 4294967296);
    };
}

/**
 * 関節のある細長い四肢（影コア＋立体グラデーション＋冷たい青白いリムライト）を描画するヘルパー
 * @param {CanvasRenderingContext2D} ctx
 * @param {Array<[number, number]>} pts 経由座標
 * @param {number} widthBase 基準太さ
 * @param {number} rimOffsetX リムライトのX方向オフセット（左光源なら負）
 */
function drawSculptedLimb(ctx, pts, widthBase, rimOffsetX) {
    if (!pts || pts.length < 2) return;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const tracePath = (ox, oy) => {
        ctx.beginPath();
        ctx.moveTo(pts[0][0] + ox, pts[0][1] + oy);
        for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i][0] + ox, pts[i][1] + oy);
        }
    };

    // 1. 最暗部の外郭シルエット
    ctx.strokeStyle = '#090b0e';
    ctx.lineWidth = widthBase;
    tracePath(0, 0);
    ctx.stroke();

    // 2. 内側の暗灰色ボリューム（筋肉と骨の立体感）
    ctx.strokeStyle = '#181e24';
    ctx.lineWidth = Math.max(1.5, widthBase * 0.68);
    tracePath(rimOffsetX * 0.45, -0.8);
    ctx.stroke();

    // 3. 左斜め上の蛍光灯を受けた濡れた青白いリムライト
    ctx.strokeStyle = 'rgba(154, 178, 188, 0.46)';
    ctx.lineWidth = Math.max(1.0, widthBase * 0.24);
    tracePath(rimOffsetX * 1.15, -1.2);
    ctx.stroke();

    // 4. 最エッジの細いハイライト（濡れた皮膚のスペキュラ）
    ctx.strokeStyle = 'rgba(208, 226, 232, 0.26)';
    ctx.lineWidth = Math.max(0.8, widthBase * 0.11);
    tracePath(rimOffsetX * 1.45, -1.6);
    ctx.stroke();
}

/**
 * 痩身の脚部（大腿・膝関節・脛）を描画する
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 */
function drawLegs(ctx, cx) {
    // 左脚（画面左側・光源に近くややリムが強い）
    drawSculptedLimb(ctx, [
        [cx - 19, 366],
        [cx - 24, 448],
        [cx - 22, 514],
        [cx - 24, 554]
    ], 17, -2.8);

    // 右脚（画面右側・影が深い）
    drawSculptedLimb(ctx, [
        [cx + 19, 366],
        [cx + 24, 448],
        [cx + 22, 514],
        [cx + 25, 554]
    ], 17, -2.2);

    // 膝関節のわずかな骨張りと冷たいハイライト
    const knees = [
        [cx - 24, 452, 0.34],
        [cx + 24, 452, 0.22]
    ];
    for (let i = 0; i < knees.length; i++) {
        const kx = knees[i][0];
        const ky = knees[i][1];
        const ka = knees[i][2];
        const kGrad = ctx.createRadialGradient(kx - 2, ky - 3, 1, kx, ky, 10);
        kGrad.addColorStop(0, `rgba(148, 170, 178, ${ka})`);
        kGrad.addColorStop(0.55, 'rgba(32, 39, 44, 0.45)');
        kGrad.addColorStop(1, 'rgba(8, 10, 13, 0)');
        ctx.fillStyle = kGrad;
        ctx.beginPath();
        ctx.ellipse(kx, ky, 9, 13, 0, 0, Math.PI * 2);
        ctx.fill();
    }
}

/**
 * 痩身の胴体・浮き出た鎖骨・7対の立体肋骨・くびれた腹部・骨盤を描画する
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 */
function drawTorsoAndRibs(ctx, cx) {
    // 1. 胴体ベースシルエット（広い肩→細い肋骨→鋭くくびれた腹→骨張った骨盤）
    ctx.save();
    try {
        ctx.beginPath();
        ctx.moveTo(cx - 14, 170);
        ctx.quadraticCurveTo(cx - 42, 184, cx - 54, 198); // 左肩の角張り
        ctx.quadraticCurveTo(cx - 56, 224, cx - 42, 266); // 左胸郭
        ctx.quadraticCurveTo(cx - 28, 304, cx - 26, 326); // 鋭くくびれた左腰
        ctx.quadraticCurveTo(cx - 38, 344, cx - 32, 372); // 左骨盤の膨らみ
        ctx.quadraticCurveTo(cx - 12, 392, cx, 394);      // 股下中央
        ctx.quadraticCurveTo(cx + 12, 392, cx + 32, 372); // 右骨盤の膨らみ
        ctx.quadraticCurveTo(cx + 38, 344, cx + 26, 326); // 右腰
        ctx.quadraticCurveTo(cx + 28, 304, cx + 42, 266); // 右胸郭
        ctx.quadraticCurveTo(cx + 56, 224, cx + 54, 198); // 右肩
        ctx.quadraticCurveTo(cx + 42, 184, cx + 14, 170); // 首付け根
        ctx.closePath();

        // 立体ベースグラデーション（左斜め上からの冷たい蛍光灯＋右側の深い闇）
        const bodyGrad = ctx.createLinearGradient(cx - 58, 176, cx + 52, 360);
        bodyGrad.addColorStop(0, '#364148');
        bodyGrad.addColorStop(0.24, '#1d2329');
        bodyGrad.addColorStop(0.58, '#101418');
        bodyGrad.addColorStop(1, '#06080a');
        ctx.fillStyle = bodyGrad;
        ctx.fill();

        // 胴体内部の立体陰影をクリップして描画
        ctx.clip();

        // 中央の落ち窪んだ胸骨＆腹部の縦溝影
        const centerHollow = ctx.createLinearGradient(cx - 18, 200, cx + 18, 200);
        centerHollow.addColorStop(0, 'rgba(0,0,0,0)');
        centerHollow.addColorStop(0.5, 'rgba(3,4,6,0.78)');
        centerHollow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = centerHollow;
        ctx.fillRect(cx - 20, 196, 40, 152);

        // 鎖骨のV字の鋭い骨張り（上側リム＋下側深い窪み）
        ctx.lineCap = 'round';
        // 下側窪み影
        ctx.strokeStyle = 'rgba(2, 3, 5, 0.88)';
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(cx - 46, 202);
        ctx.quadraticCurveTo(cx - 22, 211, cx - 5, 209);
        ctx.moveTo(cx + 46, 202);
        ctx.quadraticCurveTo(cx + 22, 211, cx + 5, 209);
        ctx.stroke();

        // 鎖骨の冷たいハイライト稜線
        ctx.strokeStyle = 'rgba(176, 200, 208, 0.56)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx - 47, 198);
        ctx.quadraticCurveTo(cx - 22, 207, cx - 5, 205);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(130, 152, 160, 0.36)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(cx + 46, 198);
        ctx.quadraticCurveTo(cx + 22, 207, cx + 5, 205);
        ctx.stroke();

        // 7対の浮き出た立体的な肋骨（上から下へアーチ幅を絞り、上縁ハイライト＋下縁深影を重ねる）
        for (let r = 0; r < 7; r++) {
            const ry = 221 + r * 11.2;
            const span = 38 - r * 2.1;
            const droop = 4.5 + r * 0.7;
            const leftAlpha = clamp(0.46 - r * 0.035, 0.16, 0.48);
            const rightAlpha = clamp(0.28 - r * 0.024, 0.10, 0.30);

            // 肋骨下側の深い溝影
            ctx.strokeStyle = 'rgba(2, 3, 5, 0.86)';
            ctx.lineWidth = 4.2;
            ctx.beginPath();
            ctx.moveTo(cx - 4, ry + 1.5);
            ctx.quadraticCurveTo(cx - span * 0.56, ry - 1.5, cx - span, ry + droop + 2.5);
            ctx.moveTo(cx + 4, ry + 1.5);
            ctx.quadraticCurveTo(cx + span * 0.56, ry - 1.5, cx + span, ry + droop + 2.5);
            ctx.stroke();

            // 左側肋骨の冷たい骨ハイライト
            ctx.strokeStyle = `rgba(154, 178, 186, ${leftAlpha})`;
            ctx.lineWidth = 2.1;
            ctx.beginPath();
            ctx.moveTo(cx - 4, ry - 0.5);
            ctx.quadraticCurveTo(cx - span * 0.54, ry - 3.6, cx - span * 0.94, ry + droop);
            ctx.stroke();

            // 右側肋骨の控えめなハイライト
            ctx.strokeStyle = `rgba(126, 148, 156, ${rightAlpha})`;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(cx + 4, ry - 0.5);
            ctx.quadraticCurveTo(cx + span * 0.54, ry - 3.6, cx + span * 0.94, ry + droop);
            ctx.stroke();
        }

        // 骨盤・腸骨の鋭い稜線ハイライト
        ctx.strokeStyle = 'rgba(136, 158, 166, 0.34)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(cx - 29, 336);
        ctx.quadraticCurveTo(cx - 22, 356, cx - 10, 368);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(104, 124, 132, 0.22)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx + 29, 336);
        ctx.quadraticCurveTo(cx + 22, 356, cx + 10, 368);
        ctx.stroke();

        // 左肩〜左脇腹の強い蛍光灯リムライト（アイコン画像の濡れた輪郭光を再現）
        ctx.strokeStyle = 'rgba(196, 218, 226, 0.62)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(cx - 15, 172);
        ctx.quadraticCurveTo(cx - 42, 185, cx - 53, 199);
        ctx.quadraticCurveTo(cx - 54, 224, cx - 41, 266);
        ctx.quadraticCurveTo(cx - 27, 304, cx - 25, 326);
        ctx.quadraticCurveTo(cx - 36, 344, cx - 30, 368);
        ctx.stroke();

        // 右肩エッジのごく薄い逆光リム
        ctx.strokeStyle = 'rgba(122, 142, 152, 0.26)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(cx + 15, 172);
        ctx.quadraticCurveTo(cx + 42, 185, cx + 52, 199);
        ctx.quadraticCurveTo(cx + 53, 224, cx + 41, 260);
        ctx.stroke();
    } finally {
        ctx.restore();
    }
}

/**
 * 細長くしなる首（胸鎖乳突筋の筋張り＋濡れリムライト）を描画する
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 */
function drawNeck(ctx, cx) {
    ctx.save();
    try {
        ctx.beginPath();
        ctx.moveTo(cx - 16, 182);
        ctx.quadraticCurveTo(cx - 14, 152, cx - 6, 124);
        ctx.lineTo(cx + 16, 128);
        ctx.quadraticCurveTo(cx + 12, 154, cx + 18, 182);
        ctx.closePath();

        const neckGrad = ctx.createLinearGradient(cx - 18, 148, cx + 20, 158);
        neckGrad.addColorStop(0, '#36424a');
        neckGrad.addColorStop(0.32, '#181e23');
        neckGrad.addColorStop(0.78, '#0b0e11');
        neckGrad.addColorStop(1, '#050608');
        ctx.fillStyle = neckGrad;
        ctx.fill();

        // 首筋のピンと張った2本の筋（痩身の生々しさ）
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(168, 192, 200, 0.42)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx - 11, 184);
        ctx.quadraticCurveTo(cx - 9, 155, cx - 2, 130);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(120, 142, 150, 0.28)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx + 2, 186);
        ctx.quadraticCurveTo(cx + 4, 158, cx + 9, 134);
        ctx.stroke();

        // 首左縁のシャープな青白いリムライト
        ctx.strokeStyle = 'rgba(202, 224, 232, 0.62)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(cx - 16, 180);
        ctx.quadraticCurveTo(cx - 14, 152, cx - 6, 125);
        ctx.stroke();
    } finally {
        ctx.restore();
    }
}

/**
 * 添付アイコン画像の象徴である「傾いた滑らかな卵型の漆黒頭部＋冷たく光る極小の2つの白い瞳」を描画する
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 */
function drawHeadAndEyes(ctx, cx) {
    const headX = cx + 13;
    const headY = 104;
    const tilt = REAL_ART_ANCHOR.headTiltRad;

    ctx.save();
    try {
        ctx.translate(headX, headY);
        ctx.rotate(tilt);

        // 1. 滑らかな逆卵型の頭部シルエット（額が広く顎へ向かってすぼまる）
        ctx.beginPath();
        ctx.moveTo(0, -54);
        ctx.bezierCurveTo(36, -54, 42, -16, 30, 22);
        ctx.bezierCurveTo(22, 46, 10, 56, 0, 56);
        ctx.bezierCurveTo(-10, 56, -22, 46, -30, 22);
        ctx.bezierCurveTo(-42, -16, -36, -54, 0, -54);
        ctx.closePath();

        // 頭部の立体ラジアルシェーディング（左上に濡れた冷白色スペキュラ、右下は完全な漆黒）
        const headGrad = ctx.createRadialGradient(-16, -26, 4, -4, -6, 68);
        headGrad.addColorStop(0, '#5a6870');
        headGrad.addColorStop(0.22, '#2b333a');
        headGrad.addColorStop(0.55, '#12161a');
        headGrad.addColorStop(0.85, '#07090b');
        headGrad.addColorStop(1, '#030405');
        ctx.fillStyle = headGrad;
        ctx.fill();

        // 頭部内部へクリップして質感・眼窩・リムライトを重ねる
        ctx.save();
        try {
            ctx.clip();

            // 額〜左こめかみの濡れた青白いスペキュラ光沢
            const specGrad = ctx.createRadialGradient(-14, -30, 2, -14, -26, 32);
            specGrad.addColorStop(0, 'rgba(218, 236, 242, 0.42)');
            specGrad.addColorStop(0.45, 'rgba(148, 174, 184, 0.14)');
            specGrad.addColorStop(1, 'rgba(148, 174, 184, 0)');
            ctx.fillStyle = specGrad;
            ctx.beginPath();
            ctx.ellipse(-13, -27, 26, 20, -0.35, 0, Math.PI * 2);
            ctx.fill();

            // わずかに落ち窪んだ左右の暗い眼窩（鼻・口は描かず無表情の異質さを強調）
            const drawSocket = (ex, ey) => {
                const sg = ctx.createRadialGradient(ex, ey, 2, ex, ey, 16);
                sg.addColorStop(0, 'rgba(2, 3, 4, 0.92)');
                sg.addColorStop(0.65, 'rgba(5, 7, 9, 0.55)');
                sg.addColorStop(1, 'rgba(5, 7, 9, 0)');
                ctx.fillStyle = sg;
                ctx.beginPath();
                ctx.ellipse(ex, ey, 15, 11, 0, 0, Math.PI * 2);
                ctx.fill();
            };
            drawSocket(-13.5, -2);
            drawSocket(14.5, -2);

            // 左側頭頂〜左頬の極細リムライト
            ctx.strokeStyle = 'rgba(214, 234, 240, 0.68)';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(4, -53);
            ctx.bezierCurveTo(-34, -52, -40, -15, -28, 22);
            ctx.bezierCurveTo(-22, 38, -14, 48, -6, 53);
            ctx.stroke();
        } finally {
            ctx.restore();
        }

        // 2. 暗闇に冷たく鋭く光る2つの極小の白い瞳（ctx.shadowBlur不使用・多層ラジアルグロー）
        const drawColdEye = (ex, ey, intensity) => {
            // 外側ソフトグロー（冷白〜淡い青緑）
            const outer = ctx.createRadialGradient(ex, ey, 1, ex, ey, 16);
            outer.addColorStop(0, `rgba(235, 248, 255, ${0.58 * intensity})`);
            outer.addColorStop(0.32, `rgba(195, 226, 238, ${0.26 * intensity})`);
            outer.addColorStop(0.68, `rgba(155, 194, 210, ${0.08 * intensity})`);
            outer.addColorStop(1, 'rgba(155, 194, 210, 0)');
            ctx.fillStyle = outer;
            ctx.beginPath();
            ctx.arc(ex, ey, 16, 0, Math.PI * 2);
            ctx.fill();

            // わずかな横方向のレンズフレア筋（監視カメラ感）
            const flare = ctx.createLinearGradient(ex - 11, ey, ex + 11, ey);
            flare.addColorStop(0, 'rgba(220, 242, 255, 0)');
            flare.addColorStop(0.5, `rgba(235, 250, 255, ${0.34 * intensity})`);
            flare.addColorStop(1, 'rgba(220, 242, 255, 0)');
            ctx.fillStyle = flare;
            ctx.fillRect(ex - 11, ey - 0.9, 22, 1.8);

            // 内側コア発光（極小の鋭い白い点）
            ctx.fillStyle = '#f2fbff';
            ctx.beginPath();
            ctx.arc(ex, ey, 3.1, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(ex, ey, 1.8, 0, Math.PI * 2);
            ctx.fill();
        };

        drawColdEye(-13.5, -2.5, 1.0);
        drawColdEye(14.5, -2.0, 0.92);
    } finally {
        ctx.restore();
    }
}

/**
 * 細長い垂れ下がった手（5本指）を描画する（接近ポーズ用）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} wx 手首X
 * @param {number} wy 手首Y
 * @param {number} sideSign -1: 左手, +1: 右手
 */
function drawHangingHand(ctx, wx, wy, sideSign) {
    ctx.save();
    try {
        // 細長い手のひら
        ctx.fillStyle = '#111519';
        ctx.beginPath();
        ctx.ellipse(wx, wy + 12, 7.5, 13, sideSign * 0.08, 0, Math.PI * 2);
        ctx.fill();

        // 垂れ下がる5本の細長い指
        const fingers = [
            [-6.5 * sideSign, 18, -9 * sideSign, 36, 2.5],
            [-3.2 * sideSign, 21, -4.5 * sideSign, 47, 2.7],
            [0.4 * sideSign,  22,  0.5 * sideSign, 51, 2.8],
            [3.6 * sideSign,  21,  4.2 * sideSign, 46, 2.5],
            [6.4 * sideSign,  19,  8.2 * sideSign, 38, 2.2]
        ];
        for (let i = 0; i < fingers.length; i++) {
            const f = fingers[i];
            drawSculptedLimb(ctx, [
                [wx + f[0] * 0.55, wy + 8],
                [wx + f[0], wy + f[1]],
                [wx + f[2], wy + f[3]]
            ], f[4], -0.9);
        }
    } finally {
        ctx.restore();
    }
}

/**
 * 添付アイコン画像の象徴である「ガラス窓へ5本指を静かに押し当てる右手」を描画する
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} wx 手首X
 * @param {number} wy 手首Y
 */
function drawGlassPalmHand(ctx, wx, wy) {
    ctx.save();
    try {
        ctx.translate(wx, wy);
        ctx.rotate(0.10);

        // 1. ガラスに押し当てた細長い手のひら
        const palmGrad = ctx.createRadialGradient(-2, -10, 2, 0, -10, 20);
        palmGrad.addColorStop(0, '#2a333a');
        palmGrad.addColorStop(0.65, '#12161b');
        palmGrad.addColorStop(1, '#07090c');
        ctx.fillStyle = palmGrad;
        ctx.beginPath();
        ctx.ellipse(0, -10, 11.5, 16, 0, 0, Math.PI * 2);
        ctx.fill();

        // 手のひら外縁の冷たいリムライト
        ctx.strokeStyle = 'rgba(176, 202, 210, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, -10, 11.5, Math.PI * 0.72, Math.PI * 1.45);
        ctx.stroke();

        // 2. 大きく開いてガラスへ静かに添えた5本の細長い指（親指〜小指）
        const raisedFingers = [
            // 親指（内側へ大きく開く）
            { pts: [[-8, -10], [-19, -22], [-25, -34]], w: 4.4 },
            // 人差し指
            { pts: [[-7, -21], [-12, -41], [-14, -58]], w: 4.2 },
            // 中指（最長）
            { pts: [[-1, -23], [-1, -46],  [0, -65]],  w: 4.3 },
            // 薬指
            { pts: [[5, -22],  [9, -43],   [12, -60]], w: 4.0 },
            // 小指
            { pts: [[10, -17], [18, -34],  [23, -47]], w: 3.5 }
        ];

        for (let i = 0; i < raisedFingers.length; i++) {
            const f = raisedFingers[i];
            drawSculptedLimb(ctx, f.pts, f.w, -1.1);

            // ガラス窓へ静かに接する指先のわずかな冷白ハイライト（圧着感）
            const tip = f.pts[2];
            ctx.fillStyle = 'rgba(182, 206, 214, 0.34)';
            ctx.beginPath();
            ctx.arc(tip[0], tip[1], f.w * 0.42, 0, Math.PI * 2);
            ctx.fill();
        }
    } finally {
        ctx.restore();
    }
}

/**
 * 肘・脇腹・手首からわずかに垂れ下がる濡れた黒い雫（ドリップ）を描画する
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {boolean} isGlassPose
 */
function drawWetDrips(ctx, cx, isGlassPose) {
    const drips = isGlassPose
        ? [
            [cx - 42, 274, 24],
            [cx + 42, 272, 18],
            [cx + 68, 324, 28],
            [cx - 61, 316, 22]
        ]
        : [
            [cx - 42, 274, 22],
            [cx + 42, 270, 20],
            [cx - 66, 330, 24],
            [cx + 66, 326, 20]
        ];

    ctx.lineCap = 'round';
    for (let i = 0; i < drips.length; i++) {
        const dx = drips[i][0];
        const dy = drips[i][1];
        const len = drips[i][2];

        ctx.strokeStyle = 'rgba(12, 15, 19, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(dx, dy);
        ctx.lineTo(dx, dy + len);
        ctx.stroke();

        // 雫の先端にわずかな冷光反射
        ctx.fillStyle = 'rgba(155, 178, 186, 0.42)';
        ctx.beginPath();
        ctx.arc(dx, dy + len, 1.3, 0, Math.PI * 2);
        ctx.fill();
    }
}

/**
 * 腕部を描画する（approach：両腕垂下 ／ glass：左腕垂下＋右腕を上げて5本指を窓に添える）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {boolean} isGlassPose
 */
function drawArms(ctx, cx, isGlassPose) {
    // 左腕（共通：体側へ異常に長く垂れ下がる）
    drawSculptedLimb(ctx, [
        [cx - 50, 202],
        [cx - 64, 308],
        [cx - 68, 412]
    ], 12.5, -2.2);
    drawHangingHand(ctx, cx - 68, 412, -1);

    if (isGlassPose) {
        // ガラス前ポーズの右腕：肩から肘を落とし、前腕をスッと上げて5本指を窓へ添える（添付画像完全準拠）
        drawSculptedLimb(ctx, [
            [cx + 50, 202],
            [cx + 68, 320],
            [cx + 96, 248]
        ], 12.0, -2.0);
        drawGlassPalmHand(ctx, cx + 96, 244);
    } else {
        // 接近ポーズの右腕：体側へ長く垂れ下がる
        drawSculptedLimb(ctx, [
            [cx + 50, 202],
            [cx + 64, 308],
            [cx + 68, 412]
        ], 12.5, -1.8);
        drawHangingHand(ctx, cx + 68, 412, 1);
    }
}

/**
 * 体表の濡れた質感ムラ・微細筋繊維・ピクセル単位の監視カメラ風フィルムグレインを焼き込む
 * （起動初回のみ1回実行・透明領域はスキップして高速かつ輪郭を清潔に保持）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {number} seed
 */
function bakeOrganicGrainAndSheen(ctx, w, h, seed) {
    const rng = createSeededRng(seed);

    // 1. 体表内側のみに湿った質感斑・微細な縦筋を重ねる（source-atop）
    ctx.save();
    try {
        ctx.globalCompositeOperation = 'source-atop';

        // 冷たい青灰色の湿ったハイライト斑
        for (let i = 0; i < 42; i++) {
            const bx = 92 + rng() * 200;
            const by = 52 + rng() * 490;
            const rx = 5 + rng() * 18;
            const ry = 8 + rng() * 26;
            const isLight = rng() > 0.56;
            ctx.fillStyle = isLight
                ? `rgba(155, 178, 188, ${0.025 + rng() * 0.045})`
                : `rgba(2, 3, 5, ${0.08 + rng() * 0.14})`;
            ctx.beginPath();
            ctx.ellipse(bx, by, rx, ry, (rng() - 0.5) * 0.8, 0, Math.PI * 2);
            ctx.fill();
        }

        // 極細の濡れた縦筋（筋繊維・水滴跡）
        ctx.strokeStyle = 'rgba(176, 198, 208, 0.07)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i < 36; i++) {
            const sx = 110 + rng() * 165;
            const sy = 70 + rng() * 420;
            const slen = 18 + rng() * 52;
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + (rng() - 0.5) * 3, sy + slen);
        }
        ctx.stroke();
    } finally {
        ctx.restore();
    }

    // 2. ピクセル単位の低照度監視カメラ・フィルムグレイン（不透明ピクセルのみ処理）
    try {
        const imgData = ctx.getImageData(0, 0, w, h);
        const data = imgData.data;
        const len = data.length;

        for (let i = 0; i < len; i += 4) {
            const a = data[i + 3];
            if (a < 10) continue;

            // 発光している白い瞳（高輝度ピクセル）は純白の鋭さを壊さないようグレインを弱める
            const lum = (data[i] + data[i + 1] + data[i + 2]) * 0.3333;
            const grainAmp = lum > 170 ? 4 : 15;
            const noise = ((rng() - 0.5) * 2 * grainAmp) | 0;

            // わずかに冷たい監視カメラ青緑トーンへ寄せて生々しさを強調
            let r = data[i] + noise - 1;
            let g = data[i + 1] + noise;
            let b = data[i + 2] + noise + 1;

            data[i] = r < 0 ? 0 : (r > 255 ? 255 : r);
            data[i + 1] = g < 0 ? 0 : (g > 255 ? 255 : g);
            data[i + 2] = b < 0 ? 0 : (b > 255 ? 255 : b);
        }

        ctx.putImageData(imgData, 0, 0);
    } catch (_) {
        // 万一ImageData制限がある環境でもグレイン以外の高精細描画をそのまま安全利用
    }
}

/**
 * 指定ポーズのオフスクリーンCanvas（384 x 576 px）を1枚生成・焼き込みする
 * @param {boolean} isGlassPose true: 片手5本指を窓へ添えるポーズ / false: 接近ポーズ
 * @returns {HTMLCanvasElement|null}
 */
function buildRealMonsterCanvas(isGlassPose) {
    if (typeof document === 'undefined') return null;

    const canvas = document.createElement('canvas');
    canvas.width = REAL_ART_WIDTH;
    canvas.height = REAL_ART_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const cx = REAL_ART_WIDTH * 0.5;

    ctx.save();
    try {
        ctx.clearRect(0, 0, REAL_ART_WIDTH, REAL_ART_HEIGHT);

        // 奥から手前へ立体レイヤー順に描画
        drawLegs(ctx, cx);
        drawArms(ctx, cx, isGlassPose);
        drawTorsoAndRibs(ctx, cx);
        drawNeck(ctx, cx);
        drawWetDrips(ctx, cx, isGlassPose);
        drawHeadAndEyes(ctx, cx);

        // 体表の濡れ質感と監視カメラ風フィルムグレインを1回限り焼き込み
        bakeOrganicGrainAndSheen(
            ctx,
            REAL_ART_WIDTH,
            REAL_ART_HEIGHT,
            isGlassPose ? 80421 : 50197
        );
    } finally {
        ctx.restore();
    }

    return canvas;
}

/**
 * 高精細焼き込み済みのリアル怪物テクスチャ一式を取得する（初回のみ生成・以降はキャッシュ即返却）
 * @returns {{
 *   approach: HTMLCanvasElement|null,
 *   glass: HTMLCanvasElement|null,
 *   width: number,
 *   height: number,
 *   ready: boolean
 * }}
 */
export function getRealMonsterArt() {
    if (cachedArtBundle) {
        return cachedArtBundle;
    }

    try {
        const approach = buildRealMonsterCanvas(false);
        const glass = buildRealMonsterCanvas(true);
        cachedArtBundle = {
            approach,
            glass,
            width: REAL_ART_WIDTH,
            height: REAL_ART_HEIGHT,
            ready: Boolean(approach && glass)
        };
    } catch (err) {
        console.warn('[MonsterRealArt] Failed to bake offscreen texture:', err);
        cachedArtBundle = {
            approach: null,
            glass: null,
            width: REAL_ART_WIDTH,
            height: REAL_ART_HEIGHT,
            ready: false
        };
    }

    return cachedArtBundle;
}