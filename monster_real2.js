/**
 * monster_real2.js
 * @version v7.0 (Plan A: Real Mimic & Real Human + realHood Polish - Phase 4)
 * @changes
 *   - [v7.0] v6.0 実機動画修正②として、drawJumpscareRealHoodPeek() の暗すぎ問題を解消（ズーム倍率を 2.05〜4.00x → 1.65〜2.80x へ適正化・顔中央へ控えめな冷白スポット光を追加・通常ビネットを緩和して 0.00s〜0.88s の間はボロ布フード奥の青白い顔と虚ろな目をくっきり視認可能化）
 *   - [v7.0] drawJumpscareRealHoodPeek() の暗転呑み込み区間を 0.88s〜1.02s、完全暗転カット cutSec を 1.02s へ調整し、audio_extra.js(v7.0) の REAL_HOOD_PEEK(cutDur: 1.02s) と完全同期（他の描画・ハイブリッド制御ロジックは無変更）
 *   - [v6.0] (Candidate A: Second Real Monster realHood & v5.0 Polish - Phase 5)
 *            - 2体目のリアル怪物(realHood: 布を被った化け物)専用のハイブリッド描画・演出モジュールを新規作成
 *            - import.meta.url クエリ自動伝播(_Q + Promise.all)対応により、main.js の APP_VER からキャッシュ統一を自動継承
 *            - デフォルトで monster_real2_art.js の高精細焼き込み2ポーズ(approach / glass: 窓枠へ肩をもたれて首を傾げ覗き込むポーズ)を即時使用しつつ、GitHubルート直下に外部透過画像(asset_real_monster2.webp)が配置されていれば自動で切り替えるハイブリッド機構を実装（404・オフライン時も停止ゼロ）
 *            - 事前確保オフスクリーンCanvas(384x576px)での source-atop 環境光＆非常灯ティント馴染み合成（GCゼロ）、ゆっくりした歩行揺れ・微細呼吸・監視カメラ風グリッチ、左右窓に応じた首傾き＆肩もたれ方向の自動反転を実装
 *            - 専用ジャンプスケア演出 JUMPSCARE_STYLE.REAL_HOOD_PEEK（ボロ布フード斜め覗き込みゼロ距離ズームイン＋監視カメラ砂嵐ノイズ＋0.90s無音カット暗転呑み込み）を実装し、monsters.js へ自己登録
 *
 * 責務：2体目のリアル怪物(realHood)のハイブリッド画像管理・環境光合成描画・専用ジャンプスケア演出の提供
 *       ※Tier 2モジュールとして Tier 1(constants / world_state)および同層下位(monsters / monster_real2_art)のみ参照（循環参照ゼロ）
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
        getRealHoodArt,
        REAL2_ART_ANCHOR,
        REAL2_ART_WIDTH,
        REAL2_ART_HEIGHT
    }
] = await Promise.all([
    import(`./constants.js${_Q}`),
    import(`./world_state.js${_Q}`),
    import(`./monsters.js${_Q}`),
    import(`./monster_real2_art.js${_Q}`)
]);

/**
 * 外部透過AI画像の差し替え設定（GitHubルート直下へ同ファイル名で置くだけで自動有効化）
 * - 1枚静止画モード：cols: 1, rows: 1
 * - 将来の透過WebPスプライトシート拡張時：cols / rows / fps を変更するのみで自動アニメーション対応
 */
export const REAL_HOOD_ASSET = Object.freeze({
    fileName: 'asset_real_monster2.webp',
    cols: 1,
    rows: 1,
    fps: 10
});

/** 外部透過画像のロード状態（'idle' | 'loading' | 'ready' | 'error'） */
let externalImgState = 'idle';
let externalImg = null;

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
        c.width = REAL2_ART_WIDTH;
        c.height = REAL2_ART_HEIGHT;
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
 * 外部透過AI画像(asset_real_monster2.webp)のバックグラウンド先読みを開始する（冪等・エラー耐性完備）
 * - ファイル未配置(404)や通信不可時は静かに 'error' とし、デフォルトの高精細焼き込みアートで100%継続動作する
 */
