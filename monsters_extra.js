/**
 * monsters_extra.js
 * @version v11.0 (Plan B: Dynamic Randomization & Visual Polish - Phase 3)
 * @changes
 *   - [v11.0] 好評な透け感(globalAlpha)は一切変更せず、drawSprinterPose() の顔造形のみを「面長輪郭・落ち窪んだ黒眼窩・鋭い白目＆極小ズレ瞳・縦裂け口(不揃いな歯の点付き)」へホラー強化(ctx.shadowBlur完全不使用・GCゼロ／drawDropLurker・2重残像・ジャンプスケア描画は無変更)
 *   - [v4.0] (New Monsters: Drop Lurker & Sprinter - Phase 5)
 *            - 新化け物2種(dropLurker: 天井から落ちる化け物 / sprinter: 疾走する化け物)専用の拡張Canvas 2D描画モジュールを新規作成
 *            - import.meta.url クエリ自動伝播(_Q + Promise.all)対応により、main.js の APP_VER からキャッシュ統一を自動継承
 *            - drawDropLurker(天井潜伏→重力落下→床這い突進→ガラス張り付き)および drawSprinter(極端前傾全力疾走＋2重残像＋ガラス激突)を実装（ctx.shadowBlur完全不使用・try-finally保護・NaN防護・GCゼロ）
 *            - 新2系統ジャンプスケア描画(CEILING_DROP / SPEED_BLUR)を実装し、monsters.js の外部登録フックへ自己登録
 *
 * 責務：新化け物2種のエンティティ描画および新2系統ジャンプスケア演出の提供
 *       ※monsters.js からのヘルパー参照＋自己登録により循環参照ゼロを維持
 */

const _Q = new URL(import.meta.url).search;
const [
    {
        ENTITY_KIND,
        JUMPSCARE_STYLE,
        TIMING,
        clamp,
        lerp,
        shadeHexColor
    },
    {
        drawGlowCircle,
        drawGlowEllipse,
        registerExtraMonsterRenderer,
        registerExtraJumpscareRenderer
    }
] = await Promise.all([
    import(`./constants.js${_Q}`),
    import(`./monsters.js${_Q}`)
]);

/**
 * ============================================================================
 * 新化け物1：天井から落ちる化け物（dropLurker）
 * - cling    ：天井(p.ceilY)に逆さま張り付き＋長い腕と黒髪が垂れ下がり落下直前に強く揺れる
 * - dropping ：天井から床へ重力落下(dropYRatio: 0→1)＋縦方向の落下残像ライン
 * - rush     ：床に着地して四つん這い姿勢で急接近（ガラス衝突時は窓下部へ這い上がり張り付く）
 * ============================================================================
 */

