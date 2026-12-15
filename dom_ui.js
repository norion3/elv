/**
 * dom_ui.js
 * @version v3.0 (Real-Device Polish & Central Cache Buster - Phase 9)
 * @changes
 *   - [v3.0] constants.js / world_state.js / audio.js の参照を import.meta.url クエリ自動伝播(_Q + Promise.all)へ移行し、今後の手動 ?v= 更新を永久に不要化（UI・DOMロジックは無変更）
 *   - [v2.0] (5-Axis Horror Expansion - Phase 8)
 *            - 全モジュール統一キャッシュバスターに伴い constants.js / world_state.js / audio.js の参照を ?v=2 へ更新し、新化け物3種(hatWoman / spiralMimic / splitShadow)のゲームオーバー名称・固有ヒントを連携反映（開始画面v1.1の案Aはそのまま維持）
 *   - [v1.1] (Start Screen Single-Line Message Update - Phase 2)
 *            - 開始画面(#title-card)の3行ルール文を1行収容＆誤解防止の案Aへ更新（複数体出現・乗せたら終了を明記）
 *   - [v1.0] (Initial Modular Architecture - Phase 9)
 *            - GRAVITYマスター設計書(v5.2.0)第7章準拠のTier 4 DOM構築・UI同期・画面自動調節モジュールを新規作成
 *            - 全UIアイコン(音量ON/OFF・下向き矢印・人物・閉ボタン三角矢印)を絵文字不使用のインラインSVGで自前描画
 *            - 前回値キャッシュ比較による変化フレーム限定HUD更新(syncHUD)とcleanup()確実回収付きトーストを実装
 *            - オプティカルセンター動的カード配置(rAFデバウンス)およびupdateLayout(visualViewport・--safe-top環境分岐・キーボード保護・DPR最大2x)を実装
 *            - 全アクションボタンをdiv[role="button"]で統一、XSS防止(escapeHTML/textContent)および初回音量案内パルスを実装
 *
 * 責務：アプリDOMの自律マウント、HUD・モーダル・トーストの安全な更新制御、およびiPhone画面サイズの自動調節
 */

const _Q = new URL(import.meta.url).search;
const [
    {
        GAME_CONFIG,
        MONSTER_LABELS,
        MONSTER_TIPS,
        PlatformDetector,
        TIMING,
        clamp,
        escapeHTML
    },
    {
        worldState,
        requestRedraw
    },
    { audioEngine }
] = await Promise.all([
    import(`./constants.js${_Q}`),
    import(`./world_state.js${_Q}`),
    import(`./audio.js${_Q}`)
]);

/**
 * ============================================================================
 * 自前インラインSVGテンプレート（設計書 第7章 7.3：絵文字・記号文字の使用全面禁止）
 * ============================================================================
 */
const SVG_ICONS = Object.freeze({
    /** 階数インジケーターの下向き三角 */
    dirDown: `<svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><polygon points="6,10.5 1,2.5 11,2.5"></polygon></svg>`,

    /** 救助人数の人物シルエット */
    human: `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"></path></svg>`,

    /** 音量OFFアイコン（初期表示：スピーカー＋×印） */
    soundOff: `<svg id="icon-sound-off" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="22" y1="9" x2="16" y2="15"></line><line x1="16" y1="9" x2="22" y2="15"></line></svg>`,

    /** 音量ONアイコン（スピーカー＋音波アーク） */
    soundOn: `<svg id="icon-sound-on" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:none;" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`,

    /** 「閉」ボタン上部の向かい合う三角矢印（▶◀記号の完全自前SVG置換） */
    closeArrows: `<svg width="22" height="10" viewBox="0 0 24 10" fill="currentColor" aria-hidden="true"><polygon points="2,1 10,5 2,9"></polygon><polygon points="22,1 14,5 22,9"></polygon></svg>`
});

