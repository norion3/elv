/**
 * main.js
 * @version v28.0 (Audio Impact Polish & Clear List Scroll Lock - Phase 8)
 * @changes
 *   - [v28.0] キャッシュバスター統一バージョン APP_VER を '28' へ更新し、全28モジュールへ自動伝播（起動シーケンス・並列ロード・メインループ本体は無変更）
 *   - [v27.0] (Lower Floor Polish, RealBreaker Speed & Mimic Timing - Phase 4)
 *            - キャッシュバスター統一バージョン APP_VER を '27' へ更新し、全28モジュールへ自動伝播（起動シーケンス・並列ロード・メインループ本体は無変更）
 *   - [v26.0] (Overtake Monsters, Women Duo & Pacing Optimization - Phase 3)
 *            - キャッシュバスター統一バージョン APP_VER を '26' へ更新し、全28モジュールへ自動伝播（起動シーケンス・並列ロード・メインループ本体は無変更）
 *   - [v25.0] (Dual Blackout Floors, Real Duo & Deep Floor Polish - Phase 4)
 *            - キャッシュバスター統一バージョン APP_VER を '25' へ更新し、全28モジュールへ自動伝播（起動シーケンス・並列ロード・メインループ本体は無変更）
 *   - [v24.0] (RealBreaker Rush Speed & Phase-Synced Motion - Phase 5)
 *            - キャッシュバスター統一バージョン APP_VER を '24' へ更新し、全28モジュールへ自動伝播（起動シーケンス・並列ロード・メインループ本体は無変更）
 *   - [v23.0] (Empty Floor Random Breaker & RealBreaker Horror Face - Phase 5)
 *            - キャッシュバスター統一バージョン APP_VER を '23' へ更新し、全28モジュールへ自動伝播（起動シーケンス・並列ロード・メインループ本体は無変更）
 *   - [v22.0] (Wall-Breaker Monster, Unbiased Random & Audio Polish - Phase 9)
 *            - キャッシュバスター統一バージョン APP_VER を '22' へ更新し、新規2モジュール含む全28モジュールへ自動伝播
 *            - Promise.all 並列ロードへ5体目のリアル壁破り怪物モジュール(./monster_real5.js)を追加し、bootApp() 実行前の自己登録・高精細アート生成・先読み開始を保証（起動シーケンス・メインループ本体は無変更）
 *   - [v21.0] (Full-Screen Ambush Blackout & Reveal Flash - Phase 4)
 *            - キャッシュバスター統一バージョン APP_VER を '21' へ更新し、全26モジュールへ自動伝播（起動シーケンス・並列ロード・メインループ本体は無変更）
 *   - [v20.0] (Ambush Audio, Shoulder Chase Visibility & Blackout Silence Polish - Phase 6)
 *            - キャッシュバスター統一バージョン APP_VER を '20' へ更新し、全26モジュールへ自動伝播（起動シーケンス・並列ロード・メインループ本体は無変更）
 *   - [v19.0] (Left-Behind Ambush Pacing & Per-Monster Reveal SFX - Phase 4)
 *            - キャッシュバスター統一バージョン APP_VER を '19' へ更新し、新規モジュール含む全26モジュールへ自動伝播
 *            - Promise.all 並列ロードへ新規乗り遅れ暗転＆全14種怪物別点灯効果音モジュール(./audio_ambush.js)を追加し、bootApp() 実行前の並列読み込み完了を保証（起動シーケンス・メインループ本体は無変更）
 *   - [v18.0] (Horror Pacing, Foley Audio & Left-Behind Ambush - Phase 6)
 *            - キャッシュバスター統一バージョン APP_VER を '18' へ更新し、新規2モジュール含む全25モジュールへ自動伝播
 *            - Promise.all 並列ロードへ新規リアルフォーリー音響モジュール(./audio_foley.js)を追加し、bootApp() 実行前の audioEngine への自己登録完了を保証（起動シーケンス・メインループ本体は無変更）
 *   - [v17.0] (Left-Behind Fate, Deep Floor Atmosphere & Chase Variations - Phase 6)
 *            - キャッシュバスター統一バージョン APP_VER を '17' へ更新し、全23モジュールへ自動伝播（起動シーケンス・並列ロード・メインループ本体は無変更）
 *   - [v16.0] (Real Trio Rush & 6-Mode Formation - Phase 3)
 *            - キャッシュバスター統一バージョン APP_VER を '16' へ更新し、全23モジュールへ自動伝播（起動シーケンス・並列ロード・メインループ本体は無変更）
 *   - [v15.0] (RealHood Third Eye & Identification Polish - Phase 3)
 *            - キャッシュバスター統一バージョン APP_VER を '15' へ更新し、全23モジュールへ自動伝播（起動シーケンス・並列ロード・メインループ本体は無変更）
 *   - [v14.0] (Realistic Elevator Door Audio - Phase 4)
 *            - キャッシュバスター統一バージョン APP_VER を '14' へ更新し、全23モジュールへ自動伝播（起動シーケンス・並列ロード・メインループ本体は無変更）
 *   - [v13.0] (Mimic Reveal Timing & Tension Rebalance - Phase 4)
 *            - キャッシュバスター統一バージョン APP_VER を '13' へ更新し、全23モジュールへ自動伝播（起動シーケンス・並列ロード・メインループ本体は無変更）
 *   - [v12.0] (Unified Randomization, Sprinter Face & Female Hair/Coat Separation - Phase 6)
 *            - キャッシュバスター統一バージョン APP_VER を '12' へ更新し、全23モジュールへ自動伝播（起動シーケンス・並列ロード・メインループ本体は無変更）
 *   - [v11.0] (Plan B: Dynamic Randomization & Visual Polish - Phase 5)
 *            - キャッシュバスター統一バージョン APP_VER を '11' へ更新し、全23モジュールへ自動伝播（起動シーケンス・並列ロード・メインループ本体は無変更）
 *   - [v10.0] (Real Woman & Real Woman Mimic Pair - Phase 7)
 *            - キャッシュバスター統一バージョン APP_VER を '10' へ更新し、全モジュールへ自動伝播
 *            - Promise.all 並列ロードへ4体目のリアル女性擬態＆本物のリアル女性モジュール(./monster_real4.js)を追加し、bootApp() 実行前の自己登録・高精細アート生成・先読み開始を保証（起動シーケンス・メインループ本体は無変更）
 *   - [v9.0] (Plan 1: Horror Audio & Balance Polish - Phase 6)
 *            - キャッシュバスター統一バージョン APP_VER を '9' へ更新し、全モジュールへ自動伝播（起動シーケンス・並列ロード・メインループ本体は無変更）
 *   - [v8.0] (Horror Spot SFX audio_horror.js & Mid #12 Separation - Phase 5)
 *            - キャッシュバスター統一バージョン APP_VER を '8' へ更新し、全モジュールへ自動伝播
 *            - Promise.all 並列ロードへ新規要所ホラー効果音モジュール(./audio_horror.js)を追加し、bootApp() 実行前の並列読み込み完了を保証（起動シーケンス・メインループ本体は無変更）
 *   - [v7.0] (Plan A: Real Mimic & Real Human + realHood Polish - Phase 9)
 *            - キャッシュバスター統一バージョン APP_VER を '7' へ更新し、全モジュールへ自動伝播
 *            - Promise.all 並列ロードへ3体目のリアル擬態＆本物リアル人間モジュール(./monster_real3.js)を追加し、bootApp() 実行前の自己登録・高精細アート生成・先読み開始を保証（起動シーケンス・メインループ本体は無変更）
 *   - [v6.0] (Candidate A: Second Real Monster realHood & v5.0 Polish - Phase 8)
 *            - キャッシュバスター統一バージョン APP_VER を '6' へ更新し、全モジュールへ自動伝播
 *            - Promise.all 並列ロードへ2体目のリアル怪物モジュール(./monster_real2.js)を追加し、bootApp() 実行前の自己登録・高精細アート生成・先読み開始を保証（起動シーケンス・メインループ本体は無変更）
 *   - [v5.0] (Plan A: Real Icon Monster - Phase 7)
 *            - キャッシュバスター統一バージョン APP_VER を '5' へ更新し、全モジュールへ自動伝播
 *            - Promise.all 並列ロードへ新規リアル怪物モジュール(./monster_real.js)を追加し、bootApp() 実行前の自己登録・高精細アート生成・先読み開始を保証（起動シーケンス・メインループ本体は無変更）
 *   - [v4.0] (New Monsters: Drop Lurker & Sprinter - Phase 8)
 *            - キャッシュバスター統一バージョン APP_VER を '4' へ更新し、全モジュールへ自動伝播
 *            - Promise.all 並列ロードへ新規拡張モジュール(./audio_extra.js / ./monsters_extra.js)を追加し、bootApp() 実行前の自己登録完了を保証（起動シーケンス・メインループ本体は無変更）
 *   - [v3.0] (Real-Device Polish & Central Cache Buster - Phase 11)
 *            - キャッシュバスター1箇所一元管理司令塔(APP_VER = '3')を導入し、全子モジュールへのクエリ自動伝播(_Q)および Promise.all 並列ロードを実装（次回 v4.0 以降は APP_VER の1行変更のみで全モジュールのキャッシュ統一が完了）
 *            - gravity_loader.html / index.html の再読み込みボタン経由で付与されるタイムスタンプ(t= または 12桁以上の v=)を自動検知し、全子モジュールへ引き継ぐ安全キャッシュ回避ロジックを実装（ゲームループ・起動シーケンス本体は無変更）
 *   - [v2.0] (5-Axis Horror Expansion - Phase 11)
 *            - 全モジュール統一キャッシュバスターに伴い constants.js / world_state.js / audio.js / simulation.js / render_scene.js / style.js / dom_ui.js / input.js の参照を ?v=2 へ統一更新
 *   - [v1.0] (Initial Modular Architecture - Phase 11)
 *            - GRAVITYマスター設計書(v5.2.0)準拠のTier 4統合エントリーポイントを新規作成
 *            - 同期DOMマウント順序(injectStyles → mountDOM → updateLayout → initInput → dismissBootSpinner)およびreadyState即時起動を実装
 *            - rAF単一保証のもとで60Hz基準固定タイムステップ(stepSimulation)＋120Hz端末向け60fps描画上限アキュムレータ(12.0ms閾値・renderScene)を実装
 *            - ゾンビAudioContext監視(checkAudioHealth)および画面離脱・復帰ライフサイクル(visibilitychange/pagehide/pageshow/blur/focus)を統合
 *            - visualViewport/resize/orientationchange追従、次フレームレイアウト再確定、および状態遷移時の入力安全リセットを実装
 *
 * 責務：アプリ全体の起動制御、キャッシュバスター一元配布、メインゲームループ、ライフサイクル・レイアウト監視、および各モジュール間の結合
 */