/**
 * 天井から落ちる化け物の描画
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number, floorY:number, ceilY:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 */
export function drawDropLurker(ctx, p, ent, vis, viewHeight) {
    const unit = viewHeight * 0.56 * p.scale;
    if (!Number.isFinite(unit) || unit <= 0.5) return;

    const x = p.x;
    const floorY = Number.isFinite(p.floorY) ? p.floorY : p.y;
    const ceilY = Number.isFinite(p.ceilY) ? p.ceilY : (viewHeight * 0.14);
    const dropPhase = ent.hitGlass ? 'rush' : (ent.dropPhase || 'rush');

    ctx.globalAlpha = Math.min(1, vis + 0.18);

    // ------------------------------------------------------------------------
    // 第1段階：天井潜伏（cling）
    // ------------------------------------------------------------------------
    if (dropPhase === 'cling') {
        const clingRatio = clamp((Number.isFinite(ent.dropTimer) ? ent.dropTimer : 0) / TIMING.DROP_CLING_SEC, 0, 1);
        // 落下直前に向かって揺れが大きくなる予兆演出
        const preShake = (clingRatio > 0.55)
            ? Math.sin(ent.phase * 4.5) * unit * 0.045 * ((clingRatio - 0.55) / 0.45)
            : Math.sin(ent.phase * 1.4) * unit * 0.015;
        const cx = x + preShake;
        const cy = ceilY;

        // 天井に絡みつく4本の細長い手足
        ctx.strokeStyle = '#101216';
        ctx.lineWidth = Math.max(2, unit * 0.048);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        // 左側手足
        ctx.moveTo(cx - unit * 0.08, cy + unit * 0.12);
        ctx.lineTo(cx - unit * 0.28, cy + unit * 0.20);
        ctx.lineTo(cx - unit * 0.40, cy);
        ctx.moveTo(cx - unit * 0.06, cy + unit * 0.15);
        ctx.lineTo(cx - unit * 0.18, cy + unit * (0.42 + clingRatio * 0.10));
        // 右側手足
        ctx.moveTo(cx + unit * 0.08, cy + unit * 0.12);
        ctx.lineTo(cx + unit * 0.28, cy + unit * 0.20);
        ctx.lineTo(cx + unit * 0.40, cy);
        ctx.moveTo(cx + unit * 0.06, cy + unit * 0.15);
        ctx.lineTo(cx + unit * 0.18, cy + unit * (0.42 + clingRatio * 0.10));
        ctx.stroke();

        // 丸まった黒い胴体
        ctx.fillStyle = '#13151b';
        ctx.beginPath();
        ctx.ellipse(cx, cy + unit * 0.14, unit * 0.17, unit * 0.11, 0, 0, Math.PI * 2);
        ctx.fill();

        // 下へ長く垂れ下がる黒髪と逆さまの青白い顔
        const headR = unit * 0.11;
        const headY = cy + unit * 0.26;

        ctx.strokeStyle = '#07070a';
        ctx.lineWidth = Math.max(1.4, headR * 0.15);
        ctx.beginPath();
        for (let i = -3; i <= 3; i++) {
            const sway = Math.sin(ent.phase * 1.8 + i) * 3.5;
            ctx.moveTo(cx + i * headR * 0.24, headY);
            ctx.lineTo(cx + i * headR * 0.28 + sway, headY + headR * 2.4);
        }
        ctx.stroke();

        ctx.fillStyle = shadeHexColor('#c2c8d4', Math.min(1, vis + 0.15));
        ctx.beginPath();
        ctx.ellipse(cx, headY, headR * 0.90, headR * 1.02, 0, 0, Math.PI * 2);
        ctx.fill();

        // 見開いた白い目（暗がりでも天井の異変に気づける発光）
        const glowPad = Math.max(2, headR * 0.26);
        drawGlowEllipse(ctx, cx - headR * 0.34, headY + headR * 0.20, headR * 0.20, headR * 0.22, glowPad, '#f8fafc', '240,248,255', 1);
        drawGlowEllipse(ctx, cx + headR * 0.34, headY + headR * 0.20, headR * 0.20, headR * 0.22, glowPad, '#f8fafc', '240,248,255', 1);

        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(cx - headR * 0.34, headY + headR * 0.22, Math.max(1.1, headR * 0.065), 0, Math.PI * 2);
        ctx.arc(cx + headR * 0.34, headY + headR * 0.22, Math.max(1.1, headR * 0.065), 0, Math.PI * 2);
        ctx.fill();

        // 逆さまに開いた口
        ctx.fillStyle = '#2b0408';
        ctx.beginPath();
        ctx.ellipse(cx, headY - headR * 0.30, headR * 0.34, headR * 0.20, 0, 0, Math.PI * 2);
        ctx.fill();

        // 床面の落下予測影（うっすら濃くなる）
        ctx.fillStyle = `rgba(0,0,0,${(0.22 + clingRatio * 0.24) * vis})`;
        ctx.beginPath();
        ctx.ellipse(x, floorY + unit * 0.01, unit * (0.14 + clingRatio * 0.08), unit * 0.032, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 1;
        return;
    }

    // ------------------------------------------------------------------------
    // 第2段階：重力落下中（dropping）
    // ------------------------------------------------------------------------
    if (dropPhase === 'dropping') {
        const ratio = clamp(Number.isFinite(ent.dropYRatio) ? ent.dropYRatio : 0.5, 0, 1);
        const bodyY = lerp(ceilY + unit * 0.18, floorY - unit * 0.20, ratio);

        // 床面の影が急拡大
        ctx.fillStyle = `rgba(0,0,0,${(0.32 + ratio * 0.38) * vis})`;
        ctx.beginPath();
        ctx.ellipse(x, floorY + unit * 0.01, unit * (0.16 + ratio * 0.16), unit * 0.045, 0, 0, Math.PI * 2);
        ctx.fill();

        // 縦方向の落下スピード残像ライン（3本）
        ctx.strokeStyle = `rgba(180,192,208,${0.30 * vis})`;
        ctx.lineWidth = Math.max(1.4, unit * 0.025);
        ctx.beginPath();
        const trailLen = unit * (0.35 + ratio * 0.45);
        ctx.moveTo(x - unit * 0.14, bodyY - trailLen);
        ctx.lineTo(x - unit * 0.14, bodyY - unit * 0.05);
        ctx.moveTo(x, bodyY - trailLen * 1.15);
        ctx.lineTo(x, bodyY - unit * 0.08);
        ctx.moveTo(x + unit * 0.14, bodyY - trailLen);
        ctx.lineTo(x + unit * 0.14, bodyY - unit * 0.05);
        ctx.stroke();

        // 落下しながらバタつく四肢
        ctx.strokeStyle = '#111318';
        ctx.lineWidth = Math.max(2, unit * 0.052);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x - unit * 0.08, bodyY);
        ctx.lineTo(x - unit * 0.34, bodyY - unit * 0.26);
        ctx.moveTo(x + unit * 0.08, bodyY);
        ctx.lineTo(x + unit * 0.34, bodyY - unit * 0.26);
        ctx.moveTo(x - unit * 0.06, bodyY + unit * 0.05);
        ctx.lineTo(x - unit * 0.28, bodyY + unit * 0.22);
        ctx.moveTo(x + unit * 0.06, bodyY + unit * 0.05);
        ctx.lineTo(x + unit * 0.28, bodyY + unit * 0.22);
        ctx.stroke();

        // 胴体と上に逆立つ黒髪
        ctx.fillStyle = '#15171d';
        ctx.beginPath();
        ctx.ellipse(x, bodyY, unit * 0.17, unit * 0.13, 0, 0, Math.PI * 2);
        ctx.fill();

        const headR = unit * 0.115;
        const headY = bodyY + unit * 0.12;
        ctx.strokeStyle = '#07070a';
        ctx.lineWidth = Math.max(1.4, headR * 0.16);
        ctx.beginPath();
        for (let i = -3; i <= 3; i++) {
            ctx.moveTo(x + i * headR * 0.24, headY);
            ctx.lineTo(x + i * headR * 0.34, headY - headR * 2.1);
        }
        ctx.stroke();

        ctx.fillStyle = shadeHexColor('#c4cad6', Math.min(1, vis + 0.15));
        ctx.beginPath();
        ctx.ellipse(x, headY, headR * 0.92, headR * 0.98, 0, 0, Math.PI * 2);
        ctx.fill();

        const glowPad = Math.max(2, headR * 0.25);
        drawGlowEllipse(ctx, x - headR * 0.34, headY + headR * 0.12, headR * 0.20, headR * 0.22, glowPad, '#ffffff', '255,255,255', 1);
        drawGlowEllipse(ctx, x + headR * 0.34, headY + headR * 0.12, headR * 0.20, headR * 0.22, glowPad, '#ffffff', '255,255,255', 1);

        ctx.globalAlpha = 1;
        return;
    }

    // ------------------------------------------------------------------------
    // 第3段階：着地後の床這い突進（rush）＆ ガラス窓張り付き（hitGlass）
    // ------------------------------------------------------------------------
    const y = ent.hitGlass ? floorY - unit * 0.30 : floorY;
    const wiggle = Math.sin(ent.phase) * unit * 0.085;

    // 地面の暗い影
    ctx.fillStyle = `rgba(0,0,0,${0.66 * vis})`;
    ctx.beginPath();
    ctx.ellipse(x, floorY + unit * 0.01, unit * 0.31, unit * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();

    // 細長く歪んだ四肢（ガラス張り付き時は両腕を窓上側へ叩きつける）
    ctx.strokeStyle = '#111318';
    ctx.lineWidth = Math.max(2, unit * 0.052);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const frontTipY = ent.hitGlass ? y - unit * 0.50 : y;
    ctx.beginPath();
    // 左側
    ctx.moveTo(x - unit * 0.08, y - unit * 0.22);
    ctx.lineTo(x - unit * 0.31, y - unit * 0.38 + wiggle);
    ctx.lineTo(x - unit * 0.39, frontTipY);
    ctx.moveTo(x - unit * 0.06, y - unit * 0.17);
    ctx.lineTo(x - unit * 0.25, y - unit * 0.27 - wiggle);
    ctx.lineTo(x - unit * 0.30, y);
    // 右側
    ctx.moveTo(x + unit * 0.08, y - unit * 0.22);
    ctx.lineTo(x + unit * 0.31, y - unit * 0.38 - wiggle);
    ctx.lineTo(x + unit * 0.39, frontTipY);
    ctx.moveTo(x + unit * 0.06, y - unit * 0.17);
    ctx.lineTo(x + unit * 0.25, y - unit * 0.27 + wiggle);
    ctx.lineTo(x + unit * 0.30, y);
    ctx.stroke();

    // 背中を丸めた黒い胴体
    ctx.fillStyle = '#15171d';
    ctx.beginPath();
    ctx.ellipse(x, y - unit * 0.23, unit * 0.19, unit * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();

    // 乱れた長い黒髪と青白い顔（crawlerの赤目と明確差別化する白い見開き目＋黒髪）
    const headR = unit * 0.118;
    const headY = y - unit * 0.24 + Math.sin(ent.phase * 1.6) * unit * 0.025;

    ctx.strokeStyle = '#07070a';
    ctx.lineWidth = Math.max(1.5, headR * 0.16);
    ctx.beginPath();
    for (let i = -3; i <= 3; i++) {
        ctx.moveTo(x + i * headR * 0.26, headY - headR * 0.95);
        ctx.lineTo(x + i * headR * 0.34 + Math.sin(ent.phase + i) * 3, headY + headR * 1.45);
    }
    ctx.stroke();

    ctx.fillStyle = shadeHexColor('#c4cad6', vis);
    ctx.beginPath();
    ctx.ellipse(x, headY, headR * 0.96, headR * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();

    // 見開いた白い目（軽量グロー）＋焦点の合わない黒目
    const glowPad = Math.max(2, headR * 0.26);
    drawGlowEllipse(ctx, x - headR * 0.34, headY - headR * 0.10, headR * 0.21, headR * 0.24, glowPad, '#ffffff', '255,255,255', 1);
    drawGlowEllipse(ctx, x + headR * 0.34, headY - headR * 0.10, headR * 0.21, headR * 0.24, glowPad, '#ffffff', '255,255,255', 1);

    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(x - headR * 0.34, headY - headR * 0.09, Math.max(1.1, headR * 0.07), 0, Math.PI * 2);
    ctx.arc(x + headR * 0.34, headY - headR * 0.11, Math.max(1.1, headR * 0.07), 0, Math.PI * 2);
    ctx.fill();

    // 大きく縦に裂けた暗い口
    ctx.fillStyle = '#260307';
    ctx.beginPath();
    ctx.ellipse(x, headY + headR * 0.42, headR * 0.42, headR * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
}

/**
 * ============================================================================
 * 新化け物2：疾走する化け物（sprinter）
 * - 極端に前傾した細身の黒い人影＋面長の青白い顔＋落ち窪んだ黒眼窩＋鋭い白目と縦裂け口
 * - 移動中は背後に2重の残像シルエット(モーションブラー)を描画して異常な速度を明示
 * - ガラス衝突時は前のめりに両手を窓へ叩きつけて張り付く
 * ============================================================================
 */

/**
 * 疾走する化け物の1体分シルエット描画ヘルパー（本体＋2重残像で共用・GCゼロ）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} footY
 * @param {number} unit
 * @param {number} phase
 * @param {number} vis
 * @param {boolean} hitGlass
 * @param {boolean} isGhostTrail
 */
function drawSprinterPose(ctx, cx, footY, unit, phase, vis, hitGlass, isGhostTrail) {
    const stride = hitGlass ? 0 : Math.sin(phase);
    const bounce = hitGlass ? 0 : Math.abs(Math.cos(phase)) * unit * 0.065;
    const baseY = footY - bounce;

    const hipY = baseY - unit * 0.43;
    const shoulderY = baseY - unit * (hitGlass ? 0.76 : 0.69);
    const leanX = hitGlass ? 0 : (Math.sin(phase * 0.5) * unit * 0.025);

    // 高速で大きく踏み込む脚
    ctx.strokeStyle = isGhostTrail ? '#0f1218' : '#0b0c10';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2, unit * 0.072);

    ctx.beginPath();
    if (hitGlass) {
        ctx.moveTo(cx - unit * 0.06, hipY);
        ctx.lineTo(cx - unit * 0.11, footY);
        ctx.moveTo(cx + unit * 0.06, hipY);
        ctx.lineTo(cx + unit * 0.11, footY);
    } else {
        const leftLift = Math.max(0, stride) * unit * 0.22;
        const rightLift = Math.max(0, -stride) * unit * 0.22;
        ctx.moveTo(cx - unit * 0.05, hipY);
        ctx.lineTo(cx - unit * 0.14 - stride * unit * 0.06, hipY + unit * 0.22 - leftLift * 0.5);
        ctx.lineTo(cx - unit * 0.10, footY - leftLift);

        ctx.moveTo(cx + unit * 0.05, hipY);
        ctx.lineTo(cx + unit * 0.14 + stride * unit * 0.06, hipY + unit * 0.22 - rightLift * 0.5);
        ctx.lineTo(cx + unit * 0.10, footY - rightLift);
    }
    ctx.stroke();

    // 細身の真っ黒な前傾胴体
    ctx.fillStyle = isGhostTrail ? '#12151d' : '#0e1015';
    ctx.beginPath();
    ctx.moveTo(cx - unit * 0.14 + leanX, shoulderY);
    ctx.lineTo(cx + unit * 0.14 + leanX, shoulderY);
    ctx.lineTo(cx + unit * 0.09, hipY + unit * 0.04);
    ctx.lineTo(cx - unit * 0.09, hipY + unit * 0.04);
    ctx.closePath();
    ctx.fill();

    // 激しく振る両腕（ガラス激突時は窓へ両手を強く押し当てる）
    ctx.strokeStyle = isGhostTrail ? '#12151d' : '#101218';
    ctx.lineWidth = Math.max(2, unit * 0.056);
    ctx.beginPath();
    if (hitGlass) {
        const slam = Math.sin(phase * 1.8) * unit * 0.03;
        ctx.moveTo(cx - unit * 0.13, shoulderY + unit * 0.04);
        ctx.lineTo(cx - unit * 0.25, shoulderY - unit * 0.06 + slam);
        ctx.moveTo(cx + unit * 0.13, shoulderY + unit * 0.04);
        ctx.lineTo(cx + unit * 0.25, shoulderY - unit * 0.06 - slam);
    } else {
        ctx.moveTo(cx - unit * 0.13 + leanX, shoulderY + unit * 0.04);
        ctx.lineTo(cx - unit * 0.26 + leanX, shoulderY + unit * 0.18 - stride * unit * 0.17);
        ctx.moveTo(cx + unit * 0.13 + leanX, shoulderY + unit * 0.04);
        ctx.lineTo(cx + unit * 0.26 + leanX, shoulderY + unit * 0.18 + stride * unit * 0.17);
    }
    ctx.stroke();

    // 前に突き出した面長の青白い頭部（ホラー強化造形）
    const headR = unit * 0.112;
    const headX = cx + leanX;
    const headY = shoulderY - headR * (hitGlass ? 0.92 : 0.72);

    ctx.fillStyle = isGhostTrail
        ? shadeHexColor('#7c8798', vis)
        : shadeHexColor('#c8d0dc', Math.min(1, vis + 0.16));
    ctx.beginPath();
    ctx.ellipse(headX, headY, headR * 0.76, headR * 1.20, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isGhostTrail) return;

    // 深く落ち窪んだ黒い眼窩
    ctx.fillStyle = '#07080c';
    ctx.beginPath();
    ctx.ellipse(headX - headR * 0.30, headY - headR * 0.16, headR * 0.23, headR * 0.26, 0, 0, Math.PI * 2);
    ctx.ellipse(headX + headR * 0.30, headY - headR * 0.16, headR * 0.23, headR * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();

    // 落ち窪んだ眼窩の奥で鋭く光る細い白目（軽量グロー）
    const glowPad = Math.max(1.5, headR * 0.20);
    drawGlowEllipse(ctx, headX - headR * 0.30, headY - headR * 0.16, headR * 0.16, headR * 0.13, glowPad, '#f4f8ff', '240,248,255', 1);
    drawGlowEllipse(ctx, headX + headR * 0.30, headY - headR * 0.16, headR * 0.16, headR * 0.13, glowPad, '#f4f8ff', '240,248,255', 1);

    // 焦点の合わない極小のズレた黒瞳
    const pupilR = Math.max(1.0, headR * 0.055);
    ctx.fillStyle = '#020305';
    ctx.beginPath();
    ctx.arc(headX - headR * 0.31, headY - headR * 0.18, pupilR, 0, Math.PI * 2);
    ctx.arc(headX + headR * 0.29, headY - headR * 0.14, pupilR, 0, Math.PI * 2);
    ctx.fill();

    // 顎まで縦に細長く裂けた真っ暗な口
    const mouthY = headY + headR * 0.48;
    const mouthRx = headR * 0.26;
    const mouthRy = headR * 0.50;
    ctx.fillStyle = '#140206';
    ctx.beginPath();
    ctx.ellipse(headX, mouthY, mouthRx, mouthRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // 縦裂け口の上下に覗く不揃いな歯の点（近接〜ガラス張り付き時）
    if (headR > 5) {
        const toothR = Math.max(0.9, headR * 0.048);
        ctx.fillStyle = '#d4d8dc';
        ctx.beginPath();
        // 上歯の点（3点・不揃い）
        ctx.arc(headX - mouthRx * 0.46, mouthY - mouthRy * 0.66, toothR, 0, Math.PI * 2);
        ctx.arc(headX + mouthRx * 0.04, mouthY - mouthRy * 0.74, toothR * 1.15, 0, Math.PI * 2);
        ctx.arc(headX + mouthRx * 0.48, mouthY - mouthRy * 0.62, toothR * 0.9, 0, Math.PI * 2);
        // 下歯の点（2点・不揃い）
        ctx.arc(headX - mouthRx * 0.28, mouthY + mouthRy * 0.68, toothR * 0.95, 0, Math.PI * 2);
        ctx.arc(headX + mouthRx * 0.30, mouthY + mouthRy * 0.64, toothR * 1.05, 0, Math.PI * 2);
        ctx.fill();
    }
}

/**
 * 疾走する化け物の描画（2重残像モーションブラー＋本体）
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 */
export function drawSprinter(ctx, p, ent, vis, viewHeight) {
    const unit = viewHeight * 0.61 * p.scale;
    if (!Number.isFinite(unit) || unit <= 0.5) return;

    const x = p.x;
    const footY = p.y;

    // 足元の影
    ctx.fillStyle = `rgba(0,0,0,${0.62 * vis})`;
    ctx.beginPath();
    ctx.ellipse(x, footY + unit * 0.01, unit * 0.22, unit * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();

    // 移動中のみ背後に2重の残像シルエットを描画（奥側へわずかに縮小・減衰）
    if (!ent.hitGlass) {
        for (let tIdx = 2; tIdx >= 1; tIdx--) {
            const trailScale = 1 - tIdx * 0.11;
            const trailY = footY - unit * (tIdx * 0.055);
            const trailAlpha = (tIdx === 2 ? 0.17 : 0.30) * Math.min(1, vis + 0.15);
            ctx.globalAlpha = trailAlpha;
            drawSprinterPose(
                ctx,
                x,
                trailY,
                unit * trailScale,
                ent.phase - tIdx * 0.85,
                vis * 0.72,
                false,
                true
            );
        }
    }

    // 本体描画
    ctx.globalAlpha = Math.min(1, vis + 0.18);
    drawSprinterPose(ctx, x, footY, unit, ent.phase, vis, Boolean(ent.hitGlass), false);
    ctx.globalAlpha = 1;
}

/**
 * ============================================================================
 * 新2系統ジャンプスケア描画群（ctx.shadowBlur完全不使用・秒ベース・GCゼロ）
 * ============================================================================
 */

/**
 * 系統7：天井崩落落下型ジャンプスケア（dropLurker）
 * - 画面上端から逆さまの青白い顔と長い黒髪・黒い腕が一気に落下して視界を覆い尽くす
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {object} ent
 * @param {number} t
 */
function drawJumpscareCeilingDrop(ctx, w, h, ent, t) {
    const flash = (t >= 0.14 && t <= 0.42 && ((((t * 24) | 0) % 2) === 0));
    ctx.fillStyle = flash ? '#180408' : '#030306';
    ctx.fillRect(0, 0, w, h);

    // 0.00s〜0.20s で上端から画面中央へ一気に落下
    const dropProg = clamp(t / 0.20, 0, 1);
    const dropEase = dropProg * dropProg;
    const bounce = (t > 0.20)
        ? Math.sin((t - 0.20) * 28) * Math.exp(-(t - 0.20) * 5.5) * 22
        : 0;

    const jitterX = (t > 0.18) ? (Math.random() - 0.5) * 20 : 0;
    const jitterY = (t > 0.18) ? (Math.random() - 0.5) * 16 : 0;
    const cx = w * 0.5 + jitterX;
    const cy = lerp(-h * 0.38, h * 0.48, dropEase) + bounce + jitterY;
    const r = Math.min(w, h) * (0.34 + clamp((t - 0.18) * 0.45, 0, 0.34));

    ctx.save();
    try {
        ctx.translate(cx, cy);
        ctx.rotate(Math.PI + (Math.random() - 0.5) * 0.12);

        // 下（元の上）へ大きく広がる長い黒髪の束
        ctx.strokeStyle = '#050508';
        ctx.lineWidth = Math.max(4, r * 0.09);
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = -6; i <= 6; i++) {
            const sx = i * r * 0.15;
            ctx.moveTo(sx, -r * 0.95);
            ctx.lineTo(sx * 1.25 + (Math.random() - 0.5) * 16, r * 1.35);
        }
        ctx.stroke();

        // 青白い逆さまの顔アップ
        ctx.fillStyle = '#c5ccd8';
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.86, r * 1.08, 0, 0, Math.PI * 2);
        ctx.fill();

        // 深く落ち窪んだ黒い眼窩＋見開いた白い目（軽量グロー）
        ctx.fillStyle = '#040407';
        ctx.beginPath();
        ctx.ellipse(-r * 0.32, -r * 0.18, r * 0.23, r * 0.27, 0, 0, Math.PI * 2);
        ctx.ellipse(r * 0.32, -r * 0.18, r * 0.23, r * 0.27, 0, 0, Math.PI * 2);
        ctx.fill();

        drawGlowEllipse(ctx, -r * 0.32, -r * 0.18, r * 0.16, r * 0.19, r * 0.16, '#ffffff', '255,255,255', 1);
        drawGlowEllipse(ctx, r * 0.32, -r * 0.18, r * 0.16, r * 0.19, r * 0.16, '#ffffff', '255,255,255', 1);

        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(-r * 0.32, -r * 0.16, Math.max(2, r * 0.055), 0, Math.PI * 2);
        ctx.arc(r * 0.32, -r * 0.20, Math.max(2, r * 0.055), 0, Math.PI * 2);
        ctx.fill();

        // 大きく裂けた暗い口
        ctx.fillStyle = '#240206';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.44, r * 0.46, r * 0.50, 0, 0, Math.PI * 2);
        ctx.fill();
    } finally {
        ctx.restore();
    }

    // 終盤(0.68s〜)：上端と左右から無数の黒い腕が覆い被さって暗転
    const coverProg = clamp((t - 0.68) / 0.34, 0, 1);
    if (coverProg > 0) {
        ctx.fillStyle = `rgba(3,3,6,${coverProg * 0.94})`;
        ctx.fillRect(0, 0, w, h * coverProg * 1.15);
    }
}

/**
 * 系統8：超高速突進・残像衝突型ジャンプスケア（sprinter）
 * - 放射状スピード線と残像を引きながら超高速ズームで衝突し、急激な暗転へ落ちる
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {object} ent
 * @param {number} t
 */
function drawJumpscareSpeedBlur(ctx, w, h, ent, t) {
    // 0.72s以降は急激な無音暗転カット
    if (t >= 0.80) {
        ctx.fillStyle = '#020204';
        ctx.fillRect(0, 0, w, h);
        return;
    }

    const hitFlash = (t >= 0.24 && t <= 0.34);
    ctx.fillStyle = hitFlash ? '#1e2430' : '#05060a';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.48;
    const maxDim = Math.hypot(w, h) * 0.65;

    // 放射状の高速スピード線（16本）
    ctx.strokeStyle = hitFlash ? 'rgba(240,248,255,0.45)' : 'rgba(180,196,216,0.22)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + (t * 0.8);
        const r0 = maxDim * (0.18 + ((i * 7) % 5) * 0.04);
        ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
        ctx.lineTo(cx + Math.cos(ang) * maxDim, cy + Math.sin(ang) * maxDim);
    }
    ctx.stroke();

    // 0.00s〜0.26s で超高速ズーム突進 → 以降はゼロ距離で横ブレ衝突
    const rushProg = clamp(t / 0.26, 0, 1);
    const zoom = 0.28 + Math.pow(rushProg, 2.2) * 1.42;
    const baseR = Math.min(w, h) * 0.32 * zoom;
    const blurShift = (t < 0.26) ? (1 - rushProg) * 18 : (Math.random() - 0.5) * 34;

    // 2重の横残像＋本体顔アップ
    for (let layer = 2; layer >= 0; layer--) {
        const isMain = (layer === 0);
        const ox = isMain ? (Math.random() - 0.5) * 14 : (layer === 2 ? -blurShift * 1.6 : blurShift * 1.2);
        const oy = isMain ? (Math.random() - 0.5) * 12 : (layer === 2 ? -8 : 6);
        const lr = baseR * (1 - layer * 0.12);

        ctx.save();
        try {
            ctx.globalAlpha = isMain ? 1.0 : (layer === 2 ? 0.24 : 0.38);
            ctx.translate(cx + ox, cy + oy);

            // 青白い無表情の顔
            ctx.fillStyle = isMain ? '#d4dce8' : '#7b8798';
            ctx.beginPath();
            ctx.ellipse(0, 0, lr * 0.82, lr * 1.10, 0, 0, Math.PI * 2);
            ctx.fill();

            if (isMain) {
                // 見開いた白い目（軽量グロー）と極小の黒目
                drawGlowEllipse(ctx, -lr * 0.32, -lr * 0.16, lr * 0.21, lr * 0.24, lr * 0.18, '#ffffff', '255,255,255', 1);
                drawGlowEllipse(ctx, lr * 0.32, -lr * 0.16, lr * 0.21, lr * 0.24, lr * 0.18, '#ffffff', '255,255,255', 1);

                ctx.fillStyle = '#030406';
                ctx.beginPath();
                ctx.arc(-lr * 0.32, -lr * 0.16, Math.max(2, lr * 0.055), 0, Math.PI * 2);
                ctx.arc(lr * 0.32, -lr * 0.16, Math.max(2, lr * 0.055), 0, Math.PI * 2);
                ctx.fill();

                // 大きく開いた真っ黒な口
                ctx.fillStyle = '#140306';
                ctx.beginPath();
                ctx.ellipse(0, lr * 0.42, lr * 0.38, lr * 0.48, 0, 0, Math.PI * 2);
                ctx.fill();
            }
        } finally {
            ctx.restore();
        }
    }

    // 0.64s〜0.80s の急激な暗転フェード
    if (t > 0.64) {
        const blackAlpha = clamp((t - 0.64) / 0.14, 0, 1);
        ctx.fillStyle = `rgba(2,2,4,${blackAlpha})`;
        ctx.fillRect(0, 0, w, h);
    }
}

// ロード完了時に monsters.js の外部レジストリへ自己登録（循環参照ゼロ）
registerExtraMonsterRenderer(ENTITY_KIND.DROP_LURKER, drawDropLurker);
registerExtraMonsterRenderer(ENTITY_KIND.SPRINTER, drawSprinter);
registerExtraJumpscareRenderer(JUMPSCARE_STYLE.CEILING_DROP, drawJumpscareCeilingDrop);
registerExtraJumpscareRenderer(JUMPSCARE_STYLE.SPEED_BLUR, drawJumpscareSpeedBlur);