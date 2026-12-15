/**
 * world_state.js
 * @version v3.0 (Real-Device Polish & Central Cache Buster - Phase 2)
 * @changes
 *   - [v3.0] constants.js の参照を import.meta.url クエリ自動伝播(_Q + Top-Level await import)へ移行し、今後の手動 ?v= 更新を永久に不要化（ゲーム状態ロジックは無変更）
 *   - [v2.0] (5-Axis Horror Expansion - Phase 2)
 *            - 全モジュール統一キャッシュバスターに伴い constants.js の参照を ?v=2 へ更新
 *            - 4本蛍光灯の個別制御状態(lampPattern / lampStates[4] / lampBurnedOut[4] / lampSeqFiredCount)を worldState へ追加（固定長配列インプレース更新）
 *            - フロア到着・リセット時の4本蛍光灯インプレース初期化関数 resetFloorLamps() および resetWorldState() での一元パージ対応を追加
 *            - 奥行きに応じた局所輝度を算出する sampleLampLightAtDepth(depth) を追加（最低視認下限0.22保証・NaN防護）
 *   - [v1.0] (Initial Modular Architecture - Phase 2)
 *            - GRAVITYマスター設計書(v5.2.0)準拠のTier 1共有状態モジュールを新規作成
 *            - 仮想時計(simTimeMs)・セッション世代管理(sessionId)・開始待機ガード(isWaitingStart)を実装
 *            - 配列インプレース更新原則と事前確保ワークバッファ(GC根絶・強参照解放)を実装
 *            - 単一状態パージ関数(resetWorldState)およびガラス衝撃固定プールを実装
 *
 * 責務：全モジュールが参照する共有ゲーム状態の保持、仮想時計・セッション管理、GCゼロ化バッファ、および一元リセット処理
 */

const _Q = new URL(import.meta.url).search;
const {
    GAME_CONFIG,
    GAME_STATE,
    LAMP_DEPTHS,
    LAMP_PATTERN,
    LIGHT_MODE,
    TIMING,
    clamp,
    lerp
} = await import(`./constants.js${_Q}`);

/** ガラス衝撃エフェクトの事前確保プール上限（1フロア内での最大記録数） */
const MAX_GLASS_IMPACTS = 12;

/**
 * 事前確保済みのガラス衝撃スロット配列を生成する（GCゼロ化）
 * @returns {Array<{active:boolean, side:string, isMonster:boolean, offsetY:number, seed:number}>}
 */
function createGlassImpactPool() {
    const pool = new Array(MAX_GLASS_IMPACTS);
    for (let i = 0; i < MAX_GLASS_IMPACTS; i++) {
        pool[i] = {
            active: false,
            side: 'left',
            isMonster: false,
            offsetY: 0.44,
            seed: 0
        };
    }
    return pool;
}

/**
 * 毎フレームのオブジェクト・配列生成を根絶するための事前確保ワークバッファ
 */
export const workBuffers = {
    /** 描画時Zソート用の再利用配列（描画終了後に強参照を解放） */
    visibleEntities: [],
    /** 透視投影計算の再利用結果オブジェクト */
    proj: {
        x: 0,
        y: 0,
        scale: 1,
        floorY: 0,
        ceilY: 0,
        corridorW: 0
    },
    /** ガラス衝撃エフェクトの固定長プール（全確保配列基準クリア対応） */
    glassImpactPool: createGlassImpactPool(),
    /** 現在アクティブなガラス衝撃件数 */
    glassImpactCount: 0
};

/**
 * 全モジュール共有のゲーム状態（シングルトン参照・配列は再代入せずインプレース更新）
 */