/** マウント済みDOM要素の共有参照（input.js / main.jsから参照） */
export const uiRefs = {
    root: null,
    shell: null,
    header: null,
    viewport: null,
    canvas: null,
    ctx: null,
    footer: null,

    dirArrow: null,
    floorDisplay: null,
    rescuedCount: null,
    soundBtn: null,
    iconSoundOn: null,
    iconSoundOff: null,

    toastLayer: null,
    doorLamp: null,
    hintText: null,
    closeBtn: null,

    titleOverlay: null,
    titleCard: null,
    startBtn: null,

    gameoverOverlay: null,
    gameoverCard: null,
    gameoverFloorInfo: null,
    gameoverReason: null,
    retryBtn: null,

    clearOverlay: null,
    clearCard: null,
    clearTitle: null,
    clearSubtitle: null,
    clearRescued: null,
    clearGrade: null,
    clearLogHeading: null,
    clearLogList: null,
    playAgainBtn: null
};

/** 前回値キャッシュ（変化フレームのみDOM更新するための比較ストア） */
const hudCache = {
    floor: -1,
    rescued: -1,
    hintText: '',
    lampMode: '',
    closeBtnEnabled: null,
    dirArrowActive: null,
    viewportShakeSeq: 0,
    soundEnabled: null
};

/** アクティブな救助トーストの cleanup 関数一覧（確実回収用） */
const activeToastCleanups = [];

/** オプティカルセンター配置用 rAF デバウンス ID */
let cardCenterRafId = null;

/** 音量ボタン初回案内パルス管理 */
let hasShownSoundHint = false;
let soundHintTimerId = null;

/** ビューポート揺れクラス解除用タイマー ID */
let shakeClassTimerId = null;

/**
 * 初期ローダースピナーが存在する場合に250msでフェードアウト除去する
 */
export function dismissBootSpinner() {
    if (typeof document === 'undefined') return;
    const spinner = document.getElementById('boot-loader');
    if (!spinner) return;
    spinner.style.transition = 'opacity 0.25s ease';
    spinner.style.opacity = '0';
    spinner.style.pointerEvents = 'none';
    setTimeout(() => {
        if (spinner.parentNode) {
            spinner.parentNode.removeChild(spinner);
        }
    }, 260);
}

/**
 * アプリ全体のDOMを自律的にマウントする（冪等・injectStyles()直後に同期実行）
 * @returns {{ canvas: HTMLCanvasElement|null, ctx: CanvasRenderingContext2D|null }}
 */
