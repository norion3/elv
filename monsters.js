/**
 * monsters.js
 * @version v12.0 (Unified Randomization, Sprinter Face & Female Hair/Coat Separation - Phase 2)
 * @changes
 *   - [v12.0] 好評な透け感(globalAlpha)は一切変更せず、drawHuman() にて変貌前(!isRevealedMimic)の後ろ髪(long / bob)を「肩幅よりわずかに広い丸みのある背後髪(胴体・白シャツ襟の背後レイヤー)＋白シャツ襟(±0.055*unit)を絶対に塞がない左右の細いサイド髪束」の2層構造へ修正し、後ろ髪が胸・白襟を塗り潰して服とつながる表示バグを完全解消（変貌後・他エンティティ・ジャンプスケア描画は無変更）
 *   - [v11.0] (Plan B: Dynamic Randomization & Visual Polish - Phase 2)
 *            - 好評な透け感(globalAlpha)は一切変更せず、2D mimic(innerSign * 0.42 rad)および spiralMimic(innerSign * 0.36 rad)の hitGlass === true 時のみ左右窓(glassSide)に応じた内側首傾き補正を追加し、顔・渦とクモの巣ヒビ中心の位置ズレを解消（通常接近時および他の全描画は無変更）
 *   - [v4.0] (New Monsters: Drop Lurker & Sprinter - Phase 4)
 *            - 拡張描画モジュール(monsters_extra.js)の新化け物描画および新2系統ジャンプスケア演出を循環参照ゼロで外部登録・ディスパッチできる registerExtraMonsterRenderer() / registerExtraJumpscareRenderer() フックを追加
 *            - drawEntity() および drawJumpscare() に外部登録レジストリ優先参照・委譲ルートを追加（既存の全エンティティ描画・6系統ジャンプスケア描画は無変更）
 *   - [v3.0] (Real-Device Polish & Central Cache Buster - Phase 5)
 *            - constants.js の参照を import.meta.url クエリ自動伝播(_Q + Top-Level await import)へ移行し、今後の手動 ?v= 更新を永久に不要化
 *            - drawTallMonster のガラス前ポーズで首を窓の中央方向へ傾ける(左窓:+0.55rad / 右窓:-0.55rad)よう補正し、顔が金属枠裏へ隠れる幾何バグを解消
 *            - drawCrawler のガラス時 y 座標引き上げを 0.22 → 0.30*unit へ強化し、drawCeilingMonster のガラス時 ceilY を窓上枠に接地する 0.145*viewHeight へ補正
 *            - drawHatWoman のツバ下白い歯笑顔の視認性強化、drawSpiralMimic の渦周囲暗影コントラスト強化、drawSplitShadow の縦裂け開始深度 0.76 → 0.82 調整を実施
 *   - [v2.0] (5-Axis Horror Expansion - Phase 5)
 *            - 全モジュール統一キャッシュバスターに伴い constants.js の参照を ?v=2 へ更新
 *            - 新化け物3種(drawHatWoman: 白い帽子の化け物 / drawSpiralMimic: 顔が渦の化け物 / drawSplitShadow: 顔が裂ける化け物)を実装し MONSTER_RENDERERS へ登録
 *            - ガラス閉鎖時の静かな見守り(GLASS_BEHAVIOR.STARE)に対応し、drawEntity の震え抑止および tall / ghost / ceiling / hatWoman / splitShadow の静止凝視ポーズを実装
 *            - drawJumpscare を6系統固有演出(BITE / BLACKOUT_PEEK / RED_HAIR / SPIRAL_VOID / PALE_SMILE / SPLIT_STATIC)へ拡張（ctx.shadowBlur完全不使用・try-finally保護・GCゼロ）
 *   - [v1.0] (Initial Modular Architecture - Phase 5)
 *            - GRAVITYマスター設計書(v5.2.0)準拠のTier 2化け物・人間描画カタログを新規作成
 *            - ctx.shadowBlurを完全撤廃し、軽量な同心円半透明グロー描画(drawGlowCircle/drawGlowEllipse)へ置換
 *            - 一般人・擬態(変貌前後)・四つん這い・首折れ長身・赤い服・天井張り付き・ジャンプスケアの全描画をレジストリ化
 *            - 各化け物のガラス窓張り付き専用ポーズとtry-finally/NaN防護を実装
 *
 * 責務：全エンティティ（人間・各化け物）およびジャンプスケアのCanvas 2D描画カタログ提供・拡張描画ディスパッチ
 *       ※化け物の見た目改善・新種追加は本ファイルおよび monsters_extra.js のレジストリを中心に完結可能
 */

const _Q = new URL(import.meta.url).search;
const {
    ENTITY_KIND,
    GLASS_BEHAVIOR,
    JUMPSCARE_STYLE,
    MONSTER_JUMPSCARE_STYLE,
    clamp,
    shadeHexColor
} = await import(`./constants.js${_Q}`);

/**
 * ============================================================================
 * 発光・色・シェイプ描画の軽量ヘルパー群（ctx.shadowBlur 全面禁止準拠）
 * ============================================================================
 */

/**
 * 3重同心円の半透明グロー＋コア描画（ctx.shadowBlur代替・高フレームレート対応）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} coreR コア円の半径
 * @param {number} glowR 外側グローの最大半径
 * @param {string} coreColor コア色（例: '#ff2222'）
 * @param {string} glowRgb グローRGB（例: '255,34,34'）
 * @param {number} [alphaScale=1] 透明度係数
 */
export function drawGlowCircle(ctx, x, y, coreR, glowR, coreColor, glowRgb, alphaScale = 1) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(coreR) || coreR <= 0) {
        return;
    }
    const a = clamp(alphaScale, 0, 1);
    const outerR = Math.max(coreR * 1.5, glowR);

    // 外層グロー
    ctx.fillStyle = `rgba(${glowRgb},${0.14 * a})`;
    ctx.beginPath();
    ctx.arc(x, y, outerR, 0, Math.PI * 2);
    ctx.fill();

    // 中層グロー
    ctx.fillStyle = `rgba(${glowRgb},${0.30 * a})`;
    ctx.beginPath();
    ctx.arc(x, y, coreR + (outerR - coreR) * 0.48, 0, Math.PI * 2);
    ctx.fill();

    // 発光コア
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.arc(x, y, coreR, 0, Math.PI * 2);
    ctx.fill();
}

/**
 * 楕円形の半透明グロー＋コア描画（見開いた白目用・ctx.shadowBlur代替）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} rx
 * @param {number} ry
 * @param {number} glowPad
 * @param {string} coreColor
 * @param {string} glowRgb
 * @param {number} [alphaScale=1]
 */
