/**
 * monster_real2_art.js
 * @version v15.0 (RealHood Third Eye & Identification Polish - Phase 2)
 * @changes
 *   - [v15.0] 既存の顔輪郭・左右の目・眉・鼻・口・ボロ布フード・Aライン外套・垂れ袖・監視カメラグレインを一切変更せず、drawPaleHoodFace() の額中央(0, -27.5)へ左右の目と質感・実効輝度を完全一致させた切れ長アーモンド型の「第三の目」（眼窩 12.2x8.2・白目 7.0x3.3[glass 3.8] #9ba2a0・瞳 2.8・キャッチライト 0.85・上瞼ライン＆薄い皮膚しわ影）を追加し、音OFF環境でも人間との即座判別を実現
 *   - [v15.0] 額のおでこ浮き防止と第三の目視認性両立のため、browCast の終了位置を y=-14 → y=-24(0.92→0.42→0) へ穏やかに調整し、額中央を掠める前髪2本のみを 3〜4px 外側へ回避
 *   - [v7.0] (Plan A: Real Mimic & Real Human + realHood Polish - Phase 3)
 *            - v6.0 実機動画修正①として、realHood 接近ポーズ(approach)の外套シルエットを筒状から裾へ自然に広がる A ラインへ改善し、縦ドレープ・ショール重なり・冷たい蛍光灯リムライトを新輪郭へ同期
 *            - 接近ポーズ(approach)の左右へ垂れ下がるボロ袖の段差シルエットおよび袖口奥の暗い腕の陰影を追加し、ボロ布を羽織った不気味な人影の立体感を強化（glassポーズ・顔描画・グレイン・アンカーは無変更）
 *   - [v6.0] (Candidate A: Second Real Monster realHood & v5.0 Polish - Phase 4)
 *            - 2体目のリアル怪物(realHood: 布を被った化け物)用の高精細オフスクリーン焼き込みアートモジュールを新規作成
 *            - import.meta.url クエリ自動伝播(_Q + Top-Level await import)対応により、main.js の APP_VER からキャッシュ統一を自動継承
 *            - 起動初回のみ 384x576px のオフスクリーンCanvasへ2ポーズ(approach: ボロ布外套で静かに迫る接近ポーズ / glass: 肩ごと窓枠へもたれ首をぐったり傾げて覗き込む専用ポーズ)を高精細焼き込みキャッシュ（合計VRAM 約1.76MB・描画時GCゼロ）
 *            - 古びた灰褐色のボロ布フード＆多層ドレープ・ほつれた裾・フードの濃い影の奥に浮かぶ青白い顔・落ち窪んだ黒眼窩＆虚ろな瞳・生気のない半開きの唇・湿った細い黒髪・冷たい蛍光灯リムライト・布の織り目＆ピクセル単位の監視カメラ風フィルムグレインを実装（ctx.shadowBlur完全不使用・try-finally保護）
 *
 * 責務：2体目のリアル怪物(realHood)のデフォルト高精細テクスチャ（接近ポーズ／ガラス前覗き込みポーズ）の1回限り生成・キャッシュ提供
 */

const _Q = new URL(import.meta.url).search;
const { clamp } = await import(`./constants.js${_Q}`);

/** 焼き込みテクスチャの固定解像度（384 x 576 px ≒ 0.88 MB / 枚） */
export const REAL2_ART_WIDTH = 384;
export const REAL2_ART_HEIGHT = 576;

/** monster_real2.js が足元接地・ジャンプスケア顔ズーム中心を精密計算するための基準アンカー比率 */
export const REAL2_ART_ANCHOR = Object.freeze({
    footYRatio: 558 / 576,
    approachHeadXRatio: 192 / 384,
    approachHeadYRatio: 138 / 576,
    glassHeadXRatio: 194 / 384,
    glassHeadYRatio: 150 / 576,
    approachTiltRad: 0.08,
    glassTiltRad: -0.25
});

/** 1回限り生成して使い回すキャッシュ（毎フレームのCanvas生成・GCを完全防止） */
let cachedHoodArtBundle = null;

/**
 * 決定論的疑似乱数生成器（xorshift32：毎起動で安定した高品質グレイン＆布織り目を生成）
 * @param {number} seed
 * @returns {() => number} 0..1
 */
function createSeededRng(seed) {
    let s = (seed | 0) || 4242;
    return () => {
        s ^= s << 13;
        s ^= s >>> 17;
        s ^= s << 5;
        return ((s >>> 0) / 4294967296);
    };
}

/**
 * ボロ布の裾の下からわずかに覗く暗い脚元（接地感補強用）を描画する
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 */
function drawUnderShadowFeet(ctx, cx) {
    ctx.save();
    try {
        ctx.fillStyle = '#090a0c';
        ctx.beginPath();
        ctx.ellipse(cx - 24, 546, 13, 18, -0.08, 0, Math.PI * 2);
        ctx.ellipse(cx + 22, 548, 13, 18, 0.08, 0, Math.PI * 2);
        ctx.fill();

        // 裾下の深い落ち影
        const footShade = ctx.createLinearGradient(0, 510, 0, 560);
        footShade.addColorStop(0, 'rgba(6, 7, 8, 0.92)');
        footShade.addColorStop(1, 'rgba(6, 7, 8, 0)');
        ctx.fillStyle = footShade;
        ctx.fillRect(cx - 64, 516, 128, 42);
    } finally {
        ctx.restore();
    }
}

/**
 * 古びた灰褐色ボロ布の外套・垂れ袖・腕の陰影・ほつれた裾（多層立体ドレープ）を描画する
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {boolean} isGlassPose
 */
