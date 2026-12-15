/**
 * monster_real.js
 * @version v5.0 (Plan A: Real Icon Monster - Phase 4)
 * @changes
 *   - [v5.0] 1匹だけのリアル怪物(realMonster: 異質な化け物)専用のハイブリッド描画・演出モジュールを新規作成
 *   - [v5.0] import.meta.url クエリ自動伝播(_Q + Promise.all)対応により、main.js の APP_VER からキャッシュ統一を自動継承
 *   - [v5.0] デフォルトで monster_real_art.js の高精細焼き込み2ポーズ(approach / glass: 片手5本指を窓へ添えるポーズ)を即時使用しつつ、GitHubルート直下に外部透過画像(asset_real_monster.webp)が配置されていれば自動で切り替えるハイブリッド機構を実装（404・オフライン時も停止ゼロ）
 *   - [v5.0] 事前確保オフスクリーンCanvas(384x576px)での source-atop 環境光＆非常灯ティント馴染み合成（GCゼロ）、歩行揺れ・呼吸伸縮・監視カメラ風グリッチ、左右窓に応じた片手上げポーズ自動反転＆窓内精密収容オフセットを実装
 *   - [v5.0] 専用ジャンプスケア演出 JUMPSCARE_STYLE.REAL_STARE（ゼロ距離ズームイン＋監視カメラ砂嵐ノイズ＋0.86s無音カット暗転＆白目残像）を実装し、monsters.js へ自己登録
 *
 * 責務：リアル怪物(realMonster)のハイブリッド画像管理・環境光合成描画・専用ジャンプスケア演出の提供
 *       ※Tier 2モジュールとして Tier 1(constants / world_state)および同層下位(monsters / monster_real_art)のみ参照（循環参照ゼロ）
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
        drawGlowCircle,
        registerExtraMonsterRenderer,
        registerExtraJumpscareRenderer
    },
    {
        getRealMonsterArt,
        REAL_ART_ANCHOR,
        REAL_ART_WIDTH,
        REAL_ART_HEIGHT
    }
] = await Promise.all([
    import(`./constants.js${_Q}`),
    import(`./world_state.js${_Q}`),
    import(`./monsters.js${_Q}`),
    import(`./monster_real_art.js${_Q}`)
]);

/**
 * 外部透過AI画像の差し替え設定（GitHubルート直下へ同ファイル名で置くだけで自動有効化）
 * - 1枚静止画モード：cols: 1, rows: 1
 * - 将来の透過WebPスプライトシート拡張時：cols / rows / fps を変更するのみで自動アニメーション対応
 */