export function drawGlowEllipse(ctx, x, y, rx, ry, glowPad, coreColor, glowRgb, alphaScale = 1) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || rx <= 0 || ry <= 0) {
        return;
    }
    const a = clamp(alphaScale, 0, 1);
    const pad = Math.max(1.5, glowPad);

    ctx.fillStyle = `rgba(${glowRgb},${0.16 * a})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx + pad, ry + pad, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(${glowRgb},${0.32 * a})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx + pad * 0.45, ry + pad * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
}

/**
 * アルキメデス螺旋（渦）を1パスで軽量描画するヘルパー（GCゼロ）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} maxR
 * @param {number} rotRad 回転角
 * @param {number} turns 周回数
 * @param {number} steps 分割数
 */
function strokeSpiralPath(ctx, cx, cy, maxR, rotRad, turns, steps) {
    if (!Number.isFinite(maxR) || maxR <= 0.5) return;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
        const ratio = i / steps;
        const ang = rotRad + ratio * Math.PI * 2 * turns;
        const rad = maxR * ratio;
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        if (i === 0) {
            ctx.moveTo(px, py);
        } else {
            ctx.lineTo(px, py);
        }
    }
    ctx.stroke();
}

/**
 * ============================================================================
 * 各エンティティ描画関数群
 * 引数シグネチャ統一: (ctx, p, ent, vis, viewHeight)
 * ============================================================================
 */

/**
 * 一般人および擬態モンスター（変貌前後）の描画
 * - isRevealedMimic = false：自然な一般人（近くで手を振る／締め出されるとガラスに両手を当てて叩く）
 * - isRevealedMimic = true ：首が折れ・腕が異様に伸び・顔が真っ暗に沈み白目と裂けた口が浮かぶ
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 * @param {boolean} isRevealedMimic
 */
export function drawHuman(ctx, p, ent, vis, viewHeight, isRevealedMimic) {
    const unit = viewHeight * 0.58 * p.scale;
    if (!Number.isFinite(unit) || unit <= 0.5) return;

    const bounce = isRevealedMimic
        ? (Math.random() - 0.5) * unit * 0.04
        : Math.abs(Math.sin(ent.phase)) * unit * 0.05;
    const x = p.x;
    const footY = p.y - bounce;
    const swing = Math.sin(ent.phase);

    // 足元の影
    ctx.fillStyle = `rgba(0,0,0,${0.55 * vis})`;
    ctx.beginPath();
    ctx.ellipse(x, p.y + unit * 0.01, unit * 0.16, unit * 0.035, 0, 0, Math.PI * 2);
    ctx.fill();

    const st = ent.style;
    ctx.globalAlpha = Math.min(1, vis + 0.12);

    // 脚
    const hipY = footY - unit * 0.44;
    ctx.lineCap = 'round';
    ctx.strokeStyle = shadeHexColor('#1e232a', vis);
    ctx.lineWidth = Math.max(2, unit * 0.085);

    ctx.beginPath();
    ctx.moveTo(x - unit * 0.06, hipY);
    ctx.lineTo(x - unit * 0.08, footY - Math.max(0, swing) * unit * 0.08);
    ctx.moveTo(x + unit * 0.06, hipY);
    ctx.lineTo(x + unit * 0.08, footY - Math.max(0, -swing) * unit * 0.08);
    ctx.stroke();

    const shoulderY = footY - unit * 0.78;
    const headR = unit * 0.105;

    // 変貌前の後ろ髪（背後レイヤー：胴体・白シャツ襟の裏に描画し、肩幅より広く丸みを持たせて白襟上書き＆隠れを両解消）
    if (!isRevealedMimic && (st.hairType === 'long' || st.hairType === 'bob')) {
        const backHeadY = shoulderY - headR * 1.05;
        ctx.fillStyle = shadeHexColor(st.hair, vis);
        ctx.beginPath();
        if (st.hairType === 'long') {
            ctx.moveTo(x - headR * 1.08, backHeadY - headR * 0.35);
            ctx.bezierCurveTo(
                x - headR * 1.38, backHeadY + headR * 0.45,
                x - headR * 1.46, backHeadY + headR * 1.35,
                x - headR * 1.42, backHeadY + headR * 1.95
            );
            ctx.quadraticCurveTo(
                x - headR * 1.34, backHeadY + headR * 2.35,
                x - headR * 0.92, backHeadY + headR * 2.35
            );
            ctx.lineTo(x + headR * 0.92, backHeadY + headR * 2.35);
            ctx.quadraticCurveTo(
                x + headR * 1.34, backHeadY + headR * 2.35,
                x + headR * 1.42, backHeadY + headR * 1.95
            );
            ctx.bezierCurveTo(
                x + headR * 1.46, backHeadY + headR * 1.35,
                x + headR * 1.38, backHeadY + headR * 0.45,
                x + headR * 1.08, backHeadY - headR * 0.35
            );
        } else {
            ctx.moveTo(x - headR * 1.04, backHeadY - headR * 0.32);
            ctx.bezierCurveTo(
                x - headR * 1.28, backHeadY + headR * 0.25,
                x - headR * 1.26, backHeadY + headR * 0.92,
                x - headR * 1.08, backHeadY + headR * 1.24
            );
            ctx.quadraticCurveTo(
                x, backHeadY + headR * 1.36,
                x + headR * 1.08, backHeadY + headR * 1.24
            );
            ctx.bezierCurveTo(
                x + headR * 1.26, backHeadY + headR * 0.92,
                x + headR * 1.28, backHeadY + headR * 0.25,
                x + headR * 1.04, backHeadY - headR * 0.32
            );
        }
        ctx.closePath();
        ctx.fill();
    }

    // 胴体（コート / 上着）
    ctx.fillStyle = shadeHexColor(st.coat, vis);
    ctx.beginPath();
    ctx.moveTo(x - unit * 0.14, shoulderY);
    ctx.lineTo(x + unit * 0.14, shoulderY);
    ctx.lineTo(x + unit * 0.17, hipY + unit * 0.06);
    ctx.lineTo(x - unit * 0.17, hipY + unit * 0.06);
    ctx.closePath();
    ctx.fill();

    // インナーシャツ襟元
    ctx.fillStyle = shadeHexColor(st.shirt, vis);
    ctx.beginPath();
    ctx.moveTo(x - unit * 0.055, shoulderY);
    ctx.lineTo(x + unit * 0.055, shoulderY);
    ctx.lineTo(x, shoulderY + unit * 0.14);
    ctx.closePath();
    ctx.fill();

    // 腕（一般人・ガラス張り付き・変貌後擬態で専用ポーズ）
    ctx.strokeStyle = shadeHexColor(st.coat, vis);
    ctx.lineWidth = Math.max(2, unit * 0.07);

    if (ent.hitGlass && !isRevealedMimic) {
        // 締め出された人間がガラス窓に両手を押し当てて叩く姿
        const tap = Math.sin(ent.phase * 1.4) * unit * 0.03;
        ctx.beginPath();
        ctx.moveTo(x - unit * 0.13, shoulderY + unit * 0.04);
        ctx.lineTo(x - unit * 0.16, shoulderY - unit * 0.06 + tap);
        ctx.moveTo(x + unit * 0.13, shoulderY + unit * 0.04);
        ctx.lineTo(x + unit * 0.16, shoulderY - unit * 0.06 - tap);
        ctx.stroke();

        ctx.fillStyle = shadeHexColor(st.skin, vis);
        ctx.beginPath();
        ctx.arc(x - unit * 0.16, shoulderY - unit * 0.08 + tap, unit * 0.042, 0, Math.PI * 2);
        ctx.arc(x + unit * 0.16, shoulderY - unit * 0.08 - tap, unit * 0.042, 0, Math.PI * 2);
        ctx.fill();
    } else if (!isRevealedMimic) {
        // 左腕（走りの振り）
        ctx.beginPath();
        ctx.moveTo(x - unit * 0.13, shoulderY + unit * 0.04);
        ctx.lineTo(x - unit * 0.19, shoulderY + unit * 0.25 + swing * unit * 0.07);
        ctx.stroke();

        // 右腕（近づくと「待って！」と手を振る）
        const wave = ent.depth < 0.75 ? Math.sin(ent.phase * 1.4) * unit * 0.04 : 0;
        ctx.beginPath();
        ctx.moveTo(x + unit * 0.13, shoulderY + unit * 0.04);
        if (ent.depth < 0.75) {
            ctx.lineTo(x + unit * 0.22 + wave, shoulderY - unit * 0.08);
        } else {
            ctx.lineTo(x + unit * 0.19, shoulderY + unit * 0.25 - swing * unit * 0.07);
        }
        ctx.stroke();
    } else {
        // 正体を現した擬態：黒く伸びた腕がこちらへ掴みかかる（ガラス時は窓へ押し付ける）
        ctx.strokeStyle = '#141518';
        ctx.lineWidth = Math.max(2, unit * 0.055);
        const reachY = ent.hitGlass ? -0.02 : 0.36;
        const jitter = Math.sin(ent.phase * 2) * unit * 0.06;
        ctx.beginPath();
        ctx.moveTo(x - unit * 0.14, shoulderY + unit * 0.04);
        ctx.lineTo(x - unit * 0.34, shoulderY + unit * reachY + jitter);
        ctx.moveTo(x + unit * 0.14, shoulderY + unit * 0.04);
        ctx.lineTo(x + unit * 0.34, shoulderY + unit * reachY - jitter);
        ctx.stroke();
    }

    // 頭部（擬態変貌時は首が折れ曲がる／ガラス前では左右窓の内側方向へ傾けてヒビ中心と一致させる）
    let headX = x;
    let headY = shoulderY - headR * 1.05;

    ctx.save();
    try {
        if (isRevealedMimic) {
            ctx.translate(x, shoulderY);
            if (ent.hitGlass) {
                const isRightGlass = ent.glassSide ? (ent.glassSide === 'right') : (ent.lane >= 0);
                const innerSign = isRightGlass ? -1 : 1;
                ctx.rotate(innerSign * 0.42);
            } else {
                ctx.rotate(0.55);
            }
            headX = 0;
            headY = -headR * 1.35;
        }

        // 髪（変貌後の後ろ髪は首折れに合わせて頭側で描画／お団子は常時頭頂へ描画）
        if (isRevealedMimic && (st.hairType === 'long' || st.hairType === 'bob')) {
            ctx.fillStyle = shadeHexColor(st.hair, vis);
            const hLen = st.hairType === 'long' ? headR * 2.5 : headR * 1.5;
            ctx.fillRect(headX - headR * 1.15, headY - headR * 0.3, headR * 2.3, hLen);
        } else if (st.hairType === 'bun') {
            ctx.fillStyle = shadeHexColor(st.hair, vis);
            ctx.beginPath();
            ctx.arc(headX, headY - headR * 1.08, headR * 0.42, 0, Math.PI * 2);
            ctx.fill();
        }

        // 顔ベース
        ctx.fillStyle = isRevealedMimic
            ? '#161417'
            : shadeHexColor(st.skin, vis);
        ctx.beginPath();
        ctx.ellipse(headX, headY, headR * 0.92, headR * 1.08, 0, 0, Math.PI * 2);
        ctx.fill();

        // 髪（前髪・頭頂部）
        ctx.fillStyle = shadeHexColor(st.hair, vis);
        ctx.beginPath();
        ctx.arc(headX, headY - headR * 0.2, headR * 0.98, Math.PI, 0);
        ctx.fill();

        // 変貌前の左右サイド髪束（2層構造の前面側：白シャツ襟 ±0.524*headR を絶対に塞がない外側のみ）
        if (!isRevealedMimic && (st.hairType === 'long' || st.hairType === 'bob')) {
            const sideLen = st.hairType === 'long' ? headR * 1.75 : headR * 1.15;
            const innerX = headR * 0.74;
            const outerX = headR * 1.06;
            const topY = headY - headR * 0.26;
            const botY = headY + sideLen;

            ctx.fillStyle = shadeHexColor(st.hair, vis);
            ctx.beginPath();
            // 左サイド髪束
            ctx.moveTo(headX - outerX, topY);
            ctx.lineTo(headX - innerX, topY);
            ctx.quadraticCurveTo(headX - innerX - headR * 0.04, headY + sideLen * 0.55, headX - innerX - headR * 0.08, botY);
            ctx.quadraticCurveTo(headX - outerX - headR * 0.02, botY - headR * 0.08, headX - outerX - headR * 0.04, headY + sideLen * 0.45);
            ctx.closePath();
            // 右サイド髪束
            ctx.moveTo(headX + outerX, topY);
            ctx.lineTo(headX + innerX, topY);
            ctx.quadraticCurveTo(headX + innerX + headR * 0.04, headY + sideLen * 0.55, headX + innerX + headR * 0.08, botY);
            ctx.quadraticCurveTo(headX + outerX + headR * 0.02, botY - headR * 0.08, headX + outerX + headR * 0.04, headY + sideLen * 0.45);
            ctx.closePath();
            ctx.fill();
        }

        // 顔のパーツ
        if (!isRevealedMimic) {
            if (p.scale > 0.24) {
                ctx.fillStyle = shadeHexColor('#1b1918', vis);
                ctx.beginPath();
                ctx.arc(headX - headR * 0.32, headY - headR * 0.05, Math.max(1, headR * 0.11), 0, Math.PI * 2);
                ctx.arc(headX + headR * 0.32, headY - headR * 0.05, Math.max(1, headR * 0.11), 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = shadeHexColor('#6e3a38', vis);
                ctx.beginPath();
                ctx.ellipse(headX, headY + headR * 0.42, headR * 0.18, headR * 0.12, 0, 0, Math.PI * 2);
                ctx.fill();
            }
        } else {
            // 変貌した擬態の顔：異様に見開かれた白い目（軽量グロー）と縦に裂けた口
            const glowPad = Math.max(2, headR * 0.26);
            drawGlowEllipse(ctx, headX - headR * 0.36, headY - headR * 0.1, headR * 0.22, headR * 0.28, glowPad, '#ffffff', '255,255,255', 1);
            drawGlowEllipse(ctx, headX + headR * 0.36, headY - headR * 0.1, headR * 0.22, headR * 0.28, glowPad, '#ffffff', '255,255,255', 1);

            // 焦点の合わない小さな黒目
            ctx.fillStyle = '#000000';
            ctx.beginPath();
            ctx.arc(headX - headR * 0.36, headY - headR * 0.08, Math.max(1, headR * 0.07), 0, Math.PI * 2);
            ctx.arc(headX + headR * 0.36, headY - headR * 0.12, Math.max(1, headR * 0.07), 0, Math.PI * 2);
            ctx.fill();

            // 顎が外れるほど大きく開いた口
            ctx.fillStyle = '#3b0508';
            ctx.beginPath();
            ctx.ellipse(headX, headY + headR * 0.55, headR * 0.44, headR * 0.62, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    } finally {
        ctx.restore();
    }

    ctx.globalAlpha = 1;
}

/**
 * 化け物1：這い寄る化け物（四つん這いで低く這い寄り、ガラス衝突時は窓へ這い上がって張り付く）
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 */
export function drawCrawler(ctx, p, ent, vis, viewHeight) {
    const unit = viewHeight * 0.54 * p.scale;
    if (!Number.isFinite(unit) || unit <= 0.5) return;

    const x = p.x;
    const y = ent.hitGlass ? p.y - unit * 0.30 : p.y;
    const wiggle = Math.sin(ent.phase) * unit * 0.08;

    ctx.globalAlpha = Math.min(1, vis + 0.15);

    // 地面の暗い影
    ctx.fillStyle = `rgba(0,0,0,${0.65 * vis})`;
    ctx.beginPath();
    ctx.ellipse(x, p.y + unit * 0.01, unit * 0.30, unit * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();

    // 細長く曲がった四肢（クモのように素早く動く）
    ctx.strokeStyle = '#14161a';
    ctx.lineWidth = Math.max(2, unit * 0.055);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const frontTipY = ent.hitGlass ? y - unit * 0.48 : y;
    ctx.beginPath();
    // 左側四肢
    ctx.moveTo(x - unit * 0.08, y - unit * 0.22);
    ctx.lineTo(x - unit * 0.30, y - unit * 0.36 + wiggle);
    ctx.lineTo(x - unit * 0.38, frontTipY);
    ctx.moveTo(x - unit * 0.06, y - unit * 0.18);
    ctx.lineTo(x - unit * 0.26, y - unit * 0.26 - wiggle);
    ctx.lineTo(x - unit * 0.30, y);
    // 右側四肢
    ctx.moveTo(x + unit * 0.08, y - unit * 0.22);
    ctx.lineTo(x + unit * 0.30, y - unit * 0.36 - wiggle);
    ctx.lineTo(x + unit * 0.38, frontTipY);
    ctx.moveTo(x + unit * 0.06, y - unit * 0.18);
    ctx.lineTo(x + unit * 0.26, y - unit * 0.26 + wiggle);
    ctx.lineTo(x + unit * 0.30, y);
    ctx.stroke();

    // 背中を丸めた異形の胴体
    ctx.fillStyle = '#181a1f';
    ctx.beginPath();
    ctx.ellipse(x, y - unit * 0.23, unit * 0.18, unit * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();

    // 青白い頭部（低く突き出してこちらを凝視）
    const headR = unit * 0.115;
    const headY = y - unit * 0.22 + Math.sin(ent.phase * 1.5) * unit * 0.025;
    ctx.fillStyle = shadeHexColor('#aeb4be', vis);
    ctx.beginPath();
    ctx.ellipse(x, headY, headR, headR * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();

    // 赤く光る目（軽量同心円グロー）と大きく裂けた口
    const eyeR = Math.max(1.5, headR * 0.16);
    const eyeGlowR = Math.max(4.5, headR * 0.45);
    drawGlowCircle(ctx, x - headR * 0.35, headY - headR * 0.12, eyeR, eyeGlowR, '#ff2222', '255,34,34', 1);
    drawGlowCircle(ctx, x + headR * 0.35, headY - headR * 0.12, eyeR, eyeGlowR, '#ff2222', '255,34,34', 1);

    ctx.fillStyle = '#1c0306';
    ctx.beginPath();
    ctx.ellipse(x, headY + headR * 0.38, headR * 0.46, headR * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
}

/**
 * 化け物2：背の高い化け物（天井に届きそうな長身と90度以上折れた首／ガラス前では窓の中央へ首を傾けて静かに見守る）
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 */
export function drawTallMonster(ctx, p, ent, vis, viewHeight) {
    const unit = viewHeight * 0.78 * p.scale;
    if (!Number.isFinite(unit) || unit <= 0.5) return;

    const x = p.x;
    const footY = p.y;
    const isStareStop = ent.hitGlass && ent.glassBehavior === GLASS_BEHAVIOR.STARE;
    const sway = isStareStop ? 0 : Math.sin(ent.phase * 0.7) * unit * 0.035;

    ctx.globalAlpha = Math.min(1, vis + 0.15);

    // 足元の影
    ctx.fillStyle = `rgba(0,0,0,${0.65 * vis})`;
    ctx.beginPath();
    ctx.ellipse(x, footY + unit * 0.01, unit * 0.18, unit * 0.04, 0, 0, Math.PI * 2);
    ctx.fill();

    const hipY = footY - unit * 0.52;
    const shoulderY = footY - unit * 0.88;

    // 細長い脚
    ctx.strokeStyle = '#0c0d10';
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2.5, unit * 0.055);
    ctx.beginPath();
    ctx.moveTo(x - unit * 0.05, hipY);
    ctx.lineTo(x - unit * 0.07, footY);
    ctx.moveTo(x + unit * 0.05, hipY);
    ctx.lineTo(x + unit * 0.07, footY);
    ctx.stroke();

    // 細長い真っ黒な胴体
    ctx.fillStyle = '#0e1014';
    ctx.beginPath();
    ctx.moveTo(x - unit * 0.11 + sway, shoulderY);
    ctx.lineTo(x + unit * 0.11 + sway, shoulderY);
    ctx.lineTo(x + unit * 0.07, hipY);
    ctx.lineTo(x - unit * 0.07, hipY);
    ctx.closePath();
    ctx.fill();

    // 異常に長い腕（stare時はダランと垂らしたまま静止凝視、bang時のみ窓へ押し付け）
    ctx.strokeStyle = '#111318';
    ctx.lineWidth = Math.max(2, unit * 0.042);
    ctx.beginPath();
    if (ent.hitGlass && !isStareStop) {
        ctx.moveTo(x - unit * 0.10 + sway, shoulderY + unit * 0.03);
        ctx.lineTo(x - unit * 0.24, shoulderY + unit * 0.20);
        ctx.moveTo(x + unit * 0.10 + sway, shoulderY + unit * 0.03);
        ctx.lineTo(x + unit * 0.24, shoulderY + unit * 0.20);
    } else {
        const armSwing = isStareStop ? 0 : Math.sin(ent.phase) * unit * 0.04;
        ctx.moveTo(x - unit * 0.10 + sway, shoulderY + unit * 0.03);
        ctx.lineTo(x - unit * 0.16 + sway, footY - unit * 0.16 + armSwing);
        ctx.moveTo(x + unit * 0.10 + sway, shoulderY + unit * 0.03);
        ctx.lineTo(x + unit * 0.16 + sway, footY - unit * 0.16 - armSwing);
    }
    ctx.stroke();

    // 不自然に折れ曲がった長い首と青白い面長の顔（ガラス前では窓の中央側へ傾けて顔が隠れないようにする）
    const headR = unit * 0.088;
    ctx.save();
    try {
        ctx.translate(x + sway, shoulderY);
        if (ent.hitGlass) {
            const isRightGlass = ent.glassSide ? (ent.glassSide === 'right') : (ent.lane >= 0);
            const innerSign = isRightGlass ? -1 : 1;
            const stareTilt = isStareStop ? Math.min(0.10, ent.hitGlassTime * 0.14) * innerSign : 0;
            ctx.rotate(innerSign * 0.55 + stareTilt);
        } else {
            ctx.rotate(1.15);
        }

        ctx.strokeStyle = '#15171c';
        ctx.lineWidth = Math.max(2, unit * 0.04);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -headR * 1.3);
        ctx.stroke();

        const hy = -headR * 2.05;
        ctx.fillStyle = shadeHexColor('#c4c9d4', vis);
        ctx.beginPath();
        ctx.ellipse(0, hy, headR * 0.82, headR * 1.25, 0, 0, Math.PI * 2);
        ctx.fill();

        // 落ち窪んだ黒い眼窩
        ctx.fillStyle = '#060709';
        ctx.beginPath();
        ctx.ellipse(-headR * 0.3, hy - headR * 0.15, headR * 0.22, headR * 0.28, 0, 0, Math.PI * 2);
        ctx.ellipse(headR * 0.3, hy - headR * 0.15, headR * 0.22, headR * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();

        // 白く光る小さな瞳（軽量グロー）
        const pupilR = Math.max(1.2, headR * 0.08);
        const pupilGlowR = Math.max(3.5, headR * 0.28);
        drawGlowCircle(ctx, -headR * 0.3, hy - headR * 0.15, pupilR, pupilGlowR, '#ffffff', '255,255,255', 1);
        drawGlowCircle(ctx, headR * 0.3, hy - headR * 0.15, pupilR, pupilGlowR, '#ffffff', '255,255,255', 1);

        // 縦に裂けた真っ黒な口
        ctx.fillStyle = '#090305';
        ctx.beginPath();
        ctx.ellipse(0, hy + headR * 0.55, headR * 0.25, headR * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
    } finally {
        ctx.restore();
    }

    ctx.globalAlpha = 1;
}

/**
 * 化け物3：赤い服の化け物（足音を立てず滑るように接近し、ガラス前では静かに見守る）
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 */
export function drawRedGhost(ctx, p, ent, vis, viewHeight) {
    const unit = viewHeight * 0.59 * p.scale;
    if (!Number.isFinite(unit) || unit <= 0.5) return;

    const isStareStop = ent.hitGlass && ent.glassBehavior === GLASS_BEHAVIOR.STARE;
    const floatY = isStareStop ? 0 : Math.sin(ent.phase * 0.9) * unit * 0.03;
    const x = p.x;
    const footY = p.y - unit * 0.04 + floatY;

    ctx.globalAlpha = Math.min(0.95, vis + 0.15);

    // 不穏な赤いオーラ
    const auraY = footY - unit * 0.45;
    const auraR = unit * 0.42;
    const aura = ctx.createRadialGradient(x, auraY, unit * 0.05, x, auraY, auraR);
    aura.addColorStop(0, `rgba(185,18,28,${0.32 * vis})`);
    aura.addColorStop(1, 'rgba(185,18,28,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, auraY, auraR, 0, Math.PI * 2);
    ctx.fill();

    // 真紅のワンピース
    const shoulderY = footY - unit * 0.78;
    ctx.fillStyle = shadeHexColor('#a8101c', Math.min(1, vis + 0.2));
    ctx.beginPath();
    ctx.moveTo(x - unit * 0.11, shoulderY);
    ctx.lineTo(x + unit * 0.11, shoulderY);
    ctx.lineTo(x + unit * 0.24, footY);
    ctx.lineTo(x - unit * 0.24, footY);
    ctx.closePath();
    ctx.fill();

    // 青白い両腕（stare時は下ろして静かに佇む）
    ctx.strokeStyle = shadeHexColor('#cfd4dc', vis);
    ctx.lineWidth = Math.max(1.8, unit * 0.045);
    ctx.lineCap = 'round';
    const armTargetY = shoulderY + unit * (ent.hitGlass && !isStareStop ? -0.02 : (isStareStop ? 0.30 : 0.20));
    const armSpreadX = isStareStop ? 0.15 : 0.20;
    ctx.beginPath();
    ctx.moveTo(x - unit * 0.11, shoulderY + unit * 0.04);
    ctx.lineTo(x - unit * armSpreadX, armTargetY);
    ctx.moveTo(x + unit * 0.11, shoulderY + unit * 0.04);
    ctx.lineTo(x + unit * armSpreadX, armTargetY);
    ctx.stroke();

    // 頭部と顔を覆う長い黒髪
    const headR = unit * 0.105;
    const headY = shoulderY - headR * 1.05;

    ctx.fillStyle = '#08080b';
    ctx.beginPath();
    ctx.ellipse(x, headY + headR * 0.9, headR * 1.25, headR * 2.1, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = shadeHexColor('#d8dde6', vis);
    ctx.beginPath();
    ctx.ellipse(x, headY, headR * 0.85, headR * 1.05, 0, 0, Math.PI * 2);
    ctx.fill();

    // 顔に垂れ下がる黒髪の束
    ctx.strokeStyle = '#07070a';
    ctx.lineWidth = Math.max(1.5, headR * 0.18);
    ctx.beginPath();
    for (let i = -3; i <= 3; i++) {
        ctx.moveTo(x + i * headR * 0.26, headY - headR * 1.0);
        ctx.lineTo(x + i * headR * 0.30, headY + headR * 1.5);
    }
    ctx.stroke();

    // 髪の隙間から覗く赤い光る目（軽量グロー）
    const eyeR = Math.max(1.4, headR * 0.14);
    const eyeGlowR = Math.max(4.5, headR * 0.44);
    drawGlowCircle(ctx, x - headR * 0.30, headY - headR * 0.05, eyeR, eyeGlowR, '#ff1f2d', '255,31,45', 1);
    drawGlowCircle(ctx, x + headR * 0.30, headY - headR * 0.05, eyeR, eyeGlowR, '#ff1f2d', '255,31,45', 1);

    ctx.globalAlpha = 1;
}

/**
 * 化け物4：天井の化け物（天井に逆さまに張り付き、ガラス前では窓上枠に接地して静かに逆さ覗き込み）
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 */
export function drawCeilingMonster(ctx, p, ent, vis, viewHeight) {
    const unit = viewHeight * 0.56 * p.scale;
    if (!Number.isFinite(unit) || unit <= 0.5) return;

    const isStareStop = ent.hitGlass && ent.glassBehavior === GLASS_BEHAVIOR.STARE;
    const x = p.x;
    const ceilY = ent.hitGlass ? viewHeight * 0.145 : p.y;
    const creep = isStareStop ? 0 : Math.sin(ent.phase) * unit * 0.08;

    ctx.globalAlpha = Math.min(1, vis + 0.18);

    // 天井に張り付く4本の手足
    ctx.strokeStyle = '#121418';
    ctx.lineWidth = Math.max(2, unit * 0.05);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    // 左側手足
    ctx.moveTo(x - unit * 0.08, ceilY + unit * 0.14);
    ctx.lineTo(x - unit * 0.30, ceilY + unit * 0.22 + creep);
    ctx.lineTo(x - unit * 0.42, ceilY);
    ctx.moveTo(x - unit * 0.06, ceilY + unit * 0.10);
    ctx.lineTo(x - unit * 0.24, ceilY + unit * 0.14 - creep);
    ctx.lineTo(x - unit * 0.32, ceilY);
    // 右側手足
    ctx.moveTo(x + unit * 0.08, ceilY + unit * 0.14);
    ctx.lineTo(x + unit * 0.30, ceilY + unit * 0.22 - creep);
    ctx.lineTo(x + unit * 0.42, ceilY);
    ctx.moveTo(x + unit * 0.06, ceilY + unit * 0.10);
    ctx.lineTo(x + unit * 0.24, ceilY + unit * 0.14 + creep);
    ctx.lineTo(x + unit * 0.32, ceilY);
    ctx.stroke();

    // 天井に張り付く黒い胴体
    ctx.fillStyle = '#14161b';
    ctx.beginPath();
    ctx.ellipse(x, ceilY + unit * 0.14, unit * 0.18, unit * 0.10, 0, 0, Math.PI * 2);
    ctx.fill();

    // 逆さまに垂れ下がる頭と黒髪
    const headR = unit * 0.115;
    const headY = ceilY + unit * 0.24 + (isStareStop ? 0 : Math.sin(ent.phase * 1.3) * unit * 0.025);

    ctx.strokeStyle = '#070709';
    ctx.lineWidth = Math.max(1.5, headR * 0.16);
    ctx.beginPath();
    for (let i = -3; i <= 3; i++) {
        const hairSway = isStareStop ? Math.sin(ent.hitGlassTime * 1.8 + i) * 1.5 : Math.sin(ent.phase + i) * 3;
        ctx.moveTo(x + i * headR * 0.25, headY);
        ctx.lineTo(x + i * headR * 0.28 + hairSway, headY + headR * 2.1);
    }
    ctx.stroke();

    // 逆さまの青白い顔
    ctx.fillStyle = shadeHexColor('#bcc3cf', vis);
    ctx.beginPath();
    ctx.ellipse(x, headY, headR * 0.92, headR * 1.02, 0, 0, Math.PI * 2);
    ctx.fill();

    // 逆さま配置の大きく見開いた白い目（下側・軽量グロー）
    const glowPad = Math.max(2, headR * 0.25);
    drawGlowEllipse(ctx, x - headR * 0.34, headY + headR * 0.22, headR * 0.20, headR * 0.22, glowPad, '#ffffff', '255,255,255', 1);
    drawGlowEllipse(ctx, x + headR * 0.34, headY + headR * 0.22, headR * 0.20, headR * 0.22, glowPad, '#ffffff', '255,255,255', 1);

    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(x - headR * 0.34, headY + headR * 0.24, Math.max(1.2, headR * 0.07), 0, Math.PI * 2);
    ctx.arc(x + headR * 0.34, headY + headR * 0.24, Math.max(1.2, headR * 0.07), 0, Math.PI * 2);
    ctx.fill();

    // 逆さまの口（上側）
    ctx.fillStyle = '#2b0408';
    ctx.beginPath();
    ctx.ellipse(x, headY - headR * 0.32, headR * 0.38, headR * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
}

/**
 * 化け物5（新種①）：白い帽子の化け物（八尺様系・超長身＋つば広白帽子＋ツバ下の暗闇に浮かぶ白い歯の笑顔）
 * - ガラス前では叩かずにピタッと止まり、首をわずかに傾けて静かに見送る(stare)
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 */
export function drawHatWoman(ctx, p, ent, vis, viewHeight) {
    const unit = viewHeight * 0.77 * p.scale;
    if (!Number.isFinite(unit) || unit <= 0.5) return;

    const isStareStop = ent.hitGlass && ent.glassBehavior === GLASS_BEHAVIOR.STARE;
    const x = p.x;
    const footY = p.y;
    const sway = isStareStop ? 0 : Math.sin(ent.phase * 0.55) * unit * 0.022;

    ctx.globalAlpha = Math.min(0.98, vis + 0.16);

    // 足元の暗い影
    ctx.fillStyle = `rgba(0,0,0,${0.60 * vis})`;
    ctx.beginPath();
    ctx.ellipse(x, footY + unit * 0.01, unit * 0.21, unit * 0.042, 0, 0, Math.PI * 2);
    ctx.fill();

    // 長い白ワンピース（裾まで真っ直ぐ落ちる超長身シルエット）
    const shoulderY = footY - unit * 0.84;
    const dressVis = Math.min(1, vis + 0.12);
    ctx.fillStyle = shadeHexColor('#d9dfe6', dressVis);
    ctx.beginPath();
    ctx.moveTo(x - unit * 0.105 + sway, shoulderY);
    ctx.lineTo(x + unit * 0.105 + sway, shoulderY);
    ctx.lineTo(x + unit * 0.215, footY);
    ctx.lineTo(x - unit * 0.215, footY);
    ctx.closePath();
    ctx.fill();

    // ワンピースの縦ドレープ陰影
    ctx.strokeStyle = `rgba(40,48,58,${0.26 * vis})`;
    ctx.lineWidth = Math.max(1, unit * 0.015);
    ctx.beginPath();
    ctx.moveTo(x - unit * 0.045 + sway, shoulderY + unit * 0.08);
    ctx.lineTo(x - unit * 0.09, footY);
    ctx.moveTo(x + unit * 0.045 + sway, shoulderY + unit * 0.08);
    ctx.lineTo(x + unit * 0.09, footY);
    ctx.stroke();

    // 細長い腕（体の横へ静かに下ろす）
    ctx.strokeStyle = shadeHexColor('#cfd5de', vis);
    ctx.lineWidth = Math.max(1.6, unit * 0.036);
    ctx.lineCap = 'round';
    const armSwing = isStareStop ? 0 : Math.sin(ent.phase * 0.6) * unit * 0.025;
    ctx.beginPath();
    ctx.moveTo(x - unit * 0.10 + sway, shoulderY + unit * 0.04);
    ctx.lineTo(x - unit * 0.145 + sway, footY - unit * 0.34 + armSwing);
    ctx.moveTo(x + unit * 0.10 + sway, shoulderY + unit * 0.04);
    ctx.lineTo(x + unit * 0.145 + sway, footY - unit * 0.34 - armSwing);
    ctx.stroke();

    // 頭部＋大きな白いツバ広帽子（stare時はゆっくり首をわずかに傾ける）
    const headR = unit * 0.088;
    ctx.save();
    try {
        ctx.translate(x + sway, shoulderY);
        const tilt = isStareStop
            ? Math.min(0.24, ent.hitGlassTime * 0.28)
            : Math.sin(ent.phase * 0.5) * 0.05;
        ctx.rotate(tilt);

        const hy = -headR * 1.15;

        // 背中へ垂れる長い黒髪
        ctx.fillStyle = '#09090d';
        ctx.beginPath();
        ctx.ellipse(0, hy + headR * 1.15, headR * 1.25, headR * 2.25, 0, 0, Math.PI * 2);
        ctx.fill();

        // 帽子のツバの下に沈む青白い顔輪郭＋真っ暗な目元の影
        ctx.fillStyle = shadeHexColor('#cfd6e0', vis);
        ctx.beginPath();
        ctx.ellipse(0, hy, headR * 0.86, headR * 1.08, 0, 0, Math.PI * 2);
        ctx.fill();

        // ツバで覆われた真っ暗な顔の上半分
        ctx.fillStyle = '#07080c';
        ctx.beginPath();
        ctx.ellipse(0, hy - headR * 0.12, headR * 0.88, headR * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();

        // 暗闇の奥にくっきり浮かぶ、不気味に横に大きく裂けた白い歯の笑顔（視認性強化）
        ctx.fillStyle = '#100306';
        ctx.beginPath();
        ctx.ellipse(0, hy + headR * 0.44, headR * 0.64, headR * 0.27, 0, 0, Math.PI * 2);
        ctx.fill();

        // 白く鮮明に浮かぶ歯並びアーチ（アイボリー白 #f8fafc・線幅＆サイズ強化）
        ctx.strokeStyle = '#f8fafc';
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(2.0, headR * 0.22);
        ctx.beginPath();
        ctx.arc(0, hy + headR * 0.24, headR * 0.54, 0.20, Math.PI - 0.20);
        ctx.stroke();

        // つば広の白い帽子（クラウン＋極端に広いツバ＋黒いリボン）
        const hatY = hy - headR * 0.62;
        ctx.fillStyle = shadeHexColor('#edf2f7', Math.min(1, vis + 0.18));
        ctx.beginPath();
        ctx.ellipse(0, hatY - headR * 0.42, headR * 1.05, headR * 0.72, 0, Math.PI, 0);
        ctx.closePath();
        ctx.fill();

        // 黒いリボン帯
        ctx.fillStyle = '#121318';
        ctx.fillRect(-headR * 1.02, hatY - headR * 0.56, headR * 2.04, Math.max(2, headR * 0.22));

        // 大きく張り出した白いツバ
        ctx.fillStyle = shadeHexColor('#e2e8f0', Math.min(1, vis + 0.18));
        ctx.beginPath();
        ctx.ellipse(0, hatY - headR * 0.22, headR * 2.55, headR * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();

        // ツバ裏の濃い影
        ctx.fillStyle = 'rgba(8,10,14,0.68)';
        ctx.beginPath();
        ctx.ellipse(0, hatY - headR * 0.08, headR * 2.25, headR * 0.28, 0, 0, Math.PI);
        ctx.fill();
    } finally {
        ctx.restore();
    }

    ctx.globalAlpha = 1;
}

/**
 * 化け物6（新種②）：顔が渦の化け物（擬態第2系統）
 * - 変貌前：普通の人間として接近（drawHumanへ委譲）
 * - 変貌後：首が傾き、顔の真ん中に真っ黒な回転する渦（スパイラル）が開く
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 */
export function drawSpiralMimic(ctx, p, ent, vis, viewHeight) {
    if (!ent.revealed) {
        drawHuman(ctx, p, ent, vis, viewHeight, false);
        return;
    }

    const unit = viewHeight * 0.58 * p.scale;
    if (!Number.isFinite(unit) || unit <= 0.5) return;

    const bounce = (Math.random() - 0.5) * unit * 0.035;
    const x = p.x;
    const footY = p.y - bounce;
    const swing = Math.sin(ent.phase);
    const st = ent.style;

    // 足元の影
    ctx.fillStyle = `rgba(0,0,0,${0.58 * vis})`;
    ctx.beginPath();
    ctx.ellipse(x, p.y + unit * 0.01, unit * 0.17, unit * 0.036, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = Math.min(1, vis + 0.15);

    // 脚
    const hipY = footY - unit * 0.44;
    ctx.lineCap = 'round';
    ctx.strokeStyle = shadeHexColor('#1e232a', vis);
    ctx.lineWidth = Math.max(2, unit * 0.085);
    ctx.beginPath();
    ctx.moveTo(x - unit * 0.06, hipY);
    ctx.lineTo(x - unit * 0.08, footY - Math.max(0, swing) * unit * 0.07);
    ctx.moveTo(x + unit * 0.06, hipY);
    ctx.lineTo(x + unit * 0.08, footY - Math.max(0, -swing) * unit * 0.07);
    ctx.stroke();

    // 胴体（元の服装のまま顔だけ異様な渦に歪む不気味の谷）
    const shoulderY = footY - unit * 0.78;
    ctx.fillStyle = shadeHexColor(st.coat, vis);
    ctx.beginPath();
    ctx.moveTo(x - unit * 0.14, shoulderY);
    ctx.lineTo(x + unit * 0.14, shoulderY);
    ctx.lineTo(x + unit * 0.17, hipY + unit * 0.06);
    ctx.lineTo(x - unit * 0.17, hipY + unit * 0.06);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = shadeHexColor(st.shirt, vis);
    ctx.beginPath();
    ctx.moveTo(x - unit * 0.055, shoulderY);
    ctx.lineTo(x + unit * 0.055, shoulderY);
    ctx.lineTo(x, shoulderY + unit * 0.14);
    ctx.closePath();
    ctx.fill();

    // 歪んで伸びた両腕
    ctx.strokeStyle = shadeHexColor(st.coat, vis * 0.85);
    ctx.lineWidth = Math.max(2, unit * 0.06);
    const armY = ent.hitGlass ? shoulderY - unit * 0.04 : shoulderY + unit * 0.28;
    const armTwist = Math.sin(ent.phase * 1.8) * unit * 0.05;
    ctx.beginPath();
    ctx.moveTo(x - unit * 0.14, shoulderY + unit * 0.04);
    ctx.lineTo(x - unit * 0.29, armY + armTwist);
    ctx.moveTo(x + unit * 0.14, shoulderY + unit * 0.04);
    ctx.lineTo(x + unit * 0.29, armY - armTwist);
    ctx.stroke();

    // 首が傾き、顔の中央に真っ黒な回転する渦が大きく開く（ガラス前では左右窓の内側方向へ傾けてヒビ中心と一致させる）
    const headR = unit * 0.125;
    ctx.save();
    try {
        ctx.translate(x, shoulderY);
        if (ent.hitGlass) {
            const isRightGlass = ent.glassSide ? (ent.glassSide === 'right') : (ent.lane >= 0);
            const innerSign = isRightGlass ? -1 : 1;
            ctx.rotate(innerSign * 0.36);
        } else {
            ctx.rotate(-0.42);
        }
        const hy = -headR * 1.15;

        // 髪
        ctx.fillStyle = shadeHexColor(st.hair, vis);
        ctx.beginPath();
        ctx.arc(0, hy - headR * 0.12, headR * 1.05, 0, Math.PI * 2);
        ctx.fill();

        // 青白く引き攣れた顔ベース（渦の縁）
        ctx.fillStyle = shadeHexColor('#c8ced6', Math.min(1, vis + 0.15));
        ctx.beginPath();
        ctx.ellipse(0, hy, headR * 0.98, headR * 1.12, 0, 0, Math.PI * 2);
        ctx.fill();

        // 渦周囲の暗い吸い込み縁取り（顔面が内側へ沈み込むコントラスト強化）
        const voidR = headR * (ent.hitGlass ? 0.96 : 0.84);
        ctx.strokeStyle = 'rgba(10,12,18,0.78)';
        ctx.lineWidth = Math.max(1.8, headR * 0.16);
        ctx.beginPath();
        ctx.arc(0, hy, voidR + Math.max(0.8, headR * 0.06), 0, Math.PI * 2);
        ctx.stroke();

        // 顔中央の真っ黒な空洞ベース
        ctx.fillStyle = '#040407';
        ctx.beginPath();
        ctx.arc(0, hy, voidR, 0, Math.PI * 2);
        ctx.fill();

        // 渦の鮮明な白縁リング（暗がりでも渦と一目で分かるコントラスト）
        const rot = ent.phase * 1.7;
        ctx.strokeStyle = 'rgba(240,246,252,0.94)';
        ctx.lineWidth = Math.max(1.4, headR * 0.15);
        strokeSpiralPath(ctx, 0, hy, voidR * 0.95, rot, 3.2, 26);

        // 逆位相の暗い深淵渦
        ctx.strokeStyle = 'rgba(130,142,165,0.55)';
        ctx.lineWidth = Math.max(1.1, headR * 0.10);
        strokeSpiralPath(ctx, 0, hy, voidR * 0.85, rot + Math.PI, 2.8, 22);

        // 渦の中心点
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(0, hy, Math.max(1.5, voidR * 0.18), 0, Math.PI * 2);
        ctx.fill();
    } finally {
        ctx.restore();
    }

    ctx.globalAlpha = 1;
}

/**
 * 化け物7（新種③）：顔が裂ける化け物（白い人影・ベール系）
 * - ぼんやり白く揺らぐ細身の人影。近づくにつれ頭部が縦に真っ二つに裂け、漆黒の空洞と白い点が覗く
 * - ガラス前では裂けた顔を近づけたまま無音で揺らぎ見守る(stare)
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 */
export function drawSplitShadow(ctx, p, ent, vis, viewHeight) {
    const unit = viewHeight * 0.62 * p.scale;
    if (!Number.isFinite(unit) || unit <= 0.5) return;

    const isStareStop = ent.hitGlass && ent.glassBehavior === GLASS_BEHAVIOR.STARE;
    const x = p.x;
    const floatY = Math.sin(ent.phase * 0.8) * unit * (isStareStop ? 0.01 : 0.025);
    const footY = p.y - unit * 0.03 + floatY;

    // 接近度に応じた縦裂け度合い（開始深度 0.82・simulation.jsのent.splitAmount優先＋深度フォールバック）
    const depthSplit = clamp((0.82 - ent.depth) / 0.44, 0, 1);
    const split = ent.hitGlass
        ? 1.0
        : clamp(Math.max(Number.isFinite(ent.splitAmount) ? ent.splitAmount : 0, depthSplit), 0, 1);

    ctx.globalAlpha = Math.min(0.95, vis + 0.16);

    // 淡くぼんやりした白い霧オーラ
    const auraY = footY - unit * 0.48;
    const auraR = unit * 0.44;
    const aura = ctx.createRadialGradient(x, auraY, unit * 0.04, x, auraY, auraR);
    aura.addColorStop(0, `rgba(210,224,235,${0.24 * vis})`);
    aura.addColorStop(1, 'rgba(210,224,235,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, auraY, auraR, 0, Math.PI * 2);
    ctx.fill();

    // 白いベール状の細身シルエット
    const shoulderY = footY - unit * 0.80;
    ctx.fillStyle = shadeHexColor('#d7e0e8', Math.min(1, vis + 0.14));
    ctx.beginPath();
    ctx.moveTo(x - unit * 0.11, shoulderY);
    ctx.lineTo(x + unit * 0.11, shoulderY);
    ctx.lineTo(x + unit * 0.19, footY);
    ctx.lineTo(x - unit * 0.19, footY);
    ctx.closePath();
    ctx.fill();

    // 裾のぼやけた影の揺らぎ
    ctx.fillStyle = `rgba(10,12,16,${0.42 * vis})`;
    ctx.beginPath();
    ctx.ellipse(x, footY, unit * 0.18, unit * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();

    // 垂れ下がった細い腕
    ctx.strokeStyle = shadeHexColor('#c8d2dc', vis);
    ctx.lineWidth = Math.max(1.6, unit * 0.04);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - unit * 0.10, shoulderY + unit * 0.05);
    ctx.lineTo(x - unit * 0.16, shoulderY + unit * 0.34);
    ctx.moveTo(x + unit * 0.10, shoulderY + unit * 0.05);
    ctx.lineTo(x + unit * 0.16, shoulderY + unit * 0.34);
    ctx.stroke();

    // 頭部：split(0..1) に応じて中央から左右へパカッと真っ二つに縦裂け
    const headR = unit * 0.11;
    const headY = shoulderY - headR * 1.05;
    const gap = headR * 0.62 * split;

    // 裂け目の内側にある漆黒の空洞
    if (split > 0.05) {
        ctx.fillStyle = '#040407';
        ctx.beginPath();
        ctx.ellipse(x, headY + headR * 0.08, gap + headR * 0.22, headR * (1.12 + split * 0.25), 0, 0, Math.PI * 2);
        ctx.fill();

        // 空洞の奥に覗く無数の小さな白い点（目／歯の群れ）
        if (p.scale > 0.18) {
            ctx.fillStyle = '#f8fafc';
            const dotR = Math.max(1.1, headR * 0.09);
            ctx.beginPath();
            ctx.arc(x - gap * 0.28, headY - headR * 0.28, dotR, 0, Math.PI * 2);
            ctx.arc(x + gap * 0.32, headY - headR * 0.14, dotR * 0.9, 0, Math.PI * 2);
            ctx.arc(x - gap * 0.12, headY + headR * 0.10, dotR * 1.1, 0, Math.PI * 2);
            ctx.arc(x + gap * 0.22, headY + headR * 0.36, dotR * 0.85, 0, Math.PI * 2);
            ctx.arc(x - gap * 0.26, headY + headR * 0.48, dotR * 0.8, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // 左半分・右半分へ割れる白い顔面シェル
    const faceColor = shadeHexColor('#dfe7ee', Math.min(1, vis + 0.18));
    const tiltAngle = split * 0.22;

    // 左シェル
    ctx.save();
    try {
        ctx.translate(x - gap, headY);
        ctx.rotate(-tiltAngle);
        ctx.fillStyle = faceColor;
        ctx.beginPath();
        ctx.ellipse(0, 0, headR * 0.56, headR * 1.06, 0, Math.PI * 0.5, Math.PI * 1.5);
        ctx.closePath();
        ctx.fill();
        // 裂け目のぎざぎざ赤い縁
        if (split > 0.12) {
            ctx.strokeStyle = '#3b090e';
            ctx.lineWidth = Math.max(1.2, headR * 0.11);
            ctx.beginPath();
            ctx.moveTo(0, -headR * 1.02);
            ctx.lineTo(-headR * 0.08, -headR * 0.3);
            ctx.lineTo(headR * 0.05, headR * 0.25);
            ctx.lineTo(0, headR * 1.02);
            ctx.stroke();
        }
    } finally {
        ctx.restore();
    }

    // 右シェル
    ctx.save();
    try {
        ctx.translate(x + gap, headY);
        ctx.rotate(tiltAngle);
        ctx.fillStyle = faceColor;
        ctx.beginPath();
        ctx.ellipse(0, 0, headR * 0.56, headR * 1.06, 0, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.closePath();
        ctx.fill();
        if (split > 0.12) {
            ctx.strokeStyle = '#3b090e';
            ctx.lineWidth = Math.max(1.2, headR * 0.11);
            ctx.beginPath();
            ctx.moveTo(0, -headR * 1.02);
            ctx.lineTo(headR * 0.08, -headR * 0.3);
            ctx.lineTo(-headR * 0.05, headR * 0.25);
            ctx.lineTo(0, headR * 1.02);
            ctx.stroke();
        }
    } finally {
        ctx.restore();
    }

    ctx.globalAlpha = 1;
}

/**
 * ============================================================================
 * 化け物＆人間 描画レジストリ ＆ 拡張モジュール(monsters_extra.js)登録フック
 * ============================================================================
 */
export const MONSTER_RENDERERS = Object.freeze({
    [ENTITY_KIND.HUMAN]:        (ctx, p, ent, vis, vh) => drawHuman(ctx, p, ent, vis, vh, false),
    [ENTITY_KIND.MIMIC]:        (ctx, p, ent, vis, vh) => drawHuman(ctx, p, ent, vis, vh, Boolean(ent.revealed)),
    [ENTITY_KIND.CRAWLER]:      drawCrawler,
    [ENTITY_KIND.TALL]:         drawTallMonster,
    [ENTITY_KIND.GHOST]:        drawRedGhost,
    [ENTITY_KIND.CEILING]:      drawCeilingMonster,
    [ENTITY_KIND.HAT_WOMAN]:    drawHatWoman,
    [ENTITY_KIND.SPIRAL_MIMIC]: drawSpiralMimic,
    [ENTITY_KIND.SPLIT_SHADOW]: drawSplitShadow
});

/** 外部拡張モジュール(monsters_extra.js)から登録されるエンティティ描画マップ（循環参照ゼロ） */
const _extraMonsterRenderers = Object.create(null);

/** 外部拡張モジュール(monsters_extra.js)から登録されるジャンプスケア描画マップ */
const _extraJumpscareRenderers = Object.create(null);

/**
 * 新化け物描画関数を外部モジュール(monsters_extra.js)から登録する
 * @param {string} kind ENTITY_KIND
 * @param {(ctx: CanvasRenderingContext2D, p: object, ent: object, vis: number, viewHeight: number) => void} renderer
 */
export function registerExtraMonsterRenderer(kind, renderer) {
    if (typeof kind === 'string' && kind.length > 0 && typeof renderer === 'function') {
        _extraMonsterRenderers[kind] = renderer;
    }
}

/**
 * 新系統ジャンプスケア描画関数を外部モジュール(monsters_extra.js)から登録する
 * @param {string} style JUMPSCARE_STYLE
 * @param {(ctx: CanvasRenderingContext2D, w: number, h: number, ent: object, t: number) => void} renderer
 */
export function registerExtraJumpscareRenderer(style, renderer) {
    if (typeof style === 'string' && style.length > 0 && typeof renderer === 'function') {
        _extraJumpscareRenderers[style] = renderer;
    }
}

/**
 * エンティティ1体を安全に描画する統一エントリ（try-finally + NaN防護）
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 */
export function drawEntity(ctx, p, ent, vis, viewHeight) {
    if (!ent || !p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.scale)) {
        return;
    }
    const renderer = MONSTER_RENDERERS[ent.kind] || _extraMonsterRenderers[ent.kind];
    if (typeof renderer !== 'function') return;

    ctx.save();
    try {
        // ガラス窓張り付き時の挙動分岐：bangは激しい震え、stareは静かにピタッと止まって見守る
        if (ent.hitGlass) {
            if (ent.glassBehavior !== GLASS_BEHAVIOR.STARE) {
                const amp = ent.isMonster ? 5.5 : 2.2;
                ctx.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
            }
        } else if (ent.glitchTimer > 0 || ent.kind === ENTITY_KIND.GHOST || ent.kind === ENTITY_KIND.SPLIT_SHADOW) {
            const jx = (ent.glitchTimer > 0 ? 7 : 1.5) * (Math.random() - 0.5);
            ctx.translate(jx, 0);
        }

        renderer(ctx, p, ent, clamp(vis, 0.1, 1.0), viewHeight);
    } finally {
        ctx.restore();
    }
}

/**
 * ============================================================================
 * 6系統ゲームオーバー（襲撃）演出描画群（すべてctx.shadowBlur不使用・秒ベース）
 * ============================================================================
 */

/**
 * 系統1：飛びつき噛みつき型（crawler / mimic）
 */
function drawJumpscareBite(ctx, w, h, ent, t) {
    const flash = (((t * 22) | 0) % 2) === 0;
    ctx.fillStyle = flash ? '#1b0305' : '#050203';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5 + (Math.random() - 0.5) * 28;
    const cy = h * 0.48 + (Math.random() - 0.5) * 24;
    const zoom = 1 + Math.min(0.70, t * 1.45);
    const r = Math.min(w, h) * 0.34 * zoom;

    ctx.translate(cx, cy);
    ctx.rotate((Math.random() - 0.5) * 0.16);

    // 歪んだ不気味な顔アップ
    ctx.fillStyle = ent.kind === ENTITY_KIND.MIMIC ? '#121015' : '#c6cbd4';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.85, r * 1.08, 0, 0, Math.PI * 2);
    ctx.fill();

    // 乱れた黒い影の髪
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = Math.max(2, r * 0.08);
    ctx.beginPath();
    for (let i = -5; i <= 5; i++) {
        ctx.moveTo(i * r * 0.16, -r * 1.15);
        ctx.lineTo(i * r * 0.20 + (Math.random() - 0.5) * 14, r * 1.15);
    }
    ctx.stroke();

    // 見開いた黒い眼窩
    ctx.fillStyle = '#050507';
    ctx.beginPath();
    ctx.ellipse(-r * 0.32, -r * 0.16, r * 0.22, r * 0.26, 0, 0, Math.PI * 2);
    ctx.ellipse(r * 0.32, -r * 0.16, r * 0.22, r * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();

    // 光る瞳（軽量同心円グロー）
    const isRedEye = (ent.kind === ENTITY_KIND.CRAWLER);
    const eyeColor = isRedEye ? '#ff1a1a' : '#ffffff';
    const eyeRgb = isRedEye ? '255,26,26' : '255,255,255';
    drawGlowCircle(ctx, -r * 0.32, -r * 0.16, r * 0.09, r * 0.28, eyeColor, eyeRgb, 1);
    drawGlowCircle(ctx, r * 0.32, -r * 0.16, r * 0.09, r * 0.28, eyeColor, eyeRgb, 1);

    // 大きく裂けた口
    ctx.fillStyle = '#240205';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.42, r * 0.44, r * 0.50, 0, 0, Math.PI * 2);
    ctx.fill();

    // 上下に並ぶ鋭い歯のシルエット
    ctx.fillStyle = '#d4d4d8';
    ctx.beginPath();
    for (let i = -3; i <= 3; i++) {
        const tx = i * r * 0.10;
        ctx.moveTo(tx - r * 0.04, r * 0.04);
        ctx.lineTo(tx, r * 0.23);
        ctx.lineTo(tx + r * 0.04, r * 0.04);

        ctx.moveTo(tx - r * 0.04, r * 0.80);
        ctx.lineTo(tx, r * 0.62);
        ctx.lineTo(tx + r * 0.04, r * 0.80);
    }
    ctx.fill();
}

/**
 * 系統2：停電・横/上から覗き込み型（tall / ceiling）
 */
function drawJumpscareBlackoutPeek(ctx, w, h, ent, t) {
    // 停電の真っ暗闇
    ctx.fillStyle = '#020204';
    ctx.fillRect(0, 0, w, h);

    const progress = clamp((t - 0.08) / 0.72, 0, 1);
    const ease = 1 - Math.pow(1 - progress, 2.4);
    const r = Math.min(w, h) * (0.28 + ease * 0.14);
    const isCeiling = (ent.kind === ENTITY_KIND.CEILING);

    ctx.save();
    try {
        if (isCeiling) {
            // 上端から逆さまの顔がヌルッと降りて中央へ迫る
            const cy = -r * 0.6 + (h * 0.48 + r * 0.6) * ease;
            ctx.translate(w * 0.5 + (Math.random() - 0.5) * 4, cy);
            ctx.rotate(Math.PI);
        } else {
            // 右端から90度折れた青白い顔がヌルッと中央へ迫る
            const cx = w + r * 0.7 - (w * 0.5 + r * 0.7) * ease;
            ctx.translate(cx, h * 0.48 + (Math.random() - 0.5) * 4);
            ctx.rotate(-1.05 + ease * 0.22);
        }

        // 青白い面長の顔
        ctx.fillStyle = '#bfc6d2';
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.78, r * 1.18, 0, 0, Math.PI * 2);
        ctx.fill();

        // 深く落ち窪んだ黒い眼窩
        ctx.fillStyle = '#030406';
        ctx.beginPath();
        ctx.ellipse(-r * 0.30, -r * 0.18, r * 0.22, r * 0.28, 0, 0, Math.PI * 2);
        ctx.ellipse(r * 0.30, -r * 0.18, r * 0.22, r * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();

        // 白く光る小さな瞳
        drawGlowCircle(ctx, -r * 0.30, -r * 0.18, r * 0.065, r * 0.22, '#ffffff', '255,255,255', 1);
        drawGlowCircle(ctx, r * 0.30, -r * 0.18, r * 0.065, r * 0.22, '#ffffff', '255,255,255', 1);

        // 縦に大きく裂けた真っ黒な口
        ctx.fillStyle = '#050204';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.46, r * 0.24, r * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
    } finally {
        ctx.restore();
    }

    // 終盤(0.80s〜)：左右両端から極太の黒い手が視界を完全に塞ぐ
    const handProg = clamp((t - 0.80) / 0.24, 0, 1);
    if (handProg > 0) {
        const reach = w * 0.56 * handProg;
        ctx.fillStyle = '#030305';
        ctx.fillRect(0, 0, reach, h);
        ctx.fillRect(w - reach, 0, reach, h);

        // 伸びる黒い指のシルエット
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
            const fy = h * (0.14 + i * 0.18);
            const fh = h * 0.11;
            ctx.ellipse(reach, fy, w * 0.14, fh * 0.5, 0, 0, Math.PI * 2);
            ctx.ellipse(w - reach, fy, w * 0.14, fh * 0.5, 0, 0, Math.PI * 2);
        }
        ctx.fill();
    }
}

/**
 * 系統3：真紅侵食・黒髪カーテン型（ghost）
 */
function drawJumpscareRedHair(ctx, w, h, ent, t) {
    const redProg = clamp(t / 0.45, 0, 1);
    const pulse = 0.85 + Math.sin(t * 20) * 0.15;

    // 画面全体が真っ赤に侵食される背景
    ctx.fillStyle = `rgb(${(125 * redProg * pulse + 28) | 0}, 6, 12)`;
    ctx.fillRect(0, 0, w, h);

    // 青白い顔が赤い闇の奥に浮かぶ
    const cx = w * 0.5;
    const cy = h * 0.47;
    const r = Math.min(w, h) * (0.30 + clamp(t * 0.35, 0, 0.25));
    ctx.fillStyle = `rgba(210,218,228,${0.82 * clamp(1 - t * 0.35, 0.3, 1)})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.82, r * 1.05, 0, 0, Math.PI * 2);
    ctx.fill();

    // 上から大量の黒い髪の束がカーテン状に画面全体を覆い尽くす
    const curtainDrop = clamp(t / 0.55, 0, 1);
    const strandCount = 26;
    ctx.strokeStyle = '#050508';
    ctx.lineCap = 'round';
    for (let i = 0; i < strandCount; i++) {
        const ratio = i / (strandCount - 1);
        const sx = ratio * w;
        const thick = (w / strandCount) * (0.85 + ((i * 7) % 5) * 0.18);
        const len = h * (0.35 + curtainDrop * 0.82) + ((i * 31) % 70);
        const sway = Math.sin(t * 9 + i * 0.9) * 10;
        ctx.lineWidth = Math.max(4, thick);
        ctx.beginPath();
        ctx.moveTo(sx, -10);
        ctx.quadraticCurveTo(sx + sway, len * 0.55, sx - sway * 0.6, len);
        ctx.stroke();
    }

    // 黒髪の隙間から2つの赤い瞳だけがじっと見開かれる
    const eyeSpread = Math.min(w, h) * 0.145;
    const eyeY = h * 0.44;
    const eyeScale = 1 + clamp(t * 0.5, 0, 0.45);
    drawGlowCircle(ctx, cx - eyeSpread, eyeY, 10 * eyeScale, 36 * eyeScale, '#ff1a2a', '255,26,42', 1);
    drawGlowCircle(ctx, cx + eyeSpread, eyeY, 10 * eyeScale, 36 * eyeScale, '#ff1a2a', '255,26,42', 1);

    // 瞳孔の細い黒い点
    ctx.fillStyle = '#080102';
    ctx.beginPath();
    ctx.arc(cx - eyeSpread, eyeY, 3.2 * eyeScale, 0, Math.PI * 2);
    ctx.arc(cx + eyeSpread, eyeY, 3.2 * eyeScale, 0, Math.PI * 2);
    ctx.fill();
}