function drawRaggedCloak(ctx, cx, isGlassPose) {
    ctx.save();
    try {
        // 1. 外套ベースシルエット
        //    - glassポーズ   ：右肩が窓枠側へもたれてせり出す不均衡な重心
        //    - approachポーズ：肩から裾へ自然に広がるAラインシルエット（筒状を解消）
        ctx.beginPath();
        if (isGlassPose) {
            ctx.moveTo(cx - 32, 188);
            ctx.bezierCurveTo(cx - 72, 198, cx - 96, 236, cx - 94, 314);
            ctx.bezierCurveTo(cx - 92, 404, cx - 86, 486, cx - 82, 544);
            // ほつれてギザギザに裂けた裾
            ctx.lineTo(cx - 58, 534);
            ctx.lineTo(cx - 38, 551);
            ctx.lineTo(cx - 12, 538);
            ctx.lineTo(cx + 18, 553);
            ctx.lineTo(cx + 46, 536);
            ctx.lineTo(cx + 76, 548);
            ctx.lineTo(cx + 96, 532);
            ctx.bezierCurveTo(cx + 104, 444, cx + 108, 336, cx + 102, 238);
            ctx.bezierCurveTo(cx + 98, 194, cx + 74, 174, cx + 38, 172);
            ctx.closePath();
        } else {
            ctx.moveTo(cx - 26, 176);
            ctx.bezierCurveTo(cx - 56, 188, cx - 72, 224, cx - 74, 296);
            ctx.bezierCurveTo(cx - 78, 384, cx - 94, 468, cx - 106, 544);
            // ほつれて不揃いなAラインの裾
            ctx.lineTo(cx - 76, 533);
            ctx.lineTo(cx - 50, 552);
            ctx.lineTo(cx - 18, 537);
            ctx.lineTo(cx + 12, 554);
            ctx.lineTo(cx + 44, 536);
            ctx.lineTo(cx + 74, 551);
            ctx.lineTo(cx + 104, 539);
            ctx.bezierCurveTo(cx + 92, 464, cx + 78, 382, cx + 74, 296);
            ctx.bezierCurveTo(cx + 72, 224, cx + 56, 188, cx + 26, 176);
            ctx.closePath();
        }

        // 古びた灰褐色〜暗泥色の基本グラデーション（左上からの冷たい蛍光灯＋右側の深い影）
        const cloakGrad = ctx.createLinearGradient(cx - 102, 180, cx + 104, 480);
        cloakGrad.addColorStop(0, '#504e49');
        cloakGrad.addColorStop(0.26, '#393834');
        cloakGrad.addColorStop(0.58, '#232321');
        cloakGrad.addColorStop(0.85, '#131415');
        cloakGrad.addColorStop(1, '#090a0b');
        ctx.fillStyle = cloakGrad;
        ctx.fill();

        // 外套内側へクリップして深い布の折り目・ドレープ・汚れ影を重ねる
        ctx.save();
        try {
            ctx.clip();

            // 垂れ下がる縦ドレープの深い陰影帯（approachはAラインに沿って裾方向へ広がる）
            const folds = isGlassPose
                ? [
                    { x0: cx - 54, x1: cx - 64, w: 28, dark: 0.62, light: 0.20 },
                    { x0: cx - 16, x1: cx - 22, w: 30, dark: 0.72, light: 0.16 },
                    { x0: cx + 26, x1: cx + 18, w: 34, dark: 0.68, light: 0.22 },
                    { x0: cx + 68, x1: cx + 74, w: 28, dark: 0.56, light: 0.18 }
                ]
                : [
                    { x0: cx - 44, x1: cx - 74, w: 28, dark: 0.62, light: 0.22 },
                    { x0: cx - 14, x1: cx - 24, w: 30, dark: 0.72, light: 0.17 },
                    { x0: cx + 18, x1: cx + 32, w: 28, dark: 0.68, light: 0.14 },
                    { x0: cx + 46, x1: cx + 74, w: 26, dark: 0.74, light: 0.10 }
                ];

            for (let i = 0; i < folds.length; i++) {
                const f = folds[i];
                const fg = ctx.createLinearGradient(f.x0 - f.w * 0.5, 210, f.x1 + f.w * 0.5, 220);
                fg.addColorStop(0, 'rgba(0, 0, 0, 0)');
                fg.addColorStop(0.32, `rgba(170, 174, 168, ${f.light})`);
                fg.addColorStop(0.62, `rgba(5, 6, 7, ${f.dark})`);
                fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
                ctx.fillStyle = fg;
                ctx.beginPath();
                ctx.moveTo(f.x0 - f.w * 0.5, 178);
                ctx.lineTo(f.x0 + f.w * 0.5, 178);
                ctx.lineTo(f.x1 + f.w * 0.65, 558);
                ctx.lineTo(f.x1 - f.w * 0.65, 558);
                ctx.closePath();
                ctx.fill();
            }

            // 首〜胸元を斜めに覆うボロ布の重なり（ショール状の段差）
            ctx.beginPath();
            if (isGlassPose) {
                ctx.moveTo(cx - 88, 250);
                ctx.quadraticCurveTo(cx - 10, 312, cx + 104, 246);
                ctx.lineTo(cx + 108, 356);
                ctx.quadraticCurveTo(cx + 12, 392, cx - 96, 344);
                ctx.closePath();
            } else {
                ctx.moveTo(cx - 76, 232);
                ctx.quadraticCurveTo(cx - 4, 290, cx + 76, 234);
                ctx.lineTo(cx + 84, 326);
                ctx.quadraticCurveTo(cx + 2, 358, cx - 84, 320);
                ctx.closePath();
            }
            const shawlGrad = ctx.createLinearGradient(cx - 84, 232, cx + 84, 348);
            shawlGrad.addColorStop(0, 'rgba(92, 90, 84, 0.52)');
            shawlGrad.addColorStop(0.45, 'rgba(46, 46, 42, 0.44)');
            shawlGrad.addColorStop(1, 'rgba(12, 13, 14, 0.72)');
            ctx.fillStyle = shawlGrad;
            ctx.fill();

            // 重なり布の下縁に落ちる濃いキャストシャドウ
            ctx.strokeStyle = 'rgba(4, 5, 6, 0.85)';
            ctx.lineWidth = 5.5;
            ctx.beginPath();
            if (isGlassPose) {
                ctx.moveTo(cx - 94, 346);
                ctx.quadraticCurveTo(cx + 12, 394, cx + 106, 358);
            } else {
                ctx.moveTo(cx - 84, 322);
                ctx.quadraticCurveTo(cx + 2, 360, cx + 84, 328);
            }
            ctx.stroke();

            // 裾へ向かって湿って暗く沈む汚れグラデーション
            const hemDirt = ctx.createLinearGradient(0, 410, 0, 558);
            hemDirt.addColorStop(0, 'rgba(6, 7, 8, 0)');
            hemDirt.addColorStop(0.65, 'rgba(8, 9, 10, 0.48)');
            hemDirt.addColorStop(1, 'rgba(4, 5, 6, 0.88)');
            ctx.fillStyle = hemDirt;
            ctx.fillRect(cx - 122, 410, 244, 150);

            // 左肩〜左縁の冷たい蛍光灯リムライト
            ctx.strokeStyle = 'rgba(182, 194, 194, 0.36)';
            ctx.lineWidth = 3.0;
            ctx.beginPath();
            if (isGlassPose) {
                ctx.moveTo(cx - 32, 189);
                ctx.bezierCurveTo(cx - 72, 199, cx - 95, 238, cx - 93, 314);
                ctx.bezierCurveTo(cx - 91, 392, cx - 86, 456, cx - 82, 512);
            } else {
                ctx.moveTo(cx - 26, 177);
                ctx.bezierCurveTo(cx - 56, 189, cx - 71, 224, cx - 73, 296);
                ctx.bezierCurveTo(cx - 77, 382, cx - 92, 460, cx - 103, 524);
            }
            ctx.stroke();
        } finally {
            ctx.restore();
        }

        // approachポーズ専用：左右に垂れ下がるボロ袖の段差シルエット＆袖口奥の暗い腕の陰影
        if (!isGlassPose) {
            // --- 左垂れ袖（肩から外へ張り出して斜めに落ちるボロ布袖） ---
            // 1. 袖口の下からわずかに覗く暗い前腕・指先の影
            ctx.fillStyle = '#090a0c';
            ctx.beginPath();
            ctx.moveTo(cx - 86, 370);
            ctx.quadraticCurveTo(cx - 92, 404, cx - 88, 430);
            ctx.quadraticCurveTo(cx - 78, 434, cx - 74, 416);
            ctx.lineTo(cx - 70, 374);
            ctx.closePath();
            ctx.fill();

            // 2. 外套本体との境界に落ちる袖の濃いキャストシャドウ
            ctx.strokeStyle = 'rgba(4, 5, 6, 0.84)';
            ctx.lineWidth = 7.0;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx - 62, 236);
            ctx.quadraticCurveTo(cx - 66, 312, cx - 72, 392);
            ctx.stroke();

            // 3. 左垂れ袖のボロ布本体
            ctx.beginPath();
            ctx.moveTo(cx - 46, 190);
            ctx.bezierCurveTo(cx - 84, 206, cx - 106, 260, cx - 110, 344);
            ctx.lineTo(cx - 104, 394);
            ctx.lineTo(cx - 90, 380);
            ctx.lineTo(cx - 76, 398);
            ctx.bezierCurveTo(cx - 68, 346, cx - 64, 286, cx - 60, 234);
            ctx.closePath();

            const leftSleeveGrad = ctx.createLinearGradient(cx - 112, 196, cx - 60, 372);
            leftSleeveGrad.addColorStop(0, '#5a5852');
            leftSleeveGrad.addColorStop(0.38, '#3c3b37');
            leftSleeveGrad.addColorStop(0.76, '#1f201e');
            leftSleeveGrad.addColorStop(1, '#0d0e10');
            ctx.fillStyle = leftSleeveGrad;
            ctx.fill();

            // 左袖の縦シワ陰影と左外縁の冷たいリムライト
            ctx.strokeStyle = 'rgba(6, 7, 8, 0.72)';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(cx - 82, 238);
            ctx.quadraticCurveTo(cx - 92, 304, cx - 90, 376);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(190, 202, 200, 0.42)';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(cx - 48, 192);
            ctx.bezierCurveTo(cx - 84, 208, cx - 104, 260, cx - 108, 342);
            ctx.lineTo(cx - 103, 388);
            ctx.stroke();

            // --- 右垂れ袖（影側・やや長めに垂れて重く落ちるボロ布袖） ---
            // 1. 袖口の下からわずかに覗く暗い前腕・指先の影
            ctx.fillStyle = '#07080a';
            ctx.beginPath();
            ctx.moveTo(cx + 88, 378);
            ctx.quadraticCurveTo(cx + 94, 412, cx + 88, 438);
            ctx.quadraticCurveTo(cx + 78, 440, cx + 74, 420);
            ctx.lineTo(cx + 70, 380);
            ctx.closePath();
            ctx.fill();

            // 2. 外套本体との境界に落ちる袖の濃いキャストシャドウ
            ctx.strokeStyle = 'rgba(3, 4, 5, 0.88)';
            ctx.lineWidth = 7.0;
            ctx.beginPath();
            ctx.moveTo(cx + 62, 236);
            ctx.quadraticCurveTo(cx + 68, 316, cx + 72, 402);
            ctx.stroke();

            // 3. 右垂れ袖のボロ布本体
            ctx.beginPath();
            ctx.moveTo(cx + 46, 190);
            ctx.bezierCurveTo(cx + 84, 206, cx + 106, 262, cx + 112, 352);
            ctx.lineTo(cx + 104, 404);
            ctx.lineTo(cx + 88, 388);
            ctx.lineTo(cx + 74, 406);
            ctx.bezierCurveTo(cx + 68, 350, cx + 64, 288, cx + 60, 234);
            ctx.closePath();

            const rightSleeveGrad = ctx.createLinearGradient(cx + 58, 196, cx + 112, 384);
            rightSleeveGrad.addColorStop(0, '#363532');
            rightSleeveGrad.addColorStop(0.42, '#222220');
            rightSleeveGrad.addColorStop(0.78, '#131415');
            rightSleeveGrad.addColorStop(1, '#090a0b');
            ctx.fillStyle = rightSleeveGrad;
            ctx.fill();

            // 右袖の縦シワ陰影と控えめな逆光リム
            ctx.strokeStyle = 'rgba(4, 5, 6, 0.78)';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(cx + 82, 240);
            ctx.quadraticCurveTo(cx + 92, 308, cx + 90, 384);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(130, 140, 142, 0.22)';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(cx + 48, 192);
            ctx.bezierCurveTo(cx + 82, 208, cx + 104, 260, cx + 110, 344);
            ctx.stroke();
        }

        // glassポーズ専用：右側にもたれかかって頬の脇までせり上がったボロ布の肩＆袖の塊（IMG_7748.png着想）
        if (isGlassPose) {
            ctx.beginPath();
            ctx.moveTo(cx + 34, 178);
            ctx.bezierCurveTo(cx + 68, 166, cx + 104, 196, cx + 112, 264);
            ctx.bezierCurveTo(cx + 116, 318, cx + 106, 372, cx + 76, 396);
            ctx.bezierCurveTo(cx + 50, 368, cx + 38, 294, cx + 34, 178);
            ctx.closePath();

            const shoulderBulkGrad = ctx.createLinearGradient(cx + 32, 170, cx + 112, 340);
            shoulderBulkGrad.addColorStop(0, '#5a5852');
            shoulderBulkGrad.addColorStop(0.35, '#3b3a36');
            shoulderBulkGrad.addColorStop(0.76, '#1f201e');
            shoulderBulkGrad.addColorStop(1, '#0d0e10');
            ctx.fillStyle = shoulderBulkGrad;
            ctx.fill();

            // せり上がった布のシワ線と上縁の冷たい光
            ctx.strokeStyle = 'rgba(186, 198, 196, 0.34)';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(cx + 36, 179);
            ctx.bezierCurveTo(cx + 68, 168, cx + 98, 194, cx + 108, 246);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(6, 7, 8, 0.72)';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(cx + 42, 212);
            ctx.quadraticCurveTo(cx + 68, 276, cx + 72, 378);
            ctx.moveTo(cx + 66, 200);
            ctx.quadraticCurveTo(cx + 90, 266, cx + 92, 362);
            ctx.stroke();
        }
    } finally {
        ctx.restore();
    }
}

