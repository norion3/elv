/**
 * monster_real5_art.js
 * @version v22.0 (Wall-Breaker Monster, Unbiased Random & Audio Polish - Phase 4)
 * @changes
 *   - [v22.0] 5体目のリアル怪物(realBreaker: 壁を破る異質な化け物)専用の高精細オフスクリーン焼き込みアートモジュールを新規作成
 *   - [v22.0] import.meta.url クエリ自動伝播(_Q + Top-Level await import)対応により、main.js の APP_VER からキャッシュ統一を自動継承
 *   - [v22.0] 起動初回のみ 384x576px のオフスクリーンCanvasへ2ポーズ(chase: 異常に広い肩幅・肥大した筋骨と巨大な前腕＆拳・裂けた作業着の残骸・錆びた鉄筋片・コンクリート粉塵を纏って突進する追撃ポーズ / glass: 強化ガラスへ巨大な両拳を叩きつけ血走った極小瞳と食いしばり裂け口を窓いっぱいへ押し付ける激突ポーズ)を高精細焼き込みキャッシュ（合計VRAM 約1.76MB・描画時GCゼロ）
 *   - [v22.0] 足底 y=558 厳密接地・監視カメラ風低照度フィルムグレイン＆コンクリート粉塵焼き込み・ctx.shadowBlur完全不使用・try-finally保護を実装
 *
 * 責務：5体目のリアル怪物(realBreaker)のデフォルト高精細テクスチャ（追撃ポーズ／ガラス激突ポーズ）の1回限り生成・キャッシュ提供
 */

const _Q = new URL(import.meta.url).search;
const { clamp } = await import(`./constants.js${_Q}`);

/** 焼き込みテクスチャの固定解像度（384 x 576 px ≒ 0.88 MB / 枚） */
export const REAL5_ART_WIDTH = 384;
export const REAL5_ART_HEIGHT = 576;

/** monster_real5.js が足元接地・ジャンプスケア顔ズーム中心を精密計算するための基準アンカー比率 */
export const REAL5_ART_ANCHOR = Object.freeze({
    footYRatio: 558 / 576,
    chaseHeadXRatio: 192 / 384,
    chaseHeadYRatio: 150 / 576,
    glassHeadXRatio: 192 / 384,
    glassHeadYRatio: 158 / 576
});

/** 1回限り生成して使い回すキャッシュ（毎フレームのCanvas生成・GCを完全防止） */
let cachedBreakerArtBundle = null;

/**
 * 決定論的疑似乱数生成器（xorshift32：毎起動で安定した高品質グレイン＆粉塵を生成）
 * @param {number} seed
 * @returns {() => number} 0..1
 */
function createSeededRng(seed) {
    let s = (seed | 0) || 7391;
    return () => {
        s ^= s << 13;
        s ^= s >>> 17;
        s ^= s << 5;
        return ((s >>> 0) / 4294967296);
    };
}

/**
 * 肩や背後に突き刺さり絡みつく曲がった錆鉄筋片（背後レイヤー）を描画する
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {boolean} isGlassPose
 */
function drawRustedRebars(ctx, cx, isGlassPose) {
    ctx.save();
    try {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const rebars = isGlassPose
            ? [
                { x0: cx - 76, y0: 190, cx1: cx - 104, cy1: 154, x1: cx - 118, y1: 118, w: 6.5 },
                { x0: cx + 74, y0: 186, cx1: cx + 106, cy1: 150, x1: cx + 122, y1: 124, w: 6.0 },
                { x0: cx - 44, y0: 158, cx1: cx - 58,  cy1: 124, x1: cx - 72,  y1: 102, w: 4.5 }
            ]
            : [
                { x0: cx - 72, y0: 184, cx1: cx - 102, cy1: 146, x1: cx - 116, y1: 110, w: 6.5 },
                { x0: cx + 68, y0: 180, cx1: cx + 98,  cy1: 144, x1: cx + 114, y1: 120, w: 5.8 },
                { x0: cx + 38, y0: 156, cx1: cx + 52,  cy1: 122, x1: cx + 62,  y1: 96,  w: 4.5 }
            ];

        for (let i = 0; i < rebars.length; i++) {
            const rb = rebars[i];
            // 錆びた鉄筋の暗い芯
            ctx.strokeStyle = '#241816';
            ctx.lineWidth = rb.w + 2.2;
            ctx.beginPath();
            ctx.moveTo(rb.x0, rb.y0);
            ctx.quadraticCurveTo(rb.cx1, rb.cy1, rb.x1, rb.y1);
            ctx.stroke();

            // 赤錆色の金属質感
            ctx.strokeStyle = '#5a3226';
            ctx.lineWidth = rb.w;
            ctx.beginPath();
            ctx.moveTo(rb.x0, rb.y0);
            ctx.quadraticCurveTo(rb.cx1, rb.cy1, rb.x1, rb.y1);
            ctx.stroke();

            // 冷たい蛍光灯エッジハイライト
            ctx.strokeStyle = 'rgba(176, 172, 166, 0.34)';
            ctx.lineWidth = Math.max(1.2, rb.w * 0.28);
            ctx.beginPath();
            ctx.moveTo(rb.x0 - 1.2, rb.y0 - 1.0);
            ctx.quadraticCurveTo(rb.cx1 - 1.2, rb.cy1 - 1.0, rb.x1 - 1.0, rb.y1 - 0.8);
            ctx.stroke();

            // 鉄筋の根元にこびり付いた灰色のコンクリート小塊
            ctx.fillStyle = '#5c6062';
            ctx.beginPath();
            ctx.ellipse(rb.x0, rb.y0, rb.w * 1.4, rb.w * 1.1, 0.4, 0, Math.PI * 2);
            ctx.fill();
        }
    } finally {
        ctx.restore();
    }
}