/**
 * 系統4：渦飲み込み・視界回転型（spiralMimic）
 */
function drawJumpscareSpiralVoid(ctx, w, h, ent, t) {
    ctx.fillStyle = '#050508';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.48;
    const maxDim = Math.hypot(w, h) * 0.65;
    const expand = clamp(t / 0.85, 0.12, 1.0);
    const spin = t * 9.5;

    // 吸い込まれる同心リング群
    ctx.strokeStyle = 'rgba(205,214,226,0.22)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
        const phase = ((i / 9) - (t * 1.15) % 1 + 1) % 1;
        const rad = Math.max(4, phase * maxDim);
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();
    }

    // 顔の中央から画面いっぱいへ拡大する回転スパイラル
    ctx.save();
    try {
        ctx.translate(cx, cy);
        ctx.rotate(spin * 0.35);

        ctx.strokeStyle = 'rgba(232,238,246,0.85)';
        ctx.lineWidth = Math.max(4, Math.min(w, h) * 0.032 * expand);
        strokeSpiralPath(ctx, 0, 0, maxDim * expand, spin, 4.5, 64);

        ctx.strokeStyle = 'rgba(130,145,165,0.52)';
        ctx.lineWidth = Math.max(3, Math.min(w, h) * 0.022 * expand);
        strokeSpiralPath(ctx, 0, 0, maxDim * expand * 0.92, spin + Math.PI, 4.0, 56);
    } finally {
        ctx.restore();
    }

    // 中心の漆黒の穴（終盤に画面全体を飲み込む）
    const holeR = maxDim * (0.08 + Math.pow(clamp((t - 0.55) / 0.65, 0, 1), 2) * 0.98);
    ctx.fillStyle = '#020204';
    ctx.beginPath();
    ctx.arc(cx, cy, holeR, 0, Math.PI * 2);
    ctx.fill();
}