export function preloadRealHoodAsset() {
    // 同時にデフォルトの高精細アートも初回キャッシュしておく
    getRealHoodArt();

    if (externalImgState !== 'idle' || typeof Image === 'undefined') {
        return;
    }
    externalImgState = 'loading';

    try {
        const img = new Image();
        img.crossOrigin = 'anonymous';

        const markReady = () => {
            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                externalImg = img;
                externalImgState = 'ready';
            } else {
                externalImg = null;
                externalImgState = 'error';
            }
        };

        const markError = () => {
            externalImg = null;
            externalImgState = 'error';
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
        img.src = `${ASSET_BASE_URL}${REAL_HOOD_ASSET.fileName}${_Q}`;
    } catch (_) {
        externalImg = null;
        externalImgState = 'error';
    }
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
        ctx.clearRect(0, 0, REAL2_ART_WIDTH, REAL2_ART_HEIGHT);
        ctx.drawImage(src, sx, sy, sw, sh, 0, 0, REAL2_ART_WIDTH, REAL2_ART_HEIGHT);

        // シルエット内側だけに環境光・距離フォグ・非常灯の赤みを馴染ませる
        ctx.globalCompositeOperation = 'source-atop';

        // 1. 廊下の暗がり減衰（中盤の球切れ暗がりでも青白い顔とフード輪郭が潰れない上限 0.62）
        const darkAlpha = clamp((1 - vis) * 0.74, 0, 0.62);
        if (darkAlpha > 0.02) {
            ctx.fillStyle = `rgba(4, 5, 7, ${darkAlpha})`;
            ctx.fillRect(0, 0, REAL2_ART_WIDTH, REAL2_ART_HEIGHT);
        }

        // 2. 赤色非常灯フロアでは布と青白い肌へ赤い環境光を乗せる
        if (lightMode === LIGHT_MODE.RED_EMERGENCY) {
            const redAlpha = clamp(0.15 + vis * 0.23, 0.14, 0.36);
            ctx.fillStyle = `rgba(162, 18, 22, ${redAlpha})`;
            ctx.fillRect(0, 0, REAL2_ART_WIDTH, REAL2_ART_HEIGHT);
        } else if (lightMode === LIGHT_MODE.BLACKOUT_FLICKER && vis < 0.45) {
            ctx.fillStyle = 'rgba(12, 20, 24, 0.24)';
            ctx.fillRect(0, 0, REAL2_ART_WIDTH, REAL2_ART_HEIGHT);
        }

        ctx.globalCompositeOperation = 'source-over';
    } finally {
        ctx.restore();
    }

    return canvas;
}

/**
 * 外部画像またはデフォルト焼き込みアートから現在描画すべきソースと切り出し矩形を解決する
 * @param {object} ent
 * @returns {{
 *   src: HTMLCanvasElement|HTMLImageElement|null,
 *   sx: number,
 *   sy: number,
 *   sw: number,
 *   sh: number,
 *   isExternal: boolean,
 *   isGlassArt: boolean
 * }}
 */
function resolveRealHoodSource(ent) {
    // 1. 外部透過画像(asset_real_monster2.webp)が読み込み完了していれば優先使用
    if (externalImgState === 'ready' && externalImg) {
        const cols = Math.max(1, REAL_HOOD_ASSET.cols | 0);
        const rows = Math.max(1, REAL_HOOD_ASSET.rows | 0);
        const totalFrames = cols * rows;
        const fw = externalImg.naturalWidth / cols;
        const fh = externalImg.naturalHeight / rows;

        let frameIdx = 0;
        if (totalFrames > 1 && !ent.hitGlass) {
            const t = Number.isFinite(ent.phase) ? ent.phase : 0;
            frameIdx = Math.floor(Math.abs(t * 0.18 * REAL_HOOD_ASSET.fps)) % totalFrames;
        }
        const col = frameIdx % cols;
        const row = (frameIdx / cols) | 0;

        return {
            src: externalImg,
            sx: col * fw,
            sy: row * fh,
            sw: fw,
            sh: fh,
            isExternal: true,
            isGlassArt: false
        };
    }

    // 2. デフォルト：ボロ布フード怪物の高精細焼き込み2ポーズ（接近 / 窓枠もたれ覗き込み）
    const art = getRealHoodArt();
    if (!art || !art.ready) {
        return { src: null, sx: 0, sy: 0, sw: 0, sh: 0, isExternal: false, isGlassArt: false };
    }

    const useGlassPose = Boolean(ent && ent.hitGlass);
    const canvas = useGlassPose ? art.glass : art.approach;
    return {
        src: canvas,
        sx: 0,
        sy: 0,
        sw: art.width,
        sh: art.height,
        isExternal: false,
        isGlassArt: useGlassPose
    };
}