export function mountDOM() {
    if (typeof document === 'undefined') {
        return { canvas: null, ctx: null };
    }

    let root = document.getElementById('elv-root');
    if (!root) {
        root = document.createElement('div');
        root.id = 'elv-root';
        root.innerHTML = `
            <div class="elv-shell">
                <header id="elv-header" class="elv-header metal-panel">
                    <div class="elv-led-box">
                        <span id="dir-arrow" class="elv-dir-arrow">${SVG_ICONS.dirDown}</span>
                        <span id="floor-display" class="elv-floor-num">50F</span>
                    </div>

                    <div class="elv-led-box">
                        <span class="elv-human-icon">${SVG_ICONS.human}</span>
                        <div class="elv-rescued-wrap">
                            <span class="elv-rescued-label">人間</span>
                            <span id="rescued-count" class="elv-rescued-num">00</span>
                            <span class="elv-rescued-max">/${GAME_CONFIG.TOTAL_HUMANS}</span>
                        </div>
                    </div>

                    <div id="btn-sound" class="elv-sound-btn" role="button" tabindex="0" aria-label="音量切り替え" aria-pressed="false">
                        ${SVG_ICONS.soundOff}
                        ${SVG_ICONS.soundOn}
                    </div>
                </header>

                <main id="viewport-container" class="elv-viewport">
                    <canvas id="game-canvas"></canvas>
                    <div class="crt-overlay" aria-hidden="true"></div>
                    <div id="rescue-toast-container" class="elv-toast-layer" aria-live="polite"></div>

                    <div id="title-overlay" class="elv-overlay">
                        <div id="title-card" class="elv-card metal-panel">
                            <ul class="elv-rule-list">
                                <li class="elv-rule-item">
                                    <span class="elv-rule-dot elv-dot-amber" aria-hidden="true"></span>
                                    <span><strong class="elv-em-amber">人間</strong>だけを乗せて1階へ（全${GAME_CONFIG.TOTAL_HUMANS}人）</span>
                                </li>
                                <li class="elv-rule-item">
                                    <span class="elv-rule-dot elv-dot-red" aria-hidden="true"></span>
                                    <span><strong class="elv-em-red">化け物</strong>は「閉」で防ぐ（乗せたら終了）</span>
                                </li>
                                <li class="elv-rule-item">
                                    <span class="elv-rule-dot elv-dot-zinc" aria-hidden="true"></span>
                                    <span>複数体や奥・天井・左右の扉に注意</span>
                                </li>
                            </ul>
                            <div id="start-btn" class="elv-action-btn elv-btn-red" role="button" tabindex="0">
                                50階から開始
                            </div>
                        </div>
                    </div>

                    <div id="gameover-overlay" class="elv-overlay is-dark is-hidden">
                        <div id="gameover-card" class="elv-card elv-card-danger metal-panel">
                            <h2 class="elv-modal-title elv-title-danger">ゲームオーバー</h2>
                            <div class="elv-info-box">
                                <p id="gameover-floor-info" class="elv-info-floor">50F ／ 救助 0人</p>
                                <p id="gameover-reason" class="elv-info-reason"></p>
                            </div>
                            <div id="retry-btn" class="elv-action-btn elv-btn-red" role="button" tabindex="0">
                                もう一度
                            </div>
                        </div>
                    </div>

                    <div id="clear-overlay" class="elv-overlay is-dark is-hidden">
                        <div id="clear-card" class="elv-card elv-card-clear metal-panel">
                            <div>
                                <h2 id="clear-title" class="elv-modal-title elv-title-clear">全員救助クリア！</h2>
                                <p id="clear-subtitle" class="elv-modal-sub"></p>
                            </div>

                            <div class="elv-score-box">
                                <div class="elv-score-col">
                                    <div class="elv-score-label">救助した人間</div>
                                    <div class="elv-score-val">
                                        <span id="clear-rescued">0</span><span class="elv-score-denom"> / ${GAME_CONFIG.TOTAL_HUMANS}</span>
                                    </div>
                                </div>
                                <div class="elv-score-sep" aria-hidden="true"></div>
                                <div class="elv-score-col">
                                    <div class="elv-score-label">評価</div>
                                    <div id="clear-grade" class="elv-grade elv-grade-s">S+</div>
                                </div>
                            </div>

                            <div class="elv-log-box allow-scroll">
                                <div id="clear-log-heading" class="elv-log-heading">残した人間</div>
                                <ul id="clear-log-list" class="elv-log-list"></ul>
                            </div>

                            <div id="play-again-btn" class="elv-action-btn elv-btn-amber" role="button" tabindex="0">
                                もう一度
                            </div>
                        </div>
                    </div>
                </main>

                <footer id="elv-footer" class="elv-footer metal-panel">
                    <div class="elv-status-wrap">
                        <span id="door-lamp" class="elv-lamp lamp-idle" aria-hidden="true"></span>
                        <span id="hint-text" class="elv-hint-text">開始を押してください</span>
                    </div>

                    <div id="close-btn" class="elv-close-btn is-disabled" role="button" tabindex="0" aria-label="扉を閉める" aria-disabled="true">
                        <span class="elv-close-arrows" aria-hidden="true">${SVG_ICONS.closeArrows}</span>
                        <span class="elv-close-kanji">閉</span>
                    </div>
                </footer>
            </div>
        `;
        document.body.appendChild(root);
    }

    // 要素参照を一括取得してキャッシュ
    uiRefs.root = root;
    uiRefs.shell = root.querySelector('.elv-shell');
    uiRefs.header = document.getElementById('elv-header');
    uiRefs.viewport = document.getElementById('viewport-container');
    uiRefs.canvas = document.getElementById('game-canvas');
    uiRefs.footer = document.getElementById('elv-footer');

    uiRefs.dirArrow = document.getElementById('dir-arrow');
    uiRefs.floorDisplay = document.getElementById('floor-display');
    uiRefs.rescuedCount = document.getElementById('rescued-count');
    uiRefs.soundBtn = document.getElementById('btn-sound');
    uiRefs.iconSoundOn = document.getElementById('icon-sound-on');
    uiRefs.iconSoundOff = document.getElementById('icon-sound-off');

    uiRefs.toastLayer = document.getElementById('rescue-toast-container');
    uiRefs.doorLamp = document.getElementById('door-lamp');
    uiRefs.hintText = document.getElementById('hint-text');
    uiRefs.closeBtn = document.getElementById('close-btn');

    uiRefs.titleOverlay = document.getElementById('title-overlay');
    uiRefs.titleCard = document.getElementById('title-card');
    uiRefs.startBtn = document.getElementById('start-btn');

    uiRefs.gameoverOverlay = document.getElementById('gameover-overlay');
    uiRefs.gameoverCard = document.getElementById('gameover-card');
    uiRefs.gameoverFloorInfo = document.getElementById('gameover-floor-info');
    uiRefs.gameoverReason = document.getElementById('gameover-reason');
    uiRefs.retryBtn = document.getElementById('retry-btn');

    uiRefs.clearOverlay = document.getElementById('clear-overlay');
    uiRefs.clearCard = document.getElementById('clear-card');
    uiRefs.clearTitle = document.getElementById('clear-title');
    uiRefs.clearSubtitle = document.getElementById('clear-subtitle');
    uiRefs.clearRescued = document.getElementById('clear-rescued');
    uiRefs.clearGrade = document.getElementById('clear-grade');
    uiRefs.clearLogHeading = document.getElementById('clear-log-heading');
    uiRefs.clearLogList = document.getElementById('clear-log-list');
    uiRefs.playAgainBtn = document.getElementById('play-again-btn');

    // Canvas 2Dコンテキスト取得（背景不透明最適化＋フォールバック）
    if (uiRefs.canvas && !uiRefs.ctx) {
        try {
            uiRefs.ctx = uiRefs.canvas.getContext('2d', { alpha: false }) || uiRefs.canvas.getContext('2d');
        } catch (_) {
            uiRefs.ctx = uiRefs.canvas.getContext('2d');
        }
    }

    // 初期HUD・音量表示を強制同期
    resetHudCache();
    syncSoundButtonUI();
    syncHUD();

    return {
        canvas: uiRefs.canvas,
        ctx: uiRefs.ctx
    };
}

