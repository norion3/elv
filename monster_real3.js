/**
 * monster_real3.js
 * @version v9.0 (Plan 1: Horror Audio & Balance Polish - Phase 5)
 * @changes
 *   - [v9.0] 実機動画フィードバック対応として、本物リアル人間(realHuman)が誤って締め出された(hitGlass === true)ときのみガラス窓を必死にノックする上下左右の揺れ・傾き・伸縮を強め、「本物の人間を残してしまった」切なさを明確化（接近時の描画・歩調は完全無変更でメタ読み0%を厳守）
 *   - [v7.0] (Plan A: Real Mimic & Real Human + realHood Polish - Phase 6)
 *            - リアル擬態(realMimic: 人に化けた異質な化け物)および本物リアル人間(realHuman)共用のハイブリッド描画・演出モジュールを新規作成
 *            - import.meta.url クエリ自動伝播(_Q + Promise.all)対応により、main.js の APP_VER からキャッシュ統一を自動継承
 *            - デフォルトで monster_real3_art.js の高精細焼き込み2ポーズ(human / monster)を即時使用しつつ、GitHubルート直下に外部透過画像(asset_real_mimic_human.webp / asset_real_mimic_true.webp)が配置されていれば自動で切り替えるハイブリッド機構を実装（404・オフライン時も停止ゼロ）
 *            - 2D一般人と完全一致する体格スケール(unit = viewHeight * 0.68 * p.scale)、事前確保オフスクリーンCanvas(384x576px)での source-atop 環境光＆非常灯ティント馴染み合成（GCゼロ）、変貌前/本物人間の完全同一描画（メタ読み封鎖）、変貌時グリッチ演出、および変貌後のみ左右窓に応じた内側首傾き自動反転を実装
 *            - 専用ジャンプスケア演出 JUMPSCARE_STYLE.REAL_JAW_SPLIT（顎裂けゼロ距離ズームイン＋冷白スポット光＋監視カメラ砂嵐ノイズ＋0.94s無音カット暗転）を実装し、ENTITY_KIND.REAL_MIMIC / ENTITY_KIND.REAL_HUMAN とともに monsters.js へ自己登録
 *
 * 責務：リアル擬態(realMimic)および本物リアル人間(realHuman)のハイブリッド画像管理・環境光合成描画・専用ジャンプスケア演出の提供
 *       ※Tier 2モジュールとして Tier 1(constants / world_state)および同層下位(monsters / monster_real3_art)のみ参照（循環参照ゼロ）
 */

const _Q = new URL(import.meta.url).search;
const [
    {
        ASSET_BASE_URL,
        ENTITY_KIND,
        JUMPSCARE_STYLE,
        LIGHT_MODE,
        clamp
    },
    { worldState },
    {
        registerExtraMonsterRenderer,
        registerExtraJumpscareRenderer
    },
    {
        getRealMimicArt,
        REAL3_ART_ANCHOR,
        REAL3_ART_WIDTH,
        REAL3_ART_HEIGHT
    }
] = await Promise.all([
    import(`./constants.js${_Q}`),
    import(`./world_state.js${_Q}`),
    import(`./monsters.js${_Q}`),
    import(`./monster_real3_art.js${_Q}`)
]);

/**
 * 外部透過AI画像の差し替え設定（GitHubルート直下へ同ファイル名で置くだけで自動有効化）
 * - human  ：変貌前サラリーマン ＆ 本物リアル人間(realHuman) 共用
 * - monster：変貌後・首折れ＆顎裂け化け物形態
 */
export const REAL_MIMIC_ASSETS = Object.freeze({
    human: Object.freeze({
        fileName: 'asset_real_mimic_human.webp',
        cols: 1,
        rows: 1,
        fps: 10
    }),
    monster: Object.freeze({
        fileName: 'asset_real_mimic_true.webp',
        cols: 1,
        rows: 1,
        fps: 10
    })
});

/** 外部透過画像のロード状態（'idle' | 'loading' | 'ready' | 'error'） */
const externalSlots = {
    human: { state: 'idle', img: null },
    monster: { state: 'idle', img: null }
};

/** 環境光・非常灯ティント合成用の事前確保オフスクリーンCanvas（1枚再利用で毎フレームGCゼロ） */
let tintCanvas = null;
let tintCtx = null;

