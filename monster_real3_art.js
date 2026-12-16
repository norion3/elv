/**
 * monster_real3_art.js
 * @version v7.0 (Plan A: Real Mimic & Real Human + realHood Polish - Phase 5)
 * @changes
 *   - [v7.0] リアル擬態(realMimic: 人に化けた異質な化け物)および本物リアル人間(realHuman)共用の高精細オフスクリーン焼き込みアートモジュールを新規作成
 *   - [v7.0] import.meta.url クエリ自動伝播(_Q + Top-Level await import)対応により、main.js の APP_VER からキャッシュ統一を自動継承
 *   - [v7.0] 起動初回のみ 384x576px のオフスクリーンCanvasへ2ポーズ(human: 暗灰色スーツの普通のサラリーマン・ビジネスバッグ所持・片手上げ救助要請ポーズ / monster: 左右対称ベースでカバン無し・首折れ＋黒空洞眼窩＋顎外れ縦裂け大口＋不揃いな歯＋異様に伸びた両腕の化け物形態)を高精細焼き込みキャッシュ（合計VRAM 約1.76MB・描画時GCゼロ）
 *   - [v7.0] 有効身長比を 474/576(頭頂 y=84 〜 足底 y=558) へ精密設計し、2D一般人と完全一致する自然な体格スケールと左右窓反転時の違和感ゼロを両立（ctx.shadowBlur完全不使用・try-finally保護・監視カメラ風フィルムグレイン焼き込み）
 *
 * 責務：リアル擬態(realMimic)および本物リアル人間(realHuman)のデフォルト高精細テクスチャ（変貌前サラリーマン／変貌後顎裂け化け物）の1回限り生成・キャッシュ提供
 */

const _Q = new URL(import.meta.url).search;
const { clamp } = await import(`./constants.js${_Q}`);

/** 焼き込みテクスチャの固定解像度（384 x 576 px ≒ 0.88 MB / 枚） */
export const REAL3_ART_WIDTH = 384;
export const REAL3_ART_HEIGHT = 576;

/** monster_real3.js が足元接地・ジャンプスケア顔ズーム中心を精密計算するための基準アンカー比率 */
export const REAL3_ART_ANCHOR = Object.freeze({
    footYRatio: 558 / 576,
    humanHeadXRatio: 192 / 384,
    humanHeadYRatio: 132 / 576,
    monsterHeadXRatio: 168 / 384,
    monsterHeadYRatio: 150 / 576,
    monsterTiltRad: -0.56
});

/** 1回限り生成して使い回すキャッシュ（毎フレームのCanvas生成・GCを完全防止） */
let cachedMimicArtBundle = null;

/**
 * 決定論的疑似乱数生成器（xorshift32：毎起動で安定した高品質グレインを生成）
 * @param {number} seed
 * @returns {() => number} 0..1
 */
function createSeededRng(seed) {
    let s = (seed | 0) || 7331;
    return () => {
        s ^= s << 13;
        s ^= s >>> 17;
        s ^= s << 5;
        return ((s >>> 0) / 4294967296);
    };
}

/**
 * 暗灰色のスラックスと黒革靴を描画する（human / monster 共用・左右対称ベース）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {boolean} isMonster
 */
function drawTrousersAndShoes(ctx, cx, isMonster) {
    ctx.save();
    try {
        const legSpread = isMonster ? 28 : 24;

        // 左脚・右脚のスラックス（立体陰影付き）
        const drawLeg = (hipX, ankleX, isLeft) => {
            ctx.beginPath();
            ctx.moveTo(hipX - 24, 342);
            ctx.lineTo(hipX + 24, 342);
            ctx.lineTo(ankleX + 16, 538);
            ctx.lineTo(ankleX - 16, 538);
            ctx.closePath();

            const grad = ctx.createLinearGradient(hipX - 26, 342, hipX + 26, 538);
            if (isLeft) {
                grad.addColorStop(0, '#363b42');
                grad.addColorStop(0.45, '#20242a');
                grad.addColorStop(1, '#0d1014');
            } else {
                grad.addColorStop(0, '#2c3138');
                grad.addColorStop(0.48, '#1a1e24');
                grad.addColorStop(1, '#0a0c10');
            }
            ctx.fillStyle = grad;
            ctx.fill();

            // センタープレス（スラックスの折り目ハイライト）
            ctx.strokeStyle = isLeft ? 'rgba(155, 168, 180, 0.24)' : 'rgba(130, 142, 154, 0.16)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(hipX - 2, 356);
            ctx.lineTo(ankleX - 1, 534);
            ctx.stroke();

            // 膝裏の横ジワ影
            ctx.strokeStyle = 'rgba(5, 6, 8, 0.58)';
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(hipX - 16, 444);
            ctx.quadraticCurveTo(hipX, 450, hipX + 16, 443);
            ctx.stroke();
        };

        drawLeg(cx - 21, cx - legSpread, true);
        drawLeg(cx + 21, cx + legSpread, false);

        // 股下の深い陰影
        ctx.fillStyle = 'rgba(4, 5, 7, 0.85)';
        ctx.beginPath();
        ctx.moveTo(cx - 10, 350);
        ctx.lineTo(cx + 10, 350);
        ctx.lineTo(cx, 386);
        ctx.closePath();
        ctx.fill();

        // 黒革靴（足底 y = 558 に厳密接地）
        const drawShoe = (sx, sideSign) => {
            ctx.beginPath();
            ctx.moveTo(sx - 15, 534);
            ctx.lineTo(sx + 15, 534);
            ctx.bezierCurveTo(sx + 19 + sideSign * 6, 544, sx + 20 + sideSign * 8, 557, sx + 12 + sideSign * 6, 558);
            ctx.lineTo(sx - 16 + sideSign * 3, 558);
            ctx.bezierCurveTo(sx - 20, 556, sx - 19, 544, sx - 15, 534);
            ctx.closePath();

            const shoeGrad = ctx.createLinearGradient(sx - 18, 534, sx + 18, 558);
            shoeGrad.addColorStop(0, '#2a2e33');
            shoeGrad.addColorStop(0.42, '#121417');
            shoeGrad.addColorStop(1, '#060709');
            ctx.fillStyle = shoeGrad;
            ctx.fill();

            // 革靴甲の控えめな蛍光灯反射
            ctx.fillStyle = 'rgba(170, 184, 194, 0.22)';
            ctx.beginPath();
            ctx.ellipse(sx + sideSign * 2, 545, 7, 2.6, sideSign * 0.15, 0, Math.PI * 2);
            ctx.fill();
        };

        drawShoe(cx - legSpread, -1);
        drawShoe(cx + legSpread, 1);
    } finally {
        ctx.restore();
    }
}

