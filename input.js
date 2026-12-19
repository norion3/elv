/**
 * input.js
 * @version v28.0 (Audio Impact Polish & Clear List Scroll Lock - Phase 7)
 * @changes
 *   - [v28.0] クリア後リスト(.allow-scroll)がスクロール不要な件数のときにドラッグすると画面全体が上下する iOS WebView 問題を解消：touchstart(capture)で実際に縦スクロール可能な .allow-scroll 要素(scrollHeight > clientHeight + 1・Retina 端数 ±1px 吸収・Text ノード安全対応)を 1 回だけキャッシュし、touchmove(passive: false)で input/textarea 以外は「2本指以上」「スクロール不能(activeScrollEl === null)」「端＋同方向ドラッグ(上端で下ドラッグ / 下端で上ドラッグ)」時に e.preventDefault() を実行（スクロール可能時の初回微小ブレ |dy| < 0.5 は素通しして縦スクロール誤ロックを防止・touchend/touchcancel および resetInputState() でキャッシュ安全解放／その他のマスク・bindSafeTap・bindInstantCloseButton・音響復帰フックは完全無変更）
 *   - [v3.0] (Real-Device Polish & Central Cache Buster - Phase 10)
 *            - constants.js / world_state.js / audio.js の参照を import.meta.url クエリ自動伝播(_Q + Promise.all)へ移行し、今後の手動 ?v= 更新を永久に不要化（入力・安全タップ・音響復帰ロジックは無変更）
 *   - [v2.0] (5-Axis Horror Expansion - Phase 10)
 *            - 全モジュール統一キャッシュバスターに伴い constants.js / world_state.js / audio.js の参照を ?v=2 へ更新
 *   - [v1.0] (Initial Modular Architecture - Phase 10)
 *            - GRAVITYマスター設計書(v5.2.0)第6章・第7章準拠のTier 4操作工学モジュールを新規作成
 *            - iPhone不要機能マスク(gesture*・contextmenu・selectstart・300msダブルタップ抑止・バウンス抑止)を実装
 *            - UIボタン用の8イベント安全タップバインド規格(bindSafeTap：24px指ズレ許容・350ms二重発火防止・550msゴーストマウス遮断・幽霊タッチ自己修復)を実装
 *            - 親指の接触と同時に反応する「閉」ボタン即応制御と、画面切替→復帰時の2段キャプチャ音響ハード初期化フックを実装
 *            - セッション切替・離脱時に全入力状態とタイマーを初期化する resetInputState() を実装
 *
 * 責務：iPhone WebView向け入力制御・誤操作マスク・安全タップ・音響復帰ジェスチャー捕捉・入力状態リセット
 */

const _Q = new URL(import.meta.url).search;
const [
    { INPUT_CONFIG },
    { worldState },
    { audioEngine }
] = await Promise.all([
    import(`./constants.js${_Q}`),
    import(`./world_state.js${_Q}`),
    import(`./audio.js${_Q}`)
]);

/** グローバルリスナー多重登録防止フラグ */
let isGlobalInputBound = false;

/** 最終タッチ時刻（ms：直後550ms以内のゴーストマウス遮断用） */
let lastTouchWallMs = -10000;

/** 300msダブルタップ拡大抑止用の最終touchend時刻 */
let lastDoubleTapEndMs = 0;

/** スクロール可能(.allow-scroll)タッチ追跡状態（touchstart時に1回だけ解決・touchmoveでの再計算ゼロ） */
let activeScrollEl = null;
let activeScrollTouchId = null;
let lastScrollTouchY = 0;

/** 登録済みボタン群の安全キャンセル関数一覧（resetInputStateで一括リセット） */
const registeredInputResetters = [];

/** 「閉」ボタン押下フィードバック解除タイマーID */
let closeBtnFeedbackTimerId = null;

/** 「閉」ボタン要素参照（resetInputState時のクラス解除用） */
let boundCloseBtnEl = null;

/**
 * TouchList内に指定identifierが存在するかを判定する（幽霊タッチID自己修復用）
 * @param {TouchList|null|undefined} touchList
 * @param {number|null} touchId
 * @returns {boolean}
 */
function hasTouchWithId(touchList, touchId) {
    if (!touchList || touchId === null) return false;
    for (let i = 0; i < touchList.length; i++) {
        if (touchList[i].identifier === touchId) return true;
    }
    return false;
}

/**
 * TouchListから指定identifierのTouchオブジェクトを取得する
 * @param {TouchList|null|undefined} touchList
 * @param {number|null} touchId
 * @returns {Touch|null}
 */
