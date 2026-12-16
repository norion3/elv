/**
 * monster_real4_art.js
 * @version v12.0 (Unified Randomization, Sprinter Face & Female Hair/Coat Separation - Phase 4)
 * @changes
 *   - [v12.0] リアル女性の胸元ハイネックインナーを暗黒(#191b20)から明るいアイボリー系ニット(human: #c4bfb6 → #76726b / monster: 汚れて沈んだ #9c9992 → #5c5b58)へ変更し、黒髪セミロングと首元の同化を解消（メタ読み0%維持・他の描画は無変更）
 *   - [v10.0] (Real Woman & Real Woman Mimic Pair - Phase 3)
 *            - リアル女性擬態(realWomanMimic: 女性に化けた異質な化け物)および本物のリアル女性(realWoman)共用の高精細オフスクリーン焼き込みアートモジュールを新規作成
 *            - import.meta.url クエリ自動伝播(_Q + Top-Level await import)対応により、main.js の APP_VER からキャッシュ統一を自動継承
 *            - 起動初回のみ 384x576px のオフスクリーンCanvasへ2ポーズ(human: 淡灰褐色ロングトレンチコート・暗いインナー・黒髪セミロング・小さめハンドバッグ・助けを求める挙手の普通の女性 / monster: カバン無し左右対称ベース・顔にかぶさる濡れた長い黒髪・充血見開き白目＆焦点の合わない極小黒瞳・耳元まで横に大きく裂けた笑顔＆歯列・青白く伸びた両腕の化け物形態)を高精細焼き込みキャッシュ（合計VRAM 約1.76MB・描画時GCゼロ）
 *            - 足底 y=558・頭頂 y≈88 の比率へ精密設計し、2D女性と自然に調和する体格および変貌後左右窓反転時の違和感ゼロを両立（ctx.shadowBlur完全不使用・try-finally保護・監視カメラ風フィルムグレイン焼き込み）
 *
 * 責務：リアル女性擬態(realWomanMimic)および本物のリアル女性(realWoman)のデフォルト高精細テクスチャ（変貌前トレンチコート女性／変貌後口裂け笑顔化け物）の1回限り生成・キャッシュ提供
 */

const _Q = new URL(import.meta.url).search;
const { clamp } = await import(`./constants.js${_Q}`);

/** 焼き込みテクスチャの固定解像度（384 x 576 px ≒ 0.88 MB / 枚） */
export const REAL4_ART_WIDTH = 384;
export const REAL4_ART_HEIGHT = 576;

/** monster_real4.js が足元接地・ジャンプスケア顔ズーム中心を精密計算するための基準アンカー比率 */
export const REAL4_ART_ANCHOR = Object.freeze({
    footYRatio: 558 / 576,
    humanHeadXRatio: 192 / 384,
    humanHeadYRatio: 136 / 576,
    monsterHeadXRatio: 184 / 384,
    monsterHeadYRatio: 142 / 576,
    monsterTiltRad: -0.26
});

/** 1回限り生成して使い回すキャッシュ（毎フレームのCanvas生成・GCを完全防止） */
let cachedWomanArtBundle = null;

/**
 * 決定論的疑似乱数生成器（xorshift32：毎起動で安定した高品質グレインを生成）
 * @param {number} seed
 * @returns {() => number} 0..1
 */
function createSeededRng(seed) {
    let s = (seed | 0) || 8821;
    return () => {
        s ^= s << 13;
        s ^= s >>> 17;
        s ^= s << 5;
        return ((s >>> 0) / 4294967296);
    };
}

/**
 * 後ろ髪（肩〜背中側へ垂れる黒髪セミロング／変貌後は乱れて長く垂れる濡れ黒髪）を描画する
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {boolean} isMonster
 */
function drawBackHair(ctx, cx, isMonster) {
    ctx.save();
    try {
        if (!isMonster) {
            // 変貌前：肩〜鎖骨付近で自然に内巻きになる黒髪セミロング
            ctx.beginPath();
            ctx.moveTo(cx - 34, 114);
            ctx.bezierCurveTo(cx - 44, 154, cx - 46, 198, cx - 38, 224);
            ctx.quadraticCurveTo(cx - 18, 234, cx, 232);
            ctx.quadraticCurveTo(cx + 18, 234, cx + 38, 224);
            ctx.bezierCurveTo(cx + 46, 198, cx + 44, 154, cx + 34, 114);
            ctx.closePath();

            const backHairGrad = ctx.createLinearGradient(cx - 42, 114, cx + 42, 232);
            backHairGrad.addColorStop(0, '#222226');
            backHairGrad.addColorStop(0.45, '#121316');
            backHairGrad.addColorStop(1, '#08090b');
            ctx.fillStyle = backHairGrad;
            ctx.fill();
        } else {
            // 変貌後：左右対称ベースで肩下まで不揃いに長く垂れ下がる濡れた黒髪
            ctx.beginPath();
            ctx.moveTo(cx - 42, 118);
            ctx.bezierCurveTo(cx - 58, 174, cx - 56, 238, cx - 44, 286);
            ctx.lineTo(cx - 26, 266);
            ctx.lineTo(cx - 10, 292);
            ctx.lineTo(cx + 8, 270);
            ctx.lineTo(cx + 26, 294);
            ctx.lineTo(cx + 44, 284);
            ctx.bezierCurveTo(cx + 56, 236, cx + 58, 174, cx + 42, 118);
            ctx.closePath();

            ctx.fillStyle = '#090a0d';
            ctx.fill();
        }
    } finally {
        ctx.restore();
    }
}

/**
 * コート裾の下から覗く黒タイツの脚と暗いパンプス／ブーツを描画する（足底 y = 558 接地）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {boolean} isMonster
 */