/**
 * 環境光ティント合成用の再利用オフスクリーンCanvasを取得する
 * @returns {{ canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D }|null}
 */
function ensureTintBuffer() {
    if (tintCanvas && tintCtx) {
        return { canvas: tintCanvas, ctx: tintCtx };
    }
    if (typeof document === 'undefined') return null;

    try {
        const c = document.createElement('canvas');
        c.width = REAL3_ART_WIDTH;
        c.height = REAL3_ART_HEIGHT;
        const ctx = c.getContext('2d');
        if (!ctx) return null;
        tintCanvas = c;
        tintCtx = ctx;
        return { canvas: tintCanvas, ctx: tintCtx };
    } catch (_) {
        return null;
    }
}

/**
 * 指定スロット（'human' | 'monster'）の外部透過AI画像をバックグラウンド先読みする
 * @param {'human'|'monster'} key
 */
function preloadSingleSlot(key) {
    const slot = externalSlots[key];
    const cfg = REAL_MIMIC_ASSETS[key];
    if (!slot || !cfg || slot.state !== 'idle' || typeof Image === 'undefined') {
        return;
    }
    slot.state = 'loading';

    try {
        const img = new Image();
        img.crossOrigin = 'anonymous';

        const markReady = () => {
            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                slot.img = img;
                slot.state = 'ready';
            } else {
                slot.img = null;
                slot.state = 'error';
            }
        };

        const markError = () => {
            slot.img = null;
            slot.state = 'error';
        };

        img.onload = () => {
            if (typeof img.decode === 'function') {
                img.decode().then(markReady).catch(markReady);
            } else {
                markReady();
            }
        };
        img.onerror = markError;

        // 絶対URL＋同一キャッシュクエリで取得（物理フラット配置準拠）
        img.src = `${ASSET_BASE_URL}${cfg.fileName}${_Q}`;
    } catch (_) {
        slot.img = null;
        slot.state = 'error';
    }
}

/**
 * デフォルト焼き込みアートの初回キャッシュおよび外部透過AI画像2種の先読みを開始する（冪等）
 */
export function preloadRealMimicAssets() {
    getRealMimicArt();
    preloadSingleSlot('human');
    preloadSingleSlot('monster');
}

/**
 * ソース画像（外部画像または焼き込みアート）へ、廊下の暗さと非常灯の赤みを
 * シルエット内側だけ(source-atop)に馴染ませた合成バッファを作成する
 * @param {HTMLCanvasElement|HTMLImageElement} src
 * @param {number} sx
 * @param {number} sy
 * @param {number} sw
 * @param {number} sh
 * @param {number} vis 0.1..1.0
 * @param {string} lightMode
 * @returns {HTMLCanvasElement|HTMLImageElement}
 */
function compositeEnvironmentTint(src, sx, sy, sw, sh, vis, lightMode) {
    const buf = ensureTintBuffer();
    if (!buf) return src;

    const { canvas, ctx } = buf;
    ctx.save();
    try {
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, REAL3_ART_WIDTH, REAL3_ART_HEIGHT);
        ctx.drawImage(src, sx, sy, sw, sh, 0, 0, REAL3_ART_WIDTH, REAL3_ART_HEIGHT);

        // シルエット内側だけに環境光・距離フォグ・非常灯の赤みを馴染ませる
        ctx.globalCompositeOperation = 'source-atop';

        // 1. 廊下の暗がり減衰（球切れ暗がりでも顔やスーツの輪郭が潰れない上限 0.62）
        const darkAlpha = clamp((1 - vis) * 0.74, 0, 0.62);
        if (darkAlpha > 0.02) {
            ctx.fillStyle = `rgba(4, 5, 7, ${darkAlpha})`;
            ctx.fillRect(0, 0, REAL3_ART_WIDTH, REAL3_ART_HEIGHT);
        }

        // 2. 赤色非常灯フロアではスーツと肌へ赤い環境光を乗せる
        if (lightMode === LIGHT_MODE.RED_EMERGENCY) {
            const redAlpha = clamp(0.15 + vis * 0.23, 0.14, 0.36);
            ctx.fillStyle = `rgba(162, 18, 22, ${redAlpha})`;
            ctx.fillRect(0, 0, REAL3_ART_WIDTH, REAL3_ART_HEIGHT);
        } else if (lightMode === LIGHT_MODE.BLACKOUT_FLICKER && vis < 0.45) {
            ctx.fillStyle = 'rgba(12, 20, 24, 0.24)';
            ctx.fillRect(0, 0, REAL3_ART_WIDTH, REAL3_ART_HEIGHT);
        }

        ctx.globalCompositeOperation = 'source-over';
    } finally {
        ctx.restore();
    }

    return canvas;
}