/** 全モジュール統一キャッシュバージョン（次回以降の更新時はここ1箇所だけ変更すれば全モジュールへ自動伝播） */
export const APP_VER = '28';

const _inParams = new URL(import.meta.url).searchParams;
const _inV = _inParams.get('v') || '';
const _inT = _inParams.get('t') || (/^\d{12,}$/.test(_inV) ? _inV : '');
const _Q = _inT ? `?v=${APP_VER}&t=${encodeURIComponent(_inT)}` : `?v=${APP_VER}`;

const [
    {
        GAME_STATE,
        TIMING
    },
    {
        worldState,
        resetWorldState,
        requestRedraw
    },
    { audioEngine },
    {
        startNewRun,
        requestCloseDoor,
        stepSimulation
    },
    { renderScene },
    { injectStyles },
    {
        uiRefs,
        mountDOM,
        dismissBootSpinner,
        hideAllModals,
        showStartModal,
        syncHUD,
        syncSoundButtonUI,
        triggerSoundHintPulseOnce,
        updateLayout,
        resetUISession
    },
    {
        initInput,
        resetInputState
    }
] = await Promise.all([
    import(`./constants.js${_Q}`),
    import(`./world_state.js${_Q}`),
    import(`./audio.js${_Q}`),
    import(`./simulation.js${_Q}`),
    import(`./render_scene.js${_Q}`),
    import(`./style.js${_Q}`),
    import(`./dom_ui.js${_Q}`),
    import(`./input.js${_Q}`),
    import(`./audio_extra.js${_Q}`),
    import(`./audio_horror.js${_Q}`),
    import(`./audio_foley.js${_Q}`),
    import(`./audio_ambush.js${_Q}`),
    import(`./monsters_extra.js${_Q}`),
    import(`./monster_real.js${_Q}`),
    import(`./monster_real2.js${_Q}`),
    import(`./monster_real3.js${_Q}`),
    import(`./monster_real4.js${_Q}`),
    import(`./monster_real5.js${_Q}`)
]);