/**
 * HUD前回値キャッシュを初期化する
 */
function resetHudCache() {
    hudCache.floor = -1;
    hudCache.rescued = -1;
    hudCache.hintText = '';
    hudCache.lampMode = '';
    hudCache.closeBtnEnabled = null;
    hudCache.dirArrowActive = null;
    hudCache.viewportShakeSeq = worldState.uiTriggers.viewportShakeSeq;
    hudCache.soundEnabled = null;
}

/**
 * ============================================================================
 * 音量ボタン表示同期 ＆ 初回プレイ開始時の非侵入案内パルス（第6章 6.1）
 * ============================================================================
 */

/**
 * 音量ボタンのON/OFF表示（自前SVGアイコン切替）を同期する
 */
export function syncSoundButtonUI() {
    if (!uiRefs.soundBtn || !uiRefs.iconSoundOn || !uiRefs.iconSoundOff) return;
    const enabled = audioEngine.isEnabled();
    if (hudCache.soundEnabled === enabled) return;
    hudCache.soundEnabled = enabled;

    uiRefs.soundBtn.classList.toggle('is-on', enabled);
    uiRefs.soundBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    uiRefs.iconSoundOn.style.display = enabled ? 'block' : 'none';
    uiRefs.iconSoundOff.style.display = enabled ? 'none' : 'block';

    if (enabled) {
        stopSoundHintPulse();
    }
}

/**
 * 初回プレイ開始直後の1回限定（約4秒間・3回脈動）で音量ボタンを淡く案内する
 */
export function triggerSoundHintPulseOnce() {
    if (hasShownSoundHint || audioEngine.isEnabled() || !uiRefs.soundBtn) return;
    hasShownSoundHint = true;

    uiRefs.soundBtn.classList.add('sound-hint-pulse');
    if (soundHintTimerId !== null) {
        clearTimeout(soundHintTimerId);
    }
    soundHintTimerId = setTimeout(() => {
        soundHintTimerId = null;
        stopSoundHintPulse();
    }, 4000);
}

/**
 * 音量ボタンの案内パルスを即解除する
 */
export function stopSoundHintPulse() {
    if (soundHintTimerId !== null) {
        clearTimeout(soundHintTimerId);
        soundHintTimerId = null;
    }
    if (uiRefs.soundBtn) {
        uiRefs.soundBtn.classList.remove('sound-hint-pulse');
    }
}

