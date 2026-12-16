/**
 * monster_real4.js
 * @version v10.0 (Real Woman & Real Woman Mimic Pair - Phase 4)
 * @changes
 *   - [v10.0] リアル女性擬態(realWomanMimic: 女性に化けた異質な化け物)および本物のリアル女性(realWoman)共用のハイブリッド描画・演出モジュールを新規作成
 *   - [v10.0] import.meta.url クエリ自動伝播(_Q + Promise.all)対応により、main.js の APP_VER からキャッシュ統一を自動継承
 *   - [v10.0] デフォルトで monster_real4_art.js の高精細焼き込み2ポーズ(human / monster)を即時使用しつつ、GitHubルート直下に外部透過画像(asset_real_woman_human.webp / asset_real_woman_true.webp)が配置されていれば自動で切り替えるハイブリッド機構を実装（404・オフライン時も停止ゼロ）
 *   - [v10.0] 2D女性と調和する体格スケール(unit = viewHeight * 0.66 * p.scale)、事前確保オフスクリーンCanvas(384x576px)での source-atop 環境光＆非常灯ティント馴染み合成（GCゼロ）、変貌前/本物リアル女性の完全同一描画（メタ読み封鎖）、誤閉め時の必死ノック揺れ、変貌時グリッチ演出、および変貌後 STARE の静かな首傾き見守り＆左右窓自動反転を実装
 *   - [v10.0] 専用ジャンプスケア演出 JUMPSCARE_STYLE.REAL_WOMAN_SMILE（耳まで裂けた笑顔と充血見開き目のゼロ距離ズームイン＋冷白スポット光＋監視カメラ砂嵐ノイズ＋0.96s無音カット暗転）を実装し、ENTITY_KIND.REAL_WOMAN_MIMIC / ENTITY_KIND.REAL_WOMAN とともに monsters.js へ自己登録
 *
 * 責務：リアル女性擬態(realWomanMimic)および本物のリアル女性(realWoman)のハイブリッド画像管理・環境光合成描画・専用ジャンプスケア演出の提供
 *       ※Tier 2モジュールとして Tier 1(constants / world_state)および同層下位(monsters / monster_real4_art)のみ参照（循環参照ゼロ）
 */

const _Q = new URL(import.meta.url).search;
const [
    {
        ASSET_BASE_URL,
        ENTITY_KIND,
        GLASS_BEHAVIOR,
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
        getRealWomanArt,
        REAL4_ART_ANCHOR,
        REAL4_ART_WIDTH,
        REAL4_ART_HEIGHT
    }
] = await Promise.all([
    import(`./constants.js${_Q}`),
    import(`./world_state.js${_Q}`),
    import(`./monsters.js${_Q}`),
    import(`./monster_real4_art.js${_Q}`)
]);

/**
 * 外部透過AI画像の差し替え設定（GitHubルート直下へ同ファイル名で置くだけで自動有効化）
 * - human  ：変貌前トレンチコート女性 ＆ 本物のリアル女性(realWoman) 共用
 * - monster：変貌後・充血見開き目＆口裂け笑顔化け物形態
 */