/** 二重起動防止フラグ */
let isBooted = false;

/** 単一 requestAnimationFrame ID（二重ループ防止） */
let animFrameId = null;

/** メインループ時間管理（固定物理アキュムレータ＆120Hz描画上限アキュムレータ） */
let lastFrameTimeMs = 0;
let simAccumMs = 0;
let renderAccumMs = 0;

/** 状態遷移検知用（GAMEOVER / CLEAR 移行時の入力安全リセット用） */
let lastObservedState = GAME_STATE.TITLE;

/** レイアウト更新のrAFデバウンス・画面回転遅延タイマー管理 */
let layoutRafId = null;
let orientationTimerId = null;

/**
 * ============================================================================
 * 1. ユーザーアクション統合ハンドラ
 * ============================================================================
 */

/**
 * 開始 / もう一度 ボタン押下時のラン開始処理
 */
function handleStartGame() {
    resetInputState();
    resetUISession();
    hideAllModals();

    // 音がONのときのみスイッチ音を鳴らす（OFF時はAudioContext未生成を維持）
    audioEngine.playButtonClick(0);

    // 新規ランを開始（内部で resetWorldState → シナリオ生成 → 移動開始を実行）
    startNewRun();

    // ループアキュムレータをクリーンに初期化
    simAccumMs = 0;
    renderAccumMs = TIMING.RENDER_INTERVAL_MS;

    // 初回プレイ開始時の1回限定で音量ボタンを非侵入案内パルス
    triggerSoundHintPulseOnce();

    syncHUD();
    requestRedraw();
}