function findTouchById(touchList, touchId) {
    if (!touchList || touchId === null) return null;
    for (let i = 0; i < touchList.length; i++) {
        if (touchList[i].identifier === touchId) return touchList[i];
    }
    return null;
}

/**
 * 直近タッチからの経過時間に基づきゴーストマウスイベントかを判定する（550ms遮断）
 * @returns {boolean}
 */
function isGhostMouseEvent() {
    return (performance.now() - lastTouchWallMs) < INPUT_CONFIG.GHOST_MOUSE_MS;
}

/**
 * イベント発生元が音量ボタン(#btn-sound)内かどうかを判定する
 * @param {Event} e
 * @returns {boolean}
 */
function isEventInsideSoundButton(e) {
    const target = e && e.target;
    if (!target || typeof target.closest !== 'function') return false;
    return Boolean(target.closest('#btn-sound'));
}

/**
 * イベント発生元がテキスト入力要素(input / textarea)かどうかを判定する
 * @param {Event} e
 * @returns {boolean}
 */
function isEventInsideTextInput(e) {
    const target = e && e.target;
    if (!target || typeof target.closest !== 'function') return false;
    return Boolean(target.closest('input, textarea'));
}

/**
 * タッチ開始地点の祖先から実際に縦スクロール可能な .allow-scroll 要素を1回だけ取得する
 * - scrollHeight <= clientHeight + 1（Retina サブピクセル端数吸収）はスクロール不可として除外
 * @param {EventTarget|null} rawTarget
 * @returns {HTMLElement|null}
 */
function findScrollableAllowContainer(rawTarget) {
    const el = (rawTarget && rawTarget.nodeType === 3) ? rawTarget.parentElement : rawTarget;
    if (!el || typeof el.closest !== 'function') return null;
    let cur = el.closest('.allow-scroll');
    while (cur) {
        if (cur.scrollHeight > cur.clientHeight + 1) {
            return cur;
        }
        cur = cur.parentElement ? cur.parentElement.closest('.allow-scroll') : null;
    }
    return null;
}

/**
 * スクロール可能要素のタッチ追跡キャッシュを初期化する
 */
function resetScrollTouchState() {
    activeScrollEl = null;
    activeScrollTouchId = null;
    lastScrollTouchY = 0;
}

/**
 * ============================================================================
 * 1. iPhone不要機能の完全マスク ＆ 画面復帰時2段キャプチャ音響復旧フック
 * ============================================================================
 */
