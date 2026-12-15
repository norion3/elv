/**
 * world_state.js
 * @version v1.0 (Initial Modular Architecture - Phase 2)
 * @changes
 *   - GRAVITYマスター設計書(v5.2.0)準拠のTier 1共有状態モジュールを新規作成
 *   - 仮想時計(simTimeMs)・セッション世代管理(sessionId)・開始待機ガード(isWaitingStart)を実装
 *   - 配列インプレース更新原則と事前確保ワークバッファ(GC根絶・強参照解放)を実装
 *   - 単一状態パージ関数(resetWorldState)およびガラス衝撃固定プールを実装
 *
 * 責務：全モジュールが参照する共有ゲーム状態の保持、仮想時計・セッション管理、GCゼロ化バッファ、および一元リセット処理
 */

import {
    GAME_CONFIG,
    GAME_STATE,
    LIGHT_MODE,
    TIMING
} from './constants.js?v=1';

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

    /** 照明・シェイク・心拍・演出パラメータ */
    lightMode: LIGHT_MODE.NORMAL,
    lightIntensity: 1.0,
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