/**
 * ============================================================================
 * 救助トースト通知（cleanup()確実回収・同時上限管理）
 * ============================================================================
 */

/**
 * すべてのアクティブな救助トーストとタイマーを確実に解放する
 */
export function clearAllToasts() {
    while (activeToastCleanups.length > 0) {
        const fn = activeToastCleanups.shift();
        if (typeof fn === 'function') {
            fn();
        }
    }
}

/**
 * 人間救助成功トーストを1件表示する（上限超過時も必ず cleanup() 経由で回収）
 * @param {string} roleName
 */
export function showRescueToast(roleName) {
    if (!uiRefs.toastLayer) return;

    // 同時表示上限超過時は最も古い要素を cleanup() 経由で安全回収（タイマー残留ゼロ）
    while (activeToastCleanups.length >= TIMING.TOAST_MAX_VISIBLE) {
        const oldestCleanup = activeToastCleanups.shift();
        if (typeof oldestCleanup === 'function') {
            oldestCleanup();
        }
    }

    const toast = document.createElement('div');
    toast.className = 'elv-toast';
    toast.innerHTML = `<span class="elv-toast-accent">+1人 救助</span><span class="elv-toast-role">${escapeHTML(roleName)}</span>`;

    let cleaned = false;
    let timerId = null;

    const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        if (timerId !== null) {
            clearTimeout(timerId);
            timerId = null;
        }
        toast.removeEventListener('animationend', cleanup);
        if (toast.parentNode) {
            toast.parentNode.removeChild(toast);
        }
        const idx = activeToastCleanups.indexOf(cleanup);
        if (idx !== -1) {
            activeToastCleanups.splice(idx, 1);
        }
    };

    toast.addEventListener('animationend', cleanup);
    timerId = setTimeout(cleanup, TIMING.TOAST_LIFETIME_MS);
    activeToastCleanups.push(cleanup);

    uiRefs.toastLayer.appendChild(toast);
}

/**
 * ============================================================================
 * モーダル制御 ＆ オプティカルセンター動的カード配置（第7章 7.4）
 * ============================================================================
 */

/**
 * 全モーダルオーバーレイを即座に閉じる（リトライ・状態遷移時の競合防止）
 */
export function hideAllModals() {
    if (uiRefs.titleOverlay) uiRefs.titleOverlay.classList.add('is-hidden');
    if (uiRefs.gameoverOverlay) uiRefs.gameoverOverlay.classList.add('is-hidden');
    if (uiRefs.clearOverlay) uiRefs.clearOverlay.classList.add('is-hidden');
}

/**
 * 開始画面モーダルを表示する
 */
export function showStartModal() {
    hideAllModals();
    if (uiRefs.titleOverlay) {
        uiRefs.titleOverlay.classList.remove('is-hidden');
        scheduleCardCentering();
    }
}

/**
 * ゲームオーバーモーダルを構築して表示する（XSS安全・用語統一）
 * @param {object|null} entity
 */
export function showGameOverModal(entity) {
    hideAllModals();
    if (!uiRefs.gameoverOverlay) return;

    const kind = entity ? entity.kind : '';
    const monsterName = MONSTER_LABELS[kind] || '化け物';
    const tipLine = MONSTER_TIPS[kind] || '見つけたらすぐに「閉」を押しましょう。';

    if (uiRefs.gameoverFloorInfo) {
        uiRefs.gameoverFloorInfo.textContent =
            `${worldState.currentDisplayFloor}F ／ 救助 ${worldState.rescuedTotal}人`;
    }
    if (uiRefs.gameoverReason) {
        uiRefs.gameoverReason.textContent = `${monsterName}を乗せました。\n${tipLine}`;
    }

    uiRefs.gameoverOverlay.classList.remove('is-hidden');
    scheduleCardCentering();
}

/**
 * 1階到着クリアモーダルを構築して表示する（XSS安全・用語統一）
 */