/**
 * 「閉」ボタン押下時の扉閉鎖ハンドラ
 * @returns {boolean}
 */
function handleCloseDoor() {
    const accepted = requestCloseDoor();
    if (accepted) {
        syncHUD();
    }
    return accepted;
}

/**
 * 音量ボタン押下時のON/OFF切替ハンドラ（同期イベント内でハード初期化を実行）
 */
function handleToggleSound() {
    audioEngine.toggleSound();
    syncSoundButtonUI();
}

/**
 * ============================================================================
 * 2. レイアウト追従 ＆ iOS 離脱／復帰ライフサイクル管理
 * ============================================================================
 */

/**
 * updateLayout() を次フレームへ集約実行する（多重リサイズ発火の負荷抑制）
 */
function scheduleLayoutRefresh() {
    if (layoutRafId !== null) return;
    layoutRafId = requestAnimationFrame(() => {
        layoutRafId = null;
        updateLayout();
        // 静止状態でもリサイズ直後の画面を即座に最新化
        if (uiRefs.ctx) {
            renderScene(uiRefs.ctx);
        }
    });
}

/**
 * バックグラウンド・他画面離脱時の安全中断処理
 */
function handleLifecycleHidden() {
    audioEngine.handleAppHidden();
    resetInputState();
    // 復帰直後の大dtスパイク防止のため基準時刻とアキュムレータをリセット
    lastFrameTimeMs = 0;
    simAccumMs = 0;
}