/**
 * ボロ布フードの背面・深い内側の暗闇（顔を飲み込む影の空洞）を描画する
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} hx 頭部中心X
 * @param {number} hy 頭部中心Y
 * @param {number} tiltRad 傾き
 * @param {number} scale 拡大率
 */
function drawHoodBackCavity(ctx, hx, hy, tiltRad, scale) {
    ctx.save();
    try {
        ctx.translate(hx, hy);
        ctx.rotate(tiltRad);
        ctx.scale(scale, scale);

        // フード外側の大きなボロ布シルエット
        ctx.beginPath();
        ctx.moveTo(0, -76);
        ctx.bezierCurveTo(54, -74, 72, -26, 66, 36);
        ctx.bezierCurveTo(64, 64, 52, 84, 34, 92);
        ctx.lineTo(-36, 92);
        ctx.bezierCurveTo(-56, 82, -66, 60, -68, 32);
        ctx.bezierCurveTo(-74, -28, -54, -74, 0, -76);
        ctx.closePath();

        const hoodOuterGrad = ctx.createLinearGradient(-68, -72, 68, 74);
        hoodOuterGrad.addColorStop(0, '#5c5a54');
        hoodOuterGrad.addColorStop(0.28, '#3e3d38');
        hoodOuterGrad.addColorStop(0.65, '#222220');
        hoodOuterGrad.addColorStop(1, '#0e0f10');
        ctx.fillStyle = hoodOuterGrad;
        ctx.fill();

        // フード内側の真っ暗な空洞（顔の周囲を深く落とし込む）
        ctx.beginPath();
        ctx.moveTo(0, -58);
        ctx.bezierCurveTo(42, -56, 52, -16, 46, 36);
        ctx.bezierCurveTo(42, 64, 24, 78, 0, 80);
        ctx.bezierCurveTo(-24, 78, -42, 64, -46, 36);
        ctx.bezierCurveTo(-52, -16, -42, -56, 0, -58);
        ctx.closePath();

        const cavityGrad = ctx.createRadialGradient(0, 6, 12, 0, 8, 66);
        cavityGrad.addColorStop(0, '#121314');
        cavityGrad.addColorStop(0.55, '#08090a');
        cavityGrad.addColorStop(1, '#030304');
        ctx.fillStyle = cavityGrad;
        ctx.fill();
    } finally {
        ctx.restore();
    }
}