/**
 * 暗灰色のビジネススーツジャケット・白ワイシャツ・ネクタイを描画する
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {boolean} isMonster
 */
function drawSuitTorso(ctx, cx, isMonster) {
    ctx.save();
    try {
        const shoulderY = isMonster ? 194 : 188;
        const hemY = 368;

        // 1. ジャケット本体シルエット
        ctx.beginPath();
        ctx.moveTo(cx - 24, shoulderY - 6);
        ctx.bezierCurveTo(cx - 56, shoulderY + 2, cx - 72, shoulderY + 14, cx - 74, shoulderY + 38);
        ctx.lineTo(cx - 64, 304);
        ctx.lineTo(cx - 68, hemY);
        ctx.lineTo(cx - 4, hemY + 4);
        ctx.lineTo(cx, hemY - 12);
        ctx.lineTo(cx + 4, hemY + 4);
        ctx.lineTo(cx + 68, hemY);
        ctx.lineTo(cx + 64, 304);
        ctx.lineTo(cx + 74, shoulderY + 38);
        ctx.bezierCurveTo(cx + 72, shoulderY + 14, cx + 56, shoulderY + 2, cx + 24, shoulderY - 6);
        ctx.closePath();

        // 暗灰色スーツの立体グラデーション（左上から冷たい蛍光灯）
        const suitGrad = ctx.createLinearGradient(cx - 76, shoulderY, cx + 76, hemY);
        suitGrad.addColorStop(0, '#444a52');
        suitGrad.addColorStop(0.28, '#30353c');
        suitGrad.addColorStop(0.64, '#1e2228');
        suitGrad.addColorStop(1, '#0f1216');
        ctx.fillStyle = suitGrad;
        ctx.fill();

        // ジャケット内部の陰影・折り目をクリップ描画
        ctx.save();
        try {
            ctx.clip();

            // 脇腹のシェイプ影
            const sideShadowL = ctx.createLinearGradient(cx - 76, 240, cx - 44, 240);
            sideShadowL.addColorStop(0, 'rgba(5, 7, 10, 0.72)');
            sideShadowL.addColorStop(1, 'rgba(5, 7, 10, 0)');
            ctx.fillStyle = sideShadowL;
            ctx.fillRect(cx - 76, shoulderY, 34, 184);

            const sideShadowR = ctx.createLinearGradient(cx + 44, 240, cx + 76, 240);
            sideShadowR.addColorStop(0, 'rgba(4, 5, 8, 0)');
            sideShadowR.addColorStop(1, 'rgba(4, 5, 8, 0.82)');
            ctx.fillStyle = sideShadowR;
            ctx.fillRect(cx + 44, shoulderY, 34, 184);

            // ボタン周囲の布の引きつれシワ
            ctx.strokeStyle = 'rgba(8, 10, 14, 0.56)';
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(cx - 46, 286);
            ctx.quadraticCurveTo(cx - 22, 294, cx, 292);
            ctx.moveTo(cx + 46, 286);
            ctx.quadraticCurveTo(cx + 22, 294, cx, 292);
            ctx.moveTo(cx - 42, 326);
            ctx.quadraticCurveTo(cx - 18, 332, cx, 330);
            ctx.stroke();

            // 左右ポケットのフラップ
            ctx.fillStyle = 'rgba(14, 16, 20, 0.72)';
            ctx.fillRect(cx - 56, 322, 30, 5);
            ctx.fillRect(cx + 26, 322, 30, 5);
            ctx.fillStyle = 'rgba(130, 142, 154, 0.16)';
            ctx.fillRect(cx - 56, 320, 30, 1.5);
            ctx.fillRect(cx + 26, 320, 30, 1.5);

            // 左肩〜左縁の冷たい蛍光灯リムライト
            ctx.strokeStyle = 'rgba(178, 194, 204, 0.36)';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(cx - 24, shoulderY - 5);
            ctx.bezierCurveTo(cx - 56, shoulderY + 3, cx - 71, shoulderY + 15, cx - 73, shoulderY + 38);
            ctx.stroke();
        } finally {
            ctx.restore();
        }

        // 2. Vゾーンの白いワイシャツ（暗がりに馴染む落ち着いたオフホワイト）
        ctx.beginPath();
        ctx.moveTo(cx - 24, shoulderY - 6);
        ctx.lineTo(cx + 24, shoulderY - 6);
        ctx.lineTo(cx + 2, 286);
        ctx.lineTo(cx - 2, 286);
        ctx.closePath();

        const shirtGrad = ctx.createLinearGradient(cx - 24, shoulderY, cx + 24, 282);
        shirtGrad.addColorStop(0, isMonster ? '#aeb5bc' : '#c6cdd4');
        shirtGrad.addColorStop(0.55, isMonster ? '#8a929b' : '#a4acb5');
        shirtGrad.addColorStop(1, '#586068');
        ctx.fillStyle = shirtGrad;
        ctx.fill();

        // ワイシャツの襟羽根
        ctx.fillStyle = isMonster ? '#9ca4ac' : '#b8c0c8';
        ctx.beginPath();
        ctx.moveTo(cx - 22, shoulderY - 6);
        ctx.lineTo(cx - 4, shoulderY + 20);
        ctx.lineTo(cx - 18, shoulderY + 24);
        ctx.closePath();
        ctx.moveTo(cx + 22, shoulderY - 6);
        ctx.lineTo(cx + 4, shoulderY + 20);
        ctx.lineTo(cx + 18, shoulderY + 24);
        ctx.closePath();
        ctx.fill();

        // 3. 暗いネクタイ（変貌後は結び目が緩んで不気味に歪む）
        const tieSkew = isMonster ? -6 : 0;
        ctx.fillStyle = isMonster ? '#1c181d' : '#1b2434';
        ctx.beginPath();
        ctx.moveTo(cx - 6, shoulderY + 8);
        ctx.lineTo(cx + 6, shoulderY + 8);
        ctx.lineTo(cx + 4 + tieSkew * 0.4, shoulderY + 24);
        ctx.lineTo(cx - 4 + tieSkew * 0.4, shoulderY + 24);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(cx - 4 + tieSkew * 0.4, shoulderY + 23);
        ctx.lineTo(cx + 4 + tieSkew * 0.4, shoulderY + 23);
        ctx.lineTo(cx + 8 + tieSkew, 276);
        ctx.lineTo(cx + tieSkew, 288);
        ctx.lineTo(cx - 8 + tieSkew, 276);
        ctx.closePath();
        ctx.fill();

        // ネクタイの控えめな光沢筋
        ctx.strokeStyle = 'rgba(130, 148, 174, 0.22)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx - 2 + tieSkew * 0.4, shoulderY + 26);
        ctx.lineTo(cx - 2 + tieSkew, 272);
        ctx.stroke();

        // 4. ジャケットの左右ラペル（下襟）と立体影
        const drawLapel = (sideSign) => {
            ctx.beginPath();
            ctx.moveTo(cx + sideSign * 24, shoulderY - 6);
            ctx.lineTo(cx + sideSign * 38, shoulderY + 20);
            ctx.lineTo(cx + sideSign * 28, shoulderY + 34);
            ctx.lineTo(cx + sideSign * 34, shoulderY + 42);
            ctx.lineTo(cx + sideSign * 2, 288);
            ctx.lineTo(cx + sideSign * 14, shoulderY + 34);
            ctx.closePath();

            ctx.fillStyle = sideSign < 0 ? '#373d46' : '#242930';
            ctx.fill();
            ctx.strokeStyle = 'rgba(6, 8, 12, 0.72)';
            ctx.lineWidth = 1.6;
            ctx.stroke();
        };
        drawLapel(-1);
        drawLapel(1);

        // 中央合わせ目と2つのスーツボタン
        ctx.strokeStyle = 'rgba(6, 8, 12, 0.85)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(cx, 288);
        ctx.lineTo(cx, hemY - 12);
        ctx.stroke();

        const btnYs = [292, 326];
        for (let i = 0; i < btnYs.length; i++) {
            ctx.fillStyle = '#0e1014';
            ctx.beginPath();
            ctx.arc(cx + 5, btnYs[i], 3.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(148, 158, 168, 0.30)';
            ctx.lineWidth = 0.9;
            ctx.stroke();
        }
    } finally {
        ctx.restore();
    }
}

/**
 * 変貌前ポーズ（human）の腕・助けを求める挙手・左手のビジネスバッグを描画する
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 */
function drawHumanArmsAndBriefcase(ctx, cx) {
    ctx.save();
    try {
        // --- 1. 画面右側（本人の左手）：下に垂らしてビジネスバッグを持つ ---
        // スーツ右袖
        ctx.beginPath();
        ctx.moveTo(cx + 62, 198);
        ctx.bezierCurveTo(cx + 82, 212, cx + 90, 272, cx + 88, 344);
        ctx.lineTo(cx + 66, 346);
        ctx.bezierCurveTo(cx + 64, 286, cx + 60, 240, cx + 56, 212);
        ctx.closePath();
        const rightSleeveGrad = ctx.createLinearGradient(cx + 58, 200, cx + 92, 344);
        rightSleeveGrad.addColorStop(0, '#2e333a');
        rightSleeveGrad.addColorStop(0.55, '#1b1f25');
        rightSleeveGrad.addColorStop(1, '#0d1014');
        ctx.fillStyle = rightSleeveGrad;
        ctx.fill();

        // ワイシャツのカフス端
        ctx.fillStyle = '#aeb6be';
        ctx.fillRect(cx + 67, 342, 19, 6);

        // カバンを握る手
        ctx.fillStyle = '#8b837b';
        ctx.beginPath();
        ctx.ellipse(cx + 76, 358, 9.5, 11.5, 0.08, 0, Math.PI * 2);
        ctx.fill();

        // ダークレザーのビジネスバッグ（ハンドル＋本体＋金具）
        ctx.strokeStyle = '#141315';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.arc(cx + 76, 368, 13, Math.PI, 0);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cx + 64, 370);
        ctx.lineTo(cx + 106, 368);
        ctx.lineTo(cx + 108, 452);
        ctx.lineTo(cx + 62, 454);
        ctx.closePath();
        const bagGrad = ctx.createLinearGradient(cx + 62, 368, cx + 108, 452);
        bagGrad.addColorStop(0, '#282524');
        bagGrad.addColorStop(0.45, '#191718');
        bagGrad.addColorStop(1, '#0b0a0c');
        ctx.fillStyle = bagGrad;
        ctx.fill();

        // バッグの縁ステッチと留め金具の冷光
        ctx.strokeStyle = 'rgba(140, 146, 152, 0.24)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = 'rgba(178, 186, 192, 0.45)';
        ctx.fillRect(cx + 75, 374, 10, 4);

        // --- 2. 画面左側（本人の右手）：胸〜肩横へ軽く上げて助けを求めるポーズ ---
        // 上腕〜肘〜前腕のスーツ袖
        ctx.beginPath();
        ctx.moveTo(cx - 62, 196);
        ctx.bezierCurveTo(cx - 88, 214, cx - 104, 252, cx - 110, 274);
        ctx.lineTo(cx - 122, 206);
        ctx.lineTo(cx - 98, 200);
        ctx.lineTo(cx - 88, 246);
        ctx.bezierCurveTo(cx - 76, 232, cx - 68, 218, cx - 58, 210);
        ctx.closePath();

        const leftSleeveGrad = ctx.createLinearGradient(cx - 122, 198, cx - 60, 274);
        leftSleeveGrad.addColorStop(0, '#4c525c');
        leftSleeveGrad.addColorStop(0.45, '#2d323a');
        leftSleeveGrad.addColorStop(1, '#14171c');
        ctx.fillStyle = leftSleeveGrad;
        ctx.fill();

        // 肘の深い布ジワ
        ctx.strokeStyle = 'rgba(6, 8, 11, 0.72)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx - 106, 266);
        ctx.quadraticCurveTo(cx - 96, 252, cx - 88, 244);
        ctx.stroke();

        // 袖口の白カフス
        ctx.fillStyle = '#bcc4cc';
        ctx.save();
        try {
            ctx.translate(cx - 110, 202);
            ctx.rotate(-0.18);
            ctx.fillRect(-11, -4, 22, 7);
        } finally {
            ctx.restore();
        }

        // 助けを求めて軽く開いた右手のひら＆5本指（リアルな肌陰影）
        ctx.save();
        try {
            ctx.translate(cx - 114, 184);
            ctx.rotate(-0.14);

            const handGrad = ctx.createRadialGradient(-2, 0, 2, 0, 2, 16);
            handGrad.addColorStop(0, '#b8a99e');
            handGrad.addColorStop(0.62, '#8b7d74');
            handGrad.addColorStop(1, '#4c4440');
            ctx.fillStyle = handGrad;
            ctx.beginPath();
            ctx.ellipse(0, 4, 10.5, 13, 0, 0, Math.PI * 2);
            ctx.fill();

            // 5本の指
            const fingers = [
                [-8, 3, -15, -6, 3.6],
                [-6, -6, -9, -22, 3.3],
                [-1, -8, -1, -26, 3.5],
                [4, -7, 5, -23, 3.2],
                [8, -3, 12, -16, 2.8]
            ];
            ctx.lineCap = 'round';
            for (let i = 0; i < fingers.length; i++) {
                const f = fingers[i];
                ctx.strokeStyle = '#6c625b';
                ctx.lineWidth = f[4] + 1.0;
                ctx.beginPath();
                ctx.moveTo(f[0], f[1]);
                ctx.lineTo(f[2], f[3]);
                ctx.stroke();

                ctx.strokeStyle = '#a89a90';
                ctx.lineWidth = f[4] * 0.72;
                ctx.beginPath();
                ctx.moveTo(f[0] - 0.4, f[1]);
                ctx.lineTo(f[2] - 0.4, f[3]);
                ctx.stroke();
            }
        } finally {
            ctx.restore();
        }
    } finally {
        ctx.restore();
    }
}

