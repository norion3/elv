/**
 * monster_real5.js
 * @version v24.0 (RealBreaker Rush Speed & Phase-Synced Motion - Phase 2)
 * @changes
 *   - [v24.0] drawRealBreaker() の追撃モーション角速度を足音(3.68歩/秒・phaseRate 11.6)と100%位相同期する係数 1.0 へ統一し、振幅を重量級ダッシュ向け(swayX: 0.038, bounceY: 0.042, tiltRad: 0.056, scaleY: 0.018)へ更新（破口・顔・ジャンプスケア・外部画像制御は完全無変更）
 *   - [v23.0] (Empty Floor Random Breaker & RealBreaker Horror Face - Phase 3)
 *            - 3本消灯後の暗い無人消灯階(empty_poltergeist)で横ドア破口・破片・粉塵が暗潰れするのを防ぐため、drawSideDoorBreachEffect() の dim へ暗所安全下限 0.26 を確保する補正を追加（モーション・本体描画・上壁破口・ジャンプスケア・外部画像制御は完全無変更）
 *   - [v22.0] (Wall-Breaker Monster, Unbiased Random & Audio Polish - Phase 5)
 *            - 5体目のリアル怪物(realBreaker: 壁を破る異質な化け物)専用のハイブリッド描画・破壊エフェクト・ジャンプスケア演出モジュールを新規作成
 *            - import.meta.url クエリ自動伝播(_Q + Promise.all)対応により、main.js の APP_VER からキャッシュ統一を自動継承
 *            - デフォルトで monster_real5_art.js の高精細焼き込み2ポーズ(chase / glass)を即時使用しつつ、GitHubルート直下に外部透過画像(asset_real_breaker_chase.webp / asset_real_breaker_glass.webp)が配置されていれば自動で切り替えるハイブリッド機構を実装（404・オフライン時も停止ゼロ）
 *            - !ent.hitGlass && ent.breachStarted 限定かつ render_scene.js の drawHallway() と完全同一の透視台形座標式による漆黒破壊口（横中ドア leftMid/rightMid 破口 ／ 上壁・天井 depth:0.62 大穴＆垂れ鉄筋）・飛散破片(12片)・粉塵煙の純粋算術・GCゼロ描画を実装（render_scene.js 無変更・激突ジッター時の壁穴震えバグゼロ）
 *            - 事前確保オフスクリーンCanvas(384x576px)での source-atop 環境光＆非常灯ティント馴染み合成（GCゼロ）、および専用ジャンプスケア演出 JUMPSCARE_STYLE.REAL_WALL_CRUSH（巨体両拳と顔のゼロ距離急接近＋放射状特大ヒビ＋監視カメラ砂嵐ノイズ＋0.95s無音カット暗転）を実装し、ENTITY_KIND.REAL_BREAKER とともに monsters.js へ自己登録
 *
 * 責務：5体目のリアル怪物(realBreaker)のハイブリッド画像管理・透視密着破壊口＆破片描画・環境光合成描画・専用ジャンプスケア演出の提供
 *       ※Tier 2モジュールとして Tier 1(constants / world_state)および同層下位(monsters / monster_real5_art)のみ参照（循環参照ゼロ）
 */

const _Q = new URL(import.meta.url).search;
const [
    {
        ASSET_BASE_URL,
        ENTITY_KIND,
        JUMPSCARE_STYLE,
        LIGHT_MODE,
        SIDE_DOOR_CONFIG,
        clamp,
        lerp
    },
    {
        worldState,
        sampleLampLightAtDepth
    },
    {
        registerExtraMonsterRenderer,
        registerExtraJumpscareRenderer
    },
    {
        getRealBreakerArt,
        REAL5_ART_ANCHOR,
        REAL5_ART_WIDTH,
        REAL5_ART_HEIGHT
    }
] = await Promise.all([
    import(`./constants.js${_Q}`),
    import(`./world_state.js${_Q}`),
    import(`./monsters.js${_Q}`),
    import(`./monster_real5_art.js${_Q}`)
]);

/**
 * 外部透過AI画像の差し替え設定（GitHubルート直下へ同ファイル名で置くだけで自動有効化）
 * - chase：壁・扉をぶち破って人間の背後へ猛追する巨体ポーズ
 * - glass：強化ガラスへ両拳を叩きつけ顔を押し付ける激突ポーズ
 */
export const REAL_BREAKER_ASSETS = Object.freeze({
    chase: Object.freeze({
        fileName: 'asset_real_breaker_chase.webp',
        cols: 1,
        rows: 1,
        fps: 10
    }),
    glass: Object.freeze({
        fileName: 'asset_real_breaker_glass.webp',
        cols: 1,
        rows: 1,
        fps: 10
    })
});

/**
 * 横ドア粉砕時の飛散破片テーブル（12片・GCゼロの純粋算術放物線用）
 * [spawnU(0..1), spawnV(0..1), vxRatio, vyRatio, sizeW, sizeH, rotSpeed, shadeType(0:暗木/1:金属/2:コンク)]
 */
const DOOR_DEBRIS_SPECS = Object.freeze([
    Object.freeze([0.35, 0.22, 0.24, -0.18, 12, 5,  7.2, 0]),
    Object.freeze([0.52, 0.30, 0.31, -0.11, 15, 6, -6.5, 1]),
    Object.freeze([0.28, 0.42, 0.21, -0.06, 10, 8,  8.4, 2]),
    Object.freeze([0.66, 0.38, 0.36, -0.15, 14, 5, -9.0, 0]),
    Object.freeze([0.44, 0.52, 0.28, -0.04, 11, 7,  6.1, 1]),
    Object.freeze([0.72, 0.48, 0.38, -0.08, 13, 6, -7.8, 0]),
    Object.freeze([0.30, 0.62, 0.18,  0.02,  9, 6,  5.6, 2]),
    Object.freeze([0.58, 0.60, 0.33, -0.02, 16, 5, -8.2, 0]),
    Object.freeze([0.48, 0.72, 0.25,  0.05, 11, 5,  6.9, 1]),
    Object.freeze([0.68, 0.70, 0.29,  0.03, 10, 7, -5.8, 2]),
    Object.freeze([0.40, 0.28, 0.19, -0.22,  8, 5,  9.4, 2]),
    Object.freeze([0.62, 0.45, 0.42, -0.12, 12, 4, -7.1, 1])
]);