/**
 * 巨体を支える太い脚・裂けた作業ズボン・重い作業ブーツを描画する（足底 y = 558 厳密接地）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {boolean} isGlassPose
 */
function drawHeavyLegsAndBoots(ctx, cx, isGlassPose) {
    ctx.save();
    try {
        const leftFootX = isGlassPose ? cx - 44 : cx - 46;
        const rightFootX = isGlassPose ? cx + 44 : cx + 42;
        const leftFootY = 558;
        const rightFootY = isGlassPose ? 558 : 548;

        const drawSingleLeg = (hipX, ankleX, footBottomY, isLeft) => {
            // 太く重い作業ズボンの脚
            ctx.beginPath();
            ctx.moveTo(hipX - 28, 354);
            ctx.lineTo(hipX + 28, 354);
            ctx.bezierCurveTo(
                hipX + 30, 418,
                ankleX + 24, 474,
                ankleX + 18, footBottomY - 26
            );
            ctx.lineTo(ankleX - 18, footBottomY - 26);
            ctx.bezierCurveTo(
                ankleX - 24, 474,
                hipX - 30, 418,
                hipX - 28, 354
            );
            ctx.closePath();

            const pantsGrad = ctx.createLinearGradient(hipX - 30, 356, hipX + 30, footBottomY - 26);
            if (isLeft) {
                pantsGrad.addColorStop(0, '#363a3e');
                pantsGrad.addColorStop(0.45, '#22252a');
                pantsGrad.addColorStop(1, '#101216');
            } else {
                pantsGrad.addColorStop(0, '#2a2d32');
                pantsGrad.addColorStop(0.45, '#191c20');
                pantsGrad.addColorStop(1, '#0b0c10');
            }
            ctx.fillStyle = pantsGrad;
            ctx.fill();

            // 膝部分の裂け目から覗く灰青白い筋張った皮膚＋擦り傷
            const kneeX = (hipX + ankleX) * 0.5;
            const kneeY = 442;
            ctx.fillStyle = '#52575a';
            ctx.beginPath();
            ctx.ellipse(kneeX + (isLeft ? -3 : 3), kneeY, 13, 8, isLeft ? -0.18 : 0.18, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(18, 16, 18, 0.82)';
            ctx.lineWidth = 2.0;
            ctx.stroke();

            // ズボンの深い折りシワ＆粉塵汚れ
            ctx.strokeStyle = 'rgba(8, 9, 12, 0.72)';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(kneeX - 16, kneeY - 12);
            ctx.quadraticCurveTo(kneeX, kneeY - 4, kneeX + 16, kneeY - 10);
            ctx.moveTo(kneeX - 14, kneeY + 14);
            ctx.quadraticCurveTo(kneeX, kneeY + 20, kneeX + 14, kneeY + 12);
            ctx.stroke();

            // 重厚な安全靴・泥と粉塵のついた作業ブーツ（足底厳密接地）
            const sideSign = isLeft ? -1 : 1;
            ctx.beginPath();
            ctx.moveTo(ankleX - 18, footBottomY - 32);
            ctx.lineTo(ankleX + 18, footBottomY - 32);
            ctx.bezierCurveTo(
                ankleX + 26 + sideSign * 6, footBottomY - 16,
                ankleX + 28 + sideSign * 10, footBottomY - 2,
                ankleX + 20 + sideSign * 8, footBottomY
            );
            ctx.lineTo(ankleX - 20 + sideSign * 4, footBottomY);
            ctx.bezierCurveTo(
                ankleX - 26, footBottomY - 2,
                ankleX - 24, footBottomY - 18,
                ankleX - 18, footBottomY - 32
            );
            ctx.closePath();

            const bootGrad = ctx.createLinearGradient(ankleX - 24, footBottomY - 32, ankleX + 24, footBottomY);
            bootGrad.addColorStop(0, '#2e2b29');
            bootGrad.addColorStop(0.5, '#191717');
            bootGrad.addColorStop(1, '#09090b');
            ctx.fillStyle = bootGrad;
            ctx.fill();

            // ブーツつま先のコンクリート粉塵付着ハイライト
            ctx.fillStyle = 'rgba(154, 158, 158, 0.24)';
            ctx.beginPath();
            ctx.ellipse(ankleX + sideSign * 4, footBottomY - 11, 12, 4.5, sideSign * 0.12, 0, Math.PI * 2);
            ctx.fill();
        };

        drawSingleLeg(cx - 32, leftFootX, leftFootY, true);
        drawSingleLeg(cx + 32, rightFootX, rightFootY, false);
    } finally {
        ctx.restore();
    }
}

/**
 * 異常に広い肩幅・盛り上がった僧帽筋・引き裂かれた作業着の残骸・露出した筋骨胴体を描画する
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {boolean} isGlassPose
 */
function drawMassiveTorsoAndRaggedSuit(ctx, cx, isGlassPose) {
    ctx.save();
    try {
        const shoulderY = isGlassPose ? 176 : 168;
        const waistY = 360;

        // 1. 異常に発達した僧帽筋〜広肩の巨体ベースシルエット
        ctx.beginPath();
        ctx.moveTo(cx - 28, shoulderY - 22);
        ctx.bezierCurveTo(cx - 64, shoulderY - 16, cx - 102, shoulderY + 4, cx - 110, shoulderY + 34);
        ctx.bezierCurveTo(cx - 108, shoulderY + 78, cx - 86, 286, cx - 64, waistY);
        ctx.lineTo(cx + 64, waistY);
        ctx.bezierCurveTo(cx + 86, 286, cx + 108, shoulderY + 78, cx + 110, shoulderY + 34);
        ctx.bezierCurveTo(cx + 102, shoulderY + 4, cx + 64, shoulderY - 16, cx + 28, shoulderY - 22);
        ctx.closePath();

        // 血の気を失い粉塵に塗れた灰青白の筋骨皮膚ベース
        const skinGrad = ctx.createLinearGradient(cx - 110, shoulderY - 18, cx + 110, waistY);
        skinGrad.addColorStop(0, '#808788');
        skinGrad.addColorStop(0.28, '#62686a');
        skinGrad.addColorStop(0.62, '#3c4145');
        skinGrad.addColorStop(1, '#1a1d21');
        ctx.fillStyle = skinGrad;
        ctx.fill();

        // 胴体内部クリップ：大胸筋・肋骨・筋線維・裂けた作業着の残骸・工具ベルトを描画
        ctx.save();
        try {
            ctx.clip();

            // 肥大した左右大胸筋の立体陰影
            const drawPec = (px, isLeft) => {
                const pg = ctx.createRadialGradient(px - (isLeft ? 8 : 2), shoulderY + 52, 6, px, shoulderY + 62, 54);
                pg.addColorStop(0, isLeft ? 'rgba(176, 184, 182, 0.34)' : 'rgba(136, 144, 144, 0.22)');
                pg.addColorStop(0.6, 'rgba(34, 38, 42, 0.24)');
                pg.addColorStop(1, 'rgba(8, 10, 12, 0.72)');
                ctx.fillStyle = pg;
                ctx.beginPath();
                ctx.ellipse(px, shoulderY + 60, 44, 34, isLeft ? 0.14 : -0.14, 0, Math.PI * 2);
                ctx.fill();
            };
            drawPec(cx - 38, true);
            drawPec(cx + 38, false);

            // 胸中央〜腹部の深く落ち窪んだ肋骨＆筋の陰影
            ctx.strokeStyle = 'rgba(10, 12, 16, 0.66)';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(cx, shoulderY + 26);
            ctx.lineTo(cx, waistY - 16);
            for (let r = 0; r < 3; r++) {
                const ry = shoulderY + 104 + r * 24;
                ctx.moveTo(cx - 56, ry - 4);
                ctx.quadraticCurveTo(cx - 26, ry + 8, cx - 6, ry + 2);
                ctx.moveTo(cx + 56, ry - 4);
                ctx.quadraticCurveTo(cx + 26, ry + 8, cx + 6, ry + 2);
            }
            ctx.stroke();

            // 壁突破時の暗赤の擦過痕（控えめな生々しい傷跡）
            ctx.strokeStyle = 'rgba(58, 16, 18, 0.52)';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(cx - 64, shoulderY + 28);
            ctx.lineTo(cx - 24, shoulderY + 58);
            ctx.moveTo(cx + 22, shoulderY + 86);
            ctx.lineTo(cx + 56, shoulderY + 114);
            ctx.stroke();

            // 引き裂かれた濃灰色作業着の残骸（左肩〜胸・右脇〜腰へ斜めに裂け残る）
            ctx.fillStyle = '#24292e';
            ctx.beginPath();
            // 左肩〜左胸にかけて破れ残った布
            ctx.moveTo(cx - 114, shoulderY + 8);
            ctx.lineTo(cx - 34, shoulderY - 16);
            ctx.lineTo(cx - 18, shoulderY + 46);
            ctx.lineTo(cx - 42, shoulderY + 78);
            ctx.lineTo(cx - 26, shoulderY + 124);
            ctx.lineTo(cx - 46, waistY + 6);
            ctx.lineTo(cx - 114, waistY + 6);
            ctx.closePath();
            // 右肩〜右脇にかけて破れ残った布
            ctx.moveTo(cx + 114, shoulderY + 10);
            ctx.lineTo(cx + 42, shoulderY - 14);
            ctx.lineTo(cx + 56, shoulderY + 54);
            ctx.lineTo(cx + 30, shoulderY + 94);
            ctx.lineTo(cx + 46, shoulderY + 138);
            ctx.lineTo(cx + 28, waistY + 6);
            ctx.lineTo(cx + 114, waistY + 6);
            ctx.closePath();
            ctx.fill();

            // 破れ布のエッジの暗い落ち影＆ほつれハイライト
            ctx.strokeStyle = 'rgba(6, 7, 9, 0.88)';
            ctx.lineWidth = 3.6;
            ctx.beginPath();
            ctx.moveTo(cx - 34, shoulderY - 16);
            ctx.lineTo(cx - 18, shoulderY + 46);
            ctx.lineTo(cx - 42, shoulderY + 78);
            ctx.lineTo(cx - 26, shoulderY + 124);
            ctx.lineTo(cx - 46, waistY + 6);
            ctx.moveTo(cx + 42, shoulderY - 14);
            ctx.lineTo(cx + 56, shoulderY + 54);
            ctx.lineTo(cx + 30, shoulderY + 94);
            ctx.lineTo(cx + 46, shoulderY + 138);
            ctx.lineTo(cx + 28, waistY + 6);
            ctx.stroke();

            // 腰の破れた工具ベルト＆重い金属バックル
            ctx.fillStyle = '#181718';
            ctx.fillRect(cx - 70, waistY - 18, 140, 18);
            ctx.strokeStyle = '#52565c';
            ctx.lineWidth = 2.4;
            ctx.strokeRect(cx - 12, waistY - 17, 24, 15);

            // 左肩・上縁の冷たい蛍光灯リムライト
            ctx.strokeStyle = 'rgba(202, 212, 210, 0.42)';
            ctx.lineWidth = 3.0;
            ctx.beginPath();
            ctx.moveTo(cx - 28, shoulderY - 21);
            ctx.bezierCurveTo(cx - 64, shoulderY - 15, cx - 101, shoulderY + 5, cx - 108, shoulderY + 34);
            ctx.stroke();

            // 右側の深い環境シェード
            const rShade = ctx.createLinearGradient(cx + 24, shoulderY, cx + 112, shoulderY);
            rShade.addColorStop(0, 'rgba(6, 7, 9, 0)');
            rShade.addColorStop(1, 'rgba(6, 7, 9, 0.68)');
            ctx.fillStyle = rShade;
            ctx.fillRect(cx + 24, shoulderY - 24, 92, waistY - shoulderY + 32);
        } finally {
            ctx.restore();
        }
    } finally {
        ctx.restore();
    }
}

/**
 * 歪に肥大した巨大な前腕と握り拳を描画する
 * - chase：左腕を高く振り構え、右腕を低く振って前のめりに突進するポーズ
 * - glass：左右の巨大な拳を画面手前（ガラス面）へ押し付けて叩きつける左右対称ベースポーズ
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {boolean} isGlassPose
 */
function drawMassiveArmsAndFists(ctx, cx, isGlassPose) {
    /**
     * 巨大な握り拳（指関節・暗赤の擦過痕・コンクリート粉塵付き）を描画する内部ヘルパー
     * @param {number} fx
     * @param {number} fy
     * @param {number} radius
     * @param {number} rotRad
     * @param {boolean} isLightSide
     */
    const drawHeavyFist = (fx, fy, radius, rotRad, isLightSide) => {
        ctx.save();
        try {
            ctx.translate(fx, fy);
            ctx.rotate(rotRad);

            // 拳本体（ゴツゴツした角張りのある塊）
            const fistGrad = ctx.createRadialGradient(-radius * 0.25, -radius * 0.22, radius * 0.14, 0, 0, radius * 1.18);
            if (isLightSide) {
                fistGrad.addColorStop(0, '#9ea5a4');
                fistGrad.addColorStop(0.45, '#686f70');
                fistGrad.addColorStop(0.82, '#34393d');
                fistGrad.addColorStop(1, '#14171b');
            } else {
                fistGrad.addColorStop(0, '#848b8a');
                fistGrad.addColorStop(0.45, '#52585a');
                fistGrad.addColorStop(0.82, '#282c30');
                fistGrad.addColorStop(1, '#101216');
            }
            ctx.fillStyle = fistGrad;
            ctx.beginPath();
            ctx.ellipse(0, 0, radius * 1.06, radius * 0.94, 0, 0, Math.PI * 2);
            ctx.fill();

            // 4本の太い指関節の区切り線
            ctx.strokeStyle = 'rgba(10, 11, 14, 0.85)';
            ctx.lineWidth = Math.max(1.8, radius * 0.085);
            ctx.lineCap = 'round';
            ctx.beginPath();
            for (let k = -1.5; k <= 1.5; k += 1) {
                const kx = k * radius * 0.38;
                ctx.moveTo(kx, -radius * 0.45);
                ctx.lineTo(kx * 0.92, radius * 0.58);
            }
            // 親指の握り込みライン
            ctx.moveTo(-radius * 0.72, radius * 0.18);
            ctx.quadraticCurveTo(0, radius * 0.48, radius * 0.62, radius * 0.14);
            ctx.stroke();

            // 拳の関節（ナックル）の擦過血滲み＆白いコンクリート粉塵ハイライト
            ctx.fillStyle = 'rgba(72, 18, 20, 0.50)';
            ctx.beginPath();
            ctx.ellipse(0, -radius * 0.28, radius * 0.68, radius * 0.24, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = 'rgba(192, 198, 196, 0.30)';
            ctx.beginPath();
            ctx.ellipse(-radius * 0.18, -radius * 0.38, radius * 0.48, radius * 0.18, -0.1, 0, Math.PI * 2);
            ctx.fill();
        } finally {
            ctx.restore();
        }
    };

    ctx.save();
    try {
        if (!isGlassPose) {
            // === CHASE ポーズ：左腕を前上方へ振り上げ、右腕を低く大きく構えた巨体突進 ===

            // 左腕（画面左側・肩から外へ張り出して前腕が異様に肥大）
            ctx.beginPath();
            ctx.moveTo(cx - 94, 184);
            ctx.bezierCurveTo(cx - 134, 214, cx - 150, 272, cx - 144, 332);
            ctx.lineTo(cx - 102, 336);
            ctx.bezierCurveTo(cx - 104, 286, cx - 94, 242, cx - 78, 216);
            ctx.closePath();

            const leftArmGrad = ctx.createLinearGradient(cx - 152, 188, cx - 80, 334);
            leftArmGrad.addColorStop(0, '#848b8a');
            leftArmGrad.addColorStop(0.45, '#596062');
            leftArmGrad.addColorStop(1, '#23272b');
            ctx.fillStyle = leftArmGrad;
            ctx.fill();

            // 左上腕に巻き付いた破れ袖
            ctx.fillStyle = '#23282e';
            ctx.beginPath();
            ctx.moveTo(cx - 94, 184);
            ctx.lineTo(cx - 130, 214);
            ctx.lineTo(cx - 118, 254);
            ctx.lineTo(cx - 92, 234);
            ctx.closePath();
            ctx.fill();

            // 左前腕の浮き出た筋・腱
            ctx.strokeStyle = 'rgba(10, 12, 15, 0.62)';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(cx - 122, 248);
            ctx.quadraticCurveTo(cx - 134, 290, cx - 124, 330);
            ctx.stroke();

            // 左の巨大な拳（下方へ振り下ろす構え）
            drawHeavyFist(cx - 124, 354, 30, 0.16, true);

            // 右腕（画面右側・肩から大きく後ろへ引いて振りかぶる重い腕）
            ctx.beginPath();
            ctx.moveTo(cx + 94, 186);
            ctx.bezierCurveTo(cx + 138, 212, cx + 158, 276, cx + 150, 352);
            ctx.lineTo(cx + 108, 354);
            ctx.bezierCurveTo(cx + 112, 294, cx + 100, 244, cx + 80, 218);
            ctx.closePath();

            const rightArmGrad = ctx.createLinearGradient(cx + 80, 188, cx + 156, 354);
            rightArmGrad.addColorStop(0, '#5a6062');
            rightArmGrad.addColorStop(0.48, '#363b3f');
            rightArmGrad.addColorStop(1, '#15181c');
            ctx.fillStyle = rightArmGrad;
            ctx.fill();

            // 右上腕に破れ残る袖
            ctx.fillStyle = '#1b1f24';
            ctx.beginPath();
            ctx.moveTo(cx + 94, 186);
            ctx.lineTo(cx + 132, 218);
            ctx.lineTo(cx + 120, 260);
            ctx.lineTo(cx + 92, 238);
            ctx.closePath();
            ctx.fill();

            // 右の巨大な拳（地面近くまで垂れる異様な長さ＆質量）
            drawHeavyFist(cx + 130, 376, 32, -0.18, false);
        } else {
            // === GLASS ポーズ：強化ガラス窓へ両拳を叩きつけて押し当てる左右対称ベース ===
            const drawGlassArm = (sideSign) => {
                const isLeft = sideSign < 0;

                // 肩から前手前へ突き出した太い上腕＆前腕
                ctx.beginPath();
                ctx.moveTo(cx + sideSign * 92, 188);
                ctx.bezierCurveTo(
                    cx + sideSign * 144, 212,
                    cx + sideSign * 156, 286,
                    cx + sideSign * 136, 336
                );
                ctx.lineTo(cx + sideSign * 94, 314);
                ctx.bezierCurveTo(
                    cx + sideSign * 108, 276,
                    cx + sideSign * 102, 238,
                    cx + sideSign * 80, 218
                );
                ctx.closePath();

                const armGrad = ctx.createLinearGradient(
                    cx + sideSign * 80, 190,
                    cx + sideSign * 152, 332
                );
                if (isLeft) {
                    armGrad.addColorStop(0, '#788080');
                    armGrad.addColorStop(0.5, '#4b5254');
                    armGrad.addColorStop(1, '#1f2327');
                } else {
                    armGrad.addColorStop(0, '#5a6062');
                    armGrad.addColorStop(0.5, '#34393d');
                    armGrad.addColorStop(1, '#14171b');
                }
                ctx.fillStyle = armGrad;
                ctx.fill();

                // ガラス面手前へ大きく押し出された巨大な拳（顔の左右へ叩きつける）
                drawHeavyFist(
                    cx + sideSign * 104,
                    256,
                    36,
                    sideSign * -0.22,
                    isLeft
                );
            };

            drawGlassArm(-1);
            drawGlassArm(1);
        }
    } finally {
        ctx.restore();
    }
}

/**
 * 巨体の広肩の間に少し埋まるように前傾した頭部を描画する
 * - 落ち窪んだ漆黒眼窩の奥に血走った極小の瞳・食いしばり裂け口と不揃いな歯・粉塵と擦り傷
 * @param {CanvasRenderingContext2D} ctx
 * @param {boolean} isGlassPose
 */
function drawBreakerHead(ctx, isGlassPose) {
    const hx = isGlassPose
        ? (REAL5_ART_WIDTH * REAL5_ART_ANCHOR.glassHeadXRatio)
        : (REAL5_ART_WIDTH * REAL5_ART_ANCHOR.chaseHeadXRatio);
    const hy = isGlassPose
        ? (REAL5_ART_HEIGHT * REAL5_ART_ANCHOR.glassHeadYRatio)
        : (REAL5_ART_HEIGHT * REAL5_ART_ANCHOR.chaseHeadYRatio);
    const headScale = isGlassPose ? 1.18 : 1.02;

    ctx.save();
    try {
        ctx.translate(hx, hy);
        ctx.scale(headScale, headScale);

        // 1. 異様に太く筋張った首（広肩へ直結）
        const neckGrad = ctx.createLinearGradient(-28, 18, 28, 62);
        neckGrad.addColorStop(0, '#5e6466');
        neckGrad.addColorStop(0.5, '#32373b');
        neckGrad.addColorStop(1, '#121519');
        ctx.fillStyle = neckGrad;
        ctx.beginPath();
        ctx.moveTo(-26, 22);
        ctx.lineTo(26, 22);
        ctx.lineTo(40, 62);
        ctx.lineTo(-40, 62);
        ctx.closePath();
        ctx.fill();

        // 首筋の張った太い腱
        ctx.strokeStyle = 'rgba(156, 164, 164, 0.30)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-16, 30);
        ctx.lineTo(-24, 58);
        ctx.moveTo(16, 30);
        ctx.lineTo(24, 58);
        ctx.stroke();

        // 2. ゴツゴツと張った頬骨と重い下顎の顔輪郭
        ctx.beginPath();
        ctx.moveTo(0, -48);
        ctx.bezierCurveTo(28, -48, 36, -24, 34, 4);
        ctx.bezierCurveTo(34, 24, 28, 42, 16, 50);
        ctx.bezierCurveTo(6, 55, -6, 55, -16, 50);
        ctx.bezierCurveTo(-28, 42, -34, 24, -34, 4);
        ctx.bezierCurveTo(-36, -24, -28, -48, 0, -48);
        ctx.closePath();

        // 粉塵に塗れた灰青白の死蝋肌グラデーション
        const faceGrad = ctx.createRadialGradient(-9, -8, 6, 2, 6, 58);
        faceGrad.addColorStop(0, '#adb4b2');
        faceGrad.addColorStop(0.38, '#818888');
        faceGrad.addColorStop(0.74, '#4b5054');
        faceGrad.addColorStop(1, '#1a1d21');
        ctx.fillStyle = faceGrad;
        ctx.fill();

        ctx.save();
        try {
            ctx.clip();

            // 額上部の深い眉骨影＋左頬の冷たいハイライト
            const browShade = ctx.createLinearGradient(0, -50, 0, -10);
            browShade.addColorStop(0, 'rgba(6, 7, 10, 0.88)');
            browShade.addColorStop(0.55, 'rgba(12, 14, 18, 0.45)');
            browShade.addColorStop(1, 'rgba(12, 14, 18, 0)');
            ctx.fillStyle = browShade;
            ctx.fillRect(-40, -50, 80, 42);

            // 頬骨の張り出しと下側の落ち窪み
            const drawHollow = (gx, gy, rx, ry, a) => {
                const hg = ctx.createRadialGradient(gx, gy, 1, gx, gy, Math.max(rx, ry));
                hg.addColorStop(0, `rgba(10, 12, 15, ${a})`);
                hg.addColorStop(1, 'rgba(10, 12, 15, 0)');
                ctx.fillStyle = hg;
                ctx.beginPath();
                ctx.ellipse(gx, gy, rx, ry, 0, 0, Math.PI * 2);
                ctx.fill();
            };
            drawHollow(-26, 18, 12, 16, 0.56);
            drawHollow(27, 18, 13, 18, 0.68);

            // 眉間の深い縦ジワ（壁を突き破る狂気の力み）
            ctx.strokeStyle = 'rgba(14, 15, 18, 0.85)';
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(-4, -22);
            ctx.lineTo(-3, -6);
            ctx.moveTo(4, -22);
            ctx.lineTo(3, -6);
            ctx.stroke();

            // 深く落ち窪んだ漆黒眼窩 ＋ 奥に宿る血走った極小の瞳
            const drawDeepEye = (ex, ey, isLeft) => {
                // 深く沈んだ漆黒眼窩
                const eg = ctx.createRadialGradient(ex, ey, 2, ex, ey + 1, 14.5);
                eg.addColorStop(0, 'rgba(4, 4, 6, 0.98)');
                eg.addColorStop(0.58, 'rgba(12, 13, 16, 0.88)');
                eg.addColorStop(1, 'rgba(12, 13, 16, 0)');
                ctx.fillStyle = eg;
                ctx.beginPath();
                ctx.ellipse(ex, ey + 1, 13.5, 10.2, isLeft ? 0.14 : -0.14, 0, Math.PI * 2);
                ctx.fill();

                // 眼窩の奥で暗赤に血走った細い白目スリット
                ctx.fillStyle = '#9c585c';
                ctx.beginPath();
                ctx.ellipse(ex, ey, 6.2, 2.8, isLeft ? 0.10 : -0.10, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#cfd4d2';
                ctx.beginPath();
                ctx.ellipse(ex, ey, 4.2, 2.2, 0, 0, Math.PI * 2);
                ctx.fill();

                // 焦点の鋭い極小黒瞳＋冷白キャッチライト
                const px = ex + (isLeft ? 0.6 : -0.6);
                ctx.fillStyle = '#050507';
                ctx.beginPath();
                ctx.arc(px, ey, 1.8, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = 'rgba(235, 242, 244, 0.82)';
                ctx.beginPath();
                ctx.arc(px - 0.6, ey - 0.6, 0.75, 0, Math.PI * 2);
                ctx.fill();

                // 厳しく吊り上がった眉骨の濃い影
                ctx.strokeStyle = 'rgba(6, 7, 9, 0.94)';
                ctx.lineWidth = 2.6;
                ctx.beginPath();
                ctx.moveTo(ex - 11, ey - 6 + (isLeft ? -2 : 4));
                ctx.lineTo(ex + 11, ey - 6 + (isLeft ? 4 : -2));
                ctx.stroke();
            };

            drawDeepEye(-13.5, -7.5, true);
            drawDeepEye(13.5, -7.5, false);

            // 鼻筋の硬い影と暗い鼻孔
            ctx.strokeStyle = 'rgba(188, 196, 194, 0.34)';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(0, -8);
            ctx.lineTo(0, 10);
            ctx.stroke();

            ctx.fillStyle = '#08090c';
            ctx.beginPath();
            ctx.ellipse(-3.6, 12.2, 2.3, 1.5, -0.25, 0, Math.PI * 2);
            ctx.ellipse(3.6, 12.2, 2.3, 1.5, 0.25, 0, Math.PI * 2);
            ctx.fill();

            // 食いしばって横に引き攣れ裂けた口＆不揃いな歯列
            ctx.beginPath();
            ctx.moveTo(-22, 25);
            ctx.quadraticCurveTo(0, 19, 22, 25);
            ctx.quadraticCurveTo(20, 39, 0, 41);
            ctx.quadraticCurveTo(-20, 39, -22, 25);
            ctx.closePath();

            ctx.fillStyle = '#180507';
            ctx.fill();

            ctx.save();
            try {
                ctx.clip();

                // 食いしばった上下の不揃いな歯列（やや黄ばみ・粉塵汚れ）
                ctx.fillStyle = '#c8c6bc';
                ctx.fillRect(-20, 22, 40, 8.5);
                ctx.fillStyle = '#b4b2a8';
                ctx.fillRect(-19, 32, 38, 8.0);

                // 歯の間の濃い区切り線＆わずかに開いた噛み合わせの闇
                ctx.strokeStyle = 'rgba(18, 7, 9, 0.90)';
                ctx.lineWidth = 1.25;
                ctx.beginPath();
                for (let t = -4; t <= 4; t++) {
                    const tx = t * 4.4;
                    ctx.moveTo(tx, 21);
                    ctx.lineTo(tx, 41);
                }
                ctx.moveTo(-22, 31.2);
                ctx.lineTo(22, 31.2);
                ctx.stroke();
            } finally {
                ctx.restore();
            }

            // 口元の裂傷と暗赤の縁取り
            ctx.strokeStyle = 'rgba(54, 10, 14, 0.90)';
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(-25, 25.5);
            ctx.quadraticCurveTo(0, 18.5, 25, 25.5);
            ctx.moveTo(-22, 25);
            ctx.quadraticCurveTo(0, 42, 22, 25);
            ctx.stroke();

            // 額と頬のコンクリート擦り傷
            ctx.strokeStyle = 'rgba(64, 16, 18, 0.62)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-18, -32);
            ctx.lineTo(-10, -21);
            ctx.moveTo(16, 4);
            ctx.lineTo(24, 14);
            ctx.stroke();

            // 右側の濃い環境シェード
            const rShade = ctx.createLinearGradient(10, 0, 36, 0);
            rShade.addColorStop(0, 'rgba(6, 7, 9, 0)');
            rShade.addColorStop(1, 'rgba(6, 7, 9, 0.68)');
            ctx.fillStyle = rShade;
            ctx.fillRect(10, -50, 28, 108);
        } finally {
            ctx.restore();
        }

        // 3. 粉塵を被って乱れた短い黒髪（頭頂〜こめかみ）
        ctx.fillStyle = '#0c0d10';
        ctx.beginPath();
        ctx.moveTo(-34, -4);
        ctx.bezierCurveTo(-36, -34, -22, -52, 0, -53);
        ctx.bezierCurveTo(22, -52, 36, -34, 34, -4);
        ctx.lineTo(29, -14);
        ctx.lineTo(20, -28);
        ctx.lineTo(8, -22);
        ctx.lineTo(0, -32);
        ctx.lineTo(-10, -20);
        ctx.lineTo(-22, -28);
        ctx.lineTo(-29, -14);
        ctx.closePath();
        ctx.fill();

        // 髪と額に付着した灰白いコンクリート粉塵のハイライト
        ctx.fillStyle = 'rgba(182, 188, 188, 0.24)';
        ctx.beginPath();
        ctx.ellipse(-10, -40, 12, 4.5, -0.2, 0, Math.PI * 2);
        ctx.ellipse(12, -36, 9, 3.5, 0.2, 0, Math.PI * 2);
        ctx.fill();
    } finally {
        ctx.restore();
    }
}

/**
 * コンクリート粉塵ムラ・汚れ・ピクセル単位の監視カメラ風フィルムグレインを焼き込む
 * （起動初回のみ1回実行・透明領域はスキップして輪郭を清潔に保持）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {number} seed
 */
function bakeConcreteDustAndCctvGrain(ctx, w, h, seed) {
    const rng = createSeededRng(seed);

    // 1. シルエット内側のみにコンクリート粉塵＆壁破壊汚れを重ねる（source-atop）
    ctx.save();
    try {
        ctx.globalCompositeOperation = 'source-atop';

        // 灰白いコンクリート粉塵の付着斑（肩・頭・前腕・胸を中心に強調）
        for (let i = 0; i < 64; i++) {
            const bx = 46 + rng() * 292;
            const by = 92 + rng() * 462;
            const rx = 5 + rng() * 22;
            const ry = 5 + rng() * 24;
            const isDust = rng() > 0.44;
            ctx.fillStyle = isDust
                ? `rgba(188, 194, 192, ${0.03 + rng() * 0.065})`
                : `rgba(5, 6, 8, ${0.06 + rng() * 0.13})`;
            ctx.beginPath();
            ctx.ellipse(bx, by, rx, ry, (rng() - 0.5) * 1.4, 0, Math.PI * 2);
            ctx.fill();
        }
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
            const grainAmp = lum > 150 ? 11 : 17;
            const noise = ((rng() - 0.5) * 2 * grainAmp) | 0;

            const r = clamp(data[i] + noise, 0, 255) | 0;
            const g = clamp(data[i + 1] + noise, 0, 255) | 0;
            const b = clamp(data[i + 2] + noise + 1, 0, 255) | 0;

            data[i] = r;
            data[i + 1] = g;
            data[i + 2] = b;
        }

        ctx.putImageData(imgData, 0, 0);
    } catch (_) {
        // 万一ImageData制限がある環境でもグレイン以外の高精細描画をそのまま安全利用
    }
}

/**
 * 指定ポーズのオフスクリーンCanvas（384 x 576 px）を1枚生成・焼き込みする
 * @param {boolean} isGlassPose false: 追撃ポーズ(chase) / true: 強化ガラス激突ポーズ(glass)
 * @returns {HTMLCanvasElement|null}
 */
function buildRealBreakerCanvas(isGlassPose) {
    if (typeof document === 'undefined') return null;

    const canvas = document.createElement('canvas');
    canvas.width = REAL5_ART_WIDTH;
    canvas.height = REAL5_ART_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const cx = REAL5_ART_WIDTH * 0.5;

    ctx.save();
    try {
        ctx.clearRect(0, 0, REAL5_ART_WIDTH, REAL5_ART_HEIGHT);

        // 奥から手前へ立体レイヤー順に描画
        drawRustedRebars(ctx, cx, isGlassPose);
        drawHeavyLegsAndBoots(ctx, cx, isGlassPose);
        drawMassiveTorsoAndRaggedSuit(ctx, cx, isGlassPose);
        drawBreakerHead(ctx, isGlassPose);
        drawMassiveArmsAndFists(ctx, cx, isGlassPose);

        // コンクリート粉塵と監視カメラ風フィルムグレインを1回限り焼き込み
        bakeConcreteDustAndCctvGrain(
            ctx,
            REAL5_ART_WIDTH,
            REAL5_ART_HEIGHT,
            isGlassPose ? 97421 : 48293
        );
    } finally {
        ctx.restore();
    }

    return canvas;
}

/**
 * 高精細焼き込み済みの5体目リアル怪物(realBreaker)テクスチャ一式を取得する
 * （初回のみ生成・以降はキャッシュ即返却）
 * @returns {{
 *   chase: HTMLCanvasElement|null,
 *   glass: HTMLCanvasElement|null,
 *   width: number,
 *   height: number,
 *   ready: boolean
 * }}
 */
export function getRealBreakerArt() {
    if (cachedBreakerArtBundle) {
        return cachedBreakerArtBundle;
    }

    try {
        const chase = buildRealBreakerCanvas(false);
        const glass = buildRealBreakerCanvas(true);
        cachedBreakerArtBundle = {
            chase,
            glass,
            width: REAL5_ART_WIDTH,
            height: REAL5_ART_HEIGHT,
            ready: Boolean(chase && glass)
        };
    } catch (err) {
        console.warn('[MonsterReal5Art] Failed to bake offscreen texture:', err);
        cachedBreakerArtBundle = {
            chase: null,
            glass: null,
            width: REAL5_ART_WIDTH,
            height: REAL5_ART_HEIGHT,
            ready: false
        };
    }

    return cachedBreakerArtBundle;
}