/**
 * 変貌後ポーズ（monster）の左右対称・カバン無し・異様に長く伸びた両腕と細長い指を描画する
 * ※左右対称ベースにすることで monster_real3.js 側の左右窓反転(flipX)でも破綻ゼロを保証
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 */
function drawMonsterExtendedArms(ctx, cx) {
    ctx.save();
    try {
        const drawArm = (sideSign) => {
            // 肩から異様に長く下に伸び、わずかに外へ開くスーツの袖
            ctx.beginPath();
            ctx.moveTo(cx + sideSign * 64, 200);
            ctx.bezierCurveTo(
                cx + sideSign * 94, 224,
                cx + sideSign * 112, 312,
                cx + sideSign * 114, 412
            );
            ctx.lineTo(cx + sideSign * 92, 416);
            ctx.bezierCurveTo(
                cx + sideSign * 88, 326,
                cx + sideSign * 74, 256,
                cx + sideSign * 58, 218
            );
            ctx.closePath();

            const armGrad = ctx.createLinearGradient(
                cx + sideSign * 60, 200,
                cx + sideSign * 114, 412
            );
            armGrad.addColorStop(0, sideSign < 0 ? '#3a4048' : '#2c3138');
            armGrad.addColorStop(0.55, '#191d23');
            armGrad.addColorStop(1, '#0b0d11');
            ctx.fillStyle = armGrad;
            ctx.fill();

            // 袖口から伸びる異様に細長く死蝋色の前腕端と5本の鉤爪状の指
            const wx = cx + sideSign * 103;
            const wy = 414;

            // 乱れたカフス
            ctx.fillStyle = '#8e969e';
            ctx.fillRect(wx - 10, wy - 4, 20, 6);

            // 痩せ細った青白い手のひら
            const palmGrad = ctx.createRadialGradient(wx - 2, wy + 12, 2, wx, wy + 14, 16);
            palmGrad.addColorStop(0, '#969c9a');
            palmGrad.addColorStop(0.6, '#5c6264');
            palmGrad.addColorStop(1, '#26292c');
            ctx.fillStyle = palmGrad;
            ctx.beginPath();
            ctx.ellipse(wx, wy + 14, 9, 14, sideSign * 0.10, 0, Math.PI * 2);
            ctx.fill();

            // 異常に長く垂れ下がる5本の指
            const fingers = [
                [-7 * sideSign, 16, -14 * sideSign, 36, 3.0],
                [-4 * sideSign, 20, -7 * sideSign, 50, 3.1],
                [0, 22, 0, 56, 3.2],
                [4 * sideSign, 20, 7 * sideSign, 51, 2.9],
                [7 * sideSign, 17, 13 * sideSign, 41, 2.5]
            ];
            ctx.lineCap = 'round';
            for (let i = 0; i < fingers.length; i++) {
                const f = fingers[i];
                ctx.strokeStyle = '#181b1e';
                ctx.lineWidth = f[4] + 1.4;
                ctx.beginPath();
                ctx.moveTo(wx + f[0] * 0.5, wy + 10);
                ctx.quadraticCurveTo(wx + f[0], wy + f[1], wx + f[2], wy + f[3]);
                ctx.stroke();

                ctx.strokeStyle = '#8b9190';
                ctx.lineWidth = f[4] * 0.65;
                ctx.beginPath();
                ctx.moveTo(wx + f[0] * 0.5 - 0.5, wy + 10);
                ctx.quadraticCurveTo(wx + f[0] - 0.5, wy + f[1], wx + f[2] - 0.5, wy + f[3]);
                ctx.stroke();
            }
        };

        drawArm(-1);
        drawArm(1);
    } finally {
        ctx.restore();
    }
}