export const REAL_WOMAN_ASSETS = Object.freeze({
    human: Object.freeze({
        fileName: 'asset_real_woman_human.webp',
        cols: 1,
        rows: 1,
        fps: 10
    }),
    monster: Object.freeze({
        fileName: 'asset_real_woman_true.webp',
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
        c.width = REAL4_ART_WIDTH;
        c.height = REAL4_ART_HEIGHT;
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
    const cfg = REAL_WOMAN_ASSETS[key];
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
export function preloadRealWomanAssets() {
    getRealWomanArt();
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
        ctx.clearRect(0, 0, REAL4_ART_WIDTH, REAL4_ART_HEIGHT);
        ctx.drawImage(src, sx, sy, sw, sh, 0, 0, REAL4_ART_WIDTH, REAL4_ART_HEIGHT);

        // シルエット内側だけに環境光・距離フォグ・非常灯の赤みを馴染ませる
        ctx.globalCompositeOperation = 'source-atop';

        // 1. 廊下の暗がり減衰（球切れ暗がりでも顔やコートの輪郭が潰れない上限 0.62）
        const darkAlpha = clamp((1 - vis) * 0.74, 0, 0.62);
        if (darkAlpha > 0.02) {
            ctx.fillStyle = `rgba(4, 5, 7, ${darkAlpha})`;
            ctx.fillRect(0, 0, REAL4_ART_WIDTH, REAL4_ART_HEIGHT);
        }

        // 2. 赤色非常灯フロアではコートと肌へ赤い環境光を乗せる
        if (lightMode === LIGHT_MODE.RED_EMERGENCY) {
            const redAlpha = clamp(0.15 + vis * 0.23, 0.14, 0.36);
            ctx.fillStyle = `rgba(162, 18, 22, ${redAlpha})`;
            ctx.fillRect(0, 0, REAL4_ART_WIDTH, REAL4_ART_HEIGHT);
        } else if (lightMode === LIGHT_MODE.BLACKOUT_FLICKER && vis < 0.45) {
            ctx.fillStyle = 'rgba(12, 20, 24, 0.24)';
            ctx.fillRect(0, 0, REAL4_ART_WIDTH, REAL4_ART_HEIGHT);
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
function resolveRealWomanSource(isMonsterForm, ent) {
    const key = isMonsterForm ? 'monster' : 'human';
    const slot = externalSlots[key];
    const cfg = REAL_WOMAN_ASSETS[key];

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
    const art = getRealWomanArt();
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
 * 1. リアル女性擬態(realWomanMimic) ＆ 本物リアル女性(realWoman) 共通描画本体
 * ============================================================================
 */

/**
 * リアルなトレンチコート女性（変貌前 / 本物女性）および口裂け笑顔化け物形態（変貌後）を描画する
 * - 変貌前(realWomanMimic未変貌) と 本物リアル女性(realWoman) は完全に同一の描画・歩調とし、メタ読みを封鎖
 * - 変貌後(realWomanMimic変貌済み) は監視カメラグリッチ・不気味な無音接近・ガラス前 STARE 静かな首傾き見守りを適用
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 * @param {boolean} isMonsterForm
 */
function drawRealWomanCommon(ctx, p, ent, vis, viewHeight, isMonsterForm) {
    // 2D女性と自然に調和する、男性版(0.68)よりわずかに華奢な実身長スケール(0.66)
    const unit = viewHeight * 0.66 * p.scale;
    if (!Number.isFinite(unit) || unit <= 0.5) return;

    const resolved = resolveRealWomanSource(isMonsterForm, ent);
    if (!resolved.src || resolved.sw <= 0 || resolved.sh <= 0) return;

    const x = p.x;
    const footY = p.y;
    const ph = Number.isFinite(ent.phase) ? ent.phase : 0;
    const isHitGlass = Boolean(ent.hitGlass);
    const isMorphing = isMonsterForm && (ent.revealTimer > 0);
    const isStareStop = isMonsterForm && isHitGlass && (ent.glassBehavior === GLASS_BEHAVIOR.STARE);

    // 1. 足元の接地影（廊下の床へ自然に馴染ませる）
    ctx.fillStyle = `rgba(0, 0, 0, ${0.60 * vis})`;
    ctx.beginPath();
    ctx.ellipse(x, footY + unit * 0.012, unit * 0.20, unit * 0.040, 0, 0, Math.PI * 2);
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

    // 3. 描画サイズ・動き（変貌前＆本物女性は自然な走り／変貌後は無音接近＆ガラス前STARE首傾き静止）
    const aspect = resolved.sw / resolved.sh;
    const drawH = isHitGlass ? (unit * 1.02) : (unit * 1.04);
    const drawW = drawH * aspect;

    let swayX = 0;
    let bounceY = 0;
    let tiltRad = 0;
    let breathScaleY = 1.0;

    if (!isMonsterForm) {
        // 変貌前トレンチコート女性 ＆ 本物リアル女性（接近時は完全に同一挙動）
        if (isHitGlass) {
            // 早閉めされた本物リアル女性が窓の外で必死にガラスを叩き訴える動き
            bounceY = Math.abs(Math.sin(ph * 1.8)) * unit * 0.032;
            swayX = Math.sin(ph * 1.8) * unit * 0.022;
            tiltRad = Math.sin(ph * 1.8) * 0.042;
            breathScaleY = 1.0 + Math.abs(Math.sin(ph * 1.8)) * 0.016;
        } else {
            swayX = Math.sin(ph * 0.65) * unit * 0.018;
            bounceY = Math.abs(Math.sin(ph)) * unit * 0.030;
            tiltRad = Math.sin(ph * 0.65) * 0.020;
            breathScaleY = 1.0 + Math.sin(ph * 0.9) * 0.008;
        }
    } else {
        // 変貌後化け物形態（口裂け笑顔）
        if (isMorphing) {
            swayX = (Math.random() - 0.5) * unit * 0.052;
            bounceY = (Math.random() - 0.5) * unit * 0.026;
            tiltRad = (Math.random() - 0.5) * 0.085;
            breathScaleY = 1.0 + (Math.random() - 0.5) * 0.036;
        } else if (isStareStop) {
            // ガラス前 STARE：叩かずにピタッと静止し、耳まで裂けた笑顔のままゆっくり首を傾げて見守る
            const t = Number.isFinite(ent.hitGlassTime) ? ent.hitGlassTime : 0;
            breathScaleY = 1.0 + Math.sin(t * 2.0) * 0.009;
            tiltRad = -Math.min(0.065, t * 0.075);
        } else if (isHitGlass) {
            // 万一 BANG 設定時でも破綻しないフォールバック揺れ
            bounceY = Math.abs(Math.sin(ph * 1.4)) * unit * 0.022;
            tiltRad = Math.sin(ph * 1.6) * 0.040;
            breathScaleY = 1.0 + Math.sin(ph * 1.1) * 0.016;
        } else {
            // 変貌後の無音接近（滑るように不気味な揺らぎ）
            swayX = Math.sin(ph * 0.72) * unit * 0.020;
            bounceY = Math.abs(Math.sin(ph * 0.90)) * unit * 0.018;
            tiltRad = Math.sin(ph * 0.72) * 0.042;
            breathScaleY = 1.0 + Math.sin(ph * 1.1) * 0.014;
        }
    }

    // 4. 左右窓に応じた水平反転＆収容オフセット
    //    - humanポーズ（変貌前／本物女性）：反転しない（flipX = 1、ハンドバッグ持ち手ワープゼロ）
    //    - monsterポーズ（左右対称ベース・カバン無し・デフォルトで首が左へ傾く）：
    //      ・右窓(glassSide === 'right')：flipX =  1（首が左＝窓中央内側へ傾く）
    //      ・左窓(glassSide === 'left') ：flipX = -1（首が右＝窓中央内側へ傾く）
    let flipX = 1;
    let poseShiftX = 0;
    if (isMonsterForm && isHitGlass && !resolved.isExternal) {
        const isLeftGlass = (ent.glassSide === 'left') || (!ent.glassSide && ent.lane < 0);
        if (isLeftGlass) {
            flipX = -1;
            poseShiftX = -drawW * 0.032;
        } else {
            flipX = 1;
            poseShiftX = drawW * 0.032;
        }
    }

    // 最奥出現直後(depth > 0.86)のみ闇から自然に浮かび上がるフェードイン
    const farFade = isHitGlass
        ? 1.0
        : clamp((1.04 - ent.depth) / 0.18, 0.35, 1.0);
    const finalAlpha = isHitGlass ? 0.97 : clamp(farFade * 0.96, 0.32, 0.96);

    // 監視カメラグリッチ（変貌前＆本物女性では一切発火させず、変貌中〜接近中のみ発火。STARE静止中は抑止）
    const glitchSeed = Math.sin((worldState.openElapsed || 0) * 43.1 + ph * 2.1);
    const isGlitchFrame = isMonsterForm && !isStareStop && (isMorphing || ent.glitchTimer > 0 || glitchSeed > 0.93);
    const glitchDx = isGlitchFrame
        ? (Math.random() - 0.5) * Math.max(5, drawW * (isMorphing ? 0.072 : 0.034))
        : 0;

    ctx.save();
    try {
        ctx.globalAlpha = finalAlpha;
        ctx.translate(x + swayX + poseShiftX + glitchDx, footY - bounceY);
        ctx.rotate(tiltRad * flipX);
        ctx.scale(flipX, breathScaleY);

        const drawX = -drawW * 0.5;
        const drawY = -drawH * REAL4_ART_ANCHOR.footYRatio;
        ctx.drawImage(tinted, drawX, drawY, drawW, drawH);

        // 変貌瞬間・グリッチ発火時の監視カメラ横ズレ走査線スライス（GCゼロ）
        if (isGlitchFrame) {
            const sliceCount = isMorphing ? 3 : 1;
            for (let s = 0; s < sliceCount; s++) {
                const sliceRatio = 0.14 + Math.random() * 0.48;
                const sliceH = Math.max(6, drawH * (isMorphing ? 0.090 : 0.070));
                const srcY = sliceRatio * REAL4_ART_HEIGHT;
                const srcH = (sliceH / drawH) * REAL4_ART_HEIGHT;
                const shift = (Math.random() > 0.5 ? 1 : -1) * Math.max(5, drawW * (isMorphing ? 0.085 : 0.048));
                ctx.globalAlpha = finalAlpha * (isMorphing ? 0.66 : 0.50);
                ctx.drawImage(
                    tinted,
                    0, srcY, REAL4_ART_WIDTH, srcH,
                    drawX + shift, drawY + sliceRatio * drawH, drawW, sliceH
                );
            }
        }
    } finally {
        ctx.restore();
    }
}

/**
 * リアル女性擬態（realWomanMimic）エンティティ描画エントリ
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 */
export function drawRealWomanMimic(ctx, p, ent, vis, viewHeight) {
    drawRealWomanCommon(ctx, p, ent, vis, viewHeight, Boolean(ent && ent.revealed));
}

/**
 * 本物のリアル女性（realWoman）エンティティ描画エントリ（常に変貌前トレンチコート女性を描画）
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 */
export function drawRealWoman(ctx, p, ent, vis, viewHeight) {
    drawRealWomanCommon(ctx, p, ent, vis, viewHeight, false);
}

/**
 * ============================================================================
 * 2. 専用ジャンプスケア演出：JUMPSCARE_STYLE.REAL_WOMAN_SMILE
 *    - 0.00s〜0.82s：変貌後の口裂け笑顔＆充血見開き目が適正倍率(1.72〜3.15x)でゼロ距離急接近し、
 *                    冷白スポット光の中で耳元まで裂けた笑顔と歯列が鮮明に迫る
 *    - 0.82s〜0.96s：監視カメラ砂嵐ノイズと共に一気に漆黒へ呑み込まれる
 *    - 0.96s〜1.30s：audio_extra.js の無音カット(0.96s)と完全同期した漆黒暗転
 * ============================================================================
 */

/**
 * 系統12：リアル女性擬態・口裂け笑顔ゼロ距離襲撃＆砂嵐暗転型ジャンプスケア描画
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {object} ent
 * @param {number} t 経過秒数
 */
function drawJumpscareRealWomanSmile(ctx, w, h, ent, t) {
    const cutSec = 0.96;
    const engulfStartSec = 0.82;

    // 0.96s以降：音声の無音カットと完全同期した漆黒暗転
    if (t >= cutSec) {
        ctx.fillStyle = '#020203';
        ctx.fillRect(0, 0, w, h);
        return;
    }

    // 冷白〜暗灰フラッシュ背景（引き攣った掠れ笑いに合わせた不気味な明滅）
    const smileFlash = (t >= 0.00 && t <= 0.08) || (t >= 0.21 && t <= 0.27) || (t >= 0.43 && t <= 0.49);
    ctx.fillStyle = smileFlash ? '#191418' : '#050608';
    ctx.fillRect(0, 0, w, h);

    // 変貌後ポーズの頭部をゼロ距離へ急ズームイン
    const resolved = resolveRealWomanSource(true, { hitGlass: false, phase: 0 });
    const progress = clamp(t / 0.60, 0, 1);
    const ease = 1 - Math.pow(1 - progress, 2.4);
    const scaleMult = 1.72 + ease * 1.43;
    const jitterX = (Math.random() - 0.5) * (6 + ease * 14);
    const jitterY = (Math.random() - 0.5) * (5 + ease * 10);

    const cx = w * 0.5 + jitterX;
    const cy = h * 0.48 + jitterY;
    const engulf = clamp((t - engulfStartSec) / (cutSec - engulfStartSec), 0, 1);

    if (resolved.src && resolved.sw > 0 && resolved.sh > 0) {
        const aspect = resolved.sw / resolved.sh;
        const drawH = Math.max(w, h) * scaleMult;
        const drawW = drawH * aspect;

        const headAnchorX = resolved.isExternal ? 0.5 : REAL4_ART_ANCHOR.monsterHeadXRatio;
        const headAnchorY = resolved.isExternal ? 0.24 : REAL4_ART_ANCHOR.monsterHeadYRatio;

        ctx.save();
        try {
            ctx.translate(cx, cy);
            // 首をわずかに揺らしながら笑顔がゼロ距離へ迫る回転
            ctx.rotate(0.06 * ease + Math.sin(t * 18) * 0.035);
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

    // 顔中央への冷白スポット光（0.00s〜0.82s の間、耳まで裂けた笑顔・歯列・充血見開き目を鮮明に視認可能化）
    if (engulf < 0.95) {
        const spotR = Math.min(w, h) * (0.44 + ease * 0.08);
        const spotAlpha = (1 - engulf) * (smileFlash ? 0.34 : 0.24);
        ctx.save();
        try {
            ctx.globalCompositeOperation = 'screen';
            const spot = ctx.createRadialGradient(cx, cy, spotR * 0.06, cx, cy, spotR);
            spot.addColorStop(0, `rgba(204, 212, 214, ${spotAlpha})`);
            spot.addColorStop(0.55, `rgba(136, 144, 148, ${spotAlpha * 0.40})`);
            spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = spot;
            ctx.fillRect(0, 0, w, h);
        } finally {
            ctx.restore();
        }
    }

    // 監視カメラの激しい横走査線・砂嵐ノイズ
    const noiseIntensity = 0.18 + clamp(t / engulfStartSec, 0, 1) * 0.50;
    const bandCount = 20;
    for (let i = 0; i < bandCount; i++) {
        const by = Math.random() * h;
        const bh = 1.5 + Math.random() * 8.5;
        const alpha = (0.06 + Math.random() * 0.24) * noiseIntensity;
        ctx.fillStyle = (i % 3 === 0)
            ? `rgba(220, 226, 228, ${alpha})`
            : `rgba(82, 76, 80, ${alpha * 0.85})`;
        ctx.fillRect(0, by, w, bh);
    }

    // 四隅ビネット（通常時は中央を開けて口裂け笑顔を見せ、0.82s〜0.96s で一気に漆黒へ呑み込む）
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
registerExtraMonsterRenderer(ENTITY_KIND.REAL_WOMAN_MIMIC, drawRealWomanMimic);
registerExtraMonsterRenderer(ENTITY_KIND.REAL_WOMAN, drawRealWoman);
registerExtraJumpscareRenderer(JUMPSCARE_STYLE.REAL_WOMAN_SMILE, drawJumpscareRealWomanSmile);
preloadRealWomanAssets();