export function showClearModal() {
    hideAllModals();
    if (!uiRefs.clearOverlay) return;

    const r = worldState.rescuedTotal;
    let title = '';
    let subtitle = '';
    let grade = '';
    let gradeClass = 'elv-grade-c';

    if (r === GAME_CONFIG.TOTAL_HUMANS) {
        title = '全員救助クリア！';
        subtitle = `${GAME_CONFIG.TOTAL_HUMANS}人全員を乗せて1階に到着しました。`;
        grade = 'S+';
        gradeClass = 'elv-grade-s';
    } else if (r >= 12) {
        title = '1階へ脱出！';
        subtitle = 'あと少しで全員救助でした。';
        grade = 'A';
        gradeClass = 'elv-grade-a';
    } else if (r >= 6) {
        title = '1階へ脱出';
        subtitle = 'まだ残っている人間がいます。';
        grade = 'B';
        gradeClass = 'elv-grade-b';
    } else if (r >= 1) {
        title = 'なんとか脱出';
        subtitle = '多くの人間を残してしまいました。';
        grade = 'C';
        gradeClass = 'elv-grade-c';
    } else {
        title = '1人で脱出';
        subtitle = '誰も乗せずに1階に到着しました。';
        grade = '？';
        gradeClass = 'elv-grade-q';
    }

    if (uiRefs.clearTitle) uiRefs.clearTitle.textContent = title;
    if (uiRefs.clearSubtitle) uiRefs.clearSubtitle.textContent = subtitle;
    if (uiRefs.clearRescued) uiRefs.clearRescued.textContent = String(r);
    if (uiRefs.clearGrade) {
        uiRefs.clearGrade.textContent = grade;
        uiRefs.clearGrade.className = `elv-grade ${gradeClass}`;
    }

    // 残した人間の記録リストを生成（すべて escapeHTML 適用）
    if (uiRefs.clearLogList && uiRefs.clearLogHeading) {
        const logs = worldState.floorLogs;
        let missedCount = 0;
        let html = '';

        for (let i = 0; i < logs.length; i++) {
            const log = logs[i];
            if (log.missed > 0) {
                missedCount++;
                const fStr = (log.floor < 10 ? '0' : '') + log.floor + 'F';
                html += `<li class="elv-log-item">` +
                    `<span class="elv-log-floor">${escapeHTML(fStr)}</span>` +
                    `<span class="elv-log-missed">残り${escapeHTML(log.missed)}人</span>` +
                    `<span class="elv-log-note">${escapeHTML(log.note)}</span>` +
                    `</li>`;
            }
        }

        if (missedCount === 0) {
            uiRefs.clearLogHeading.textContent = '救助結果';
            uiRefs.clearLogList.innerHTML =
                `<li class="elv-log-perfect">${GAME_CONFIG.TOTAL_HUMANS}人すべての人間を救助しました！</li>`;
        } else {
            uiRefs.clearLogHeading.textContent = '残した人間';
            uiRefs.clearLogList.innerHTML = html;
        }
    }

    uiRefs.clearOverlay.classList.remove('is-hidden');
    scheduleCardCentering();
}

/**
 * 表示中のオーバーレイカードをオプティカルセンターへ動的縦配置する（rAF多重予約デバウンス）
 * - ビューポート実領域中央(75%) ＋ 画面全体中央(25%) を基準に paddingTop をセーフクランプ算出
 */
export function scheduleCardCentering() {
    if (cardCenterRafId !== null) return;
    cardCenterRafId = requestAnimationFrame(() => {
        cardCenterRafId = null;
        applyOpticalCardCentering();
    });
}

/**
 * オプティカルセンター縦配置の計算・適用本体
 */
function applyOpticalCardCentering() {
    if (!uiRefs.viewport || !uiRefs.shell) return;

    let activeOverlay = null;
    let activeCard = null;
    if (uiRefs.titleOverlay && !uiRefs.titleOverlay.classList.contains('is-hidden')) {
        activeOverlay = uiRefs.titleOverlay;
        activeCard = uiRefs.titleCard;
    } else if (uiRefs.gameoverOverlay && !uiRefs.gameoverOverlay.classList.contains('is-hidden')) {
        activeOverlay = uiRefs.gameoverOverlay;
        activeCard = uiRefs.gameoverCard;
    } else if (uiRefs.clearOverlay && !uiRefs.clearOverlay.classList.contains('is-hidden')) {
        activeOverlay = uiRefs.clearOverlay;
        activeCard = uiRefs.clearCard;
    }
    if (!activeOverlay || !activeCard) return;

    const vpRect = uiRefs.viewport.getBoundingClientRect();
    const shellRect = uiRefs.shell.getBoundingClientRect();
    const cardH = activeCard.offsetHeight;
    if (vpRect.height <= 0 || cardH <= 0) return;

    const vpCenterScreenY = vpRect.top + vpRect.height * 0.5;
    const fullCenterScreenY = shellRect.top + shellRect.height * 0.5;
    const opticalCenterScreenY = vpCenterScreenY * 0.75 + fullCenterScreenY * 0.25;
    const opticalCenterLocalY = opticalCenterScreenY - vpRect.top;

    const minPad = 12;
    const maxPad = Math.max(minPad, vpRect.height - cardH - 12);
    const desiredPad = Math.round(opticalCenterLocalY - cardH * 0.5);
    activeOverlay.style.paddingTop = `${clamp(desiredPad, minPad, maxPad)}px`;
}