/**
 * 上壁・天井ぶち破り時の落下コンクリート片テーブル（12片・GCゼロ用）
 * [offsetXRatio(-0.5..0.5), offsetYRatio(0..1), vxRatio, vyInit, sizeW, sizeH, rotSpeed, shadeType]
 */
const UPPER_DEBRIS_SPECS = Object.freeze([
    Object.freeze([-0.42, 0.35, -0.11,  0.04, 13, 8,  5.8, 2]),
    Object.freeze([-0.28, 0.55, -0.07,  0.10, 15, 9, -6.4, 2]),
    Object.freeze([-0.14, 0.40, -0.04,  0.02, 11, 7,  7.5, 1]),
    Object.freeze([ 0.00, 0.65,  0.01,  0.14, 16, 10, -5.2, 2]),
    Object.freeze([ 0.16, 0.48,  0.05,  0.06, 12, 8,  6.8, 2]),
    Object.freeze([ 0.30, 0.58,  0.09,  0.11, 14, 7, -7.2, 1]),
    Object.freeze([ 0.44, 0.38,  0.12,  0.03, 10, 7,  8.1, 2]),
    Object.freeze([-0.34, 0.72, -0.09,  0.16,  9, 6, -6.9, 0]),
    Object.freeze([-0.08, 0.78, -0.02,  0.18, 12, 6,  5.4, 2]),
    Object.freeze([ 0.12, 0.74,  0.03,  0.15, 11, 7, -8.0, 2]),
    Object.freeze([ 0.26, 0.68,  0.08,  0.12,  9, 5,  7.1, 0]),
    Object.freeze([-0.20, 0.28, -0.05, -0.02, 10, 6, -5.7, 1])
]);

/** ジャンプスケア REAL_WALL_CRUSH の放射状特大ヒビ角度・折れテーブル（12本・GCゼロ） */
const CRUSH_CRACK_RAYS = Object.freeze([
    Object.freeze([0.08,  0.52, 0.11, 0.96]),
    Object.freeze([0.56,  0.46, -0.14, 0.88]),
    Object.freeze([1.08,  0.55, 0.09, 0.94]),
    Object.freeze([1.62,  0.44, -0.12, 0.86]),
    Object.freeze([2.14,  0.50, 0.13, 0.92]),
    Object.freeze([2.68,  0.48, -0.09, 0.90]),
    Object.freeze([3.20,  0.54, 0.12, 0.95]),
    Object.freeze([3.74,  0.45, -0.11, 0.84]),
    Object.freeze([4.26,  0.52, 0.10, 0.91]),
    Object.freeze([4.78,  0.47, -0.13, 0.89]),
    Object.freeze([5.30,  0.53, 0.08, 0.93]),
    Object.freeze([5.82,  0.46, -0.10, 0.87])
]);