function bindGlobalMasksAndAudioRecovery() {
    if (isGlobalInputBound || typeof document === 'undefined' || typeof window === 'undefined') {
        return;
    }
    isGlobalInputBound = true;

    const preventIfCancelable = (e) => {
        if (e.cancelable) e.preventDefault();
    };

    // ピンチ拡大・ジェスチャー・長押しコンテキストメニュー完全遮断
    document.addEventListener('gesturestart', preventIfCancelable, { passive: false });
    document.addEventListener('gesturechange', preventIfCancelable, { passive: false });
    document.addEventListener('gestureend', preventIfCancelable, { passive: false });
    window.addEventListener('contextmenu', preventIfCancelable, { passive: false });

    // テキスト選択開始を遮断（input / textarea は必須例外として許可）
    document.addEventListener('selectstart', (e) => {
        if (!isEventInsideTextInput(e) && e.cancelable) {
            e.preventDefault();
        }
    });

    // ログ一覧(.allow-scroll)のスクロール可能方向およびテキスト入力欄以外のスワイプ・ラバーバンドバウンス抑止
    document.addEventListener('touchmove', (e) => {
        if (isEventInsideTextInput(e)) return;

        // 2本指以上のピンチやスクロール可能な .allow-scroll 外（少件数リスト含む）は即遮断
        if (!e.touches || e.touches.length !== 1 || !activeScrollEl) {
            if (e.cancelable) e.preventDefault();
            return;
        }

        const touch = findTouchById(e.touches, activeScrollTouchId);
        if (!touch || activeScrollEl.scrollHeight <= activeScrollEl.clientHeight + 1) {
            resetScrollTouchState();
            if (e.cancelable) e.preventDefault();
            return;
        }

        const curY = touch.clientY;
        const dy = curY - lastScrollTouchY;
        // スクロール可能リスト上の初回微小ブレによる縦スクロール誤ロックを防止（累積させて判定）
        if (Math.abs(dy) < 0.5) return;
        lastScrollTouchY = curY;

        const atTop = activeScrollEl.scrollTop <= 0;
        const atBottom = (activeScrollEl.scrollTop + activeScrollEl.clientHeight) >= (activeScrollEl.scrollHeight - 1);
        if ((dy > 0 && atTop) || (dy < 0 && atBottom)) {
            if (e.cancelable) e.preventDefault();
        }
    }, { passive: false });

    // 300msダブルタップ拡大抑止（UIボタン・入力・Canvasを除外して連打競合を防止）
    document.addEventListener('touchend', (e) => {
        const now = performance.now();
        lastTouchWallMs = now;
        const target = e.target;
        const excluded = target && typeof target.closest === 'function' &&
            Boolean(target.closest('button, [role="button"], input, textarea, canvas'));
        if (!excluded && (now - lastDoubleTapEndMs) <= INPUT_CONFIG.DOUBLE_TAP_SUPPRESS_MS) {
            if (e.cancelable) e.preventDefault();
        }
        lastDoubleTapEndMs = now;
    }, { passive: false });

    // ------------------------------------------------------------------------
    // 画面切替→復帰時の2段キャプチャ音響ハード初期化フック（設計書 第6章 6.2）
    //   1段目(touchstart / mousedown capture)：needsAudioRecovery時にハード初期化実行
    //   2段目(touchend / click capture)      ：指離し瞬間でダメ押し無音アンロック
    //   ※音量ボタン自身のタップはボタン側トグルと二重発火しないよう除外
    // ------------------------------------------------------------------------
    document.addEventListener('touchstart', (e) => {
        lastTouchWallMs = performance.now();
        if (e.touches && e.touches.length === 1) {
            const touch = e.touches[0];
            const scrollEl = findScrollableAllowContainer(e.target);
            if (scrollEl) {
                activeScrollEl = scrollEl;
                activeScrollTouchId = touch.identifier;
                lastScrollTouchY = touch.clientY;
            } else {
                resetScrollTouchState();
            }
        } else {
            resetScrollTouchState();
        }
        audioEngine.handleFirstGestureStart(isEventInsideSoundButton(e));
    }, { capture: true, passive: true });

    document.addEventListener('mousedown', (e) => {
        if (isGhostMouseEvent()) return;
        audioEngine.handleFirstGestureStart(isEventInsideSoundButton(e));
    }, { capture: true, passive: true });

    document.addEventListener('touchend', (e) => {
        if (activeScrollTouchId !== null && !hasTouchWithId(e.touches, activeScrollTouchId)) {
            resetScrollTouchState();
        }
        audioEngine.handleFirstGestureEnd(isEventInsideSoundButton(e));
    }, { capture: true, passive: true });

    document.addEventListener('touchcancel', (e) => {
        if (activeScrollTouchId !== null && !hasTouchWithId(e.touches, activeScrollTouchId)) {
            resetScrollTouchState();
        }
    }, { capture: true, passive: true });

    document.addEventListener('click', (e) => {
        if (isGhostMouseEvent()) return;
        audioEngine.handleFirstGestureEnd(isEventInsideSoundButton(e));
    }, { capture: true, passive: true });

    // ウィンドウ非アクティブ・バックグラウンド化で全ボタン押下状態を安全キャンセル
    window.addEventListener('blur', () => {
        resetInputState();
    });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            resetInputState();
        }
    });
}

/**
 * ============================================================================
 * 2. UIボタン用「8イベント安全タップバインド規格」(bindSafeTap)
 *    - マウス系4イベント＋タッチ系4イベント計8イベントすべてに stopPropagation()
 *    - 単一指追跡(activeTouchId)＋幽霊タッチID自己修復
 *    - 24px指ズレ許容・350ms二重発火防止・550msゴーストマウス遮断・touchcancel安全解除
 * ============================================================================
 * @param {HTMLElement|null} el
 * @param {() => void} onTap
 * @param {{ debounceMs?: number, pressedClass?: string }} [options]
 */