/**
 * ============================================================================
 * 軽量HUD同期（前回値キャッシュ比較・変化フレームのみDOM更新）
 * ============================================================================
 */

/**
 * worldStateのHUD状態・UIイベントキューをDOMへ反映する
 */
export function syncHUD() {
    // 1. 階数表示
    const floor = worldState.currentDisplayFloor;
    if (hudCache.floor !== floor) {
        hudCache.floor = floor;
        if (uiRefs.floorDisplay) {
            uiRefs.floorDisplay.textContent = (floor < 10 ? '0' : '') + floor + 'F';
        }
    }

    // 2. 救助人数表示
    const rescued = worldState.rescuedTotal;
    if (hudCache.rescued !== rescued) {
        hudCache.rescued = rescued;
        if (uiRefs.rescuedCount) {
            uiRefs.rescuedCount.textContent = (rescued < 10 ? '0' : '') + rescued;
        }
    }

    // 3. 降下方向矢印の点滅状態
    const dirActive = Boolean(worldState.hud.dirArrowActive);
    if (hudCache.dirArrowActive !== dirActive) {
        hudCache.dirArrowActive = dirActive;
        if (uiRefs.dirArrow) {
            uiRefs.dirArrow.classList.toggle('is-active', dirActive);
        }
    }

    // 4. 下部1行メッセージ
    const hint = worldState.hud.hintText;
    if (hudCache.hintText !== hint) {
        hudCache.hintText = hint;
        if (uiRefs.hintText) {
            uiRefs.hintText.textContent = hint;
        }
    }

    // 5. ドア状態ランプ
    const lampMode = worldState.hud.lampMode;
    if (hudCache.lampMode !== lampMode) {
        hudCache.lampMode = lampMode;
        if (uiRefs.doorLamp) {
            uiRefs.doorLamp.className = `elv-lamp lamp-${lampMode}`;
        }
    }

    // 6. 「閉」ボタン有効/無効状態
    const closeEnabled = Boolean(worldState.hud.closeBtnEnabled);
    if (hudCache.closeBtnEnabled !== closeEnabled) {
        hudCache.closeBtnEnabled = closeEnabled;
        if (uiRefs.closeBtn) {
            uiRefs.closeBtn.classList.toggle('active-ready', closeEnabled);
            uiRefs.closeBtn.classList.toggle('is-disabled', !closeEnabled);
            uiRefs.closeBtn.setAttribute('aria-disabled', closeEnabled ? 'false' : 'true');
        }
    }

    // 7. ガラス激突時のビューポート揺れ演出
    const shakeSeq = worldState.uiTriggers.viewportShakeSeq;
    if (hudCache.viewportShakeSeq !== shakeSeq) {
        hudCache.viewportShakeSeq = shakeSeq;
        triggerViewportShakeAnimation();
    }

    // 8. 救助トーストキューの消化（インプレース）
    const toastQueue = worldState.uiTriggers.rescueRoleQueue;
    while (toastQueue.length > 0) {
        const roleName = toastQueue.shift();
        showRescueToast(roleName);
    }

    // 9. モーダル表示要求の消化（メインループdt駆動の余韻終了時）
    const pendingModal = worldState.uiTriggers.pendingModal;
    if (pendingModal) {
        worldState.uiTriggers.pendingModal = '';
        if (pendingModal === 'GAMEOVER') {
            showGameOverModal(worldState.jumpscareEntity);
        } else if (pendingModal === 'CLEAR') {
            showClearModal();
        }
    }
}