/**
 * 外部画像またはデフォルト焼き込みアートから現在描画すべきソースと切り出し矩形を解決する
 * @param {boolean} isMonsterForm
 * @param {object} ent
 * @returns {{
 *   src: HTMLCanvasElement|HTMLImageElement|null,
 *   sx: number,
 *   sy: number,
 *   sw: number,
 *   sh: number,
 *   isExternal: boolean
 * }}
 */
function resolveRealMimicSource(isMonsterForm, ent) {
    const key = isMonsterForm ? 'monster' : 'human';
    const slot = externalSlots[key];
    const cfg = REAL_MIMIC_ASSETS[key];

    // 1. 外部透過画像が読み込み完了していれば優先使用
    if (slot && slot.state === 'ready' && slot.img) {
        const cols = Math.max(1, cfg.cols | 0);
        const rows = Math.max(1, cfg.rows | 0);
        const totalFrames = cols * rows;
        const fw = slot.img.naturalWidth / cols;
        const fh = slot.img.naturalHeight / rows;

        let frameIdx = 0;
        if (totalFrames > 1 && !(ent && ent.hitGlass)) {
            const t = (ent && Number.isFinite(ent.phase)) ? ent.phase : 0;
            frameIdx = Math.floor(Math.abs(t * 0.18 * cfg.fps)) % totalFrames;
        }
        const col = frameIdx % cols;
        const row = (frameIdx / cols) | 0;

        return {
            src: slot.img,
            sx: col * fw,
            sy: row * fh,
            sw: fw,
            sh: fh,
            isExternal: true
        };
    }

    // 2. デフォルト：高精細焼き込み2ポーズ（human / monster）
    const art = getRealMimicArt();
    if (!art || !art.ready) {
        return { src: null, sx: 0, sy: 0, sw: 0, sh: 0, isExternal: false };
    }

    return {
        src: isMonsterForm ? art.monster : art.human,
        sx: 0,
        sy: 0,
        sw: art.width,
        sh: art.height,
        isExternal: false
    };
}

/**
 * ============================================================================
 * 1. リアル擬態(realMimic) ＆ 本物リアル人間(realHuman) 共通描画本体
 * ============================================================================
 */

/**
 * リアルなスーツ会社員（変貌前 / 本物人間）および顎裂け化け物形態（変貌後）を描画する
 * - 変貌前(realMimic未変貌) と 本物リアル人間(realHuman) は完全に同一の描画・歩調とし、メタ読みを封鎖
 * - 変貌後(realMimic変貌済み) は監視カメラグリッチ・不気味なカクつき歩調・左右窓内側への首傾き反転を適用
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 * @param {boolean} isMonsterForm
 */