/**
 * 系統5：青白暗転・帽子ゼロ距離微笑み型（hatWoman）
 */
function drawJumpscarePaleSmile(ctx, w, h, ent, t) {
    // 冷たい青白い暗闇（終盤1.02s〜はフッと完全暗転）
    const fadeOut = 1 - clamp((t - 0.98) / 0.24, 0, 1);
    ctx.fillStyle = '#03060c';
    ctx.fillRect(0, 0, w, h);
    if (fadeOut <= 0.01) return;

    const cx = w * 0.5;
    const cy = h * 0.48;
    const zoom = 1 + clamp(t * 0.62, 0, 0.58);
    const r = Math.min(w, h) * 0.32 * zoom;

    ctx.save();
    try {
        ctx.globalAlpha = fadeOut;
        ctx.translate(cx, cy);
        ctx.rotate(0.08 + clamp(t * 0.14, 0, 0.16));

        // 背後から差す冷たい青白い霧
        const mist = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.65);
        mist.addColorStop(0, 'rgba(165,195,225,0.22)');
        mist.addColorStop(1, 'rgba(3,6,12,0)');
        ctx.fillStyle = mist;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
        ctx.fill();

        // 青白い顔輪郭＋ツバの影で潰れた真っ暗な上半分
        ctx.fillStyle = '#c8d6e6';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.12, r * 0.78, r * 0.96, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#04070d';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.06, r * 0.84, r * 0.68, 0, 0, Math.PI * 2);
        ctx.fill();

        // 画面上方を覆う巨大な白い帽子のツバ
        ctx.fillStyle = '#dce6f2';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.62, r * 1.95, r * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(4,7,13,0.82)';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.46, r * 1.75, r * 0.30, 0, 0, Math.PI);
        ctx.fill();

        // 暗闇の下半分に異様に大きく裂けた口と真っ白な歯の笑顔だけが浮かぶ
        ctx.fillStyle = '#090306';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.44, r * 0.64, r * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();

        // 上下の真っ白な歯列（等間隔の歯の区切り線付き）
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.42, r * 0.56, r * 0.17, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#0b0c12';
        ctx.lineWidth = Math.max(2, r * 0.028);
        ctx.beginPath();
        ctx.moveTo(-r * 0.56, r * 0.42);
        ctx.lineTo(r * 0.56, r * 0.42);
        for (let i = -4; i <= 4; i++) {
            const tx = i * r * 0.115;
            ctx.moveTo(tx, r * 0.25);
            ctx.lineTo(tx, r * 0.59);
        }
        ctx.stroke();
    } finally {
        ctx.restore();
    }
}