export const REAL_MONSTER_ASSET = Object.freeze({
    fileName: 'asset_real_monster.webp',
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
        c.width = REAL_ART_WIDTH;
        c.height = REAL_ART_HEIGHT;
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
 * 外部透過AI画像(asset_real_monster.webp)のバックグラウンド先読みを開始する（冪等・エラー耐性完備）
 * - ファイル未配置(404)や通信不可時は静かに 'error' とし、デフォルトの高精細焼き込みアートで100%継続動作する
 */
export function preloadRealMonsterAsset() {
    // 同時にデフォルトの高精細アートも初回キャッシュしておく
    getRealMonsterArt();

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
        img.src = `${ASSET_BASE_URL}${REAL_MONSTER_ASSET.fileName}${_Q}`;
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
        ctx.clearRect(0, 0, REAL_ART_WIDTH, REAL_ART_HEIGHT);
        ctx.drawImage(src, sx, sy, sw, sh, 0, 0, REAL_ART_WIDTH, REAL_ART_HEIGHT);

        // シルエット内側だけに環境光・距離フォグ・非常灯の赤みを馴染ませる
        ctx.globalCompositeOperation = 'source-atop';

        // 1. 廊下の暗がり減衰（真っ黒に潰れすぎないよう上限 0.64 に抑え、冷たい輪郭と瞳を保つ）
        const darkAlpha = clamp((1 - vis) * 0.76, 0, 0.64);
        if (darkAlpha > 0.02) {
            ctx.fillStyle = `rgba(3, 5, 8, ${darkAlpha})`;
            ctx.fillRect(0, 0, REAL_ART_WIDTH, REAL_ART_HEIGHT);
        }

        // 2. 赤色非常灯フロアでは輪郭と肌へ赤い環境光を乗せる
        if (lightMode === LIGHT_MODE.RED_EMERGENCY) {
            const redAlpha = clamp(0.16 + vis * 0.24, 0.14, 0.38);
            ctx.fillStyle = `rgba(165, 18, 22, ${redAlpha})`;
            ctx.fillRect(0, 0, REAL_ART_WIDTH, REAL_ART_HEIGHT);
        } else if (lightMode === LIGHT_MODE.BLACKOUT_FLICKER && vis < 0.45) {
            // 暗闇点滅の暗転フレームでは冷たい暗視カメラ青灰色をわずかに乗せる
            ctx.fillStyle = 'rgba(12, 22, 28, 0.22)';
            ctx.fillRect(0, 0, REAL_ART_WIDTH, REAL_ART_HEIGHT);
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
function resolveRealMonsterSource(ent) {
    // 1. 外部透過画像(asset_real_monster.webp)が読み込み完了していれば優先使用
    if (externalImgState === 'ready' && externalImg) {
        const cols = Math.max(1, REAL_MONSTER_ASSET.cols | 0);
        const rows = Math.max(1, REAL_MONSTER_ASSET.rows | 0);
        const totalFrames = cols * rows;
        const fw = externalImg.naturalWidth / cols;
        const fh = externalImg.naturalHeight / rows;

        let frameIdx = 0;
        if (totalFrames > 1 && !ent.hitGlass) {
            const t = Number.isFinite(ent.phase) ? ent.phase : 0;
            frameIdx = Math.floor(Math.abs(t * 0.18 * REAL_MONSTER_ASSET.fps)) % totalFrames;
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

    // 2. デフォルト：アイコン怪物の高精細焼き込み2ポーズ（接近 / ガラス前5本指添え）
    const art = getRealMonsterArt();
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
 * 1. リアル怪物(realMonster) エンティティ描画本体
 * ============================================================================
 */

/**
 * 1匹だけのリアル怪物（異質な化け物）を描画する
 * - 接近中：ゆっくり無音で迫る歩行揺れ・微細呼吸・監視カメラ風グリッチ
 * - ガラス前(stare)：叩かずにピタッと静止し、左右窓に応じた方向へ片手の5本指を窓へ添えて見守る
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 */
export function drawRealMonster(ctx, p, ent, vis, viewHeight) {
    const unit = viewHeight * 0.78 * p.scale;
    if (!Number.isFinite(unit) || unit <= 0.5) return;

    const resolved = resolveRealMonsterSource(ent);
    if (!resolved.src || resolved.sw <= 0 || resolved.sh <= 0) return;

    const isStareStop = Boolean(ent.hitGlass && ent.glassBehavior === GLASS_BEHAVIOR.STARE);
    const x = p.x;
    const footY = p.y;

    // 1. 足元の接地影（廊下の床へ自然に馴染ませる）
    ctx.fillStyle = `rgba(0, 0, 0, ${0.68 * vis})`;
    ctx.beginPath();
    ctx.ellipse(x, footY + unit * 0.012, unit * 0.20, unit * 0.042, 0, 0, Math.PI * 2);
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

    // 3. 描画サイズ・プロシージャル動き（静止画1枚でも生々しく迫る微細運動）
    const aspect = resolved.sw / resolved.sh;
    const drawH = ent.hitGlass ? (unit * 0.96) : (unit * 1.04);
    const drawW = drawH * aspect;

    let swayX = 0;
    let bounceY = 0;
    let tiltRad = 0;
    let breathScaleY = 1.0;

    if (isStareStop) {
        // ガラス前：叩かずにピタッと静止し、ごく微細な呼吸と首の違和感だけを残す
        const t = Number.isFinite(ent.hitGlassTime) ? ent.hitGlassTime : 0;
        breathScaleY = 1.0 + Math.sin(t * 2.1) * 0.008;
        tiltRad = Math.min(0.055, t * 0.06);
    } else {
        // 接近中：ゆっくりと重心移動する不気味な歩み
        const ph = Number.isFinite(ent.phase) ? ent.phase : 0;
        swayX = Math.sin(ph * 0.55) * unit * 0.018;
        bounceY = Math.abs(Math.sin(ph * 0.55)) * unit * 0.022;
        tiltRad = Math.sin(ph * 0.55) * 0.028;
        breathScaleY = 1.0 + Math.sin(ph * 0.9) * 0.012;
    }

    // 4. 左右窓に応じた片手5本指ポーズの自動反転＆窓内収容オフセット
    //    デフォルト glass ポーズは「右側に5本指の手を上げる」ため：
    //    - 右窓(glassSide === 'right')：そのまま（右側に手を添え、本体をわずかに左へ寄せて全5本指を窓内へ収容）
    //    - 左窓(glassSide === 'left') ：水平反転（左側に手を添え、本体をわずかに右へ寄せて全5本指を窓内へ収容）
    let flipX = 1;
    let poseShiftX = 0;
    if (resolved.isGlassArt) {
        const isLeftGlass = (ent.glassSide === 'left') || (!ent.glassSide && ent.lane < 0);
        if (isLeftGlass) {
            flipX = -1;
            poseShiftX = drawW * 0.068;
        } else {
            flipX = 1;
            poseShiftX = -drawW * 0.068;
        }
    }

    // 最奥出現直後(depth > 0.86)のみ闇から自然に浮かび上がるフェードイン、それ以降は実体感ある高不透明度
    const farFade = ent.hitGlass
        ? 1.0
        : clamp((1.04 - ent.depth) / 0.18, 0.35, 1.0);
    const finalAlpha = ent.hitGlass ? 0.97 : clamp(farFade * 0.96, 0.32, 0.96);

    // 監視カメラ風の不規則な微細グリッチ（約7%のフレームで一瞬だけ横ズレ）
    const glitchSeed = Math.sin((worldState.openElapsed || 0) * 43.7 + (ent.phase || 0) * 1.9);
    const isGlitchFrame = !isStareStop && (ent.glitchTimer > 0 || glitchSeed > 0.94);
    const glitchDx = isGlitchFrame ? (Math.random() - 0.5) * Math.max(4, drawW * 0.035) : 0;

    ctx.save();
    try {
        ctx.globalAlpha = finalAlpha;
        ctx.translate(x + swayX + poseShiftX + glitchDx, footY - bounceY);
        ctx.rotate(tiltRad * flipX);
        ctx.scale(flipX, breathScaleY);

        const drawX = -drawW * 0.5;
        const drawY = -drawH * REAL_ART_ANCHOR.footYRatio;
        ctx.drawImage(tinted, drawX, drawY, drawW, drawH);

        // 暗闇点滅(BLACKOUT_FLICKER)の暗転フレームでも、2つの冷たい白い瞳だけは闇の奥に鋭く浮かび上がらせる
        if (!resolved.isExternal && vis < 0.52) {
            const eyeBoost = clamp((0.55 - vis) * 1.35, 0.18, 0.72);
            const headCx = drawX + drawW * REAL_ART_ANCHOR.headXRatio;
            const headCy = drawY + drawH * REAL_ART_ANCHOR.headYRatio;
            const eyeScale = drawW / REAL_ART_WIDTH;
            const cosT = Math.cos(REAL_ART_ANCHOR.headTiltRad);
            const sinT = Math.sin(REAL_ART_ANCHOR.headTiltRad);

            const lx = headCx + (-13.5 * cosT - (-2.5) * sinT) * eyeScale;
            const ly = headCy + (-13.5 * sinT + (-2.5) * cosT) * eyeScale;
            const rx = headCx + (14.5 * cosT - (-2.0) * sinT) * eyeScale;
            const ry = headCy + (14.5 * sinT + (-2.0) * cosT) * eyeScale;

            const coreR = Math.max(1.2, 2.5 * eyeScale);
            const glowR = Math.max(4.0, 11.5 * eyeScale);
            drawGlowCircle(ctx, lx, ly, coreR, glowR, '#f4fbff', '205,236,248', eyeBoost);
            drawGlowCircle(ctx, rx, ry, coreR, glowR, '#f4fbff', '205,236,248', eyeBoost * 0.92);
        }

        // グリッチ発火時：体の一部を1本だけ監視カメラ横ズレラインとして重ねる（GCゼロ）
        if (isGlitchFrame) {
            const sliceRatio = 0.18 + Math.random() * 0.42;
            const sliceH = Math.max(6, drawH * 0.08);
            const srcY = sliceRatio * REAL_ART_HEIGHT;
            const srcH = (sliceH / drawH) * REAL_ART_HEIGHT;
            const shift = (Math.random() > 0.5 ? 1 : -1) * Math.max(4, drawW * 0.055);
            ctx.globalAlpha = finalAlpha * 0.55;
            ctx.drawImage(
                tinted,
                0, srcY, REAL_ART_WIDTH, srcH,
                drawX + shift, drawY + sliceRatio * drawH, drawW, sliceH
            );
        }
    } finally {
        ctx.restore();
    }
}

/**
 * ============================================================================
 * 2. 専用ジャンプスケア演出：JUMPSCARE_STYLE.REAL_STARE
 *    - 0.00s〜0.86s：リアル怪物の頭部がゼロ距離まで一気に迫り、監視カメラ砂嵐ノイズが走る
 *    - 0.86s〜1.30s：音声の無音カット(0.86s)に完全同期して漆黒暗転、極小の白い瞳の残像だけが一瞬残って消える
 * ============================================================================
 */

/**
 * 系統9：リアル怪物ゼロ距離凝視・監視カメラ砂嵐暗転型ジャンプスケア描画
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {object} ent
 * @param {number} t 経過秒数
 */
function drawJumpscareRealStare(ctx, w, h, ent, t) {
    const cutSec = 0.86;

    // 0.86s以降：音声の無音カットと完全同期した漆黒暗転＋2つの冷たい白目の残像フェード
    if (t >= cutSec) {
        ctx.fillStyle = '#020204';
        ctx.fillRect(0, 0, w, h);

        const afterglow = 1 - clamp((t - cutSec) / 0.22, 0, 1);
        if (afterglow > 0.02) {
            const cx = w * 0.5;
            const cy = h * 0.46;
            const spread = Math.min(w, h) * 0.125;
            drawGlowCircle(ctx, cx - spread, cy - 8, 4.5, 22, '#f4fbff', '200,235,248', afterglow);
            drawGlowCircle(ctx, cx + spread, cy + 8, 4.5, 22, '#f4fbff', '200,235,248', afterglow * 0.92);
        }
        return;
    }

    // 冷たい監視カメラ暗闇背景（一瞬のフラッシュ含む）
    const coldFlash = (t >= 0.06 && t <= 0.14) || (t >= 0.44 && t <= 0.49);
    ctx.fillStyle = coldFlash ? '#10171d' : '#030507';
    ctx.fillRect(0, 0, w, h);

    // 頭部ズームイン演出
    const resolved = resolveRealMonsterSource({ hitGlass: false, phase: 0 });
    const progress = clamp(t / 0.55, 0, 1);
    const ease = 1 - Math.pow(1 - progress, 2.6);
    const scaleMult = 2.15 + ease * 1.75;
    const jitterX = (Math.random() - 0.5) * (8 + ease * 14);
    const jitterY = (Math.random() - 0.5) * (6 + ease * 10);

    const cx = w * 0.5 + jitterX;
    const cy = h * 0.48 + jitterY;

    if (resolved.src && resolved.sw > 0 && resolved.sh > 0) {
        const aspect = resolved.sw / resolved.sh;
        const drawH = Math.max(w, h) * scaleMult;
        const drawW = drawH * aspect;

        // 頭部アンカーが画面中央へ来るよう精密に逆算配置
        const headAnchorX = resolved.isExternal ? 0.5 : REAL_ART_ANCHOR.headXRatio;
        const headAnchorY = resolved.isExternal ? 0.22 : REAL_ART_ANCHOR.headYRatio;

        ctx.save();
        try {
            ctx.translate(cx, cy);
            ctx.rotate((Math.random() - 0.5) * 0.05);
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

    // ゼロ距離で鋭く輝く2つの白い瞳をわずかに強調（非外部画像時）
    if (!resolved.isExternal) {
        const spread = Math.min(w, h) * (0.09 + ease * 0.045);
        const eyeTiltY = spread * 0.34;
        const coreR = 5.5 + ease * 3.5;
        const glowR = 24 + ease * 18;
        drawGlowCircle(ctx, cx - spread, cy - eyeTiltY, coreR, glowR, '#ffffff', '210,240,255', 0.92);
        drawGlowCircle(ctx, cx + spread, cy + eyeTiltY, coreR, glowR, '#ffffff', '210,240,255', 0.88);
    }

    // 監視カメラの激しい横走査線・砂嵐ノイズ（終盤ほど濃く乱れる）
    const noiseIntensity = 0.20 + clamp(t / cutSec, 0, 1) * 0.55;
    const bandCount = 22;
    for (let i = 0; i < bandCount; i++) {
        const by = Math.random() * h;
        const bh = 1.5 + Math.random() * 9;
        const alpha = (0.08 + Math.random() * 0.28) * noiseIntensity;
        ctx.fillStyle = (i % 3 === 0)
            ? `rgba(215, 236, 245, ${alpha})`
            : `rgba(80, 100, 112, ${alpha * 0.8})`;
        ctx.fillRect(0, by, w, bh);
    }

    // 四隅を強く締め上げる暗視カメラビネット
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, Math.min(w, h) * 0.16, w * 0.5, h * 0.48, Math.max(w, h) * 0.65);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.86)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
}

// ロード完了時に monsters.js へ自己登録＆バックグラウンド先読みを開始（循環参照ゼロ）
registerExtraMonsterRenderer(ENTITY_KIND.REAL_MONSTER, drawRealMonster);
registerExtraJumpscareRenderer(JUMPSCARE_STYLE.REAL_STARE, drawJumpscareRealStare);
preloadRealMonsterAsset();