/**
 * フードの深い影の奥に浮かぶ、生気のない青白い実写調の顔＆額の第三の目＆湿った濡れ髪を描画する
 * （IMG_7748.png のような落ち窪んだ目元・青白い頬・虚ろな視線・半開きの口元を多層陰影で造形）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} hx
 * @param {number} hy
 * @param {number} tiltRad
 * @param {number} scale
 * @param {boolean} isGlassPose
 */
function drawPaleHoodFace(ctx, hx, hy, tiltRad, scale, isGlassPose) {
    ctx.save();
    try {
        ctx.translate(hx, hy);
        ctx.rotate(tiltRad);
        ctx.scale(scale, scale);

        // 1. 首の暗い陰影（顎の下からフード内へ沈む）
        const neckGrad = ctx.createLinearGradient(-16, 40, 16, 84);
        neckGrad.addColorStop(0, '#2a2c2b');
        neckGrad.addColorStop(0.45, '#141516');
        neckGrad.addColorStop(1, '#060708');
        ctx.fillStyle = neckGrad;
        ctx.beginPath();
        ctx.moveTo(-17, 42);
        ctx.lineTo(17, 42);
        ctx.lineTo(22, 82);
        ctx.lineTo(-22, 82);
        ctx.closePath();
        ctx.fill();

        // 2. 青白い顔輪郭（頬骨から顎にかけてやや痩せた生々しいシルエット）
        ctx.beginPath();
        ctx.moveTo(0, -49);
        ctx.bezierCurveTo(28, -49, 36, -24, 34, 4);
        ctx.bezierCurveTo(32, 24, 24, 42, 12, 52);
        ctx.bezierCurveTo(5, 57, -5, 57, -12, 52);
        ctx.bezierCurveTo(-24, 42, -32, 24, -34, 4);
        ctx.bezierCurveTo(-36, -24, -28, -49, 0, -49);
        ctx.closePath();

        // 死蝋色の青白い立体ベース（左斜め上から冷たい光・右頬と額は深い影）
        const skinGrad = ctx.createRadialGradient(-9, -6, 6, 2, 4, 58);
        skinGrad.addColorStop(0, '#a6aaa6');
        skinGrad.addColorStop(0.32, '#828683');
        skinGrad.addColorStop(0.62, '#545858');
        skinGrad.addColorStop(0.86, '#2b2e30');
        skinGrad.addColorStop(1, '#121416');
        ctx.fillStyle = skinGrad;
        ctx.fill();

        // 顔の立体パーツを内側クリップして精密描写
        ctx.save();
        try {
            ctx.clip();

            // 額上部へのフードの濃い落ち影（おでこ浮きを防ぎつつ第三の目の視認性を両立する穏健調整）
            const browCast = ctx.createLinearGradient(0, -52, 0, -24);
            browCast.addColorStop(0, 'rgba(4, 5, 6, 0.92)');
            browCast.addColorStop(0.55, 'rgba(8, 9, 11, 0.42)');
            browCast.addColorStop(1, 'rgba(8, 9, 11, 0)');
            ctx.fillStyle = browCast;
            ctx.fillRect(-40, -52, 80, 30);

            // 左右の頬骨の落ち窪み（やつれた陰影）
            const drawHollow = (cx0, cy0, rx, ry, alpha) => {
                const hg = ctx.createRadialGradient(cx0, cy0, 1, cx0, cy0, Math.max(rx, ry));
                hg.addColorStop(0, `rgba(14, 16, 18, ${alpha})`);
                hg.addColorStop(1, 'rgba(14, 16, 18, 0)');
                ctx.fillStyle = hg;
                ctx.beginPath();
                ctx.ellipse(cx0, cy0, rx, ry, 0, 0, Math.PI * 2);
                ctx.fill();
            };
            drawHollow(-23, 18, 12, 18, 0.56);
            drawHollow(24, 16, 13, 20, 0.68);
            drawHollow(0, 48, 18, 10, 0.45);

            // 頬骨と額中央の冷たい青白ハイライト
            const drawBoneLight = (lx0, ly0, rx, ry, alpha) => {
                const lg = ctx.createRadialGradient(lx0, ly0, 1, lx0, ly0, Math.max(rx, ry));
                lg.addColorStop(0, `rgba(194, 202, 198, ${alpha})`);
                lg.addColorStop(0.55, `rgba(154, 162, 158, ${alpha * 0.42})`);
                lg.addColorStop(1, 'rgba(154, 162, 158, 0)');
                ctx.fillStyle = lg;
                ctx.beginPath();
                ctx.ellipse(lx0, ly0, rx, ry, 0, 0, Math.PI * 2);
                ctx.fill();
            };
            drawBoneLight(-14, 6, 11, 8, 0.52);
            drawBoneLight(13, 7, 10, 7, 0.36);
            drawBoneLight(-3, -22, 13, 7, 0.32);

            // 深く落ち窪んだ左右の黒眼窩（上瞼の重み＋目の下の濃いクマ）
            const drawEyeSocket = (ex, ey, isLeftEye) => {
                const sg = ctx.createRadialGradient(ex, ey, 2, ex, ey + 1, 15);
                sg.addColorStop(0, 'rgba(6, 7, 9, 0.94)');
                sg.addColorStop(0.52, 'rgba(16, 18, 21, 0.78)');
                sg.addColorStop(0.82, 'rgba(28, 30, 33, 0.32)');
                sg.addColorStop(1, 'rgba(28, 30, 33, 0)');
                ctx.fillStyle = sg;
                ctx.beginPath();
                ctx.ellipse(ex, ey + 1, 14, 10.5, isLeftEye ? -0.10 : 0.10, 0, Math.PI * 2);
                ctx.fill();

                // 細く半開きに沈んだ白目（血色のない鈍い灰白）
                const eyeOpenH = isGlassPose ? 3.8 : 3.2;
                ctx.fillStyle = '#8b9292';
                ctx.beginPath();
                ctx.ellipse(ex, ey, 7.6, eyeOpenH, isLeftEye ? -0.06 : 0.06, 0, Math.PI * 2);
                ctx.fill();

                // 虚ろで焦点の合いきらない暗い瞳（やや上目遣い気味に配置）
                const pupilOffsetY = isGlassPose ? -0.9 : -0.4;
                ctx.fillStyle = '#090a0c';
                ctx.beginPath();
                ctx.arc(ex + (isLeftEye ? 0.5 : -0.5), ey + pupilOffsetY, 3.1, 0, Math.PI * 2);
                ctx.fill();

                // 眼球に宿る極小の冷たい蛍光灯キャッチライト（生々しい実写感の核）
                ctx.fillStyle = 'rgba(220, 232, 234, 0.65)';
                ctx.beginPath();
                ctx.arc(ex - 1.1, ey + pupilOffsetY - 1.0, 0.9, 0, Math.PI * 2);
                ctx.fill();

                // 重く垂れた上瞼ラインと眉骨の濃い影
                ctx.strokeStyle = 'rgba(6, 7, 9, 0.92)';
                ctx.lineWidth = 2.0;
                ctx.beginPath();
                ctx.moveTo(ex - 8.5, ey - 1.2);
                ctx.quadraticCurveTo(ex, ey - eyeOpenH - 2.2, ex + 8.5, ey - 0.8);
                ctx.stroke();

                // 薄い困り眉〜力のない眉影
                ctx.strokeStyle = 'rgba(20, 22, 24, 0.62)';
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(ex - 9.5, ey - 8.5 + (isLeftEye ? 1.5 : -1.0));
                ctx.quadraticCurveTo(ex, ey - 10.5, ex + 9.5, ey - 8.5 + (isLeftEye ? -1.0 : 1.5));
                ctx.stroke();
            };

            drawEyeSocket(-13.5, -7.5, true);
            drawEyeSocket(13.5, -7.0, false);

            // 額中央の第三の目（左右の目と同系トーンの切れ長アーモンド型・眉なし・薄い皮膚しわ影付き）
            const drawThirdEye = (ex, ey) => {
                const sg = ctx.createRadialGradient(ex, ey, 1.8, ex, ey + 0.5, 13);
                sg.addColorStop(0, 'rgba(6, 7, 9, 0.94)');
                sg.addColorStop(0.52, 'rgba(16, 18, 21, 0.78)');
                sg.addColorStop(0.82, 'rgba(28, 30, 33, 0.30)');
                sg.addColorStop(1, 'rgba(28, 30, 33, 0)');
                ctx.fillStyle = sg;
                ctx.beginPath();
                ctx.ellipse(ex, ey + 0.5, 12.2, 8.2, 0, 0, Math.PI * 2);
                ctx.fill();

                // 切れ長アーモンド型の白目（フード影の下で左右の目と実効輝度が完全一致する #9ba2a0）
                const eyeOpenH = isGlassPose ? 3.8 : 3.3;
                ctx.fillStyle = '#9ba2a0';
                ctx.beginPath();
                ctx.ellipse(ex, ey, 7.0, eyeOpenH, 0, 0, Math.PI * 2);
                ctx.fill();

                // こちらを正面から静かに見据える暗い瞳（左右よりわずかに小径 2.8）
                const pupilOffsetY = isGlassPose ? -0.4 : -0.2;
                ctx.fillStyle = '#090a0c';
                ctx.beginPath();
                ctx.arc(ex, ey + pupilOffsetY, 2.8, 0, Math.PI * 2);
                ctx.fill();

                // 極小の冷たい蛍光灯キャッチライト
                ctx.fillStyle = 'rgba(220, 232, 234, 0.68)';
                ctx.beginPath();
                ctx.arc(ex - 1.0, ey + pupilOffsetY - 0.9, 0.85, 0, Math.PI * 2);
                ctx.fill();

                // 重く垂れた上瞼ライン
                ctx.strokeStyle = 'rgba(6, 7, 9, 0.92)';
                ctx.lineWidth = 1.8;
                ctx.beginPath();
                ctx.moveTo(ex - 7.8, ey - 0.8);
                ctx.quadraticCurveTo(ex, ey - eyeOpenH - 2.0, ex + 7.8, ey - 0.8);
                ctx.stroke();

                // 皮膚に開いた瞼の薄いしわ影（眉は描かず生理的な不気味さを維持）
                ctx.strokeStyle = 'rgba(18, 20, 22, 0.44)';
                ctx.lineWidth = 1.3;
                ctx.beginPath();
                ctx.moveTo(ex - 6.8, ey - eyeOpenH - 3.6);
                ctx.quadraticCurveTo(ex, ey - eyeOpenH - 4.8, ex + 6.8, ey - eyeOpenH - 3.6);
                ctx.stroke();
            };

            drawThirdEye(0, -27.5);

            // 鼻筋の冷たいハイライト＋鼻先の立体影＋左右の鼻孔（派手な線を避け陰影だけで造形）
            const noseLight = ctx.createLinearGradient(-2, -9, 2, 13);
            noseLight.addColorStop(0, 'rgba(176, 184, 180, 0.42)');
            noseLight.addColorStop(0.75, 'rgba(186, 194, 190, 0.56)');
            noseLight.addColorStop(1, 'rgba(140, 146, 144, 0)');
            ctx.strokeStyle = noseLight;
            ctx.lineWidth = 3.2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-0.5, -8);
            ctx.lineTo(-0.2, 11.5);
            ctx.stroke();

            // 鼻下〜右側の暗い陰影
            drawHollow(4.5, 4, 4.5, 11, 0.46);
            drawHollow(0, 14.5, 8.5, 4.2, 0.62);

            // 小さな鼻孔（2点の暗影）
            ctx.fillStyle = 'rgba(8, 9, 11, 0.88)';
            ctx.beginPath();
            ctx.ellipse(-3.6, 13.8, 2.0, 1.2, -0.25, 0, Math.PI * 2);
            ctx.ellipse(3.6, 13.8, 2.0, 1.2, 0.25, 0, Math.PI * 2);
            ctx.fill();

            // ほうれい線のうっすらとした疲れ影
            ctx.strokeStyle = 'rgba(20, 22, 24, 0.34)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-9, 16);
            ctx.quadraticCurveTo(-14, 24, -13, 33);
            ctx.moveTo(9, 16);
            ctx.quadraticCurveTo(14, 24, 13, 33);
            ctx.stroke();

            // 血の気のない半開きの唇（わずかに力なく開いた暗い口元）
            ctx.fillStyle = 'rgba(38, 36, 38, 0.85)';
            ctx.beginPath();
            ctx.moveTo(-11.5, 29.5);
            ctx.quadraticCurveTo(-4, 25.5, 0, 27.2);
            ctx.quadraticCurveTo(4, 25.5, 11.5, 29.5);
            ctx.quadraticCurveTo(0, 36.8, -11.5, 29.5);
            ctx.closePath();
            ctx.fill();

            // 唇の間の暗い隙間（息が漏れるような半開き）
            const mouthGapH = isGlassPose ? 2.6 : 1.9;
            ctx.fillStyle = '#090708';
            ctx.beginPath();
            ctx.ellipse(0, 30.2, 7.2, mouthGapH, 0, 0, Math.PI * 2);
            ctx.fill();

            // 下唇エッジのわずかな青白ハイライト
            ctx.strokeStyle = 'rgba(156, 162, 160, 0.34)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(-6, 33.8);
            ctx.quadraticCurveTo(0, 35.2, 6, 33.8);
            ctx.stroke();

            // 顔右側面への深いシェード
            const sideShade = ctx.createLinearGradient(8, 0, 38, 0);
            sideShade.addColorStop(0, 'rgba(6, 7, 9, 0)');
            sideShade.addColorStop(1, 'rgba(6, 7, 9, 0.72)');
            ctx.fillStyle = sideShade;
            ctx.fillRect(6, -52, 34, 114);
        } finally {
            ctx.restore();
        }

        // 3. 額〜頬へ不規則に張り付く細く湿った黒髪の束（中央2本のみ第三の目を避けて 3〜4px 外側へ配置）
        const hairStrands = [
            [-28, -46, -34, -10, -28, 36, 2.2, 0.88],
            [-22, -48, -26, -16, -24, 24, 1.5, 0.82],
            [-14, -49, -18, -24, -16, -2, 1.1, 0.72],
            [-9,  -49, -13, -28, -15, -11, 0.9, 0.65],
            [9,   -49,  13, -26,  15, -8, 1.0, 0.68],
            [14,  -49,  20, -18,  22, 16, 1.4, 0.80],
            [22,  -48,  30, -8,   29, 34, 2.0, 0.88],
            [27,  -44,  34, -2,   32, 46, 2.4, 0.92],
            [-31, -38, -36,  4,  -30, 52, 2.3, 0.86]
        ];
        ctx.lineCap = 'round';
        for (let i = 0; i < hairStrands.length; i++) {
            const h = hairStrands[i];
            ctx.strokeStyle = `rgba(11, 12, 14, ${h[7]})`;
            ctx.lineWidth = h[6];
            ctx.beginPath();
            ctx.moveTo(h[0], h[1]);
            ctx.quadraticCurveTo(h[2], h[3], h[4], h[5]);
            ctx.stroke();
        }
    } finally {
        ctx.restore();
    }
}