/**
 * 画面復帰時の補助復旧・再描画処理
 */
function handleLifecycleVisible() {
    audioEngine.handleAppVisible();
    lastFrameTimeMs = 0;
    simAccumMs = 0;
    requestRedraw();
    scheduleLayoutRefresh();
}

/**
 * 画面サイズ変更・回転・iOSライフサイクルイベントを一括登録する
 */
function bindLifecycleAndLayoutEvents() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    // 画面リサイズ・向き変更・visualViewport追従
    window.addEventListener('resize', scheduleLayoutRefresh, { passive: true });
    window.addEventListener('orientationchange', () => {
        if (orientationTimerId !== null) {
            clearTimeout(orientationTimerId);
        }
        orientationTimerId = setTimeout(() => {
            orientationTimerId = null;
            scheduleLayoutRefresh();
        }, 120);
    }, { passive: true });

    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', scheduleLayoutRefresh, { passive: true });
        window.visualViewport.addEventListener('scroll', scheduleLayoutRefresh, { passive: true });
    }

    // テキスト入力欄からフォーカスが外れた際のスクロールズレ復帰保護（第7章 7.2）
    document.addEventListener('focusout', (e) => {
        const tag = e.target && e.target.tagName ? e.target.tagName : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA') {
            window.scrollTo(0, 0);
            scheduleLayoutRefresh();
        }
    }, { passive: true });

    // 離脱・復帰5経路（visibilitychange / pagehide / pageshow / blur / focus）
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            handleLifecycleHidden();
        } else {
            handleLifecycleVisible();
        }
    });
    window.addEventListener('pagehide', handleLifecycleHidden);
    window.addEventListener('blur', handleLifecycleHidden);
    window.addEventListener('pageshow', handleLifecycleVisible);
    window.addEventListener('focus', handleLifecycleVisible);
}

/**
 * ============================================================================
 * 3. 単一 rAF メインループ（60Hz 固定ステップ ＋ 120Hz 向け 60fps 描画上限）
 * ============================================================================
 */

/**
 * メインアニメーションフレーム処理
 * - 物理・進行：60Hz基準固定タイムステップ（16.667ms刻み・上限33.333msクランプ・最大2ステップ）
 * - 描画更新  ：12.0msアキュムレータで30Hz=30fps / 60Hz=60fps / 120Hz=60fpsを厳密制御
 * @param {number} nowMs
 */
function mainLoop(nowMs) {
    animFrameId = requestAnimationFrame(mainLoop);

    try {
        // 初回フレームまたはBG復帰直後の基準時刻同期
        if (lastFrameTimeMs <= 0) {
            lastFrameTimeMs = nowMs;
            renderAccumMs = TIMING.RENDER_INTERVAL_MS;
        }

        const rawDeltaMs = nowMs - lastFrameTimeMs;
        lastFrameTimeMs = nowMs;

        // 異常値・復帰大dtクランプ（0 .. 33.333ms）
        const clampedDeltaMs = Math.max(
            0,
            Math.min(
                Number.isFinite(rawDeltaMs) ? rawDeltaMs : TIMING.FIXED_FRAME_MS,
                TIMING.MAX_FRAME_DELTA_MS
            )
        );

        // 1. 60Hz基準 固定タイムステップ駆動
        simAccumMs = Math.min(simAccumMs + clampedDeltaMs, TIMING.MAX_FRAME_DELTA_MS);
        let executedSteps = 0;
        const maxStepsPerFrame = 2;

        while (executedSteps < maxStepsPerFrame && simAccumMs >= TIMING.FIXED_FRAME_MS) {
            stepSimulation(TIMING.FIXED_DT_SEC);
            simAccumMs -= TIMING.FIXED_FRAME_MS;
            executedSteps++;
        }

        // 2. ステート遷移検知（終了系へ移行した瞬間に入力状態を安全初期化）
        if (worldState.state !== lastObservedState) {
            lastObservedState = worldState.state;
            if (
                lastObservedState === GAME_STATE.JUMPSCARE ||
                lastObservedState === GAME_STATE.GAMEOVER ||
                lastObservedState === GAME_STATE.CLEAR
            ) {
                resetInputState();
            }
        }

        // 3. HUD前回値キャッシュ同期（変化があった項目のみDOM更新）
        syncHUD();

        // 4. 経路5：Web Audio ゾンビ currentTime 監視
        audioEngine.checkAudioHealth(nowMs);

        // 5. 120Hz ProMotion 端末向け 60fps 描画上限アキュムレータ（12.0ms閾値）
        renderAccumMs += clampedDeltaMs;
        if (renderAccumMs >= TIMING.RENDER_INTERVAL_MS || worldState.needsStaticRedraw) {
            renderAccumMs = 0;
            if (uiRefs.ctx) {
                renderScene(uiRefs.ctx);
            }
        }
    } catch (err) {
        console.error('[MainLoop] Unexpected runtime error:', err);
    }
}