function drawLegsAndShoes(ctx, cx, isMonster) {
    ctx.save();
    try {
        const legSpread = isMonster ? 24 : 20;

        const drawLeg = (topX, ankleX, isLeft) => {
            ctx.beginPath();
            ctx.moveTo(topX - 16, 422);
            ctx.lineTo(topX + 16, 422);
            ctx.lineTo(ankleX + 10, 536);
            ctx.lineTo(ankleX - 10, 536);
            ctx.closePath();

            const legGrad = ctx.createLinearGradient(topX - 16, 422, topX + 16, 536);
            if (isLeft) {
                legGrad.addColorStop(0, '#2a2c32');
                legGrad.addColorStop(0.5, '#17191d');
                legGrad.addColorStop(1, '#0b0c0f');
            } else {
                legGrad.addColorStop(0, '#212328');
                legGrad.addColorStop(0.5, '#131518');
                legGrad.addColorStop(1, '#08090c');
            }
            ctx.fillStyle = legGrad;
            ctx.fill();

            // 脛のわずかな立体ハイライト
            ctx.strokeStyle = isLeft ? 'rgba(148, 156, 166, 0.18)' : 'rgba(122, 130, 140, 0.12)';
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(topX - 3, 434);
            ctx.lineTo(ankleX - 2, 532);
            ctx.stroke();
        };

        drawLeg(cx - 17, cx - legSpread, true);
        drawLeg(cx + 17, cx + legSpread, false);

        // 暗いローヒールパンプス／ショートブーツ（足底 y = 558 に厳密接地）
        const drawShoe = (sx, sideSign) => {
            ctx.beginPath();
            ctx.moveTo(sx - 11, 532);
            ctx.lineTo(sx + 11, 532);
            ctx.bezierCurveTo(sx + 15 + sideSign * 4, 543, sx + 15 + sideSign * 6, 557, sx + 9 + sideSign * 4, 558);
            ctx.lineTo(sx - 12 + sideSign * 2, 558);
            ctx.bezierCurveTo(sx - 15, 556, sx - 14, 543, sx - 11, 532);
            ctx.closePath();

            const shoeGrad = ctx.createLinearGradient(sx - 14, 532, sx + 14, 558);
            shoeGrad.addColorStop(0, '#27292e');
            shoeGrad.addColorStop(0.45, '#121317');
            shoeGrad.addColorStop(1, '#060709');
            ctx.fillStyle = shoeGrad;
            ctx.fill();

            ctx.fillStyle = 'rgba(170, 178, 188, 0.22)';
            ctx.beginPath();
            ctx.ellipse(sx + sideSign * 1.5, 545, 5.5, 2.2, sideSign * 0.15, 0, Math.PI * 2);
            ctx.fill();
        };

        drawShoe(cx - legSpread, -1);
        drawShoe(cx + legSpread, 1);
    } finally {
        ctx.restore();
    }
}

/**
 * 淡灰褐色のロングトレンチコート・明るいアイボリー系ハイネックインナー・ウエストベルト・ドレープを描画する
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {boolean} isMonster
 */