/**
 * ============================================================================
 * 1. 2体目のリアル怪物(realHood) エンティティ描画本体
 * ============================================================================
 */

/**
 * 布を被った化け物（realHood）を描画する
 * - 接近中：ボロ布を引きずるように重くゆっくり迫る歩行揺れ・微細呼吸・監視カメラ風グリッチ
 * - ガラス前(stare)：叩かずにピタッと静止し、左右窓に応じた方向へ肩をもたれ首をぐったり傾げて覗き込む
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 */
export function drawRealHood(ctx, p, ent, vis, viewHeight) {
    // 1体目(realMonster: 0.78超長身)と差別化された、元人間感のある実在体格(0.68)
    const unit = viewHeight * 0.68 * p.scale;
    if (!Number.isFinite(unit) || unit <= 0.5) return;

    const resolved = resolveRealHoodSource(ent);
    if (!resolved.src || resolved.sw <= 0 || resolved.sh <= 0) return;

    const isStareStop = Boolean(ent.hitGlass && ent.glassBehavior === GLASS_BEHAVIOR.STARE);
    const x = p.x;
    const footY = p.y;

    // 1. 足元の接地影（ボロ布の裾が廊下の床へ落ちる重い影）
    ctx.fillStyle = `rgba(0, 0, 0, ${0.66 * vis})`;
    ctx.beginPath();
    ctx.ellipse(x, footY + unit * 0.014, unit * 0.24, unit * 0.048, 0, 0, Math.PI * 2);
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

    // 3. 描画サイズ・プロシージャル動き（静止画1枚でも重く生々しく迫る微細運動）
    const aspect = resolved.sw / resolved.sh;
    const drawH = ent.hitGlass ? (unit * 1.02) : (unit * 1.04);
    const drawW = drawH * aspect;

    let swayX = 0;
    let bounceY = 0;
    let tiltRad = 0;
    let breathScaleY = 1.0;

    if (isStareStop) {
        // ガラス前：窓枠へもたれかかったまま、ごく緩やかな呼吸とさらに首が傾ぐ微細運動のみ
        const t = Number.isFinite(ent.hitGlassTime) ? ent.hitGlassTime : 0;
        breathScaleY = 1.0 + Math.sin(t * 1.7) * 0.009;
        tiltRad = -Math.min(0.06, t * 0.065);
    } else {
        // 接近中：ボロ布を引きずるように重く揺れる歩み
        const ph = Number.isFinite(ent.phase) ? ent.phase : 0;
        swayX = Math.sin(ph * 0.50) * unit * 0.022;
        bounceY = Math.abs(Math.sin(ph * 0.50)) * unit * 0.018;
        tiltRad = Math.sin(ph * 0.50) * 0.036;
        breathScaleY = 1.0 + Math.sin(ph * 0.85) * 0.012;
    }

    // 4. 左右窓に応じた肩もたれ・首傾き方向の自動反転＆窓内収容オフセット
    //    デフォルト glass ポーズは「右側に肩の塊がせり上がり、顔が左（内側）へ傾く」ため：
    //    - 右窓(glassSide === 'right')：そのまま（右枠へ肩をもたれ、窓中央側へ顔を傾けて覗き込む）
    //    - 左窓(glassSide === 'left') ：水平反転（左枠へ肩をもたれ、窓中央側へ顔を傾けて覗き込む）
    let flipX = 1;
    let poseShiftX = 0;
    if (resolved.isGlassArt) {
        const isLeftGlass = (ent.glassSide === 'left') || (!ent.glassSide && ent.lane < 0);
        if (isLeftGlass) {
            flipX = -1;
            poseShiftX = drawW * 0.032;
        } else {
            flipX = 1;
            poseShiftX = -drawW * 0.032;
        }
    }

    // 最奥出現直後(depth > 0.86)のみ闇から自然に浮かび上がるフェードイン、それ以降は実体感ある高不透明度
    const farFade = ent.hitGlass
        ? 1.0
        : clamp((1.04 - ent.depth) / 0.18, 0.35, 1.0);
    const finalAlpha = ent.hitGlass ? 0.97 : clamp(farFade * 0.96, 0.32, 0.96);

    // 監視カメラ風の不規則な微細グリッチ（約7%のフレームで一瞬だけ横ズレ）
    const glitchSeed = Math.sin((worldState.openElapsed || 0) * 39.3 + (ent.phase || 0) * 2.1);
    const isGlitchFrame = !isStareStop && (ent.glitchTimer > 0 || glitchSeed > 0.94);
    const glitchDx = isGlitchFrame ? (Math.random() - 0.5) * Math.max(4, drawW * 0.032) : 0;

    ctx.save();
    try {
        ctx.globalAlpha = finalAlpha;
        ctx.translate(x + swayX + poseShiftX + glitchDx, footY - bounceY);
        ctx.rotate(tiltRad * flipX);
        ctx.scale(flipX, breathScaleY);

        const drawX = -drawW * 0.5;
        const drawY = -drawH * REAL2_ART_ANCHOR.footYRatio;
        ctx.drawImage(tinted, drawX, drawY, drawW, drawH);

        // グリッチ発火時：布と顔の一部を1本だけ監視カメラ横ズレラインとして重ねる（GCゼロ）
        if (isGlitchFrame) {
            const sliceRatio = 0.16 + Math.random() * 0.44;
            const sliceH = Math.max(6, drawH * 0.075);
            const srcY = sliceRatio * REAL2_ART_HEIGHT;
            const srcH = (sliceH / drawH) * REAL2_ART_HEIGHT;
            const shift = (Math.random() > 0.5 ? 1 : -1) * Math.max(4, drawW * 0.05);
            ctx.globalAlpha = finalAlpha * 0.52;
            ctx.drawImage(
                tinted,
                0, srcY, REAL2_ART_WIDTH, srcH,
                drawX + shift, drawY + sliceRatio * drawH, drawW, sliceH
            );
        }
    } finally {
        ctx.restore();
    }
}