/**
 * フードの前面の厚いボロ布縁取り・垂れ端・頭頂リムライトを描画する（顔を縁取る額縁効果）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} hx
 * @param {number} hy
 * @param {number} tiltRad
 * @param {number} scale
 */
function drawHoodFrontRim(ctx, hx, hy, tiltRad, scale) {
    ctx.save();
    try {
        ctx.translate(hx, hy);
        ctx.rotate(tiltRad);
        ctx.scale(scale, scale);

        // 厚手のボロ布フード前面アーチ（左右の頬脇から顎下へ垂れる）
        ctx.beginPath();
        ctx.moveTo(0, -76);
        ctx.bezierCurveTo(54, -74, 72, -26, 66, 36);
        ctx.bezierCurveTo(64, 62, 54, 80, 38, 92);
        ctx.lineTo(20, 88);
        ctx.bezierCurveTo(36, 70, 44, 48, 44, 20);
        ctx.bezierCurveTo(46, -24, 34, -52, 0, -54);
        ctx.bezierCurveTo(-34, -52, -46, -24, -44, 20);
        ctx.bezierCurveTo(-44, 48, -36, 70, -20, 88);
        ctx.lineTo(-38, 92);
        ctx.bezierCurveTo(-54, 80, -64, 62, -66, 36);
        ctx.bezierCurveTo(-72, -26, -54, -74, 0, -76);
        ctx.closePath();

        const rimBodyGrad = ctx.createLinearGradient(-68, -74, 66, 60);
        rimBodyGrad.addColorStop(0, '#5f5d56');
        rimBodyGrad.addColorStop(0.28, '#41403b');
        rimBodyGrad.addColorStop(0.62, '#242422');
        rimBodyGrad.addColorStop(1, '#101112');
        ctx.fillStyle = rimBodyGrad;
        ctx.fill();

        // フードの折り返しシワ線（立体的な布の厚み）
        ctx.strokeStyle = 'rgba(7, 8, 9, 0.72)';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-4, -66);
        ctx.bezierCurveTo(-44, -60, -58, -18, -54, 42);
        ctx.moveTo(8, -64);
        ctx.bezierCurveTo(48, -54, 58, -12, 54, 44);
        ctx.stroke();

        // 頭頂〜左側フード縁の冷たい蛍光灯リムライト
        ctx.strokeStyle = 'rgba(194, 204, 202, 0.48)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(14, -74);
        ctx.bezierCurveTo(-46, -74, -68, -28, -64, 30);
        ctx.stroke();

        // フード内側エッジの細かな擦り切れ光
        ctx.strokeStyle = 'rgba(156, 164, 160, 0.28)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-2, -54);
        ctx.bezierCurveTo(-34, -52, -45, -24, -43, 24);
        ctx.stroke();

        // 顎下へ垂れるボロ布の結び目・重なり布
        ctx.fillStyle = '#252523';
        ctx.beginPath();
        ctx.moveTo(-42, 74);
        ctx.quadraticCurveTo(0, 62, 42, 74);
        ctx.lineTo(52, 102);
        ctx.quadraticCurveTo(0, 114, -52, 102);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(6, 7, 8, 0.82)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-42, 74);
        ctx.quadraticCurveTo(0, 62, 42, 74);
        ctx.stroke();
    } finally {
        ctx.restore();
    }
}