/**
 * 系統6：縦裂け・白ノイズ呑み込み型（splitShadow）
 */
function drawJumpscareSplitStatic(ctx, w, h, ent, t) {
    ctx.fillStyle = '#040508';
    ctx.fillRect(0, 0, w, h);

    const splitProg = clamp(t / 0.52, 0, 1);
    const ease = 1 - Math.pow(1 - splitProg, 2);
    const cx = w * 0.5;
    const cy = h * 0.48;
    const r = Math.min(w, h) * (0.36 + ease * 0.28);
    const gap = w * 0.48 * ease;

    // 中央の真っ黒な大口が画面全体を呑み込む
    ctx.fillStyle = '#010103';
    ctx.beginPath();
    ctx.ellipse(cx, cy, gap + r * 0.22, h * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // 呑み込み空洞内の無数の白い眼点
    if (t < 0.78) {
        ctx.fillStyle = '#f1f5f9';
        for (let i = 0; i < 10; i++) {
            const px = cx + Math.sin(i * 2.3 + t * 5) * (gap * 0.65 + 12);
            const py = cy + Math.cos(i * 1.9 + t * 4) * (h * 0.28);
            const pr = 3 + (i % 3) * 2.2;
            ctx.beginPath();
            ctx.arc(px, py, pr, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // 左右へパカッと真っ二つに割れる白い人影の頭部シェル
    ctx.fillStyle = '#dde6ef';
    ctx.beginPath();
    ctx.ellipse(cx - gap, cy, r * 0.52, r * 1.15, -ease * 0.22, Math.PI * 0.5, Math.PI * 1.5);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(cx + gap, cy, r * 0.52, r * 1.15, ease * 0.22, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.closePath();
    ctx.fill();

    // 中盤(0.24s〜0.72s)：監視カメラ風の砂嵐横ノイズが走る
    if (t >= 0.24 && t <= 0.72) {
        const bandCount = 18;
        for (let i = 0; i < bandCount; i++) {
            const by = Math.random() * h;
            const bh = 2 + Math.random() * 11;
            const alpha = 0.14 + Math.random() * 0.38;
            ctx.fillStyle = (i % 3 === 0)
                ? `rgba(240,248,255,${alpha})`
                : `rgba(140,155,170,${alpha * 0.7})`;
            ctx.fillRect(0, by, w, bh);
        }
    }

    // 終盤(0.72s〜)：急激な無音カットに合わせて真っ暗に落ちる
    if (t > 0.72) {
        const blackAlpha = clamp((t - 0.72) / 0.14, 0, 1);
        ctx.fillStyle = `rgba(2,2,4,${blackAlpha})`;
        ctx.fillRect(0, 0, w, h);
    }
}

/**
 * 化け物がエレベーターに乗り込んでしまった時のジャンプスケア演出ディスパッチャ
 * （基本6系統＋monsters_extra.js外部登録系統／ctx.shadowBlur 撤廃・try-finally保護・秒ベース制御）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {object} ent
 * @param {number} jumpscareTimer 経過秒数
 */
export function drawJumpscare(ctx, w, h, ent, jumpscareTimer) {
    if (!ent || w <= 0 || h <= 0) return;

    const t = Number.isFinite(jumpscareTimer) ? Math.max(0, jumpscareTimer) : 0;
    const style = MONSTER_JUMPSCARE_STYLE[ent.kind] || JUMPSCARE_STYLE.BITE;

    ctx.save();
    try {
        const extraRenderer = _extraJumpscareRenderers[style];
        if (typeof extraRenderer === 'function') {
            extraRenderer(ctx, w, h, ent, t);
            return;
        }

        if (style === JUMPSCARE_STYLE.BLACKOUT_PEEK) {
            drawJumpscareBlackoutPeek(ctx, w, h, ent, t);
        } else if (style === JUMPSCARE_STYLE.RED_HAIR) {
            drawJumpscareRedHair(ctx, w, h, ent, t);
        } else if (style === JUMPSCARE_STYLE.SPIRAL_VOID) {
            drawJumpscareSpiralVoid(ctx, w, h, ent, t);
        } else if (style === JUMPSCARE_STYLE.PALE_SMILE) {
            drawJumpscarePaleSmile(ctx, w, h, ent, t);
        } else if (style === JUMPSCARE_STYLE.SPLIT_STATIC) {
            drawJumpscareSplitStatic(ctx, w, h, ent, t);
        } else {
            drawJumpscareBite(ctx, w, h, ent, t);
        }
    } finally {
        ctx.restore();
    }
}