/**
 * ============================================================================
 * 2. 専用ジャンプスケア演出：JUMPSCARE_STYLE.REAL_HOOD_PEEK
 *    - 0.00s〜0.88s：ボロ布フードと青白い顔が適正倍率(1.65〜2.80x)で斜めに迫り、
 *                    控えめな冷白スポット光の中で虚ろな瞳がくっきり視認できる
 *    - 0.88s〜1.02s：一気に漆黒へ呑み込まれ、audio_extra.js の無音カット(1.02s)と完全同期
 *    - 1.02s〜1.30s：漆黒暗転
 * ============================================================================
 */

/**
 * 系統10：ボロ布フード斜め覗き込み・暗転呑み込み型ジャンプスケア描画
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {object} ent
 * @param {number} t 経過秒数
 */
function drawJumpscareRealHoodPeek(ctx, w, h, ent, t) {
    const cutSec = 1.02;
    const engulfStartSec = 0.88;

    // 1.02s以降：音声の無音カットと完全同期した漆黒暗転
    if (t >= cutSec) {
        ctx.fillStyle = '#020203';
        ctx.fillRect(0, 0, w, h);
        return;
    }

    // 退色した冷灰色の暗がり背景（一瞬だけ監視カメラの明滅フラッシュ）
    const dimFlash = (t >= 0.05 && t <= 0.14) || (t >= 0.48 && t <= 0.54);
    ctx.fillStyle = dimFlash ? '#1a1e22' : '#060709';
    ctx.fillRect(0, 0, w, h);

    // ガラス覗き込みポーズの顔アップを適正倍率(1.65〜2.80x)で斜めズームイン
    const resolved = resolveRealHoodSource({ hitGlass: true, phase: 0 });
    const progress = clamp(t / 0.72, 0, 1);
    const ease = 1 - Math.pow(1 - progress, 2.3);
    const scaleMult = 1.65 + ease * 1.15;
    const jitterX = (Math.random() - 0.5) * (5 + ease * 10);
    const jitterY = (Math.random() - 0.5) * (4 + ease * 8);

    const cx = w * 0.5 + jitterX;
    const cy = h * 0.48 + jitterY;
    const engulf = clamp((t - engulfStartSec) / (cutSec - engulfStartSec), 0, 1);

    if (resolved.src && resolved.sw > 0 && resolved.sh > 0) {
        const aspect = resolved.sw / resolved.sh;
        const drawH = Math.max(w, h) * scaleMult;
        const drawW = drawH * aspect;

        const headAnchorX = resolved.isExternal ? 0.5 : REAL2_ART_ANCHOR.glassHeadXRatio;
        const headAnchorY = resolved.isExternal ? 0.25 : REAL2_ART_ANCHOR.glassHeadYRatio;

        ctx.save();
        try {
            ctx.translate(cx, cy);
            // 首がぐったりとさらに傾ぎながら迫る不気味な回転
            ctx.rotate(-0.07 * ease + (Math.random() - 0.5) * 0.035);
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

    // 顔中央への控えめな冷白スポット光（0.00s〜0.88s の間、青白い顔と虚ろな目の視認性を確保）
    if (engulf < 0.95) {
        const spotR = Math.min(w, h) * (0.42 + ease * 0.08);
        const spotAlpha = (1 - engulf) * (dimFlash ? 0.34 : 0.24);
        ctx.save();
        try {
            ctx.globalCompositeOperation = 'screen';
            const spot = ctx.createRadialGradient(cx, cy, spotR * 0.06, cx, cy, spotR);
            spot.addColorStop(0, `rgba(186, 200, 204, ${spotAlpha})`);
            spot.addColorStop(0.52, `rgba(130, 144, 148, ${spotAlpha * 0.42})`);
            spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = spot;
            ctx.fillRect(0, 0, w, h);
        } finally {
            ctx.restore();
        }
    }

    // 監視カメラの横走査線・砂嵐ノイズ（顔の視認性を潰さないバランスで終盤ほど濃く乱れる）
    const noiseIntensity = 0.16 + clamp(t / engulfStartSec, 0, 1) * 0.44;
    const bandCount = 18;
    for (let i = 0; i < bandCount; i++) {
        const by = Math.random() * h;
        const bh = 1.5 + Math.random() * 8.0;
        const alpha = (0.06 + Math.random() * 0.22) * noiseIntensity;
        ctx.fillStyle = (i % 3 === 0)
            ? `rgba(212, 218, 214, ${alpha})`
            : `rgba(74, 78, 76, ${alpha * 0.85})`;
        ctx.fillRect(0, by, w, bh);
    }

    // 四隅のビネット（通常時は中央を開けて顔をくっきり見せ、0.88s〜1.02s で一気に暗転へ呑み込む）
    const innerR = Math.min(w, h) * (0.28 * (1 - engulf * 0.88));
    const outerR = Math.max(w, h) * (0.72 * (1 - engulf * 0.35));
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, innerR, w * 0.5, h * 0.48, outerR);
    vig.addColorStop(0, `rgba(0, 0, 0, ${engulf * 0.82})`);
    vig.addColorStop(1, `rgba(0, 0, 0, ${0.76 + engulf * 0.24})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    if (engulf > 0.01) {
        ctx.fillStyle = `rgba(2, 2, 3, ${engulf * engulf})`;
        ctx.fillRect(0, 0, w, h);
    }
}

// ロード完了時に monsters.js へ自己登録＆バックグラウンド先読みを開始（循環参照ゼロ）
registerExtraMonsterRenderer(ENTITY_KIND.REAL_HOOD, drawRealHood);
registerExtraJumpscareRenderer(JUMPSCARE_STYLE.REAL_HOOD_PEEK, drawJumpscareRealHoodPeek);
preloadRealHoodAsset();