/**
 * 布の粗い織り目・ほつれ汚れ・ピクセル単位の監視カメラ風フィルムグレインを焼き込む
 * （起動初回のみ1回実行・透明領域はスキップして輪郭を清潔に保持）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {number} seed
 */
function bakeClothAndCctvGrain(ctx, w, h, seed) {
    const rng = createSeededRng(seed);

    // 1. シルエット内側だけに粗い布の織り目と汚れ斑を重ねる（source-atop）
    ctx.save();
    try {
        ctx.globalCompositeOperation = 'source-atop';

        // 古びた布のシミ・湿気汚れ斑
        for (let i = 0; i < 48; i++) {
            const bx = 76 + rng() * 232;
            const by = 60 + rng() * 490;
            const rx = 6 + rng() * 24;
            const ry = 8 + rng() * 30;
            const isLight = rng() > 0.62;
            ctx.fillStyle = isLight
                ? `rgba(176, 178, 170, ${0.02 + rng() * 0.035})`
                : `rgba(4, 5, 6, ${0.06 + rng() * 0.13})`;
            ctx.beginPath();
            ctx.ellipse(bx, by, rx, ry, (rng() - 0.5) * 1.1, 0, Math.PI * 2);
            ctx.fill();
        }

        // 粗い麻・ボロ布の織り目ハッチング（縦糸・横糸）
        ctx.strokeStyle = 'rgba(172, 176, 170, 0.05)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i < 55; i++) {
            const sx = 82 + rng() * 220;
            const sy = 170 + rng() * 375;
            const slen = 18 + rng() * 68;
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + (rng() - 0.5) * 4, sy + slen);
        }
        for (let i = 0; i < 40; i++) {
            const sx = 84 + rng() * 190;
            const sy = 180 + rng() * 360;
            const slen = 14 + rng() * 46;
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + slen, sy + (rng() - 0.5) * 3);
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

            const lum = (data[i] + data[i + 1] + data[i + 2]) * 0.3333;
            // 監視カメラの暗部特有のざらつきを強調しつつ、顔の階調は壊さない
            const grainAmp = lum > 140 ? 11 : 17;
            const noise = ((rng() - 0.5) * 2 * grainAmp) | 0;

            // わずかに退色した冷灰・暗視カメラ色調へ寄せて実写ホラー感を統一
            const r = data[i] + noise;
            const g = data[i + 1] + noise;
            const b = data[i + 2] + noise - 1;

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
 * @param {boolean} isGlassPose true: 窓へ首を傾げて覗き込むポーズ / false: 接近ポーズ
 * @returns {HTMLCanvasElement|null}
 */