/**
 * rAFループを単一保証のもとで開始する（二重起動による倍速暴走を根絶）
 */
function startMainLoop() {
    if (animFrameId !== null) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
    }
    lastFrameTimeMs = 0;
    simAccumMs = 0;
    renderAccumMs = TIMING.RENDER_INTERVAL_MS;
    animFrameId = requestAnimationFrame(mainLoop);
}

/**
 * ============================================================================
 * 4. アプリ起動シーケンス（自律DOMマウント順序厳守・即時起動対応）
 * ============================================================================
 */

/**
 * アプリ全体を初期化して起動する
 */
export function bootApp() {
    if (isBooted) return;
    isBooted = true;

    try {
        // 1. スタイル注入 → 自律DOMマウント（設計書 第1章 1.4 の必須順序）
        injectStyles();
        mountDOM();

        // 2. 共有状態の初期パージ（タイトル待機状態・進行完全停止）
        resetWorldState(GAME_STATE.TITLE);
        lastObservedState = GAME_STATE.TITLE;

        // 3. 画面サイズ自動調節＆Canvas解像度同期
        updateLayout();

        // 4. iPhone操作工学・安全タップ・音響復帰フック初期化
        initInput({
            refs: {
                startBtn: uiRefs.startBtn,
                retryBtn: uiRefs.retryBtn,
                playAgainBtn: uiRefs.playAgainBtn,
                closeBtn: uiRefs.closeBtn,
                soundBtn: uiRefs.soundBtn
            },
            onStartGame: handleStartGame,
            onCloseDoor: handleCloseDoor,
            onToggleSound: handleToggleSound
        });

        // 5. リサイズ＆離脱・復帰ライフサイクル登録
        bindLifecycleAndLayoutEvents();

        // 6. 初期画面・HUD・音量表示を同期して初回フレーム描画
        showStartModal();
        syncSoundButtonUI();
        syncHUD();
        if (uiRefs.ctx) {
            renderScene(uiRefs.ctx);
        }

        // 7. ローダーの初期スピナーをフェードアウト除去
        dismissBootSpinner();

        // 8. WebView起動直後のレイアウト確定ズレ対策（次フレームで1回再計測）
        requestAnimationFrame(() => {
            updateLayout();
            if (uiRefs.ctx) {
                renderScene(uiRefs.ctx);
            }
        });

        // 9. 単一rAFメインループ始動
        startMainLoop();
    } catch (err) {
        isBooted = false;
        console.error('[Boot] Failed to initialize application:', err);
    }
}

// 動的 import() 経由では DOMContentLoaded 発火済みの場合があるため readyState で即起動
if (typeof document !== 'undefined') {
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        bootApp();
    } else {
        document.addEventListener('DOMContentLoaded', bootApp, { once: true });
    }
}