function drawRealPersonCommon(ctx, p, ent, vis, viewHeight, isMonsterForm) {
    // 2D一般人と完全一致する実身長体格スケール（有効身長比 474/576 → 0.582*h*scale）
    const unit = viewHeight * 0.68 * p.scale;
    if (!Number.isFinite(unit) || unit <= 0.5) return;

    const resolved = resolveRealMimicSource(isMonsterForm, ent);
    if (!resolved.src || resolved.sw <= 0 || resolved.sh <= 0) return;

    const x = p.x;
    const footY = p.y;
    const ph = Number.isFinite(ent.phase) ? ent.phase : 0;
    const isHitGlass = Boolean(ent.hitGlass);
    const isMorphing = isMonsterForm && (ent.revealTimer > 0);

    // 1. 足元の接地影（廊下の床へ自然に馴染ませる）
    ctx.fillStyle = `rgba(0, 0, 0, ${0.62 * vis})`;
    ctx.beginPath();
    ctx.ellipse(x, footY + unit * 0.012, unit * 0.21, unit * 0.042, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. 環境光＆非常灯ティントをオフスクリーンバッファでシルエット内側のみ合成
    const tinted = compositeEnvironmentTint(
        resolved.src,
        resolved.sx,
        resolved.sy,
        resolved.sw,
        resolved.sh,
        vis,
        worldState.lightMode
    );

    // 3. 描画サイズ・動き（変貌前＆本物人間は自然な走り／変貌後はカクつく不気味な震え）
    const aspect = resolved.sw / resolved.sh;
    const drawH = isHitGlass ? (unit * 1.02) : (unit * 1.04);
    const drawW = drawH * aspect;

    let swayX = 0;
    let bounceY = 0;
    let tiltRad = 0;
    let breathScaleY = 1.0;

    if (!isMonsterForm) {
        // 変貌前サラリーマン ＆ 本物リアル人間（接近時は完全に同一挙動）
        if (isHitGlass) {
            // 早閉めされた本物リアル人間が窓の外で必死にガラスを叩き訴える動き
            bounceY = Math.abs(Math.sin(ph * 1.8)) * unit * 0.032;
            swayX = Math.sin(ph * 1.8) * unit * 0.022;
            tiltRad = Math.sin(ph * 1.8) * 0.042;
            breathScaleY = 1.0 + Math.abs(Math.sin(ph * 1.8)) * 0.016;
        } else {
            swayX = Math.sin(ph * 0.65) * unit * 0.018;
            bounceY = Math.abs(Math.sin(ph)) * unit * 0.032;
            tiltRad = Math.sin(ph * 0.65) * 0.022;
            breathScaleY = 1.0 + Math.sin(ph * 0.9) * 0.008;
        }
    } else {
        // 変貌後化け物形態（カクカクした歩調・変貌瞬間は激しく震える）
        if (isMorphing) {
            swayX = (Math.random() - 0.5) * unit * 0.055;
            bounceY = (Math.random() - 0.5) * unit * 0.030;
            tiltRad = (Math.random() - 0.5) * 0.09;
            breathScaleY = 1.0 + (Math.random() - 0.5) * 0.04;
        } else if (isHitGlass) {
            // ガラス窓へ叩きつけ激突中（BANG）の荒々しい揺れ
            bounceY = Math.abs(Math.sin(ph * 1.4)) * unit * 0.024;
            tiltRad = Math.sin(ph * 1.6) * 0.045;
            breathScaleY = 1.0 + Math.sin(ph * 1.1) * 0.018;
        } else {
            swayX = Math.sin(ph * 0.85) * unit * 0.024;
            bounceY = Math.abs(Math.sin(ph * 1.1)) * unit * 0.026;
            tiltRad = Math.sin(ph * 0.85) * 0.05;
            breathScaleY = 1.0 + Math.sin(ph * 1.2) * 0.015;
        }
    }

    // 4. 左右窓に応じた水平反転＆収容オフセット（監査修正⑤準拠）
    //    - humanポーズ（変貌前／本物人間）：反転しない（flipX = 1、左手カバンの持ち手ワープゼロ）
    //    - monsterポーズ（左右対称ベース・カバン無し・デフォルトで首が左へ折れる）：
    //      ・右窓(glassSide === 'right')：flipX =  1（首が左＝窓中央内側へ折れる）
    //      ・左窓(glassSide === 'left') ：flipX = -1（首が右＝窓中央内側へ折れる）
    let flipX = 1;
    let poseShiftX = 0;
    if (isMonsterForm && isHitGlass && !resolved.isExternal) {
        const isLeftGlass = (ent.glassSide === 'left') || (!ent.glassSide && ent.lane < 0);
        if (isLeftGlass) {
            flipX = -1;
            poseShiftX = -drawW * 0.045;
        } else {
            flipX = 1;
            poseShiftX = drawW * 0.045;
        }
    }

    // 最奥出現直後(depth > 0.86)のみ闇から自然に浮かび上がるフェードイン
    const farFade = isHitGlass
        ? 1.0
        : clamp((1.04 - ent.depth) / 0.18, 0.35, 1.0);
    const finalAlpha = isHitGlass ? 0.97 : clamp(farFade * 0.96, 0.32, 0.96);

    // 監視カメラグリッチ（変貌前＆本物人間では一切発火させず、変貌中〜変貌後のみ発火）
    const glitchSeed = Math.sin((worldState.openElapsed || 0) * 41.3 + ph * 2.3);
    const isGlitchFrame = isMonsterForm && (isMorphing || ent.glitchTimer > 0 || glitchSeed > 0.92);
    const glitchDx = isGlitchFrame
        ? (Math.random() - 0.5) * Math.max(5, drawW * (isMorphing ? 0.075 : 0.036))
        : 0;

    ctx.save();
    try {
        ctx.globalAlpha = finalAlpha;
        ctx.translate(x + swayX + poseShiftX + glitchDx, footY - bounceY);
        ctx.rotate(tiltRad * flipX);
        ctx.scale(flipX, breathScaleY);

        const drawX = -drawW * 0.5;
        const drawY = -drawH * REAL3_ART_ANCHOR.footYRatio;
        ctx.drawImage(tinted, drawX, drawY, drawW, drawH);

        // 変貌瞬間・グリッチ発火時の監視カメラ横ズレ走査線スライス（GCゼロ）
        if (isGlitchFrame) {
            const sliceCount = isMorphing ? 3 : 1;
            for (let s = 0; s < sliceCount; s++) {
                const sliceRatio = 0.14 + Math.random() * 0.50;
                const sliceH = Math.max(6, drawH * (isMorphing ? 0.095 : 0.075));
                const srcY = sliceRatio * REAL3_ART_HEIGHT;
                const srcH = (sliceH / drawH) * REAL3_ART_HEIGHT;
                const shift = (Math.random() > 0.5 ? 1 : -1) * Math.max(5, drawW * (isMorphing ? 0.09 : 0.052));
                ctx.globalAlpha = finalAlpha * (isMorphing ? 0.68 : 0.52);
                ctx.drawImage(
                    tinted,
                    0, srcY, REAL3_ART_WIDTH, srcH,
                    drawX + shift, drawY + sliceRatio * drawH, drawW, sliceH
                );
            }
        }
    } finally {
        ctx.restore();
    }
}

/**
 * リアル擬態（realMimic）エンティティ描画エントリ
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 */
export function drawRealMimic(ctx, p, ent, vis, viewHeight) {
    drawRealPersonCommon(ctx, p, ent, vis, viewHeight, Boolean(ent && ent.revealed));
}

/**
 * 本物リアル人間（realHuman）エンティティ描画エントリ（常に変貌前サラリーマンを描画）
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 */
export function drawRealHuman(ctx, p, ent, vis, viewHeight) {
    drawRealPersonCommon(ctx, p, ent, vis, viewHeight, false);
}

/**
 * ============================================================================
 * 2. 専用ジャンプスケア演出：JUMPSCARE_STYLE.REAL_JAW_SPLIT
 *    - 0.00s〜0.80s：変貌後の首折れ＆顎裂け顔が適正倍率(1.75〜3.20x)でゼロ距離急接近し、
 *                    冷白スポット光の中で黒空洞眼窩と不揃いな歯列が鮮明に迫る
 *    - 0.80s〜0.94s：監視カメラ砂嵐ノイズと共に一気に漆黒へ呑み込まれる
 *    - 0.94s〜1.30s：audio_extra.js の無音カット(0.94s)と完全同期した漆黒暗転
 * ============================================================================
 */

/**
 * 系統11：リアル擬態・顎裂けゼロ距離襲撃＆砂嵐暗転型ジャンプスケア描画
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {object} ent
 * @param {number} t 経過秒数
 */
function drawJumpscareRealJawSplit(ctx, w, h, ent, t) {
    const cutSec = 0.94;
    const engulfStartSec = 0.80;

    // 0.94s以降：音声の無音カットと完全同期した漆黒暗転
    if (t >= cutSec) {
        ctx.fillStyle = '#020203';
        ctx.fillRect(0, 0, w, h);
        return;
    }

    // 冷暗＆暗赤フラッシュ背景（監視カメラ襲撃の衝撃感）
    const impactFlash = (t >= 0.00 && t <= 0.09) || (t >= 0.36 && t <= 0.42);
    ctx.fillStyle = impactFlash ? '#1e0a0d' : '#050608';
    ctx.fillRect(0, 0, w, h);

    // 変貌後ポーズの頭部をゼロ距離へ急ズームイン
    const resolved = resolveRealMimicSource(true, { hitGlass: false, phase: 0 });
    const progress = clamp(t / 0.56, 0, 1);
    const ease = 1 - Math.pow(1 - progress, 2.5);
    const scaleMult = 1.75 + ease * 1.45;
    const jitterX = (Math.random() - 0.5) * (8 + ease * 18);
    const jitterY = (Math.random() - 0.5) * (6 + ease * 14);

    const cx = w * 0.5 + jitterX;
    const cy = h * 0.47 + jitterY;
    const engulf = clamp((t - engulfStartSec) / (cutSec - engulfStartSec), 0, 1);

    if (resolved.src && resolved.sw > 0 && resolved.sh > 0) {
        const aspect = resolved.sw / resolved.sh;
        const drawH = Math.max(w, h) * scaleMult;
        const drawW = drawH * aspect;

        const headAnchorX = resolved.isExternal ? 0.5 : REAL3_ART_ANCHOR.monsterHeadXRatio;
        const headAnchorY = resolved.isExternal ? 0.24 : REAL3_ART_ANCHOR.monsterHeadYRatio;

        ctx.save();
        try {
            ctx.translate(cx, cy);
            // 顎裂け顔が激しく揺れながら迫る回転（元ポーズの傾きを少し起こして正面圧迫感を強化）
            ctx.rotate(0.14 * ease + (Math.random() - 0.5) * 0.07);
            ctx.drawImage(
                resolved.src,
                resolved.sx, resolved.sy, resolved.sw, resolved.sh,
                -drawW * headAnchorX,
                -drawH * headAnchorY,
                drawW,
                drawH
            );
        } finally {
            ctx.restore();
        }
    }

    // 顔中央への冷白スポット光（0.00s〜0.80s の間、裂けた顎と不揃いな歯・黒空洞眼窩を鮮明に視認可能化）
    if (engulf < 0.95) {
        const spotR = Math.min(w, h) * (0.44 + ease * 0.08);
        const spotAlpha = (1 - engulf) * (impactFlash ? 0.36 : 0.24);
        ctx.save();
        try {
            ctx.globalCompositeOperation = 'screen';
            const spot = ctx.createRadialGradient(cx, cy, spotR * 0.06, cx, cy, spotR);
            spot.addColorStop(0, impactFlash
                ? `rgba(220, 186, 186, ${spotAlpha})`
                : `rgba(194, 206, 210, ${spotAlpha})`);
            spot.addColorStop(0.55, `rgba(132, 144, 148, ${spotAlpha * 0.40})`);
            spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = spot;
            ctx.fillRect(0, 0, w, h);
        } finally {
            ctx.restore();
        }
    }

    // 監視カメラの激しい横走査線・砂嵐ノイズ
    const noiseIntensity = 0.20 + clamp(t / engulfStartSec, 0, 1) * 0.52;
    const bandCount = 22;
    for (let i = 0; i < bandCount; i++) {
        const by = Math.random() * h;
        const bh = 1.5 + Math.random() * 9.0;
        const alpha = (0.07 + Math.random() * 0.26) * noiseIntensity;
        ctx.fillStyle = (i % 3 === 0)
            ? `rgba(218, 226, 228, ${alpha})`
            : `rgba(82, 74, 78, ${alpha * 0.85})`;
        ctx.fillRect(0, by, w, bh);
    }

    // 四隅ビネット（通常時は中央を開けて顎裂け顔を見せ、0.80s〜0.94s で一気に漆黒へ呑み込む）
    const innerR = Math.min(w, h) * (0.28 * (1 - engulf * 0.88));
    const outerR = Math.max(w, h) * (0.72 * (1 - engulf * 0.35));
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, innerR, w * 0.5, h * 0.48, outerR);
    vig.addColorStop(0, `rgba(0, 0, 0, ${engulf * 0.84})`);
    vig.addColorStop(1, `rgba(0, 0, 0, ${0.78 + engulf * 0.22})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    if (engulf > 0.01) {
        ctx.fillStyle = `rgba(2, 2, 3, ${engulf * engulf})`;
        ctx.fillRect(0, 0, w, h);
    }
}

// ロード完了時に monsters.js へ自己登録＆バックグラウンド先読みを開始（循環参照ゼロ）
registerExtraMonsterRenderer(ENTITY_KIND.REAL_MIMIC, drawRealMimic);
registerExtraMonsterRenderer(ENTITY_KIND.REAL_HUMAN, drawRealHuman);
registerExtraJumpscareRenderer(JUMPSCARE_STYLE.REAL_JAW_SPLIT, drawJumpscareRealJawSplit);
preloadRealMimicAssets();