function buildRealHoodCanvas(isGlassPose) {
    if (typeof document === 'undefined') return null;

    const canvas = document.createElement('canvas');
    canvas.width = REAL2_ART_WIDTH;
    canvas.height = REAL2_ART_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const cx = REAL2_ART_WIDTH * 0.5;
    const headX = isGlassPose
        ? (REAL2_ART_WIDTH * REAL2_ART_ANCHOR.glassHeadXRatio)
        : (REAL2_ART_WIDTH * REAL2_ART_ANCHOR.approachHeadXRatio);
    const headY = isGlassPose
        ? (REAL2_ART_HEIGHT * REAL2_ART_ANCHOR.glassHeadYRatio)
        : (REAL2_ART_HEIGHT * REAL2_ART_ANCHOR.approachHeadYRatio);
    const tiltRad = isGlassPose
        ? REAL2_ART_ANCHOR.glassTiltRad
        : REAL2_ART_ANCHOR.approachTiltRad;
    const headScale = isGlassPose ? 1.15 : 1.0;

    ctx.save();
    try {
        ctx.clearRect(0, 0, REAL2_ART_WIDTH, REAL2_ART_HEIGHT);

        // 奥から手前へ立体レイヤー順に描画
        drawUnderShadowFeet(ctx, cx);
        drawRaggedCloak(ctx, cx, isGlassPose);
        drawHoodBackCavity(ctx, headX, headY, tiltRad, headScale);
        drawPaleHoodFace(ctx, headX, headY, tiltRad, headScale, isGlassPose);
        drawHoodFrontRim(ctx, headX, headY, tiltRad, headScale);

        // 布の織り目・汚れ・監視カメラ風フィルムグレインを1回限り焼き込み
        bakeClothAndCctvGrain(
            ctx,
            REAL2_ART_WIDTH,
            REAL2_ART_HEIGHT,
            isGlassPose ? 93157 : 61723
        );
    } finally {
        ctx.restore();
    }

    return canvas;
}

/**
 * 高精細焼き込み済みの2体目リアル怪物(realHood)テクスチャ一式を取得する
 * （初回のみ生成・以降はキャッシュ即返却）
 * @returns {{
 *   approach: HTMLCanvasElement|null,
 *   glass: HTMLCanvasElement|null,
 *   width: number,
 *   height: number,
 *   ready: boolean
 * }}
 */
export function getRealHoodArt() {
    if (cachedHoodArtBundle) {
        return cachedHoodArtBundle;
    }

    try {
        const approach = buildRealHoodCanvas(false);
        const glass = buildRealHoodCanvas(true);
        cachedHoodArtBundle = {
            approach,
            glass,
            width: REAL2_ART_WIDTH,
            height: REAL2_ART_HEIGHT,
            ready: Boolean(approach && glass)
        };
    } catch (err) {
        console.warn('[MonsterReal2Art] Failed to bake offscreen texture:', err);
        cachedHoodArtBundle = {
            approach: null,
            glass: null,
            width: REAL2_ART_WIDTH,
            height: REAL2_ART_HEIGHT,
            ready: false
        };
    }

    return cachedHoodArtBundle;
}