export function bindSafeTap(el, onTap, options = {}) {
    if (!el || typeof onTap !== 'function') return;

    const debounceMs = Number.isFinite(options.debounceMs)
        ? options.debounceMs
        : INPUT_CONFIG.SAFE_TAP_DEBOUNCE_MS;
    const pressedClass = options.pressedClass || 'is-pressed';
    const maxMoveSq = INPUT_CONFIG.SAFE_TAP_MOVE_PX * INPUT_CONFIG.SAFE_TAP_MOVE_PX;

    let activeTouchId = null;
    let isMouseDown = false;
    let startX = 0;
    let startY = 0;
    let lastFireMs = -10000;

    const cancelPress = () => {
        activeTouchId = null;
        isMouseDown = false;
        el.classList.remove(pressedClass);
    };

    const fireIfAllowed = () => {
        const now = performance.now();
        if (now - lastFireMs < debounceMs) return;
        lastFireMs = now;
        onTap();
    };

    // --- タッチ系4イベント ---
    el.addEventListener('touchstart', (e) => {
        e.stopPropagation();
        lastTouchWallMs = performance.now();

        // 幽霊タッチID自己修復：前のIDが現行touchesに無ければ即キャンセル解放
        if (activeTouchId !== null && !hasTouchWithId(e.touches, activeTouchId)) {
            cancelPress();
        }
        if (activeTouchId !== null) return;

        const touch = e.changedTouches && e.changedTouches[0];
        if (!touch) return;

        activeTouchId = touch.identifier;
        startX = touch.clientX;
        startY = touch.clientY;
        el.classList.add(pressedClass);
    }, { passive: true });

    el.addEventListener('touchmove', (e) => {
        e.stopPropagation();
        if (activeTouchId === null) return;
        const touch = findTouchById(e.changedTouches, activeTouchId);
        if (!touch) return;

        const dx = touch.clientX - startX;
        const dy = touch.clientY - startY;
        if ((dx * dx + dy * dy) > maxMoveSq) {
            cancelPress();
        }
    }, { passive: true });

    el.addEventListener('touchend', (e) => {
        e.stopPropagation();
        lastTouchWallMs = performance.now();
        if (activeTouchId === null) return;

        const touch = findTouchById(e.changedTouches, activeTouchId);
        if (!touch) return;

        const dx = touch.clientX - startX;
        const dy = touch.clientY - startY;
        cancelPress();

        if ((dx * dx + dy * dy) <= maxMoveSq) {
            if (e.cancelable) e.preventDefault();
            fireIfAllowed();
        }
    }, { passive: false });

    el.addEventListener('touchcancel', (e) => {
        e.stopPropagation();
        cancelPress();
    }, { passive: true });

    // --- マウス系4イベント（550msゴーストマウス完全遮断） ---
    el.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        if (isGhostMouseEvent() || e.button !== 0) return;
        isMouseDown = true;
        startX = e.clientX;
        startY = e.clientY;
        el.classList.add(pressedClass);
    });

    el.addEventListener('mousemove', (e) => {
        e.stopPropagation();
        if (!isMouseDown) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if ((dx * dx + dy * dy) > maxMoveSq) {
            cancelPress();
        }
    });

    el.addEventListener('mouseup', (e) => {
        e.stopPropagation();
        if (isGhostMouseEvent() || !isMouseDown) {
            cancelPress();
            return;
        }
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        cancelPress();
        if ((dx * dx + dy * dy) <= maxMoveSq) {
            fireIfAllowed();
        }
    });

    el.addEventListener('mouseleave', (e) => {
        e.stopPropagation();
        if (isMouseDown) {
            cancelPress();
        }
    });

    // 念のためclickバブリングも遮断
    el.addEventListener('click', (e) => {
        e.stopPropagation();
    });

    registeredInputResetters.push(cancelPress);
}

/**
 * ============================================================================
 * 3. 「閉」ボタン専用・親指接触即応バインド（bindInstantCloseButton）
 *    - 化け物を確実に防ぐため touchstart / mousedown 瞬間に遅延ゼロで扉閉鎖を実行
 *    - 8イベント stopPropagation()・幽霊タッチ自己修復・550msゴーストマウス遮断・安全キャンセル完備
 * ============================================================================
 * @param {HTMLElement|null} el
 * @param {() => boolean} onCloseDoor
 */