export const worldState = {
    /** セッション世代ID（リトライ・開始のたびにインクリメントし旧非同期処理を無効化） */
    sessionId: 0,

    /** 現在のゲームステート（GAME_STATE） */
    state: GAME_STATE.TITLE,

    /** 開始待機ガード（trueの間は進行・スポーン・勝敗判定を完全停止） */
    isWaitingStart: true,

    /** リザルト・タイトル静止中の省電力スキップ制御 */
    isStaticRest: false,
    needsStaticRedraw: true,

    /** 仮想時計（ms）：固定物理ステップの実進捗分のみ加算（BG復帰の壁時計ズレを遮断） */
    simTimeMs: 0,

    /** LED表示階数・目標階数 */
    currentDisplayFloor: GAME_CONFIG.START_FLOOR,
    targetFloor: GAME_CONFIG.START_FLOOR,

    /** 1ラン分の停車フロアシナリオ配列（インプレース更新厳守） */
    scenarios: [],
    scenarioIdx: -1,
    currentScenario: null,
    /** 降下開始時にガラス窓越しへ上方向スクロールさせる直前フロア参照 */
    prevScenario: null,

    /** 累計救助人数・各階救助ログ（インプレース更新厳守） */
    rescuedTotal: 0,
    floorLogs: [],

    /** 扉開度（0 = 完全閉鎖, 1 = 完全開放） */
    doorOpen: 0,
    stateTimer: 0,
    postCloseDuration: TIMING.POST_CLOSE_DEFAULT_SEC,
    floorMoveAccum: 0,
    openElapsed: 0,

    /** 降下演出（ガラス窓越しシャフトスクロール） */
    movingElapsed: 0,
    shaftScrollY: 0,

    /** 照明・4本蛍光灯個別制御・シェイク・心拍・演出パラメータ */
    lightMode: LIGHT_MODE.NORMAL,
    lightIntensity: 1.0,
    lampPattern: LAMP_PATTERN.ALL_ON,
    /** 4本蛍光灯の個別現在輝度（0:手前 → 3:最奥／インプレース更新厳守） */
    lampStates: [1, 1, 1, 1],
    /** 4本蛍光灯の球切れ済みフラグ（順次消灯・通過消灯の重複発火防止／インプレース更新厳守） */
    lampBurnedOut: [false, false, false, false],
    /** 順次消灯（sequentialOut）の発火済みステップ数 */
    lampSeqFiredCount: 0,
    shakeTime: 0,
    shakeMagnitude: 0,
    heartbeatTimer: 0,

    /** ジャンプスケア・1階脱出演出（メインループdt駆動の余韻制御） */
    jumpscareEntity: null,
    jumpscareTimer: 0,
    arrivalSunlight: 0,
    modalShown: false,

    /** ビューポート論理サイズ・DPR（render_scene / dom_ui 共有） */
    viewWidth: 0,
    viewHeight: 0,
    dpr: 1,

    /** HUD表示ステート（Tier 3が更新し、Tier 4 dom_uiが前回値キャッシュ比較で描画） */
    hud: {
        hintText: '開始を押してください',
        lampMode: 'idle', // 'idle' | 'moving' | 'open' | 'clear'
        closeBtnEnabled: false,
        dirArrowActive: false
    },

    /** 演出トリガー用軽量イベント連携（Tier 3 → Tier 4 の一方通行・GCゼロ） */
    uiTriggers: {
        /** 未処理の救助トースト役職名キュー（インプレース消化） */
        rescueRoleQueue: [],
        /** ガラス激突時のDOM揺れ発火カウンタ */
        viewportShakeSeq: 0,
        /** モーダル表示要求（'' | 'GAMEOVER' | 'CLEAR'） */
        pendingModal: ''
    }
};

/**
 * 4本蛍光灯の個別状態を指定パターンでインプレース初期化する（各階到着時・一元リセット時用）
 * @param {string} [pattern=LAMP_PATTERN.ALL_ON]
 */
export function resetFloorLamps(pattern = LAMP_PATTERN.ALL_ON) {
    const resolved = pattern || LAMP_PATTERN.ALL_ON;
    worldState.lampPattern = resolved;
    worldState.lampSeqFiredCount = 0;

    const states = worldState.lampStates;
    const burned = worldState.lampBurnedOut;

    for (let i = 0; i < 4; i++) {
        states[i] = 1;
        burned[i] = false;
    }

    if (resolved === LAMP_PATTERN.FAR_OUT) {
        // 奥2本（index 2, 3）が最初から消灯
        states[2] = 0;
        states[3] = 0;
        burned[2] = true;
        burned[3] = true;
    } else if (resolved === LAMP_PATTERN.MID_DEAD) {
        // 中手前（index 1）が球切れ
        states[0] = 0.95;
        states[1] = 0.08;
        states[2] = 0.85;
        states[3] = 0.85;
        burned[1] = true;
    } else if (resolved === LAMP_PATTERN.SINGLE_FLICKER) {
        // 3本が薄暗く、1本（index 1）だけ不安定に明滅
        states[0] = 0.42;
        states[1] = 0.9;
        states[2] = 0.35;
        states[3] = 0.25;
    }
}

/**
 * 指定奥行き(depth: 0..1)における4本蛍光灯の局所輝度係数を算出する
 * - 隣接する蛍光灯間を線形補間し、全体照明(lightIntensity)と乗算
 * - 真っ暗で見えない理不尽を防ぐため最低視認下限 0.22 を保証
 * @param {number} depth
 * @returns {number} 0.22 .. 1.0
 */
export function sampleLampLightAtDepth(depth) {
    const states = worldState.lampStates;
    const d = clamp(depth, 0, 1);

    let localLamp = 1.0;
    if (d <= LAMP_DEPTHS[0]) {
        localLamp = states[0];
    } else if (d >= LAMP_DEPTHS[3]) {
        localLamp = states[3];
    } else {
        for (let i = 0; i < 3; i++) {
            const d0 = LAMP_DEPTHS[i];
            const d1 = LAMP_DEPTHS[i + 1];
            if (d >= d0 && d <= d1) {
                const span = d1 - d0;
                const t = span > 0 ? (d - d0) / span : 0;
                localLamp = lerp(states[i], states[i + 1], t);
                break;
            }
        }
    }

    const baseLight = clamp(worldState.lightIntensity, 0.12, 1.0);
    const combined = clamp(localLamp, 0.08, 1.0) * baseLight;
    return clamp(combined, 0.22, 1.0);
}

/**
 * ガラス衝撃プールを全確保配列基準で冪等クリアする（設計書 第5章 5.1 準拠）
 */