/**
 * 変貌前ポーズ（human）の普通のサラリーマンの頭部（自然な短髪・やや疲れた実写調の顔）を描画する
 * 頭頂 y ≈ 84 〜 顎下 y ≈ 178（有効身長比 474/576 厳守）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 */
function drawHumanHead(ctx, cx) {
    const hx = REAL3_ART_WIDTH * REAL3_ART_ANCHOR.humanHeadXRatio;
    const hy = REAL3_ART_HEIGHT * REAL3_ART_ANCHOR.humanHeadYRatio;

    ctx.save();
    try {
        ctx.translate(hx, hy);

        // 1. 首（自然な肌色＋顎下の落ち影）
        const neckGrad = ctx.createLinearGradient(-15, 36, 15, 62);
        neckGrad.addColorStop(0, '#5a5049');
        neckGrad.addColorStop(0.45, '#86786e');
        neckGrad.addColorStop(1, '#6a5e56');
        ctx.fillStyle = neckGrad;
        ctx.fillRect(-15, 34, 30, 26);

        // 左右の耳
        ctx.fillStyle = '#84766d';
        ctx.beginPath();
        ctx.ellipse(-30, 2, 5.5, 11, -0.1, 0, Math.PI * 2);
        ctx.ellipse(30, 2, 5.5, 11, 0.1, 0, Math.PI * 2);
        ctx.fill();

        // 2. 顔輪郭（やや面長の自然な日本人男性シルエット）
        ctx.beginPath();
        ctx.moveTo(0, -45);
        ctx.bezierCurveTo(25, -45, 32, -22, 30, 4);
        ctx.bezierCurveTo(28, 22, 22, 36, 12, 43);
        ctx.bezierCurveTo(5, 47, -5, 47, -12, 43);
        ctx.bezierCurveTo(-22, 36, -28, 22, -30, 4);
        ctx.bezierCurveTo(-32, -22, -25, -45, 0, -45);
        ctx.closePath();

        // 廊下の冷たい蛍光灯下の自然な肌トーン（やや疲れと青白さを含む実写調）
        const skinGrad = ctx.createRadialGradient(-8, -8, 6, 2, 4, 54);
        skinGrad.addColorStop(0, '#bfa99a');
        skinGrad.addColorStop(0.40, '#9c887b');
        skinGrad.addColorStop(0.76, '#6e5f56');
        skinGrad.addColorStop(1, '#3b332f');
        ctx.fillStyle = skinGrad;
        ctx.fill();

        // 顔パーツを内側クリップして精密陰影描画
        ctx.save();
        try {
            ctx.clip();

            // 右頬側の自然な環境影
            const sideShade = ctx.createLinearGradient(8, 0, 34, 0);
            sideShade.addColorStop(0, 'rgba(18, 16, 18, 0)');
            sideShade.addColorStop(1, 'rgba(16, 14, 18, 0.56)');
            ctx.fillStyle = sideShade;
            ctx.fillRect(6, -48, 30, 100);

            // 前髪下の薄い影
            const bangShade = ctx.createLinearGradient(0, -44, 0, -14);
            bangShade.addColorStop(0, 'rgba(14, 14, 16, 0.65)');
            bangShade.addColorStop(1, 'rgba(14, 14, 16, 0)');
            ctx.fillStyle = bangShade;
            ctx.fillRect(-34, -44, 68, 30);

            // 頬骨と額のわずかな蛍光灯ハイライト
            const drawLight = (lx, ly, rx, ry, a) => {
                const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, Math.max(rx, ry));
                lg.addColorStop(0, `rgba(228, 212, 200, ${a})`);
                lg.addColorStop(1, 'rgba(228, 212, 200, 0)');
                ctx.fillStyle = lg;
                ctx.beginPath();
                ctx.ellipse(lx, ly, rx, ry, 0, 0, Math.PI * 2);
                ctx.fill();
            };
            drawLight(-11, 7, 10, 7, 0.34);
            drawLight(10, 7, 8, 6, 0.22);
            drawLight(-3, -20, 12, 6, 0.26);

            // 自然な目と眉（焦って助けを求める表情）
            const drawNaturalEye = (ex, ey, isLeft) => {
                // 目の周囲の薄い立体影
                const eg = ctx.createRadialGradient(ex, ey, 2, ex, ey, 11);
                eg.addColorStop(0, 'rgba(32, 26, 26, 0.42)');
                eg.addColorStop(1, 'rgba(32, 26, 26, 0)');
                ctx.fillStyle = eg;
                ctx.beginPath();
                ctx.ellipse(ex, ey + 1, 10, 6.5, 0, 0, Math.PI * 2);
                ctx.fill();

                // 白目
                ctx.fillStyle = '#c8c4be';
                ctx.beginPath();
                ctx.ellipse(ex, ey, 6.2, 3.3, 0, 0, Math.PI * 2);
                ctx.fill();

                // 暗い茶黒の虹彩＆瞳孔
                ctx.fillStyle = '#181414';
                ctx.beginPath();
                ctx.arc(ex, ey, 2.7, 0, Math.PI * 2);
                ctx.fill();

                // 小さなキャッチライト（生きている人間の証明）
                ctx.fillStyle = 'rgba(240, 244, 246, 0.72)';
                ctx.beginPath();
                ctx.arc(ex - 0.9, ey - 0.8, 0.85, 0, Math.PI * 2);
                ctx.fill();

                // 上瞼ライン
                ctx.strokeStyle = 'rgba(20, 16, 16, 0.84)';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.moveTo(ex - 6.8, ey);
                ctx.quadraticCurveTo(ex, ey - 4.4, ex + 6.8, ey + 0.2);
                ctx.stroke();

                // 少し困り眉（急いでいる・助けを求めている感）
                ctx.strokeStyle = 'rgba(22, 20, 20, 0.82)';
                ctx.lineWidth = 2.4;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(ex - 8.5, ey - 7.5 + (isLeft ? 1.4 : -1.2));
                ctx.quadraticCurveTo(ex, ey - 9.2, ex + 8.5, ey - 7.5 + (isLeft ? -1.2 : 1.4));
                ctx.stroke();
            };

            drawNaturalEye(-12.5, -4.5, true);
            drawNaturalEye(12.5, -4.5, false);

            // 自然な鼻筋と鼻先影
            ctx.strokeStyle = 'rgba(218, 200, 188, 0.34)';
            ctx.lineWidth = 2.6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-0.5, -5);
            ctx.lineTo(-0.2, 11);
            ctx.stroke();

            ctx.fillStyle = 'rgba(42, 34, 32, 0.45)';
            ctx.beginPath();
            ctx.ellipse(0, 13.5, 6.8, 2.8, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = 'rgba(22, 18, 18, 0.72)';
            ctx.beginPath();
            ctx.ellipse(-3.0, 13.4, 1.7, 1.0, -0.2, 0, Math.PI * 2);
            ctx.ellipse(3.0, 13.4, 1.7, 1.0, 0.2, 0, Math.PI * 2);
            ctx.fill();

            // わずかに開いた自然な口元（「待って！」と声をかけている感）
            ctx.fillStyle = 'rgba(98, 62, 58, 0.82)';
            ctx.beginPath();
            ctx.ellipse(0, 26.5, 8.8, 3.8, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#2a1616';
            ctx.beginPath();
            ctx.ellipse(0, 26.8, 6.2, 2.0, 0, 0, Math.PI * 2);
            ctx.fill();
        } finally {
            ctx.restore();
        }

        // 3. 自然な黒短髪（頭頂 y ≈ -48 → 画面 y = 84）
        ctx.beginPath();
        ctx.moveTo(-31, 0);
        ctx.bezierCurveTo(-36, -24, -26, -48, 0, -48);
        ctx.bezierCurveTo(26, -48, 36, -24, 31, 0);
        ctx.lineTo(28, -14);
        ctx.quadraticCurveTo(18, -28, 6, -24);
        ctx.quadraticCurveTo(-4, -30, -16, -23);
        ctx.quadraticCurveTo(-24, -22, -28, -12);
        ctx.closePath();

        const hairGrad = ctx.createLinearGradient(-32, -48, 30, -10);
        hairGrad.addColorStop(0, '#2c2d30');
        hairGrad.addColorStop(0.45, '#17181b');
        hairGrad.addColorStop(1, '#090a0c');
        ctx.fillStyle = hairGrad;
        ctx.fill();

        // 髪の毛流れの控えめな冷白ハイライト
        ctx.strokeStyle = 'rgba(148, 158, 168, 0.22)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-18, -42);
        ctx.quadraticCurveTo(-6, -46, 8, -42);
        ctx.stroke();
    } finally {
        ctx.restore();
    }
}