function bindInstantCloseButton(el, onCloseDoor) {
    if (!el || typeof onCloseDoor !== 'function') return;

    boundCloseBtnEl = el;
    let activeTouchId = null;
    let isMouseDown = false;
    let lastTriggerMs = -10000;

    const clearFeedbackTimer = () => {
        if (closeBtnFeedbackTimerId !== null) {
            clearTimeout(closeBtnFeedbackTimerId);
            closeBtnFeedbackTimerId = null;
        }
    };

    const cancelCloseTracking = () => {
        activeTouchId = null;
        isMouseDown = false;
        clearFeedbackTimer();
        el.classList.remove('pressed');
    };

    const triggerInstantClose = () => {
        if (!worldState.hud.closeBtnEnabled) return;
        const now = performance.now();
        if (now - lastTriggerMs < 180) return;

        const accepted = onCloseDoor();
        if (accepted) {
            lastTriggerMs = now;
            el.classList.add('pressed');
            clearFeedbackTimer();
            closeBtnFeedbackTimerId = setTimeout(() => {
                closeBtnFeedbackTimerId = null;
                el.classList.remove('pressed');
            }, INPUT_CONFIG.CLOSE_BTN_PRESS_FEEDBACK_MS);
        }
    };

    // --- タッチ系4イベント ---
    el.addEventListener('touchstart', (e) => {
        e.stopPropagation();
        lastTouchWallMs = performance.now();

        // 幽霊タッチID自己修復
        if (activeTouchId !== null && !hasTouchWithId(e.touches, activeTouchId)) {
            activeTouchId = null;
        }
        if (activeTouchId !== null) return;

        const touch = e.changedTouches && e.changedTouches[0];
        if (!touch) return;

        activeTouchId = touch.identifier;
        if (e.cancelable) e.preventDefault();
        triggerInstantClose();
    }, { passive: false });

    el.addEventListener('touchmove', (e) => {
        e.stopPropagation();
    }, { passive: true });

    el.addEventListener('touchend', (e) => {
        e.stopPropagation();
        lastTouchWallMs = performance.now();
        if (activeTouchId !== null && findTouchById(e.changedTouches, activeTouchId)) {
            activeTouchId = null;
        }
    }, { passive: true });

    el.addEventListener('touchcancel', (e) => {
        e.stopPropagation();
        cancelCloseTracking();
    }, { passive: true });

    // --- マウス系4イベント（550msゴーストマウス遮断） ---
    el.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        if (isGhostMouseEvent() || e.button !== 0) return;
        isMouseDown = true;
        triggerInstantClose();
    });

    el.addEventListener('mousemove', (e) => {
        e.stopPropagation();
    });

    el.addEventListener('mouseup', (e) => {
        e.stopPropagation();
        isMouseDown = false;
    });

    el.addEventListener('mouseleave', (e) => {
        e.stopPropagation();
        isMouseDown = false;
    });

    el.addEventListener('click', (e) => {
        e.stopPropagation();
    });

    registeredInputResetters.push(cancelCloseTracking);
}

/**
 * ============================================================================
 * 4. 入力状態の一括初期化（設計書 第7章 7.5：ゲームオーバー・リトライ・離脱時必須）
 * ============================================================================
 */
export function resetInputState() {
    resetScrollTouchState();
    for (let i = 0; i < registeredInputResetters.length; i++) {
        const fn = registeredInputResetters[i];
        if (typeof fn === 'function') {
            fn();
        }
    }
    if (closeBtnFeedbackTimerId !== null) {
        clearTimeout(closeBtnFeedbackTimerId);
        closeBtnFeedbackTimerId = null;
    }
    if (boundCloseBtnEl) {
        boundCloseBtnEl.classList.remove('pressed');
    }
}

/**
 * ============================================================================
 * 5. アプリ全入力の初期化エントリ（main.jsからDOMマウント直後に1回呼び出し）
 * ============================================================================
 * @param {{
 *   refs: {
 *     startBtn: HTMLElement|null,
 *     retryBtn: HTMLElement|null,
 *     playAgainBtn: HTMLElement|null,
 *     closeBtn: HTMLElement|null,
 *     soundBtn: HTMLElement|null
 *   },
 *   onStartGame: () => void,
 *   onCloseDoor: () => boolean,
 *   onToggleSound: () => void
 * }} params
 */
export function initInput({ refs, onStartGame, onCloseDoor, onToggleSound }) {
    bindGlobalMasksAndAudioRecovery();
    if (!refs) return;

    // 開始 / もう一度（リトライ・クリア後再挑戦）
    bindSafeTap(refs.startBtn, onStartGame);
    bindSafeTap(refs.retryBtn, onStartGame);
    bindSafeTap(refs.playAgainBtn, onStartGame);

    // 音量トグルボタン（同期タップ内でaudioEngine.toggleSound()を確実に実行）
    bindSafeTap(refs.soundBtn, onToggleSound, { debounceMs: 220 });

    // 「閉」ボタン（接触即応）
    bindInstantCloseButton(refs.closeBtn, onCloseDoor);
}