/**
 * ビューポートへ衝撃シェイクアニメーションを適用する（既存タイマー管理付き）
 */
function triggerViewportShakeAnimation() {
    if (!uiRefs.viewport) return;
    uiRefs.viewport.classList.remove('shake-impact');
    // リフロー1回でCSSアニメーションを再始動
    void uiRefs.viewport.offsetWidth;
    uiRefs.viewport.classList.add('shake-impact');

    if (shakeClassTimerId !== null) {
        clearTimeout(shakeClassTimerId);
    }
    shakeClassTimerId = setTimeout(() => {
        shakeClassTimerId = null;
        if (uiRefs.viewport) {
            uiRefs.viewport.classList.remove('shake-impact');
        }
    }, 380);
}

/**
 * ============================================================================
 * 画面サイズ自動取得・自動調節（設計書 第7章 7.2 準拠）
 * ============================================================================
 */

/**
 * iPhone実機（SE〜Pro Max）・GRAVITY WebView・通常ブラウザに応じてレイアウトとCanvas解像度を自動調節する
 * - キーボード展開中（input/textareaフォーカス中）はCanvas潰れ防止のため即スキップ
 * - --safe-top は PlatformDetector.isInAppWebView で 52px / 8px を正確分岐
 * - DPRは最大2x(TIMING.MAX_DPR)へクランプして発熱・電池消耗を防止
 */
export function updateLayout() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    // テキスト入力中（キーボード展開中）はCanvasを潰さない
    const activeTag = document.activeElement ? document.activeElement.tagName : '';
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

    const vv = window.visualViewport;
    const vw = Math.max(1, Math.floor(vv ? vv.width : window.innerWidth));
    const vh = Math.max(1, Math.floor(vv ? vv.height : window.innerHeight));
    const offsetTop = Math.round(vv ? vv.offsetTop : 0);
    const offsetLeft = Math.round(vv ? vv.offsetLeft : 0);
    const dpr = Math.min(window.devicePixelRatio || 1, TIMING.MAX_DPR);

    // ルートコンテナを visualViewport へ厳密同期
    if (uiRefs.root) {
        uiRefs.root.style.width = `${vw}px`;
        uiRefs.root.style.height = `${vh}px`;
        uiRefs.root.style.top = `${offsetTop}px`;
        uiRefs.root.style.left = `${offsetLeft}px`;
    }

    // --safe-top の環境分岐（GRAVITY WebView: +52px / 通常ブラウザ: +8px）＆ --safe-bottom
    const docRoot = document.documentElement;
    const topAddPx = PlatformDetector.isInAppWebView ? 52 : 8;
    const safeBottomPx = vh >= 812 ? 28 : 20;
    docRoot.style.setProperty('--safe-top', `calc(env(safe-area-inset-top, 0px) + ${topAddPx}px)`);
    docRoot.style.setProperty('--safe-bottom', `max(${safeBottomPx}px, env(safe-area-inset-bottom, 0px))`);

    // ビューポート実領域を計測してCanvas解像度を同期
    if (uiRefs.viewport && uiRefs.canvas) {
        const rect = uiRefs.viewport.getBoundingClientRect();
        const cw = Math.max(1, Math.floor(rect.width));
        const ch = Math.max(1, Math.floor(rect.height));

        worldState.viewWidth = cw;
        worldState.viewHeight = ch;
        worldState.dpr = dpr;

        const pixelW = Math.floor(cw * dpr);
        const pixelH = Math.floor(ch * dpr);
        if (uiRefs.canvas.width !== pixelW || uiRefs.canvas.height !== pixelH) {
            uiRefs.canvas.width = pixelW;
            uiRefs.canvas.height = pixelH;
        }
        if (uiRefs.ctx) {
            uiRefs.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
    }

    // 静止省電力中でもリサイズ直後に1回確実に再描画
    requestRedraw();
    scheduleCardCentering();
}

/**
 * UI側の未完了タイマー・トーストを一括クリアする（リトライ／セッション終了時）
 */
export function resetUISession() {
    clearAllToasts();
    if (shakeClassTimerId !== null) {
        clearTimeout(shakeClassTimerId);
        shakeClassTimerId = null;
    }
    if (uiRefs.viewport) {
        uiRefs.viewport.classList.remove('shake-impact');
    }
}