/**
 * 変貌後ポーズ（monster）の首折れ・黒空洞眼窩・顎外れ縦裂け大口・不揃いな歯の頭部を描画する
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 */
function drawMonsterSplitJawHead(ctx, cx) {
    const hx = REAL3_ART_WIDTH * REAL3_ART_ANCHOR.monsterHeadXRatio;
    const hy = REAL3_ART_HEIGHT * REAL3_ART_ANCHOR.monsterHeadYRatio;
    const tilt = REAL3_ART_ANCHOR.monsterTiltRad;

    ctx.save();
    try {
        // 1. 不自然に折れ曲がって引き伸ばされた首（胸元から左斜め上へグキッと折れる）
        ctx.beginPath();
        ctx.moveTo(cx - 16, 198);
        ctx.quadraticCurveTo(cx - 20, 174, hx - 10, hy + 26);
        ctx.lineTo(hx + 16, hy + 18);
        ctx.quadraticCurveTo(cx + 8, 172, cx + 18, 198);
        ctx.closePath();

        const neckGrad = ctx.createLinearGradient(hx - 12, hy + 20, cx + 18, 198);
        neckGrad.addColorStop(0, '#6a7070');
        neckGrad.addColorStop(0.45, '#34383a');
        neckGrad.addColorStop(1, '#121416');
        ctx.fillStyle = neckGrad;
        ctx.fill();

        // 首筋に浮き出た不気味な筋張り
        ctx.strokeStyle = 'rgba(154, 164, 166, 0.34)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(cx - 10, 194);
        ctx.quadraticCurveTo(cx - 12, 174, hx - 2, hy + 26);
        ctx.stroke();

        // 2. 大きく傾いた異形の頭部（顎が外れて縦に引き伸ばされたシルエット）
        ctx.translate(hx, hy);
        ctx.rotate(tilt);

        // 死蝋色に沈んだ縦長の顔輪郭（顎がガクッと下に外れている）
        ctx.beginPath();
        ctx.moveTo(0, -48);
        ctx.bezierCurveTo(28, -48, 35, -20, 32, 10);
        ctx.bezierCurveTo(30, 34, 24, 58, 13, 68);
        ctx.bezierCurveTo(5, 74, -5, 74, -13, 68);
        ctx.bezierCurveTo(-24, 58, -30, 34, -32, 10);
        ctx.bezierCurveTo(-35, -20, -28, -48, 0, -48);
        ctx.closePath();

        const paleGrad = ctx.createRadialGradient(-9, -12, 5, 2, 6, 70);
        paleGrad.addColorStop(0, '#b2b9b6');
        paleGrad.addColorStop(0.36, '#848b89');
        paleGrad.addColorStop(0.72, '#4a5052');
        paleGrad.addColorStop(1, '#181b1e');
        ctx.fillStyle = paleGrad;
        ctx.fill();

        ctx.save();
        try {
            ctx.clip();

            // 頬の極端なやつれ影
            const drawHollow = (gx, gy, rx, ry, a) => {
                const hg = ctx.createRadialGradient(gx, gy, 1, gx, gy, Math.max(rx, ry));
                hg.addColorStop(0, `rgba(10, 12, 15, ${a})`);
                hg.addColorStop(1, 'rgba(10, 12, 15, 0)');
                ctx.fillStyle = hg;
                ctx.beginPath();
                ctx.ellipse(gx, gy, rx, ry, 0, 0, Math.PI * 2);
                ctx.fill();
            };
            drawHollow(-24, 24, 12, 24, 0.70);
            drawHollow(25, 22, 13, 26, 0.78);

            // 深く落ち窪んだ真っ黒な空洞眼窩＋奥に光る焦点の合わない極小の白点
            const drawVoidEye = (ex, ey, isLeft) => {
                const sg = ctx.createRadialGradient(ex, ey, 2, ex, ey, 16);
                sg.addColorStop(0, 'rgba(2, 3, 5, 0.98)');
                sg.addColorStop(0.55, 'rgba(8, 10, 14, 0.92)');
                sg.addColorStop(0.84, 'rgba(20, 24, 28, 0.42)');
                sg.addColorStop(1, 'rgba(20, 24, 28, 0)');
                ctx.fillStyle = sg;
                ctx.beginPath();
                ctx.ellipse(ex, ey, 14.5, 13.5, isLeft ? -0.14 : 0.14, 0, Math.PI * 2);
                ctx.fill();

                // 眼窩の純黒コア
                ctx.fillStyle = '#020204';
                ctx.beginPath();
                ctx.ellipse(ex, ey, 9.6, 10.6, isLeft ? -0.12 : 0.12, 0, Math.PI * 2);
                ctx.fill();

                // 暗闇の奥に浮かぶ極小の焦点が合わない白点（左はやや上、右はやや外寄り）
                const px = ex + (isLeft ? -1.4 : 2.0);
                const py = ey + (isLeft ? -1.8 : 1.2);
                const glow = ctx.createRadialGradient(px, py, 0.5, px, py, 6.5);
                glow.addColorStop(0, 'rgba(242, 250, 255, 0.92)');
                glow.addColorStop(0.45, 'rgba(190, 220, 232, 0.32)');
                glow.addColorStop(1, 'rgba(190, 220, 232, 0)');
                ctx.fillStyle = glow;
                ctx.beginPath();
                ctx.arc(px, py, 6.5, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#f8fdff';
                ctx.beginPath();
                ctx.arc(px, py, 1.9, 0, Math.PI * 2);
                ctx.fill();
            };

            drawVoidEye(-13.5, -10, true);
            drawVoidEye(13.5, -8.5, false);

            // 鼻筋の鋭い骨張り＋鼻孔の暗い穴
            ctx.strokeStyle = 'rgba(196, 206, 204, 0.44)';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(-0.5, -10);
            ctx.lineTo(0, 7);
            ctx.stroke();

            ctx.fillStyle = '#07080a';
            ctx.beginPath();
            ctx.ellipse(-3.4, 8.8, 2.2, 1.6, -0.25, 0, Math.PI * 2);
            ctx.ellipse(3.4, 8.8, 2.2, 1.6, 0.25, 0, Math.PI * 2);
            ctx.fill();

            // 顎が外れて縦に大きく裂けた真っ黒な大口（鼻下〜顎先まで裂開）
            ctx.beginPath();
            ctx.moveTo(-17, 22);
            ctx.bezierCurveTo(-22, 34, -20, 56, -10, 66);
            ctx.quadraticCurveTo(0, 72, 10, 66);
            ctx.bezierCurveTo(20, 56, 22, 34, 17, 22);
            ctx.quadraticCurveTo(0, 14, -17, 22);
            ctx.closePath();

            const mouthGrad = ctx.createRadialGradient(0, 44, 4, 0, 44, 30);
            mouthGrad.addColorStop(0, '#020102');
            mouthGrad.addColorStop(0.68, '#0c0305');
            mouthGrad.addColorStop(1, '#26080c');
            ctx.fillStyle = mouthGrad;
            ctx.fill();

            // 引き裂かれた口角の深い裂傷ライン
            ctx.strokeStyle = 'rgba(32, 6, 10, 0.88)';
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(-16, 22);
            ctx.lineTo(-24, 15);
            ctx.moveTo(16, 22);
            ctx.lineTo(24, 15);
            ctx.stroke();

            // 口の上下に並ぶ細く不揃いな黄白色の歯列（実写ホラーの不気味さ）
            const topTeeth = [-12, -8, -4.2, -0.5, 3.4, 7.6, 11.8];
            for (let i = 0; i < topTeeth.length; i++) {
                const tx = topTeeth[i];
                const tLen = 5.5 + ((i * 5) % 4) * 1.4;
                const tW = 1.6 + (i % 2) * 0.4;
                ctx.fillStyle = (i % 2 === 0) ? '#b8b8ae' : '#96968c';
                ctx.beginPath();
                ctx.moveTo(tx - tW, 19.5);
                ctx.lineTo(tx, 19.5 + tLen);
                ctx.lineTo(tx + tW, 19.5);
                ctx.closePath();
                ctx.fill();
            }

            const botTeeth = [-10.5, -6.5, -2.5, 1.8, 6.0, 10.0];
            for (let i = 0; i < botTeeth.length; i++) {
                const tx = botTeeth[i];
                const tLen = 4.8 + ((i * 3) % 4) * 1.2;
                const tW = 1.5 + (i % 2) * 0.35;
                ctx.fillStyle = (i % 2 === 0) ? '#a8a89e' : '#85857c';
                ctx.beginPath();
                ctx.moveTo(tx - tW, 66.5);
                ctx.lineTo(tx, 66.5 - tLen);
                ctx.lineTo(tx + tW, 66.5);
                ctx.closePath();
                ctx.fill();
            }

            // 右頬側への濃いシェード
            const rShade = ctx.createLinearGradient(10, 0, 36, 0);
            rShade.addColorStop(0, 'rgba(4, 5, 7, 0)');
            rShade.addColorStop(1, 'rgba(4, 5, 7, 0.74)');
            ctx.fillStyle = rShade;
            ctx.fillRect(10, -50, 28, 126);
        } finally {
            ctx.restore();
        }

        // 3. 乱れて額へ垂れた黒髪（元のサラリーマン短髪が崩れた質感）
        ctx.beginPath();
        ctx.moveTo(-32, -2);
        ctx.bezierCurveTo(-37, -26, -27, -51, 0, -51);
        ctx.bezierCurveTo(27, -51, 37, -26, 32, -2);
        ctx.lineTo(27, -18);
        ctx.quadraticCurveTo(16, -32, 4, -26);
        ctx.quadraticCurveTo(-8, -34, -20, -24);
        ctx.closePath();
        ctx.fillStyle = '#0e0f12';
        ctx.fill();

        // 額〜目元へ垂れ落ちた数本の乱れ髪
        ctx.strokeStyle = 'rgba(10, 11, 14, 0.90)';
        ctx.lineCap = 'round';
        const messyHair = [
            [-18, -36, -24, -18, -20, -2, 1.8],
            [-8,  -38, -10, -22, -6,  -8, 1.3],
            [6,   -38,  10, -22,  14, -6, 1.4],
            [18,  -34,  24, -16,  22,  4, 1.8]
        ];
        for (let i = 0; i < messyHair.length; i++) {
            const h = messyHair[i];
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
 * スーツの細かい生地感・汚れ・ピクセル単位の監視カメラ風フィルムグレインを焼き込む
 * （起動初回のみ1回実行・透明領域はスキップして輪郭を清潔に保持）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {number} seed
 * @param {boolean} isMonster
 */
function bakeSuitAndCctvGrain(ctx, w, h, seed, isMonster) {
    const rng = createSeededRng(seed);

    // 1. シルエット内側のみに微細な監視カメラ明暗ムラ・生地ノイズを重ねる（source-atop）
    ctx.save();
    try {
        ctx.globalCompositeOperation = 'source-atop';

        const blotchCount = isMonster ? 44 : 28;
        for (let i = 0; i < blotchCount; i++) {
            const bx = 74 + rng() * 236;
            const by = 80 + rng() * 476;
            const rx = 5 + rng() * 20;
            const ry = 7 + rng() * 26;
            const isLight = rng() > 0.60;
            ctx.fillStyle = isLight
                ? `rgba(176, 184, 188, ${0.015 + rng() * 0.028})`
                : `rgba(4, 5, 7, ${0.045 + rng() * (isMonster ? 0.12 : 0.07)})`;
            ctx.beginPath();
            ctx.ellipse(bx, by, rx, ry, (rng() - 0.5) * 1.0, 0, Math.PI * 2);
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
            const grainAmp = isMonster ? (lum > 160 ? 10 : 17) : (lum > 150 ? 9 : 14);
            const noise = ((rng() - 0.5) * 2 * grainAmp) | 0;

            // 低照度監視カメラ特有のわずかな退色冷灰トーンへ統一
            const r = data[i] + noise - (isMonster ? 1 : 0);
            const g = data[i + 1] + noise;
            const b = data[i + 2] + noise + (isMonster ? 1 : 0);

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
 * @param {boolean} isMonster false: 変貌前サラリーマン(human) / true: 変貌後顎裂け化け物(monster)
 * @returns {HTMLCanvasElement|null}
 */
function buildRealMimicCanvas(isMonster) {
    if (typeof document === 'undefined') return null;

    const canvas = document.createElement('canvas');
    canvas.width = REAL3_ART_WIDTH;
    canvas.height = REAL3_ART_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const cx = REAL3_ART_WIDTH * 0.5;

    ctx.save();
    try {
        ctx.clearRect(0, 0, REAL3_ART_WIDTH, REAL3_ART_HEIGHT);

        // 奥から手前へ立体レイヤー順に描画
        drawTrousersAndShoes(ctx, cx, isMonster);
        if (isMonster) {
            drawMonsterExtendedArms(ctx, cx);
        } else {
            drawHumanArmsAndBriefcase(ctx, cx);
        }
        drawSuitTorso(ctx, cx, isMonster);
        if (isMonster) {
            drawMonsterSplitJawHead(ctx, cx);
        } else {
            drawHumanHead(ctx, cx);
        }

        // 生地質感と監視カメラ風フィルムグレインを1回限り焼き込み
        bakeSuitAndCctvGrain(
            ctx,
            REAL3_ART_WIDTH,
            REAL3_ART_HEIGHT,
            isMonster ? 77213 : 41957,
            isMonster
        );
    } finally {
        ctx.restore();
    }

    return canvas;
}

/**
 * 高精細焼き込み済みのリアル擬態＆リアル人間共用テクスチャ一式を取得する
 * （初回のみ生成・以降はキャッシュ即返却）
 * @returns {{
 *   human: HTMLCanvasElement|null,
 *   monster: HTMLCanvasElement|null,
 *   width: number,
 *   height: number,
 *   ready: boolean
 * }}
 */
export function getRealMimicArt() {
    if (cachedMimicArtBundle) {
        return cachedMimicArtBundle;
    }

    try {
        const human = buildRealMimicCanvas(false);
        const monster = buildRealMimicCanvas(true);
        cachedMimicArtBundle = {
            human,
            monster,
            width: REAL3_ART_WIDTH,
            height: REAL3_ART_HEIGHT,
            ready: Boolean(human && monster)
        };
    } catch (err) {
        console.warn('[MonsterReal3Art] Failed to bake offscreen texture:', err);
        cachedMimicArtBundle = {
            human: null,
            monster: null,
            width: REAL3_ART_WIDTH,
            height: REAL3_ART_HEIGHT,
            ready: false
        };
    }

    return cachedMimicArtBundle;
}