/** 外部透過画像のロード状態（'idle' | 'loading' | 'ready' | 'error'） */
const externalSlots = {
    chase: { state: 'idle', img: null },
    glass: { state: 'idle', img: null }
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
        c.width = REAL5_ART_WIDTH;
        c.height = REAL5_ART_HEIGHT;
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
 * 指定スロット（'chase' | 'glass'）の外部透過AI画像をバックグラウンド先読みする
 * @param {'chase'|'glass'} key
 */
function preloadSingleSlot(key) {
    const slot = externalSlots[key];
    const cfg = REAL_BREAKER_ASSETS[key];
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
export function preloadRealBreakerAssets() {
    getRealBreakerArt();
    preloadSingleSlot('chase');
    preloadSingleSlot('glass');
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
        ctx.clearRect(0, 0, REAL5_ART_WIDTH, REAL5_ART_HEIGHT);
        ctx.drawImage(src, sx, sy, sw, sh, 0, 0, REAL5_ART_WIDTH, REAL5_ART_HEIGHT);

        // シルエット内側だけに環境光・距離フォグ・非常灯の赤みを馴染ませる
        ctx.globalCompositeOperation = 'source-atop';

        // 1. 廊下の暗がり減衰（巨体の輪郭と粉塵の立体感が潰れない上限 0.62）
        const darkAlpha = clamp((1 - vis) * 0.74, 0, 0.62);
        if (darkAlpha > 0.02) {
            ctx.fillStyle = `rgba(4, 5, 7, ${darkAlpha})`;
            ctx.fillRect(0, 0, REAL5_ART_WIDTH, REAL5_ART_HEIGHT);
        }

        // 2. 赤色非常灯フロアでは巨体と粉塵へ赤い環境光を乗せる
        if (lightMode === LIGHT_MODE.RED_EMERGENCY) {
            const redAlpha = clamp(0.15 + vis * 0.24, 0.14, 0.38);
            ctx.fillStyle = `rgba(166, 18, 22, ${redAlpha})`;
            ctx.fillRect(0, 0, REAL5_ART_WIDTH, REAL5_ART_HEIGHT);
        } else if (lightMode === LIGHT_MODE.BLACKOUT_FLICKER && vis < 0.45) {
            ctx.fillStyle = 'rgba(12, 20, 24, 0.24)';
            ctx.fillRect(0, 0, REAL5_ART_WIDTH, REAL5_ART_HEIGHT);
        }

        ctx.globalCompositeOperation = 'source-over';
    } finally {
        ctx.restore();
    }

    return canvas;
}

/**
 * 外部画像またはデフォルト焼き込みアートから現在描画すべきソースと切り出し矩形を解決する
 * @param {boolean} isGlassPose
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
function resolveRealBreakerSource(isGlassPose, ent) {
    const key = isGlassPose ? 'glass' : 'chase';
    const slot = externalSlots[key];
    const cfg = REAL_BREAKER_ASSETS[key];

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

    // 2. デフォルト：高精細焼き込み2ポーズ（chase / glass）
    const art = getRealBreakerArt();
    if (!art || !art.ready) {
        return { src: null, sx: 0, sy: 0, sw: 0, sh: 0, isExternal: false };
    }

    return {
        src: isGlassPose ? art.glass : art.chase,
        sx: 0,
        sy: 0,
        sw: art.width,
        sh: art.height,
        isExternal: false
    };
}

/**
 * ============================================================================
 * 1. 透視台形 1px 密着破壊口 ＆ 飛散破片 ＆ 粉塵煙（render_scene.js 無変更・GCゼロ）
 *    ※!ent.hitGlass && ent.breachStarted 限定で呼び出し、激突ジッターによる壁穴震えを完全防止
 * ============================================================================
 */

/**
 * 破片シェード種別と局所明度に応じた色文字列を返す
 * @param {number} shadeType 0: 暗木/ドア枠, 1: 金属/錆鉄, 2: コンクリート塊
 * @param {number} dim 0.2..1.0
 * @param {boolean} isRed
 * @returns {string}
 */
function getDebrisColor(shadeType, dim, isRed) {
    const a = clamp(dim, 0.25, 0.96);
    if (isRed) {
        if (shadeType === 0) return `rgba(62, 22, 22, ${a})`;
        if (shadeType === 1) return `rgba(82, 34, 30, ${a})`;
        return `rgba(98, 46, 44, ${a})`;
    }
    if (shadeType === 0) return `rgba(42, 46, 52, ${a})`;
    if (shadeType === 1) return `rgba(68, 56, 52, ${a})`;
    return `rgba(116, 122, 126, ${a})`;
}

/**
 * 横中ドア（leftMid / rightMid）粉砕時の透視密着破口・裂けたドア枠・飛散破片・粉塵を描画する
 * ※render_scene.js の drawHallway() / drawSideDoor() と完全同一の座標式を使用
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} ent
 * @param {number} w
 * @param {number} h
 */
function drawSideDoorBreachEffect(ctx, ent, w, h) {
    const doorKey = SIDE_DOOR_CONFIG[ent.source] ? ent.source : 'leftMid';
    const cfg = SIDE_DOOR_CONFIG[doorKey];
    if (!cfg) return;

    const vpX = w * 0.5;
    const vpY = h * 0.46;
    const farW = w * 0.15;
    const farH = h * 0.21;
    const farL = vpX - farW * 0.5;
    const farR = vpX + farW * 0.5;
    const farT = vpY - farH * 0.5;
    const farB = vpY + farH * 0.5;

    const isLeft = cfg.side === 'left';
    const dirSign = isLeft ? 1 : -1;
    const edge0 = isLeft ? 0 : w;
    const farEdgeX = isLeft ? farL : farR;
    const inv1 = 1 - cfg.t1;
    const inv2 = 1 - cfg.t2;

    const x1 = lerp(edge0, farEdgeX, inv1);
    const x2 = lerp(edge0, farEdgeX, inv2);
    const wallTop1 = lerp(0, farT, inv1);
    const wallTop2 = lerp(0, farT, inv2);
    const bot1 = lerp(h, farB, inv1);
    const bot2 = lerp(h, farB, inv2);
    const top1 = wallTop1 + (bot1 - wallTop1) * 0.14;
    const top2 = wallTop2 + (bot2 - wallTop2) * 0.14;

    const isRed = (worldState.lightMode === LIGHT_MODE.RED_EMERGENCY);
    const li = sampleLampLightAtDepth(cfg.spawnDepth);
    // 3本消灯後の暗い無人階でも横ドア破口・破片・粉塵が暗潰れしないよう安全下限 0.26 を確保
    const dim = clamp(clamp(cfg.t1 * 1.35, 0.30, 1.0) * li, 0.26, 1.0);
    const elapsed = Number.isFinite(ent.breachElapsed) ? Math.max(0, ent.breachElapsed) : 0;

    // ドア台形上の任意点(u: 0=手前..1=奥, v: 0=上..1=下)を返す純粋補間
    const ptX = (u) => lerp(x1, x2, u);
    const ptY = (u, v) => lerp(lerp(top1, top2, u), lerp(bot1, bot2, u), v);

    ctx.save();
    try {
        // 1. ドア枠＆壁をえぐったギザギザの漆黒破壊口（ドア枠の上から手前側へもわずかに欠け広がる）
        ctx.fillStyle = '#020305';
        ctx.beginPath();
        ctx.moveTo(ptX(-0.08), ptY(-0.04, 0.06));
        ctx.lineTo(ptX(0.32),  ptY(0.32, -0.04));
        ctx.lineTo(ptX(0.86),  ptY(0.86, 0.04));
        ctx.lineTo(ptX(1.04),  ptY(1.00, 0.22));
        ctx.lineTo(ptX(0.96),  ptY(0.96, 0.56));
        ctx.lineTo(ptX(1.06),  ptY(1.00, 0.96));
        ctx.lineTo(ptX(0.55),  ptY(0.55, 1.01));
        ctx.lineTo(ptX(-0.06), ptY(-0.04, 0.98));
        ctx.lineTo(ptX(-0.14), ptY(-0.10, 0.62));
        ctx.lineTo(ptX(-0.04), ptY(-0.02, 0.34));
        ctx.closePath();
        ctx.fill();

        // 2. 破壊口の縁に鋭く突き出た裂けたドア板・木片＆コンクリート断面
        ctx.fillStyle = isRed
            ? `rgba(74, 26, 26, ${0.92 * dim})`
            : `rgba(58, 64, 70, ${0.92 * dim})`;
        ctx.beginPath();
        // 上縁の裂け板
        ctx.moveTo(ptX(-0.08), ptY(-0.04, 0.06));
        ctx.lineTo(ptX(0.28),  ptY(0.28, -0.02));
        ctx.lineTo(ptX(0.42),  ptY(0.42, 0.14));
        ctx.lineTo(ptX(0.16),  ptY(0.16, 0.12));
        ctx.closePath();
        // 手前縦縁のギザギザ破断面
        ctx.moveTo(ptX(-0.08), ptY(-0.04, 0.32));
        ctx.lineTo(ptX(0.14),  ptY(0.14, 0.38));
        ctx.lineTo(ptX(-0.02), ptY(-0.02, 0.48));
        ctx.lineTo(ptX(0.10),  ptY(0.10, 0.62));
        ctx.lineTo(ptX(-0.12), ptY(-0.08, 0.68));
        ctx.closePath();
        ctx.fill();

        // 3. 破壊口の周囲の壁へ走る放射状クラック線（4本）
        ctx.strokeStyle = `rgba(12, 14, 18, ${0.85 * dim})`;
        ctx.lineWidth = Math.max(1.2, 2.0 * cfg.t1);
        ctx.beginPath();
        ctx.moveTo(ptX(-0.06), ptY(-0.04, 0.14));
        ctx.lineTo(ptX(-0.26), ptY(-0.20, 0.04));
        ctx.moveTo(ptX(-0.10), ptY(-0.06, 0.54));
        ctx.lineTo(ptX(-0.32), ptY(-0.24, 0.46));
        ctx.moveTo(ptX(0.44),  ptY(0.44, -0.02));
        ctx.lineTo(ptX(0.54),  ptY(0.54, -0.14));
        ctx.moveTo(ptX(0.96),  ptY(0.96, 0.18));
        ctx.lineTo(ptX(1.22),  ptY(1.16, 0.10));
        ctx.stroke();

        // 4. 破断直後の広がる灰色粉塵煙（0.00s〜1.25s で自然に拡散・消失）
        if (elapsed < 1.25) {
            const dustProg = clamp(elapsed / 1.25, 0, 1);
            const dustAlpha = (1 - dustProg) * (1 - dustProg) * 0.42 * dim;
            if (dustAlpha > 0.01) {
                const dcx = ptX(0.45) + dirSign * (w * 0.03 + dustProg * w * 0.13);
                const dcy = ptY(0.45, 0.46) + dustProg * h * 0.04;
                const dRad = w * (0.08 + dustProg * 0.16);

                const dg = ctx.createRadialGradient(dcx, dcy, dRad * 0.08, dcx, dcy, dRad);
                if (isRed) {
                    dg.addColorStop(0, `rgba(155, 72, 68, ${dustAlpha})`);
                    dg.addColorStop(0.55, `rgba(92, 42, 40, ${dustAlpha * 0.48})`);
                    dg.addColorStop(1, 'rgba(0, 0, 0, 0)');
                } else {
                    dg.addColorStop(0, `rgba(176, 184, 186, ${dustAlpha})`);
                    dg.addColorStop(0.55, `rgba(110, 118, 122, ${dustAlpha * 0.48})`);
                    dg.addColorStop(1, 'rgba(0, 0, 0, 0)');
                }
                ctx.fillStyle = dg;
                ctx.beginPath();
                ctx.arc(dcx, dcy, dRad, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 5. 廊下中央へ吹き飛ぶ12片のドア・壁破片（0.00s〜1.15s・純粋算術放物線・GCゼロ）
        if (elapsed < 1.15) {
            const fade = clamp(1 - (elapsed - 0.72) / 0.43, 0, 1);
            const floorLimitY = lerp(bot1, bot2, 0.45) + h * 0.04;
            const scaleUnit = Math.max(0.5, cfg.t1 * 1.4);

            for (let i = 0; i < DOOR_DEBRIS_SPECS.length; i++) {
                const sp = DOOR_DEBRIS_SPECS[i];
                const sx0 = ptX(sp[0]);
                const sy0 = ptY(sp[0], sp[1]);
                const px = sx0 + dirSign * sp[2] * w * elapsed;
                const rawPy = sy0 + (sp[3] * h * elapsed) + (0.68 * h * elapsed * elapsed);
                const py = Math.min(floorLimitY, rawPy);
                const rw = sp[4] * scaleUnit;
                const rh = sp[5] * scaleUnit;
                const rot = sp[6] * elapsed * (rawPy < floorLimitY ? 1 : 0.25);

                ctx.save();
                try {
                    ctx.translate(px, py);
                    ctx.rotate(rot);
                    ctx.fillStyle = getDebrisColor(sp[7], dim * fade, isRed);
                    ctx.fillRect(-rw * 0.5, -rh * 0.5, rw, rh);
                } finally {
                    ctx.restore();
                }
            }
        }
    } finally {
        ctx.restore();
    }
}

/**
 * 上壁・天井（depth: 0.62）ぶち破り時の透視密着天井大穴・垂れ鉄筋・落下コンクリート片・粉塵を描画する
 * ※render_scene.js の drawHallway() 天井台形 (0,0)-(w,0)-(farR,farT)-(farL,farT) へ 1px 厳密密着
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} ent
 * @param {number} w
 * @param {number} h
 */
function drawUpperWallBreachEffect(ctx, ent, w, h) {
    const vpX = w * 0.5;
    const vpY = h * 0.46;
    const farW = w * 0.15;
    const farH = h * 0.21;
    const farL = vpX - farW * 0.5;
    const farR = vpX + farW * 0.5;
    const farT = vpY - farH * 0.5;

    // 提案書確定座標：y = 0.215h 〜 0.295h の天井台形内へ厳密配置
    const yTop = h * 0.215;
    const yBot = h * 0.295;
    const uTop = clamp(yTop / Math.max(1, farT), 0, 1);
    const uBot = clamp(yBot / Math.max(1, farT), 0, 1);

    const ceilLeftTop = lerp(0, farL, uTop);
    const ceilRightTop = lerp(w, farR, uTop);
    const ceilLeftBot = lerp(0, farL, uBot);
    const ceilRightBot = lerp(w, farR, uBot);

    const ceilWTop = ceilRightTop - ceilLeftTop;
    const ceilWBot = ceilRightBot - ceilLeftBot;
    const laneOffset = clamp(Number.isFinite(ent.breachLane) ? ent.breachLane : 0, -0.25, 0.25);

    const holeCenterTopX = vpX + laneOffset * ceilWTop * 0.45;
    const holeCenterBotX = vpX + laneOffset * ceilWBot * 0.45;
    const halfWTop = ceilWTop * 0.30;
    const halfWBot = ceilWBot * 0.32;

    // 天井台形境界の内側へ厳密クランプ（1px もはみ出さない）
    const hlTop = Math.max(ceilLeftTop + 3, holeCenterTopX - halfWTop);
    const hrTop = Math.min(ceilRightTop - 3, holeCenterTopX + halfWTop);
    const hlBot = Math.max(ceilLeftBot + 3, holeCenterBotX - halfWBot);
    const hrBot = Math.min(ceilRightBot - 3, holeCenterBotX + halfWBot);
    const hcx = (hlTop + hrTop + hlBot + hrBot) * 0.25;
    const hcy = (yTop + yBot) * 0.5;
    const holeW = Math.max(24, (hrBot - hlBot));

    const isRed = (worldState.lightMode === LIGHT_MODE.RED_EMERGENCY);
    const breachDepth = Number.isFinite(ent.breachDepth) ? ent.breachDepth : 0.62;
    const li = sampleLampLightAtDepth(breachDepth);
    const dim = clamp(li * 0.95, 0.28, 1.0);
    const elapsed = Number.isFinite(ent.breachElapsed) ? Math.max(0, ent.breachElapsed) : 0;

    ctx.save();
    try {
        // 1. 天井・上壁を突き破ったギザギザの漆黒大穴（天井台形内密着）
        ctx.fillStyle = '#020204';
        ctx.beginPath();
        ctx.moveTo(hlTop + holeW * 0.08, yTop);
        ctx.lineTo(lerp(hlTop, hrTop, 0.36), yTop - h * 0.012);
        ctx.lineTo(lerp(hlTop, hrTop, 0.68), yTop - h * 0.008);
        ctx.lineTo(hrTop - holeW * 0.06, yTop + h * 0.006);
        ctx.lineTo(hrBot, yBot - h * 0.008);
        ctx.lineTo(lerp(hlBot, hrBot, 0.72), yBot + h * 0.010);
        ctx.lineTo(lerp(hlBot, hrBot, 0.42), yBot + h * 0.004);
        ctx.lineTo(lerp(hlBot, hrBot, 0.18), yBot + h * 0.012);
        ctx.lineTo(hlBot, yBot - h * 0.006);
        ctx.closePath();
        ctx.fill();

        // 2. 砕けたコンクリート断面エッジ（上壁＆天井の厚み）
        ctx.strokeStyle = isRed
            ? `rgba(116, 44, 42, ${0.86 * dim})`
            : `rgba(104, 112, 118, ${0.82 * dim})`;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // 3. 大穴の周囲へ走る天井ヒビ（5本）
        ctx.strokeStyle = `rgba(10, 12, 16, ${0.88 * dim})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(hlTop + holeW * 0.12, yTop + 2);
        ctx.lineTo(Math.max(ceilLeftTop + 2, hlTop - holeW * 0.24), yTop - h * 0.025);
        ctx.moveTo(hrTop - holeW * 0.12, yTop + 4);
        ctx.lineTo(Math.min(ceilRightTop - 2, hrTop + holeW * 0.22), yTop - h * 0.022);
        ctx.moveTo(hlBot + holeW * 0.06, yBot);
        ctx.lineTo(Math.max(ceilLeftBot + 2, hlBot - holeW * 0.18), yBot + h * 0.020);
        ctx.moveTo(hrBot - holeW * 0.06, yBot);
        ctx.lineTo(Math.min(ceilRightBot - 2, hrBot + holeW * 0.18), yBot + h * 0.018);
        ctx.moveTo(hcx, yBot + h * 0.006);
        ctx.lineTo(hcx + holeW * 0.06, yBot + h * 0.032);
        ctx.stroke();

        // 4. 穴の縁から下へ折れ曲がって垂れ下がる錆鉄筋（4本）
        ctx.strokeStyle = isRed
            ? `rgba(92, 34, 28, ${0.92 * dim})`
            : `rgba(82, 54, 44, ${0.92 * dim})`;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(lerp(hlTop, hrTop, 0.24), yTop + 4);
        ctx.lineTo(lerp(hlBot, hrBot, 0.20), yBot + h * 0.030);
        ctx.moveTo(lerp(hlTop, hrTop, 0.48), yTop + 2);
        ctx.lineTo(lerp(hlBot, hrBot, 0.52), yBot + h * 0.022);
        ctx.moveTo(lerp(hlTop, hrTop, 0.76), yTop + 5);
        ctx.lineTo(lerp(hlBot, hrBot, 0.80), yBot + h * 0.034);
        ctx.moveTo(lerp(hlBot, hrBot, 0.36), yBot);
        ctx.lineTo(lerp(hlBot, hrBot, 0.30), yBot + h * 0.026);
        ctx.stroke();

        // 5. 穴から舞い落ちる灰色のコンクリート粉塵煙（0.00s〜1.30s）
        if (elapsed < 1.30) {
            const dustProg = clamp(elapsed / 1.30, 0, 1);
            const dustAlpha = (1 - dustProg) * (1 - dustProg) * 0.44 * dim;
            if (dustAlpha > 0.01) {
                const dcy = hcy + dustProg * h * 0.16;
                const dRad = holeW * (0.68 + dustProg * 0.72);
                const dg = ctx.createRadialGradient(hcx, dcy, dRad * 0.10, hcx, dcy, dRad);
                if (isRed) {
                    dg.addColorStop(0, `rgba(156, 74, 70, ${dustAlpha})`);
                    dg.addColorStop(0.55, `rgba(88, 40, 38, ${dustAlpha * 0.45})`);
                    dg.addColorStop(1, 'rgba(0, 0, 0, 0)');
                } else {
                    dg.addColorStop(0, `rgba(182, 190, 192, ${dustAlpha})`);
                    dg.addColorStop(0.55, `rgba(112, 120, 124, ${dustAlpha * 0.45})`);
                    dg.addColorStop(1, 'rgba(0, 0, 0, 0)');
                }
                ctx.fillStyle = dg;
                ctx.beginPath();
                ctx.arc(hcx, dcy, dRad, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 6. 大穴から床へ降り注ぐ12片のコンクリート塊（0.00s〜1.20s・GCゼロ）
        if (elapsed < 1.20) {
            const fade = clamp(1 - (elapsed - 0.75) / 0.45, 0, 1);
            const floorLimitY = h * 0.69;

            for (let i = 0; i < UPPER_DEBRIS_SPECS.length; i++) {
                const sp = UPPER_DEBRIS_SPECS[i];
                const sx0 = hcx + sp[0] * holeW;
                const sy0 = lerp(yTop, yBot, sp[1]);
                const px = sx0 + sp[2] * w * elapsed;
                const rawPy = sy0 + (sp[3] * h * elapsed) + (0.85 * h * elapsed * elapsed);
                const py = Math.min(floorLimitY, rawPy);
                const rw = sp[4] * 0.72;
                const rh = sp[5] * 0.72;
                const rot = sp[6] * elapsed * (rawPy < floorLimitY ? 1 : 0.2);

                ctx.save();
                try {
                    ctx.translate(px, py);
                    ctx.rotate(rot);
                    ctx.fillStyle = getDebrisColor(sp[7], dim * fade, isRed);
                    ctx.fillRect(-rw * 0.5, -rh * 0.5, rw, rh);
                } finally {
                    ctx.restore();
                }
            }
        }
    } finally {
        ctx.restore();
    }
}

/**
 * ============================================================================
 * 2. 5体目リアル怪物（realBreaker）エンティティ描画本体
 * ============================================================================
 */

/**
 * 壁を破る異質な化け物（realBreaker）を描画する
 * - !ent.hitGlass && ent.breachStarted の場合のみ、固定位置の透視密着破壊口＆破片＆粉塵を背後に描画
 * - 巨体本体は unit = viewHeight * 0.74 * p.scale で描画し、upperWall 落下中は breachYRatio(0→1) へ連動
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, scale:number, floorY:number, ceilY:number}} p
 * @param {object} ent
 * @param {number} vis
 * @param {number} viewHeight
 */
export function drawRealBreaker(ctx, p, ent, vis, viewHeight) {
    const w = worldState.viewWidth;
    const h = viewHeight;

    // 1. 破壊口・飛散破片・粉塵煙（!ent.hitGlass && ent.breachStarted 限定で壁穴震え＆矛盾を 0 件化）
    if (ent && !ent.hitGlass && ent.breachStarted && w > 0 && h > 0) {
        if (ent.breachType === 'upperWall') {
            drawUpperWallBreachEffect(ctx, ent, w, h);
        } else {
            drawSideDoorBreachEffect(ctx, ent, w, h);
        }
    }

    // 2. 巨体本体スケール（2D人間 0.58・リアル男性 0.68 より一回り大きい 0.74）
    const unit = viewHeight * 0.74 * p.scale;
    if (!Number.isFinite(unit) || unit <= 0.5) return;

    const isHitGlass = Boolean(ent && ent.hitGlass);
    const resolved = resolveRealBreakerSource(isHitGlass, ent);
    if (!resolved.src || resolved.sw <= 0 || resolved.sh <= 0) return;

    const x = p.x;
    const floorY = Number.isFinite(p.floorY) ? p.floorY : p.y;
    const ph = Number.isFinite(ent.phase) ? ent.phase : 0;
    const isUpperFalling =
        !isHitGlass &&
        ent.breachType === 'upperWall' &&
        ent.breachPhase === 'breaching';
    const yRatio = isUpperFalling
        ? clamp(Number.isFinite(ent.breachYRatio) ? ent.breachYRatio : 1, 0, 1)
        : 1;

    // 落下中の縦位置：天井大穴(y ≈ 0.29h + 体高の一部)から床(floorY)へ重力落下
    const startFootY = Math.min(floorY, h * 0.295 + unit * 0.58);
    const currentFootY = isUpperFalling ? lerp(startFootY, floorY, yRatio) : floorY;

    // 3. 足元の重い接地影（上壁落下中は床の予測影が徐々に濃く大きくなる）
    const shadowAlpha = (isUpperFalling ? (0.24 + yRatio * 0.44) : 0.68) * vis;
    const shadowRx = unit * (isUpperFalling ? (0.18 + yRatio * 0.12) : 0.30);
    const shadowRy = unit * (isUpperFalling ? (0.032 + yRatio * 0.022) : 0.055);
    ctx.fillStyle = `rgba(0, 0, 0, ${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(x, floorY + unit * 0.014, shadowRx, shadowRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4. 環境光＆非常灯ティントをオフスクリーンバッファでシルエット内側のみ合成
    const tinted = compositeEnvironmentTint(
        resolved.src,
        resolved.sx,
        resolved.sy,
        resolved.sw,
        resolved.sh,
        vis,
        worldState.lightMode
    );

    // 5. 巨体特有の動き（足音位相同期の重量級ダッシュ・突破時の前傾・ガラス激突時の荒々しい叩きつけ揺れ）
    const aspect = resolved.sw / resolved.sh;
    const drawH = isHitGlass ? (unit * 1.03) : (unit * 1.04);
    const drawW = drawH * aspect;

    let swayX = 0;
    let bounceY = 0;
    let tiltRad = 0;
    let scaleY = 1.0;

    if (isHitGlass) {
        // 強化ガラスへ両拳を叩きつけて押し付ける荒々しい震え
        bounceY = Math.abs(Math.sin(ph * 1.5)) * unit * 0.026;
        tiltRad = Math.sin(ph * 1.6) * 0.038;
        scaleY = 1.0 + Math.sin(ph * 1.2) * 0.018;
    } else if (isUpperFalling) {
        // 天井穴から落下中のわずかな縦伸び・揺らぎ
        tiltRad = (1 - yRatio) * 0.08 * ((ent.breachLane || 0) >= 0 ? 1 : -1);
        scaleY = 1.0 + (1 - yRatio) * 0.06;
    } else if (ent.breachPhase === 'breaching') {
        // 横ドアをぶち破って踏み込んだ直後の重い衝撃揺れ
        swayX = Math.sin(ph * 2.4) * unit * 0.028;
        tiltRad = (ent.lane < 0 ? 0.065 : -0.065);
        scaleY = 0.97 + Math.abs(Math.sin(ph * 2.0)) * 0.04;
    } else {
        // 足音(3.68歩/秒・phaseRate 11.6)と100%位相同期する重量級ダッシュ追撃歩調（係数 1.0 統一）
        swayX = Math.sin(ph) * unit * 0.038;
        bounceY = Math.abs(Math.sin(ph)) * unit * 0.042;
        tiltRad = Math.sin(ph) * 0.056;
        scaleY = 1.0 + Math.sin(ph) * 0.018;
    }

    // 遠距離フェード（破壊出現時は即座にくっきり見せる）
    const farFade = (isHitGlass || ent.breachStarted)
        ? 1.0
        : clamp((1.04 - ent.depth) / 0.18, 0.35, 1.0);
    const finalAlpha = isHitGlass ? 0.98 : clamp(farFade * 0.97, 0.34, 0.97);

    // 監視カメラの微細グリッチ（破壊直後・極稀なフレームのみ）
    const glitchSeed = Math.sin((worldState.openElapsed || 0) * 39.7 + ph * 2.1);
    const isGlitchFrame = !isHitGlass && (ent.glitchTimer > 0 || glitchSeed > 0.94);
    const glitchDx = isGlitchFrame
        ? (Math.random() - 0.5) * Math.max(4, drawW * 0.038)
        : 0;

    ctx.save();
    try {
        ctx.globalAlpha = finalAlpha;
        ctx.translate(x + swayX + glitchDx, currentFootY - bounceY);
        ctx.rotate(tiltRad);
        ctx.scale(1, scaleY);

        const drawX = -drawW * 0.5;
        const drawY = -drawH * REAL5_ART_ANCHOR.footYRatio;
        ctx.drawImage(tinted, drawX, drawY, drawW, drawH);

        // 監視カメラ横ズレ走査線スライス（GCゼロ）
        if (isGlitchFrame) {
            const sliceRatio = 0.16 + Math.random() * 0.46;
            const sliceH = Math.max(6, drawH * 0.075);
            const srcY = sliceRatio * REAL5_ART_HEIGHT;
            const srcH = (sliceH / drawH) * REAL5_ART_HEIGHT;
            const shift = (Math.random() > 0.5 ? 1 : -1) * Math.max(5, drawW * 0.055);
            ctx.globalAlpha = finalAlpha * 0.55;
            ctx.drawImage(
                tinted,
                0, srcY, REAL5_ART_WIDTH, srcH,
                drawX + shift, drawY + sliceRatio * drawH, drawW, sliceH
            );
        }
    } finally {
        ctx.restore();
    }
}

/**
 * ============================================================================
 * 3. 専用ジャンプスケア演出：JUMPSCARE_STYLE.REAL_WALL_CRUSH
 *    - 0.00s〜0.80s：巨体の両拳と食いしばり顔がゼロ距離へ叩き込まれ、
 *                    画面全体へ放射状特大ヒビ・飛び散る破片・監視カメラ砂嵐が走る
 *    - 0.80s〜0.95s：一気に漆黒へ呑み込まれる
 *    - 0.95s〜1.30s：audio_extra.js の無音カット(0.95s)と完全同期した漆黒暗転
 * ============================================================================
 */

/**
 * 系統13：リアル壁破り怪物・巨体粉砕ゼロ距離襲撃＆砂嵐暗転型ジャンプスケア描画
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {object} ent
 * @param {number} t 経過秒数
 */
function drawJumpscareRealWallCrush(ctx, w, h, ent, t) {
    const cutSec = 0.95;
    const engulfStartSec = 0.80;

    // 0.95s以降：音声の無音カットと完全同期した漆黒暗転
    if (t >= cutSec) {
        ctx.fillStyle = '#020203';
        ctx.fillRect(0, 0, w, h);
        return;
    }

    // 衝突衝撃の暗赤＆冷灰フラッシュ背景
    const impactFlash = (t >= 0.00 && t <= 0.09) || (t >= 0.28 && t <= 0.34);
    ctx.fillStyle = impactFlash ? '#1e0b0d' : '#050608';
    ctx.fillRect(0, 0, w, h);

    const resolved = resolveRealBreakerSource(true, { hitGlass: true, phase: 0 });
    const progress = clamp(t / 0.46, 0, 1);
    const ease = 1 - Math.pow(1 - progress, 2.8);
    const scaleMult = 1.70 + ease * 1.35;
    const jitterX = (Math.random() - 0.5) * (10 + ease * 20);
    const jitterY = (Math.random() - 0.5) * (8 + ease * 16);

    const cx = w * 0.5 + jitterX;
    const cy = h * 0.48 + jitterY;
    const engulf = clamp((t - engulfStartSec) / (cutSec - engulfStartSec), 0, 1);

    // 1. 巨体 glass ポーズ（顔と巨大な両拳）をゼロ距離へ急ズームイン
    if (resolved.src && resolved.sw > 0 && resolved.sh > 0) {
        const aspect = resolved.sw / resolved.sh;
        const drawH = Math.max(w, h) * scaleMult;
        const drawW = drawH * aspect;

        const headAnchorX = resolved.isExternal ? 0.5 : REAL5_ART_ANCHOR.glassHeadXRatio;
        const headAnchorY = resolved.isExternal ? 0.27 : (REAL5_ART_ANCHOR.glassHeadYRatio + 0.03);

        ctx.save();
        try {
            ctx.translate(cx, cy);
            ctx.rotate((Math.random() - 0.5) * 0.08);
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

    // 2. 顔と拳を照らし出す冷白＆暗赤スポット光
    if (engulf < 0.95) {
        const spotR = Math.min(w, h) * (0.48 + ease * 0.10);
        const spotAlpha = (1 - engulf) * (impactFlash ? 0.36 : 0.24);
        ctx.save();
        try {
            ctx.globalCompositeOperation = 'screen';
            const spot = ctx.createRadialGradient(cx, cy, spotR * 0.06, cx, cy, spotR);
            spot.addColorStop(0, impactFlash
                ? `rgba(222, 186, 182, ${spotAlpha})`
                : `rgba(194, 204, 208, ${spotAlpha})`);
            spot.addColorStop(0.55, `rgba(128, 138, 142, ${spotAlpha * 0.38})`);
            spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = spot;
            ctx.fillRect(0, 0, w, h);
        } finally {
            ctx.restore();
        }
    }

    // 3. 画面全体へ叩き割られる放射状特大ヒビ（両拳でレンズ・ガラスを粉砕する迫力）
    if (engulf < 0.90) {
        const crackAlpha = (1 - engulf) * clamp(t / 0.12, 0.35, 0.82);
        const maxR = Math.hypot(w, h) * 0.56;
        ctx.save();
        try {
            ctx.strokeStyle = `rgba(228, 238, 244, ${crackAlpha})`;
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            for (let i = 0; i < CRUSH_CRACK_RAYS.length; i++) {
                const ray = CRUSH_CRACK_RAYS[i];
                const ang1 = ray[0];
                const midLen = maxR * ray[1];
                const ang2 = ang1 + ray[2];
                const endLen = maxR * ray[3];
                ctx.moveTo(cx, cy);
                ctx.lineTo(cx + Math.cos(ang1) * midLen, cy + Math.sin(ang1) * midLen);
                ctx.lineTo(cx + Math.cos(ang2) * endLen, cy + Math.sin(ang2) * endLen);
            }
            ctx.stroke();

            // 粉砕中心の同心亀裂リング
            ctx.strokeStyle = `rgba(210, 224, 232, ${crackAlpha * 0.65})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(cx, cy, Math.min(w, h) * 0.16, 0, Math.PI * 2);
            ctx.arc(cx, cy, Math.min(w, h) * 0.30, 0, Math.PI * 2);
            ctx.stroke();
        } finally {
            ctx.restore();
        }
    }

    // 4. 監視カメラの激しい横走査線・砂嵐ノイズ
    const noiseIntensity = 0.22 + clamp(t / engulfStartSec, 0, 1) * 0.54;
    const bandCount = 22;
    for (let i = 0; i < bandCount; i++) {
        const by = Math.random() * h;
        const bh = 1.5 + Math.random() * 9.5;
        const alpha = (0.07 + Math.random() * 0.26) * noiseIntensity;
        ctx.fillStyle = (i % 3 === 0)
            ? `rgba(218, 226, 228, ${alpha})`
            : `rgba(82, 74, 76, ${alpha * 0.85})`;
        ctx.fillRect(0, by, w, bh);
    }

    // 5. 四隅ビネット ＆ 0.80s〜0.95s の急激な漆黒呑み込み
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
registerExtraMonsterRenderer(ENTITY_KIND.REAL_BREAKER, drawRealBreaker);
registerExtraJumpscareRenderer(JUMPSCARE_STYLE.REAL_WALL_CRUSH, drawJumpscareRealWallCrush);
preloadRealBreakerAssets();