export function clearGlassImpacts() {
    const pool = workBuffers.glassImpactPool;
    for (let i = 0; i < pool.length; i++) {
        pool[i].active = false;
        pool[i].side = 'left';
        pool[i].isMonster = false;
        pool[i].offsetY = 0.44;
        pool[i].seed = 0;
    }
    workBuffers.glassImpactCount = 0;
}

/**
 * ガラス衝撃エフェクトを事前確保プールへ追加する（満杯時はリング上書き）
 * @param {'left'|'right'} side
 * @param {boolean} isMonster
 * @param {number} offsetY
 * @param {number} seed
 */
export function addGlassImpact(side, isMonster, offsetY, seed) {
    const pool = workBuffers.glassImpactPool;
    const idx = workBuffers.glassImpactCount < MAX_GLASS_IMPACTS
        ? workBuffers.glassImpactCount++
        : (workBuffers.glassImpactCount % MAX_GLASS_IMPACTS);

    const slot = pool[idx];
    slot.active = true;
    slot.side = side;
    slot.isMonster = Boolean(isMonster);
    slot.offsetY = Number.isFinite(offsetY) ? offsetY : 0.44;
    slot.seed = Number.isFinite(seed) ? seed : 0;
}

/**
 * 描画用Zソートバッファの強参照をすべて解放して空にする（GCリーク防止）
 */
export function clearVisibleEntitiesBuffer() {
    const buf = workBuffers.visibleEntities;
    for (let i = 0; i < buf.length; i++) {
        buf[i] = null;
    }
    buf.length = 0;
}

/**
 * シナリオ配列をメモリ番地維持のままインプレース差し替えする（設計書 第3章 3.2 準拠）
 * @param {Array<object>} nextScenarios
 */
export function setScenariosInPlace(nextScenarios) {
    worldState.scenarios.length = 0;
    if (Array.isArray(nextScenarios)) {
        for (let i = 0; i < nextScenarios.length; i++) {
            worldState.scenarios.push(nextScenarios[i]);
        }
    }
}

/**
 * 救助通知をUIキューへ積む（インプレース）
 * @param {string} roleName
 */
export function enqueueRescueToast(roleName) {
    if (typeof roleName === 'string' && roleName.length > 0) {
        worldState.uiTriggers.rescueRoleQueue.push(roleName);
    }
}

/**
 * ビューポート揺れ演出のシーケンスを進める
 */
export function triggerViewportShake() {
    worldState.uiTriggers.viewportShakeSeq++;
}

/**
 * 静止省電力中でも1フレーム強制再描画させる
 */
export function requestRedraw() {
    worldState.needsStaticRedraw = true;
}

/**
 * ゲーム状態の一元パージ関数（リトライ・開始・初期化を単一関数へ集約）
 * - すべての共有配列は .length = 0 でインプレースクリアし参照乖離を根絶
 * - セッション世代IDを更新して旧セッション由来の処理を完全無効化
 * @param {string} [nextState=GAME_STATE.TITLE]
 */
export function resetWorldState(nextState = GAME_STATE.TITLE) {
    worldState.sessionId++;
    worldState.state = nextState;
    worldState.isWaitingStart = (nextState === GAME_STATE.TITLE);
    worldState.isStaticRest = (nextState === GAME_STATE.TITLE);
    worldState.needsStaticRedraw = true;

    worldState.simTimeMs = 0;
    worldState.currentDisplayFloor = GAME_CONFIG.START_FLOOR;
    worldState.targetFloor = GAME_CONFIG.START_FLOOR;

    // 配列は必ずインプレースで空化（再代入厳禁）
    worldState.scenarios.length = 0;
    worldState.scenarioIdx = -1;
    worldState.currentScenario = null;
    worldState.prevScenario = null;

    worldState.rescuedTotal = 0;
    worldState.floorLogs.length = 0;

    worldState.doorOpen = 0;
    worldState.stateTimer = 0;
    worldState.postCloseDuration = TIMING.POST_CLOSE_DEFAULT_SEC;
    worldState.floorMoveAccum = 0;
    worldState.openElapsed = 0;

    worldState.movingElapsed = 0;
    worldState.shaftScrollY = 0;

    worldState.lightMode = LIGHT_MODE.NORMAL;
    worldState.lightIntensity = 1.0;
    resetFloorLamps(LAMP_PATTERN.ALL_ON);
    worldState.shakeTime = 0;
    worldState.shakeMagnitude = 0;
    worldState.heartbeatTimer = 0;

    worldState.jumpscareEntity = null;
    worldState.jumpscareTimer = 0;
    worldState.arrivalSunlight = 0;
    worldState.modalShown = false;

    worldState.hud.hintText = '開始を押してください';
    worldState.hud.lampMode = 'idle';
    worldState.hud.closeBtnEnabled = false;
    worldState.hud.dirArrowActive = false;

    worldState.uiTriggers.rescueRoleQueue.length = 0;
    worldState.uiTriggers.pendingModal = '';

    clearGlassImpacts();
    clearVisibleEntitiesBuffer();
}