function drawTrenchCoatTorso(ctx, cx, isMonster) {
    ctx.save();
    try {
        const shoulderY = isMonster ? 196 : 192;
        const waistY = 304;
        const hemY = 456;

        // 1. ロングトレンチコート本体シルエット（肩は華奢に、ウエストを絞り、膝下へ美しく広がるAライン）
        ctx.beginPath();
        ctx.moveTo(cx - 20, shoulderY - 4);
        ctx.bezierCurveTo(cx - 46, shoulderY + 3, cx - 58, shoulderY + 14, cx - 60, shoulderY + 36);
        ctx.lineTo(cx - 48, waistY);
        ctx.bezierCurveTo(cx - 64, 362, cx - 78, 412, cx - 84, hemY);
        ctx.quadraticCurveTo(cx - 42, hemY + 10, cx, hemY + 6);
        ctx.quadraticCurveTo(cx + 42, hemY + 10, cx + 84, hemY);
        ctx.bezierCurveTo(cx + 78, 412, cx + 64, 362, cx + 48, waistY);
        ctx.lineTo(cx + 60, shoulderY + 36);
        ctx.bezierCurveTo(cx + 58, shoulderY + 14, cx + 46, shoulderY + 3, cx + 20, shoulderY - 4);
        ctx.closePath();

        // 淡灰褐色（監視カメラ下で退色したベージュグレー）の立体グラデーション
        const coatGrad = ctx.createLinearGradient(cx - 84, shoulderY, cx + 84, hemY);
        if (isMonster) {
            coatGrad.addColorStop(0, '#6a655e');
            coatGrad.addColorStop(0.30, '#4f4c47');
            coatGrad.addColorStop(0.66, '#32312e');
            coatGrad.addColorStop(1, '#191a1b');
        } else {
            coatGrad.addColorStop(0, '#857d73');
            coatGrad.addColorStop(0.30, '#6a635b');
            coatGrad.addColorStop(0.66, '#47433e');
            coatGrad.addColorStop(1, '#262423');
        }
        ctx.fillStyle = coatGrad;
        ctx.fill();

        // コート内部の立体ドレープ・陰影・襟・ベルトをクリップ描画
        ctx.save();
        try {
            ctx.clip();

            // 裾に向かって広がる縦ドレープの陰影
            const folds = [
                { x0: cx - 34, x1: cx - 58, w: 24, dark: 0.42, light: 0.16 },
                { x0: cx - 10, x1: cx - 16, w: 22, dark: 0.46, light: 0.14 },
                { x0: cx + 14, x1: cx + 22, w: 22, dark: 0.48, light: 0.11 },
                { x0: cx + 36, x1: cx + 60, w: 24, dark: 0.56, light: 0.08 }
            ];
            for (let i = 0; i < folds.length; i++) {
                const f = folds[i];
                const fg = ctx.createLinearGradient(f.x0 - f.w * 0.5, waistY, f.x1 + f.w * 0.5, waistY + 10);
                fg.addColorStop(0, 'rgba(0, 0, 0, 0)');
                fg.addColorStop(0.34, `rgba(210, 206, 198, ${f.light})`);
                fg.addColorStop(0.66, `rgba(10, 10, 12, ${f.dark})`);
                fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
                ctx.fillStyle = fg;
                ctx.beginPath();
                ctx.moveTo(f.x0 - f.w * 0.5, waistY - 12);
                ctx.lineTo(f.x0 + f.w * 0.5, waistY - 12);
                ctx.lineTo(f.x1 + f.w * 0.68, hemY + 16);
                ctx.lineTo(f.x1 - f.w * 0.68, hemY + 16);
                ctx.closePath();
                ctx.fill();
            }

            // 裾の湿気・影の落ち込み
            const hemShade = ctx.createLinearGradient(0, 396, 0, hemY + 12);
            hemShade.addColorStop(0, 'rgba(8, 8, 10, 0)');
            hemShade.addColorStop(1, 'rgba(8, 8, 10, 0.52)');
            ctx.fillStyle = hemShade;
            ctx.fillRect(cx - 90, 396, 180, 74);

            // 右側の深い環境シェード
            const rShade = ctx.createLinearGradient(cx + 28, 220, cx + 86, 220);
            rShade.addColorStop(0, 'rgba(8, 8, 10, 0)');
            rShade.addColorStop(1, 'rgba(8, 8, 10, 0.58)');
            ctx.fillStyle = rShade;
            ctx.fillRect(cx + 28, shoulderY, 62, hemY - shoulderY + 16);

            // 左肩〜左裾の冷たい蛍光灯リムライト
            ctx.strokeStyle = 'rgba(218, 218, 212, 0.36)';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(cx - 20, shoulderY - 3);
            ctx.bezierCurveTo(cx - 46, shoulderY + 4, cx - 57, shoulderY + 15, cx - 59, shoulderY + 36);
            ctx.lineTo(cx - 47, waistY);
            ctx.bezierCurveTo(cx - 63, 362, cx - 77, 412, cx - 83, hemY);
            ctx.stroke();

            // 胸部ストームフラップ（トレンチコート特有の左右重ね布ライン）
            ctx.strokeStyle = 'rgba(18, 17, 18, 0.44)';
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(cx - 56, 254);
            ctx.quadraticCurveTo(cx - 28, 266, cx - 6, 258);
            ctx.moveTo(cx + 56, 254);
            ctx.quadraticCurveTo(cx + 28, 266, cx + 6, 258);
            ctx.stroke();
        } finally {
            ctx.restore();
        }

        // 2. 明るいアイボリー系ハイネックインナー（胸元のVゾーン・黒髪セミロングと首元の同化を解消）
        ctx.beginPath();
        ctx.moveTo(cx - 20, shoulderY - 4);
        ctx.lineTo(cx + 20, shoulderY - 4);
        ctx.lineTo(cx + 4, 276);
        ctx.lineTo(cx - 4, 276);
        ctx.closePath();

        const innerGrad = ctx.createLinearGradient(cx - 20, shoulderY, cx + 20, 276);
        if (isMonster) {
            innerGrad.addColorStop(0, '#9c9992');
            innerGrad.addColorStop(0.5, '#7c7a74');
            innerGrad.addColorStop(1, '#5c5b58');
        } else {
            innerGrad.addColorStop(0, '#c4bfb6');
            innerGrad.addColorStop(0.5, '#9e9a92');
            innerGrad.addColorStop(1, '#76726b');
        }
        ctx.fillStyle = innerGrad;
        ctx.fill();

        // 3. トレンチコートの大きめな左右の襟（ラペル）
        const drawLapel = (sideSign) => {
            ctx.beginPath();
            ctx.moveTo(cx + sideSign * 20, shoulderY - 4);
            ctx.lineTo(cx + sideSign * 40, shoulderY + 18);
            ctx.lineTo(cx + sideSign * 30, shoulderY + 34);
            ctx.lineTo(cx + sideSign * 38, shoulderY + 42);
            ctx.lineTo(cx + sideSign * 4, 280);
            ctx.lineTo(cx + sideSign * 14, shoulderY + 32);
            ctx.closePath();

            ctx.fillStyle = isMonster
                ? (sideSign < 0 ? '#5c5852' : '#3d3b37')
                : (sideSign < 0 ? '#787067' : '#534e48');
            ctx.fill();
            ctx.strokeStyle = 'rgba(16, 15, 16, 0.62)';
            ctx.lineWidth = 1.6;
            ctx.stroke();
        };
        drawLapel(-1);
        drawLapel(1);

        // 4. 前立て合わせ目 ＆ ダブルボタン（2列×3個）
        ctx.strokeStyle = 'rgba(16, 15, 16, 0.65)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(cx, 276);
        ctx.lineTo(cx, hemY + 4);
        ctx.stroke();

        const btnRows = [268, 294, 336];
        for (let i = 0; i < btnRows.length; i++) {
            const by = btnRows[i];
            ctx.fillStyle = '#24201e';
            ctx.beginPath();
            ctx.arc(cx - 13, by, 3.6, 0, Math.PI * 2);
            ctx.arc(cx + 13, by, 3.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(165, 158, 148, 0.34)';
            ctx.lineWidth = 0.9;
            ctx.stroke();
        }

        // 5. ウエストベルト（バックル＋垂れ端／変貌後は左右対称に緩んで垂れる）
        ctx.fillStyle = isMonster ? '#3e3c38' : '#565049';
        ctx.fillRect(cx - 49, waistY - 5, 98, 12);
        ctx.strokeStyle = 'rgba(12, 11, 12, 0.72)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cx - 49, waistY - 5, 98, 12);

        // バックル枠
        ctx.strokeStyle = '#1e1b19';
        ctx.lineWidth = 2.4;
        ctx.strokeRect(cx - 7, waistY - 6, 14, 14);

        // ベルトの垂れ紐（humanは片側へ自然に、monsterは左右対称で少し緩んで垂れる）
        ctx.fillStyle = isMonster ? '#363431' : '#4d4841';
        if (!isMonster) {
            ctx.beginPath();
            ctx.moveTo(cx - 14, waistY + 6);
            ctx.lineTo(cx - 4, waistY + 6);
            ctx.lineTo(cx - 10, waistY + 56);
            ctx.lineTo(cx - 21, waistY + 52);
            ctx.closePath();
            ctx.fill();
        } else {
            ctx.beginPath();
            ctx.moveTo(cx - 16, waistY + 6);
            ctx.lineTo(cx - 7, waistY + 6);
            ctx.lineTo(cx - 14, waistY + 66);
            ctx.lineTo(cx - 24, waistY + 60);
            ctx.closePath();
            ctx.moveTo(cx + 16, waistY + 6);
            ctx.lineTo(cx + 7, waistY + 6);
            ctx.lineTo(cx + 14, waistY + 66);
            ctx.lineTo(cx + 24, waistY + 60);
            ctx.closePath();
            ctx.fill();
        }
    } finally {
        ctx.restore();
    }
}

/**
 * 変貌前ポーズ（human）の華奢な腕・助けを求める挙手・小さめハンドバッグを描画する
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 */
function drawWomanArmsAndHandbag(ctx, cx) {
    ctx.save();
    try {
        // --- 1. 画面右側（本人の左手）：下に垂らして小さめハンドバッグを持つ ---
        ctx.beginPath();
        ctx.moveTo(cx + 50, 200);
        ctx.bezierCurveTo(cx + 68, 214, cx + 76, 270, cx + 74, 336);
        ctx.lineTo(cx + 54, 338);
        ctx.bezierCurveTo(cx + 52, 282, cx + 48, 238, cx + 44, 214);
        ctx.closePath();

        const rightSleeveGrad = ctx.createLinearGradient(cx + 46, 200, cx + 78, 338);
        rightSleeveGrad.addColorStop(0, '#5a544d');
        rightSleeveGrad.addColorStop(0.55, '#3b3733');
        rightSleeveGrad.addColorStop(1, '#201e1d');
        ctx.fillStyle = rightSleeveGrad;
        ctx.fill();

        // 袖口ベルト
        ctx.fillStyle = '#332f2c';
        ctx.fillRect(cx + 54, 326, 20, 6);

        // バッグを持つ手
        ctx.fillStyle = '#9c8f87';
        ctx.beginPath();
        ctx.ellipse(cx + 64, 348, 7.8, 10, 0.06, 0, Math.PI * 2);
        ctx.fill();

        // 小さめダークレザーハンドバッグ（男性ビジネスバッグより丸みがありコンパクト）
        ctx.strokeStyle = '#1b1819';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(cx + 68, 362, 11, Math.PI, 0);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cx + 52, 365);
        ctx.lineTo(cx + 86, 364);
        ctx.bezierCurveTo(cx + 92, 386, cx + 92, 408, cx + 84, 418);
        ctx.lineTo(cx + 54, 418);
        ctx.bezierCurveTo(cx + 46, 408, cx + 46, 386, cx + 52, 365);
        ctx.closePath();

        const bagGrad = ctx.createLinearGradient(cx + 48, 364, cx + 90, 418);
        bagGrad.addColorStop(0, '#362d2c');
        bagGrad.addColorStop(0.5, '#211b1c');
        bagGrad.addColorStop(1, '#100d0e');
        ctx.fillStyle = bagGrad;
        ctx.fill();

        // バッグ金具の控えめな冷光
        ctx.strokeStyle = 'rgba(164, 156, 152, 0.24)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = 'rgba(196, 188, 174, 0.48)';
        ctx.beginPath();
        ctx.arc(cx + 69, 375, 2.8, 0, Math.PI * 2);
        ctx.fill();

        // --- 2. 画面左側（本人の右手）：胸〜肩横へ軽く上げて助けを求めるポーズ ---
        ctx.beginPath();
        ctx.moveTo(cx - 50, 200);
        ctx.bezierCurveTo(cx - 74, 218, cx - 88, 254, cx - 94, 274);
        ctx.lineTo(cx - 104, 212);
        ctx.lineTo(cx - 84, 206);
        ctx.lineTo(cx - 76, 248);
        ctx.bezierCurveTo(cx - 64, 234, cx - 56, 220, cx - 48, 212);
        ctx.closePath();

        const leftSleeveGrad = ctx.createLinearGradient(cx - 106, 200, cx - 48, 274);
        leftSleeveGrad.addColorStop(0, '#7c756c');
        leftSleeveGrad.addColorStop(0.45, '#58524c');
        leftSleeveGrad.addColorStop(1, '#2d2a28');
        ctx.fillStyle = leftSleeveGrad;
        ctx.fill();

        // 肘の布ジワ
        ctx.strokeStyle = 'rgba(16, 14, 15, 0.62)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(cx - 90, 266);
        ctx.quadraticCurveTo(cx - 82, 254, cx - 76, 246);
        ctx.stroke();

        // 華奢な右手のひら＆5本指（助けを求める自然な挙手）
        ctx.save();
        try {
            ctx.translate(cx - 96, 192);
            ctx.rotate(-0.14);

            const handGrad = ctx.createRadialGradient(-2, 0, 2, 0, 2, 14);
            handGrad.addColorStop(0, '#c6b7ae');
            handGrad.addColorStop(0.62, '#9a8c84');
            handGrad.addColorStop(1, '#584f4b');
            ctx.fillStyle = handGrad;
            ctx.beginPath();
            ctx.ellipse(0, 4, 8.8, 11.5, 0, 0, Math.PI * 2);
            ctx.fill();

            const fingers = [
                [-7, 3, -13, -5, 3.0],
                [-5, -5, -7, -19, 2.8],
                [-0.5, -7, -0.5, -23, 2.9],
                [3.5, -6, 4.5, -20, 2.7],
                [7, -2, 10, -14, 2.3]
            ];
            ctx.lineCap = 'round';
            for (let i = 0; i < fingers.length; i++) {
                const f = fingers[i];
                ctx.strokeStyle = '#786c66';
                ctx.lineWidth = f[4] + 0.9;
                ctx.beginPath();
                ctx.moveTo(f[0], f[1]);
                ctx.lineTo(f[2], f[3]);
                ctx.stroke();

                ctx.strokeStyle = '#b9aaa2';
                ctx.lineWidth = f[4] * 0.72;
                ctx.beginPath();
                ctx.moveTo(f[0] - 0.3, f[1]);
                ctx.lineTo(f[2] - 0.3, f[3]);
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
 * 変貌後ポーズ（monster）の左右対称・カバン無し・青白く異様に伸びた両腕と細長い指を描画する
 * ※左右対称ベースにすることで monster_real4.js 側の左右窓反転(flipX)でも破綻ゼロを保証
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 */
function drawMonsterPaleArms(ctx, cx) {
    ctx.save();
    try {
        const drawArm = (sideSign) => {
            // コート袖（少しめくれ上がるように肘下まで）
            ctx.beginPath();
            ctx.moveTo(cx + sideSign * 50, 202);
            ctx.bezierCurveTo(
                cx + sideSign * 76, 224,
                cx + sideSign * 88, 294,
                cx + sideSign * 90, 364
            );
            ctx.lineTo(cx + sideSign * 70, 366);
            ctx.bezierCurveTo(
                cx + sideSign * 68, 304,
                cx + sideSign * 58, 248,
                cx + sideSign * 44, 218
            );
            ctx.closePath();

            const sleeveGrad = ctx.createLinearGradient(
                cx + sideSign * 46, 202,
                cx + sideSign * 90, 364
            );
            sleeveGrad.addColorStop(0, sideSign < 0 ? '#625e57' : '#4a4742');
            sleeveGrad.addColorStop(0.55, '#312f2d');
            sleeveGrad.addColorStop(1, '#19191a');
            ctx.fillStyle = sleeveGrad;
            ctx.fill();

            // 袖口から異様に細長く伸び出た青白い前腕＆5本の指
            const wristX = cx + sideSign * 84;
            const wristY = 426;

            ctx.beginPath();
            ctx.moveTo(cx + sideSign * 73, 362);
            ctx.lineTo(cx + sideSign * 87, 362);
            ctx.lineTo(wristX + sideSign * 6, wristY);
            ctx.lineTo(wristX - sideSign * 6, wristY);
            ctx.closePath();

            const forearmGrad = ctx.createLinearGradient(wristX - 10, 362, wristX + 10, wristY);
            forearmGrad.addColorStop(0, '#9ba3a2');
            forearmGrad.addColorStop(0.55, '#687072');
            forearmGrad.addColorStop(1, '#313639');
            ctx.fillStyle = forearmGrad;
            ctx.fill();

            // 青白い手のひら
            const palmGrad = ctx.createRadialGradient(wristX - 1, wristY + 12, 2, wristX, wristY + 14, 15);
            palmGrad.addColorStop(0, '#a4acaa');
            palmGrad.addColorStop(0.6, '#656c6e');
            palmGrad.addColorStop(1, '#282c30');
            ctx.fillStyle = palmGrad;
            ctx.beginPath();
            ctx.ellipse(wristX, wristY + 13, 8.2, 13, sideSign * 0.08, 0, Math.PI * 2);
            ctx.fill();

            // 細長く垂れ下がる5本の青白い指（爪先だけわずかに暗い）
            const fingers = [
                [-6 * sideSign, 16, -12 * sideSign, 36, 2.6],
                [-3.5 * sideSign, 20, -6 * sideSign, 49, 2.7],
                [0, 21, 0, 54, 2.8],
                [3.5 * sideSign, 20, 6 * sideSign, 49, 2.6],
                [6 * sideSign, 17, 11 * sideSign, 39, 2.2]
            ];
            ctx.lineCap = 'round';
            for (let i = 0; i < fingers.length; i++) {
                const f = fingers[i];
                ctx.strokeStyle = '#1b1e22';
                ctx.lineWidth = f[4] + 1.2;
                ctx.beginPath();
                ctx.moveTo(wristX + f[0] * 0.5, wristY + 10);
                ctx.quadraticCurveTo(wristX + f[0], wristY + f[1], wristX + f[2], wristY + f[3]);
                ctx.stroke();

                ctx.strokeStyle = '#9aa2a0';
                ctx.lineWidth = f[4] * 0.66;
                ctx.beginPath();
                ctx.moveTo(wristX + f[0] * 0.5 - 0.4, wristY + 10);
                ctx.quadraticCurveTo(wristX + f[0] - 0.4, wristY + f[1], wristX + f[2] - 0.4, wristY + f[3]);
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
 * 変貌前ポーズ（human）の普通の女性の頭部（黒髪セミロング・自然な実写調の顔）を描画する
 * 頭頂 y ≈ 88 〜 顎下 y ≈ 180
 * @param {CanvasRenderingContext2D} ctx
 */
function drawHumanWomanHead(ctx) {
    const hx = REAL4_ART_WIDTH * REAL4_ART_ANCHOR.humanHeadXRatio;
    const hy = REAL4_ART_HEIGHT * REAL4_ART_ANCHOR.humanHeadYRatio;

    ctx.save();
    try {
        ctx.translate(hx, hy);

        // 1. 細い首（顎下の落ち影付き）
        const neckGrad = ctx.createLinearGradient(-12, 34, 12, 60);
        neckGrad.addColorStop(0, '#6a5f58');
        neckGrad.addColorStop(0.45, '#96877e');
        neckGrad.addColorStop(1, '#756860');
        ctx.fillStyle = neckGrad;
        ctx.fillRect(-12, 34, 24, 26);

        // 2. 柔らかな卵型の女性顔輪郭
        ctx.beginPath();
        ctx.moveTo(0, -44);
        ctx.bezierCurveTo(23, -44, 29, -20, 27, 4);
        ctx.bezierCurveTo(25, 22, 18, 35, 9, 41);
        ctx.bezierCurveTo(4, 44, -4, 44, -9, 41);
        ctx.bezierCurveTo(-18, 35, -25, 22, -27, 4);
        ctx.bezierCurveTo(-29, -20, -23, -44, 0, -44);
        ctx.closePath();

        // 蛍光灯下のやや青白い自然な女性肌トーン
        const skinGrad = ctx.createRadialGradient(-7, -7, 5, 2, 4, 50);
        skinGrad.addColorStop(0, '#ceb9ad');
        skinGrad.addColorStop(0.42, '#ab978c');
        skinGrad.addColorStop(0.76, '#7a6b63');
        skinGrad.addColorStop(1, '#443b37');
        ctx.fillStyle = skinGrad;
        ctx.fill();

        // 顔パーツを内側クリップして精密陰影描画
        ctx.save();
        try {
            ctx.clip();

            // 右頬側の自然な環境影
            const sideShade = ctx.createLinearGradient(8, 0, 30, 0);
            sideShade.addColorStop(0, 'rgba(18, 16, 18, 0)');
            sideShade.addColorStop(1, 'rgba(18, 16, 20, 0.50)');
            ctx.fillStyle = sideShade;
            ctx.fillRect(6, -46, 26, 94);

            // 前髪下の柔らかな落ち影
            const bangShade = ctx.createLinearGradient(0, -42, 0, -14);
            bangShade.addColorStop(0, 'rgba(14, 14, 16, 0.60)');
            bangShade.addColorStop(1, 'rgba(14, 14, 16, 0)');
            ctx.fillStyle = bangShade;
            ctx.fillRect(-30, -42, 60, 28);

            // 頬と鼻筋の控えめな蛍光灯ハイライト
            const drawLight = (lx, ly, rx, ry, a) => {
                const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, Math.max(rx, ry));
                lg.addColorStop(0, `rgba(238, 224, 214, ${a})`);
                lg.addColorStop(1, 'rgba(238, 224, 214, 0)');
                ctx.fillStyle = lg;
                ctx.beginPath();
                ctx.ellipse(lx, ly, rx, ry, 0, 0, Math.PI * 2);
                ctx.fill();
            };
            drawLight(-10, 7, 9, 6.5, 0.34);
            drawLight(9, 7, 7.5, 5.5, 0.22);

            // 自然でやや焦った目元・細めの眉
            const drawNaturalEye = (ex, ey, isLeft) => {
                const eg = ctx.createRadialGradient(ex, ey, 2, ex, ey, 10);
                eg.addColorStop(0, 'rgba(34, 28, 28, 0.36)');
                eg.addColorStop(1, 'rgba(34, 28, 28, 0)');
                ctx.fillStyle = eg;
                ctx.beginPath();
                ctx.ellipse(ex, ey + 1, 9, 6, 0, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#cfcbc5';
                ctx.beginPath();
                ctx.ellipse(ex, ey, 6.0, 3.6, 0, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#181414';
                ctx.beginPath();
                ctx.arc(ex, ey, 2.9, 0, Math.PI * 2);
                ctx.fill();

                // 生きている人間の瞳キャッチライト
                ctx.fillStyle = 'rgba(244, 248, 250, 0.78)';
                ctx.beginPath();
                ctx.arc(ex - 0.9, ey - 0.9, 0.9, 0, Math.PI * 2);
                ctx.fill();

                // まつ毛寄りの上瞼ライン
                ctx.strokeStyle = 'rgba(18, 15, 16, 0.88)';
                ctx.lineWidth = 1.7;
                ctx.beginPath();
                ctx.moveTo(ex - 6.6, ey + 0.2);
                ctx.quadraticCurveTo(ex, ey - 4.7, ex + 6.6, ey + 0.3);
                ctx.stroke();

                // 細めの困り眉（助けを求める表情）
                ctx.strokeStyle = 'rgba(24, 21, 22, 0.78)';
                ctx.lineWidth = 1.8;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(ex - 7.8, ey - 7.4 + (isLeft ? 1.4 : -1.0));
                ctx.quadraticCurveTo(ex, ey - 9.0, ex + 7.8, ey - 7.4 + (isLeft ? -1.0 : 1.4));
                ctx.stroke();
            };

            drawNaturalEye(-11.2, -3.8, true);
            drawNaturalEye(11.2, -3.8, false);

            // 繊細な鼻筋と鼻先影
            ctx.strokeStyle = 'rgba(226, 210, 200, 0.34)';
            ctx.lineWidth = 2.0;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-0.3, -4);
            ctx.lineTo(-0.1, 10.5);
            ctx.stroke();

            ctx.fillStyle = 'rgba(46, 36, 34, 0.36)';
            ctx.beginPath();
            ctx.ellipse(0, 12.6, 5.2, 2.2, 0, 0, Math.PI * 2);
            ctx.fill();

            // わずかに開いた自然な唇（「乗せてください！」と急いでいる表情）
            ctx.fillStyle = 'rgba(126, 74, 74, 0.84)';
            ctx.beginPath();
            ctx.moveTo(-7.8, 24.5);
            ctx.quadraticCurveTo(-3, 21.8, 0, 23.2);
            ctx.quadraticCurveTo(3, 21.8, 7.8, 24.5);
            ctx.quadraticCurveTo(0, 29.8, -7.8, 24.5);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#2d1719';
            ctx.beginPath();
            ctx.ellipse(0, 25.2, 4.8, 1.5, 0, 0, Math.PI * 2);
            ctx.fill();
        } finally {
            ctx.restore();
        }

        // 3. 黒髪セミロングの頭頂部・自然な斜め前髪・両サイドの髪
        ctx.beginPath();
        ctx.moveTo(-32, 34);
        ctx.bezierCurveTo(-35, 2, -34, -36, -12, -46);
        ctx.quadraticCurveTo(0, -50, 12, -46);
        ctx.bezierCurveTo(34, -36, 35, 2, 32, 34);
        ctx.lineTo(25, 26);
        ctx.bezierCurveTo(27, -2, 25, -22, 16, -26);
        ctx.quadraticCurveTo(4, -22, -4, -18);
        ctx.quadraticCurveTo(-14, -24, -22, -16);
        ctx.bezierCurveTo(-26, -2, -26, 12, -25, 26);
        ctx.closePath();

        const hairGrad = ctx.createLinearGradient(-34, -48, 34, 24);
        hairGrad.addColorStop(0, '#292a2e');
        hairGrad.addColorStop(0.45, '#15161a');
        hairGrad.addColorStop(1, '#08090c');
        ctx.fillStyle = hairGrad;
        ctx.fill();

        // 頭頂部の自然な天使の輪風ハイライト（監視カメラの冷光）
        ctx.strokeStyle = 'rgba(156, 166, 176, 0.24)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-16, -40);
        ctx.quadraticCurveTo(0, -45, 16, -40);
        ctx.stroke();
    } finally {
        ctx.restore();
    }
}

/**
 * 変貌後ポーズ（monster）の頭部を描画する
 * - 首をわずかに傾げ、死蝋色に沈んだ顔に「充血見開き白目＆焦点の合わない極小黒瞳」
 * - 耳元まで横に大きく裂けた不気味な笑顔＆細かい歯列
 * - 額〜頬へ張り付く濡れた長い黒髪
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 */
function drawMonsterSplitSmileHead(ctx, cx) {
    const hx = REAL4_ART_WIDTH * REAL4_ART_ANCHOR.monsterHeadXRatio;
    const hy = REAL4_ART_HEIGHT * REAL4_ART_ANCHOR.monsterHeadYRatio;
    const tilt = REAL4_ART_ANCHOR.monsterTiltRad;

    ctx.save();
    try {
        // 1. わずかに傾いで筋張った青白い首
        ctx.beginPath();
        ctx.moveTo(cx - 13, 200);
        ctx.quadraticCurveTo(cx - 14, 176, hx - 9, hy + 30);
        ctx.lineTo(hx + 14, hy + 26);
        ctx.quadraticCurveTo(cx + 10, 174, cx + 14, 200);
        ctx.closePath();

        const neckGrad = ctx.createLinearGradient(hx - 10, hy + 26, cx + 14, 200);
        neckGrad.addColorStop(0, '#787e7e');
        neckGrad.addColorStop(0.5, '#3b4042');
        neckGrad.addColorStop(1, '#15171a');
        ctx.fillStyle = neckGrad;
        ctx.fill();

        // 首筋の緊張した筋
        ctx.strokeStyle = 'rgba(168, 176, 178, 0.34)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - 8, 196);
        ctx.quadraticCurveTo(cx - 9, 176, hx - 2, hy + 32);
        ctx.stroke();

        // 2. 傾いた死蝋色の顔輪郭
        ctx.translate(hx, hy);
        ctx.rotate(tilt);

        ctx.beginPath();
        ctx.moveTo(0, -45);
        ctx.bezierCurveTo(25, -45, 31, -20, 29, 6);
        ctx.bezierCurveTo(27, 25, 20, 39, 10, 45);
        ctx.bezierCurveTo(4, 48, -4, 48, -10, 45);
        ctx.bezierCurveTo(-20, 39, -27, 25, -29, 6);
        ctx.bezierCurveTo(-31, -20, -25, -45, 0, -45);
        ctx.closePath();

        // 血の気を完全に失った死蝋色の青白い肌ベース
        const paleGrad = ctx.createRadialGradient(-8, -8, 5, 2, 4, 54);
        paleGrad.addColorStop(0, '#c2c9c7');
        paleGrad.addColorStop(0.38, '#959d9b');
        paleGrad.addColorStop(0.74, '#565d5f');
        paleGrad.addColorStop(1, '#1e2124');
        ctx.fillStyle = paleGrad;
        ctx.fill();

        ctx.save();
        try {
            ctx.clip();

            // 頬骨下のやつれた暗影
            const drawHollow = (gx, gy, rx, ry, a) => {
                const hg = ctx.createRadialGradient(gx, gy, 1, gx, gy, Math.max(rx, ry));
                hg.addColorStop(0, `rgba(12, 14, 17, ${a})`);
                hg.addColorStop(1, 'rgba(12, 14, 17, 0)');
                ctx.fillStyle = hg;
                ctx.beginPath();
                ctx.ellipse(gx, gy, rx, ry, 0, 0, Math.PI * 2);
                ctx.fill();
            };
            drawHollow(-23, 12, 10, 14, 0.56);
            drawHollow(24, 12, 11, 15, 0.64);

            // 充血して異様に見開かれた白目 ＆ 焦点の合わない極小黒瞳
            const drawStaringEye = (ex, ey, isLeft) => {
                // 目の周囲の深い暗紫色〜黒のクマ
                const sg = ctx.createRadialGradient(ex, ey, 3, ex, ey + 1, 14.5);
                sg.addColorStop(0, 'rgba(14, 10, 14, 0.90)');
                sg.addColorStop(0.58, 'rgba(26, 20, 24, 0.68)');
                sg.addColorStop(1, 'rgba(26, 20, 24, 0)');
                ctx.fillStyle = sg;
                ctx.beginPath();
                ctx.ellipse(ex, ey + 1, 13.5, 11.2, 0, 0, Math.PI * 2);
                ctx.fill();

                // 大きく見開かれた白目（端にほんのり暗赤の充血グラデーション）
                const scleraGrad = ctx.createRadialGradient(ex, ey, 2.5, ex, ey, 9.2);
                scleraGrad.addColorStop(0, '#eef3f2');
                scleraGrad.addColorStop(0.68, '#d4d9d8');
                scleraGrad.addColorStop(0.90, '#9c6266');
                scleraGrad.addColorStop(1, '#582026');
                ctx.fillStyle = scleraGrad;
                ctx.beginPath();
                ctx.ellipse(ex, ey, 8.6, 7.2, 0, 0, Math.PI * 2);
                ctx.fill();

                // 充血の極細血管線（目尻・目頭側）
                ctx.strokeStyle = 'rgba(132, 28, 36, 0.55)';
                ctx.lineWidth = 0.7;
                ctx.beginPath();
                ctx.moveTo(ex - 7.8, ey - 1.2);
                ctx.lineTo(ex - 4.4, ey - 0.5);
                ctx.moveTo(ex + 7.8, ey + 1.0);
                ctx.lineTo(ex + 4.5, ey + 0.4);
                ctx.stroke();

                // 焦点の合わない極小の黒瞳（左右わずかにズレてこちらを見据える不気味の谷）
                const px = ex + (isLeft ? -1.1 : 1.5);
                const py = ey + (isLeft ? -0.9 : 0.8);
                ctx.fillStyle = '#050507';
                ctx.beginPath();
                ctx.arc(px, py, 2.0, 0, Math.PI * 2);
                ctx.fill();

                // 見開いた目元の濃い縁取り
                ctx.strokeStyle = 'rgba(10, 9, 12, 0.92)';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.ellipse(ex, ey, 8.8, 7.4, 0, 0, Math.PI * 2);
                ctx.stroke();
            };

            drawStaringEye(-11.8, -7.2, true);
            drawStaringEye(12.2, -6.5, false);

            // 細く冷たい鼻筋＋暗い鼻孔
            ctx.strokeStyle = 'rgba(206, 214, 212, 0.36)';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(0, -6);
            ctx.lineTo(0, 7.5);
            ctx.stroke();

            ctx.fillStyle = '#0a0b0d';
            ctx.beginPath();
            ctx.ellipse(-2.8, 9.2, 1.8, 1.2, -0.2, 0, Math.PI * 2);
            ctx.ellipse(2.8, 9.2, 1.8, 1.2, 0.2, 0, Math.PI * 2);
            ctx.fill();

            // 耳元まで横に大きく裂けた不気味な笑顔（口裂け系・男性版の縦裂けと完全差別化）
            // 1. 頬を横切って耳元近くまで食い込む暗い血滲み＆裂傷の影
            ctx.strokeStyle = 'rgba(66, 12, 18, 0.88)';
            ctx.lineWidth = 3.2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-28, 13);
            ctx.quadraticCurveTo(-18, 25, 0, 27);
            ctx.quadraticCurveTo(18, 25, 28, 13);
            ctx.stroke();

            // 2. 横に大きく三日月状に裂け開いた真っ黒な笑顔の口腔
            ctx.beginPath();
            ctx.moveTo(-27.5, 13.5);
            ctx.quadraticCurveTo(0, 23.5, 27.5, 13.5);
            ctx.quadraticCurveTo(22, 33, 0, 35.5);
            ctx.quadraticCurveTo(-22, 33, -27.5, 13.5);
            ctx.closePath();

            const smileGrad = ctx.createRadialGradient(0, 25, 3, 0, 25, 28);
            smileGrad.addColorStop(0, '#040203');
            smileGrad.addColorStop(0.70, '#140407');
            smileGrad.addColorStop(1, '#3c0b12');
            ctx.fillStyle = smileGrad;
            ctx.fill();

            // 3. 裂けた口いっぱいにビッシリ並ぶ細かい白い歯列（不気味な満面の笑み）
            ctx.save();
            try {
                ctx.clip();

                // 上歯列カーブ
                ctx.fillStyle = '#d4d5ce';
                ctx.beginPath();
                ctx.moveTo(-26, 14);
                ctx.quadraticCurveTo(0, 24, 26, 14);
                ctx.lineTo(25, 21);
                ctx.quadraticCurveTo(0, 29.5, -25, 21);
                ctx.closePath();
                ctx.fill();

                // 下歯列カーブ
                ctx.fillStyle = '#c4c5be';
                ctx.beginPath();
                ctx.moveTo(-24, 25);
                ctx.quadraticCurveTo(0, 31.5, 24, 25);
                ctx.lineTo(22, 33);
                ctx.quadraticCurveTo(0, 37, -22, 33);
                ctx.closePath();
                ctx.fill();

                // 歯の間の細い黒い区切り線（11本）
                ctx.strokeStyle = 'rgba(18, 10, 12, 0.85)';
                ctx.lineWidth = 1.05;
                ctx.beginPath();
                for (let t = -5; t <= 5; t++) {
                    const tx = t * 4.4;
                    ctx.moveTo(tx, 14);
                    ctx.lineTo(tx * 0.94, 36);
                }
                // 上下の噛み合わせ隙間ライン
                ctx.moveTo(-26, 19.5);
                ctx.quadraticCurveTo(0, 29.5, 26, 19.5);
                ctx.stroke();
            } finally {
                ctx.restore();
            }

            // 裂けた口元の暗赤縁取り
            ctx.strokeStyle = 'rgba(42, 7, 12, 0.90)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(-27.5, 13.5);
            ctx.quadraticCurveTo(0, 23.5, 27.5, 13.5);
            ctx.quadraticCurveTo(22, 33, 0, 35.5);
            ctx.quadraticCurveTo(-22, 33, -27.5, 13.5);
            ctx.stroke();

            // 右頬側への濃い環境シェード
            const rShade = ctx.createLinearGradient(10, 0, 32, 0);
            rShade.addColorStop(0, 'rgba(6, 7, 9, 0)');
            rShade.addColorStop(1, 'rgba(6, 7, 9, 0.64)');
            ctx.fillStyle = rShade;
            ctx.fillRect(10, -48, 24, 98);
        } finally {
            ctx.restore();
        }

        // 3. 頭頂〜両頬へ乱れて覆いかぶさる濡れた長い黒髪
        ctx.beginPath();
        ctx.moveTo(-34, 48);
        ctx.bezierCurveTo(-38, 6, -36, -38, -12, -48);
        ctx.quadraticCurveTo(0, -52, 12, -48);
        ctx.bezierCurveTo(36, -38, 38, 6, 34, 48);
        ctx.lineTo(26, 36);
        ctx.bezierCurveTo(28, 2, 26, -24, 16, -29);
        ctx.quadraticCurveTo(0, -24, -16, -29);
        ctx.bezierCurveTo(-26, -24, -28, 2, -26, 36);
        ctx.closePath();
        ctx.fillStyle = '#0c0d10';
        ctx.fill();

        // 額・目元・頬へ張り付く湿った細い黒髪の束（見開き目と口裂け笑顔はしっかり視認させる）
        const wetStrands = [
            [-26, -36, -30, -4,  -28, 42, 2.2, 0.92],
            [-18, -42, -22, -16, -20, 26, 1.5, 0.86],
            [-6,  -44, -8,  -22, -4,  -4, 1.2, 0.80],
            [2,   -45,  5,  -20,  3,   4, 1.1, 0.76],
            [14,  -42,  20, -14,  22, 22, 1.5, 0.84],
            [25,  -36,  31, -2,   29, 44, 2.2, 0.92]
        ];
        ctx.lineCap = 'round';
        for (let i = 0; i < wetStrands.length; i++) {
            const w = wetStrands[i];
            ctx.strokeStyle = `rgba(9, 10, 13, ${w[7]})`;
            ctx.lineWidth = w[6];
            ctx.beginPath();
            ctx.moveTo(w[0], w[1]);
            ctx.quadraticCurveTo(w[2], w[3], w[4], w[5]);
            ctx.stroke();
        }
    } finally {
        ctx.restore();
    }
}

/**
 * コートの生地質感・湿気汚れ・ピクセル単位の監視カメラ風フィルムグレインを焼き込む
 * （起動初回のみ1回実行・透明領域はスキップして輪郭を清潔に保持）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {number} seed
 * @param {boolean} isMonster
 */
function bakeCoatAndCctvGrain(ctx, w, h, seed, isMonster) {
    const rng = createSeededRng(seed);

    // 1. シルエット内側のみに微細な監視カメラ明暗ムラ・生地ノイズを重ねる（source-atop）
    ctx.save();
    try {
        ctx.globalCompositeOperation = 'source-atop';

        const blotchCount = isMonster ? 44 : 28;
        for (let i = 0; i < blotchCount; i++) {
            const bx = 76 + rng() * 232;
            const by = 84 + rng() * 470;
            const rx = 5 + rng() * 20;
            const ry = 7 + rng() * 26;
            const isLight = rng() > 0.60;
            ctx.fillStyle = isLight
                ? `rgba(196, 194, 186, ${0.015 + rng() * 0.026})`
                : `rgba(5, 6, 8, ${0.045 + rng() * (isMonster ? 0.12 : 0.07)})`;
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
            const grainAmp = isMonster ? (lum > 175 ? 9 : 16) : (lum > 165 ? 8 : 13);
            const noise = ((rng() - 0.5) * 2 * grainAmp) | 0;

            const r = clamp(data[i] + noise - (isMonster ? 1 : 0), 0, 255) | 0;
            const g = clamp(data[i + 1] + noise, 0, 255) | 0;
            const b = clamp(data[i + 2] + noise + (isMonster ? 1 : 0), 0, 255) | 0;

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
 * @param {boolean} isMonster false: 変貌前トレンチコート女性(human) / true: 変貌後口裂け笑顔化け物(monster)
 * @returns {HTMLCanvasElement|null}
 */
function buildRealWomanCanvas(isMonster) {
    if (typeof document === 'undefined') return null;

    const canvas = document.createElement('canvas');
    canvas.width = REAL4_ART_WIDTH;
    canvas.height = REAL4_ART_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const cx = REAL4_ART_WIDTH * 0.5;

    ctx.save();
    try {
        ctx.clearRect(0, 0, REAL4_ART_WIDTH, REAL4_ART_HEIGHT);

        // 奥から手前へ立体レイヤー順に描画
        drawBackHair(ctx, cx, isMonster);
        drawLegsAndShoes(ctx, cx, isMonster);
        if (isMonster) {
            drawMonsterPaleArms(ctx, cx);
        } else {
            drawWomanArmsAndHandbag(ctx, cx);
        }
        drawTrenchCoatTorso(ctx, cx, isMonster);
        if (isMonster) {
            drawMonsterSplitSmileHead(ctx, cx);
        } else {
            drawHumanWomanHead(ctx);
        }

        // コート生地感と監視カメラ風フィルムグレインを1回限り焼き込み
        bakeCoatAndCctvGrain(
            ctx,
            REAL4_ART_WIDTH,
            REAL4_ART_HEIGHT,
            isMonster ? 84319 : 52673,
            isMonster
        );
    } finally {
        ctx.restore();
    }

    return canvas;
}

/**
 * 高精細焼き込み済みのリアル女性擬態＆本物リアル女性共用テクスチャ一式を取得する
 * （初回のみ生成・以降はキャッシュ即返却）
 * @returns {{
 *   human: HTMLCanvasElement|null,
 *   monster: HTMLCanvasElement|null,
 *   width: number,
 *   height: number,
 *   ready: boolean
 * }}
 */
export function getRealWomanArt() {
    if (cachedWomanArtBundle) {
        return cachedWomanArtBundle;
    }

    try {
        const human = buildRealWomanCanvas(false);
        const monster = buildRealWomanCanvas(true);
        cachedWomanArtBundle = {
            human,
            monster,
            width: REAL4_ART_WIDTH,
            height: REAL4_ART_HEIGHT,
            ready: Boolean(human && monster)
        };
    } catch (err) {
        console.warn('[MonsterReal4Art] Failed to bake offscreen texture:', err);
        cachedWomanArtBundle = {
            human: null,
            monster: null,
            width: REAL4_ART_WIDTH,
            height: REAL4_ART_HEIGHT,
            ready: false
        };
    }

    return cachedWomanArtBundle;
}