/**
 * style.js
 * @version v3.0 (Real-Device Polish & Central Cache Buster - Phase 8)
 * @changes
 *   - [v3.0] constants.js の参照を import.meta.url クエリ自動伝播(_Q + Top-Level await import)へ移行し、今後の手動 ?v= 更新を永久に不要化
 *   - [v3.0] style 要素の data-ver 属性を URL クエリ内の v パラメータ優先取得(フォールバック: MODULE_VER)へ改善（CSS本体は無変更）
 *   - [v2.0] (5-Axis Horror Expansion - Phase 9)
 *            - 全モジュール統一キャッシュバスターに伴い constants.js の参照を ?v=2 へ更新（v1.1の開始画面1行レイアウトはそのまま維持）
 *   - [v1.1] (Start Screen Single-Line Layout Optimization - Phase 1)
 *            - 開始画面ルール文を全iPhone機種(SE〜Pro Max)で1行収容できるよう、.elv-overlay 左右余白(14px)・.elv-card 最大幅(344px)＆左右余白(16px)・.elv-rule-list 左右余白(13px)＆フォントサイズ(clamp(12px, 3.4vw, 13px))・.elv-rule-item 縦中央揃え＆間隔(8px)・.elv-rule-dot サイズ(7px)を最適化
 *   - [v1.0] (Initial Modular Architecture - Phase 8)
 *            - GRAVITYマスター設計書(v5.2.0)第7章準拠のTier 4自前CSS注入モジュールを新規作成
 *            - 外部CDN(Tailwind CSS / Google Fonts)を完全廃止し、システムフォント＋完全自前CSSへ移行
 *            - iPhone専用WebKitマスク(user-select/callout/overscroll遮断、input例外＆16pxズーム防止)を実装
 *            - backdrop-filterを完全撤廃し純半透明rgbaのみを使用、HUDヘッダー(z-index:60)常時操作構造を実装
 *            - 金属パネル・7セグ風LED発光・物理「閉」ボタン・音量ボタン初回案内パルス・オプティカル整列を実装
 *
 * 責務：アプリ全体のCSSルールを同期的にDOMへ1回だけ注入する（重複注入防止・外部CDN非依存）
 */

const _url = new URL(import.meta.url);
const _Q = _url.search;
const { MODULE_VER } = await import(`./constants.js${_Q}`);
const STYLE_VER = _url.searchParams.get('v') || MODULE_VER;

const STYLE_ELEMENT_ID = 'elv-master-style';

/**
 * 完全自前CSS定義（外部CDN非依存・backdrop-filter完全不使用）
 */
const MASTER_CSS = `
:root {
    --safe-top: calc(env(safe-area-inset-top, 0px) + 8px);
    --safe-bottom: max(20px, env(safe-area-inset-bottom, 0px));
    --bg-base: #060708;
    --panel-border: rgba(255, 255, 255, 0.09);
    --led-red: #ff3333;
    --led-amber: #ffb833;
    --led-green: #38ef7d;
    --font-sans: -apple-system, BlinkMacSystemFont, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif;
    --font-serif: "Hiragino Mincho ProN", "Yu Mincho", Georgia, serif;
    --font-mono: ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace;
}

/* ============================================================================
 * iPhone専用 WebKit完全マスク（第7章 7.1 準拠）
 * ============================================================================ */
*, *::before, *::after {
    box-sizing: border-box;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
}

/* テキスト入力要素の必須例外（16px未満の自動ズーム防止含む） */
input, textarea {
    user-select: text;
    -webkit-user-select: text;
    touch-action: manipulation;
    font-size: 16px;
}

html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    position: fixed;
    inset: 0;
    overscroll-behavior: none;
    -webkit-overscroll-behavior: none;
    background-color: var(--bg-base);
    color: #e5e7eb;
    font-family: var(--font-sans);
    -webkit-text-size-adjust: 100%;
    touch-action: none;
}

/* ログ一覧のみ縦スクロール許可 */
.allow-scroll {
    touch-action: pan-y;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior: contain;
}

/* ============================================================================
 * ルートコンテナ・シェル構成
 * ============================================================================ */
#elv-root {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background-color: var(--bg-base);
    display: flex;
    justify-content: center;
    align-items: stretch;
}

.elv-shell {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    max-width: 448px;
    height: 100%;
    margin: 0 auto;
    background-color: var(--bg-base);
}

/* エレベーター金属パネルの質感 */
.metal-panel {
    background: linear-gradient(135deg, #272b30 0%, #17191d 45%, #202429 100%);
    box-shadow:
        inset 0 1px 1px rgba(255, 255, 255, 0.12),
        inset 0 -2px 6px rgba(0, 0, 0, 0.72),
        0 8px 22px rgba(0, 0, 0, 0.8);
    border: 1px solid var(--panel-border);
}

/* ============================================================================
 * 上部HUDヘッダー（z-index: 60 でモーダル表示中も音量ボタン操作可能）
 * ============================================================================ */
.elv-header {
    position: relative;
    z-index: 60;
    flex-shrink: 0;
    padding: var(--safe-top) 12px 8px 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    border-left: none;
    border-right: none;
    border-top: none;
}

.elv-led-box {
    background-color: #08090b;
    border: 1px solid rgba(82, 82, 91, 0.82);
    border-radius: 8px;
    padding: 5px 11px;
    display: flex;
    align-items: center;
    gap: 6px;
    box-shadow: inset 0 2px 5px rgba(0, 0, 0, 0.85);
    flex-shrink: 0;
}

.elv-dir-arrow {
    width: 12px;
    height: 12px;
    color: #ef4444;
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0.9;
    flex-shrink: 0;
}

.elv-dir-arrow.is-active {
    animation: elvPulseOpacity 0.9s ease-in-out infinite;
}

.elv-floor-num {
    font-family: var(--font-mono);
    font-size: 23px;
    font-weight: 700;
    letter-spacing: 0.06em;
    line-height: 1;
    color: var(--led-red);
    text-shadow: 0 0 8px rgba(255, 40, 40, 0.8), 0 0 16px rgba(255, 0, 0, 0.4);
    font-variant-numeric: tabular-nums;
    font-feature-settings: "tnum";
}

.elv-human-icon {
    width: 16px;
    height: 16px;
    color: #fbbf24;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.elv-rescued-wrap {
    display: flex;
    align-items: baseline;
    gap: 4px;
}

.elv-rescued-label {
    font-size: 12px;
    color: #a1a1aa;
    font-weight: 600;
}

.elv-rescued-num {
    font-family: var(--font-mono);
    font-size: 20px;
    font-weight: 700;
    line-height: 1;
    color: var(--led-amber);
    text-shadow: 0 0 8px rgba(255, 180, 40, 0.75), 0 0 14px rgba(255, 140, 0, 0.35);
    font-variant-numeric: tabular-nums;
    font-feature-settings: "tnum";
}

.elv-rescued-max {
    font-family: var(--font-mono);
    font-size: 12px;
    color: #71717a;
    font-variant-numeric: tabular-nums;
    font-feature-settings: "tnum";
}

/* 自前SVG音量ボタン（最低44x44pxタップ領域確保） */
.elv-sound-btn {
    width: 44px;
    height: 44px;
    border-radius: 10px;
    background-color: rgba(39, 39, 42, 0.92);
    border: 1px solid #3f3f46;
    color: #f87171;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    cursor: pointer;
    transition: transform 0.08s ease, border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;
}

.elv-sound-btn.is-on {
    color: #e4e4e7;
    border-color: #52525b;
    background-color: rgba(48, 52, 58, 0.94);
}

.elv-sound-btn.is-pressed {
    transform: scale(0.92);
}

/* 初回プレイ開始時の非侵入案内パルス（4秒間・約3回淡く脈動、ON切替で即解除） */
@keyframes elvSoundHintPulse {
    0%, 100% {
        border-color: #3f3f46;
        box-shadow: 0 0 0 0 rgba(251, 191, 36, 0);
    }
    50% {
        border-color: rgba(251, 191, 36, 0.85);
        box-shadow: 0 0 12px 1px rgba(251, 191, 36, 0.35);
    }
}

.elv-sound-btn.sound-hint-pulse {
    animation: elvSoundHintPulse 1.3s ease-in-out 3;
}

/* ============================================================================
 * 中央メインビューポート（Canvas 2D）
 * ============================================================================ */
.elv-viewport {
    position: relative;
    flex: 1 1 auto;
    min-height: 0;
    width: 100%;
    background-color: #000000;
    overflow: hidden;
    border-top: 1px solid #27272a;
    border-bottom: 1px solid #27272a;
}

#game-canvas {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
}

/* 監視カメラ風の微細な走査線 */
.crt-overlay {
    position: absolute;
    inset: 0;
    z-index: 10;
    pointer-events: none;
    background: repeating-linear-gradient(
        0deg,
        rgba(0, 0, 0, 0.14) 0px,
        rgba(0, 0, 0, 0.14) 1px,
        transparent 1px,
        transparent 3px
    );
}

/* ガラス激突時のビューポート揺れ */
@keyframes elvHardShake {
    0%, 100% { transform: translate(0, 0); }
    15% { transform: translate(-8px, 6px); }
    30% { transform: translate(8px, -5px); }
    45% { transform: translate(-6px, -4px); }
    60% { transform: translate(6px, 4px); }
    75% { transform: translate(-3px, 2px); }
}

.elv-viewport.shake-impact {
    animation: elvHardShake 0.35s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
}

/* ============================================================================
 * 救助成功トースト通知（画面上部・pointer-events:none）
 * ============================================================================ */
.elv-toast-layer {
    position: absolute;
    top: 12px;
    left: 0;
    right: 0;
    z-index: 20;
    pointer-events: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 0 16px;
}

@keyframes elvRescuePop {
    0% { opacity: 0; transform: translateY(-6px) scale(0.94); }
    18% { opacity: 1; transform: translateY(0) scale(1.02); }
    82% { opacity: 1; transform: translateY(0) scale(1); }
    100% { opacity: 0; transform: translateY(-8px) scale(0.96); }
}

.elv-toast {
    background-color: rgba(6, 46, 36, 0.92);
    border: 1px solid rgba(52, 211, 153, 0.65);
    color: #d1fae5;
    font-size: 14px;
    font-weight: 700;
    padding: 6px 16px;
    border-radius: 9999px;
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.65);
    display: flex;
    align-items: center;
    gap: 8px;
    animation: elvRescuePop 1.3s ease-out forwards;
}

.elv-toast-accent {
    color: #34d399;
    flex-shrink: 0;
}

.elv-toast-role {
    color: #e4e4e7;
    font-weight: 400;
    font-size: 12px;
}

/* ============================================================================
 * 下部操作盤（iPhone片手操作に最適化）
 * ============================================================================ */
.elv-footer {
    position: relative;
    z-index: 25;
    flex-shrink: 0;
    padding: 12px 16px var(--safe-bottom) 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    border-left: none;
    border-right: none;
    border-bottom: none;
}

.elv-status-wrap {
    display: flex;
    align-items: center;
    gap: 10px;
    flex: 1 1 auto;
    min-width: 0;
    padding-right: 4px;
}

.elv-lamp {
    width: 10px;
    height: 10px;
    border-radius: 9999px;
    background-color: #52525b;
    flex-shrink: 0;
    transition: background-color 0.15s ease, box-shadow 0.15s ease;
}

.elv-lamp.lamp-idle {
    background-color: #52525b;
    box-shadow: none;
}

.elv-lamp.lamp-moving {
    background-color: #f59e0b;
    box-shadow: 0 0 6px rgba(245, 158, 11, 0.65);
    animation: elvPulseOpacity 0.9s ease-in-out infinite;
}

.elv-lamp.lamp-open {
    background-color: #ef4444;
    box-shadow: 0 0 8px #ef4444;
}

.elv-lamp.lamp-clear {
    background-color: #34d399;
    box-shadow: 0 0 8px rgba(52, 211, 153, 0.8);
}

.elv-hint-text {
    font-size: 14px;
    font-weight: 600;
    color: #e4e4e7;
    line-height: 1.35;
    min-width: 0;
    flex: 1 1 auto;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

/* 物理的なエレベーター「閉」ボタン（82x82px 親指即応設計） */
.elv-close-btn {
    position: relative;
    width: 82px;
    height: 82px;
    border-radius: 9999px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    color: #f4f4f5;
    cursor: pointer;
    background: radial-gradient(circle at 35% 30%, #3d424a 0%, #1c1f24 70%, #111316 100%);
    border: 3px solid #4b525c;
    box-shadow:
        0 6px 14px rgba(0, 0, 0, 0.85),
        inset 0 2px 3px rgba(255, 255, 255, 0.25),
        inset 0 -4px 8px rgba(0, 0, 0, 0.8);
    transition: transform 0.08s ease, box-shadow 0.08s ease, border-color 0.15s ease, opacity 0.15s ease;
}

.elv-close-btn::after {
    content: "";
    position: absolute;
    inset: 5px;
    border-radius: 9999px;
    border: 2px solid rgba(255, 80, 60, 0.32);
    pointer-events: none;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.elv-close-btn.active-ready {
    border-color: #ef4444;
    box-shadow:
        0 0 20px rgba(239, 68, 68, 0.35),
        0 6px 14px rgba(0, 0, 0, 0.85),
        inset 0 2px 4px rgba(255, 255, 255, 0.25);
}

.elv-close-btn.active-ready::after {
    border-color: rgba(255, 90, 70, 0.9);
    box-shadow:
        0 0 10px rgba(255, 60, 40, 0.58),
        inset 0 0 8px rgba(255, 60, 40, 0.38);
}

.elv-close-btn.pressed {
    transform: scale(0.92) translateY(2px);
    box-shadow:
        0 0 24px rgba(255, 70, 50, 0.72),
        0 2px 5px rgba(0, 0, 0, 0.9),
        inset 0 4px 10px rgba(0, 0, 0, 0.9);
}

.elv-close-btn.is-disabled {
    opacity: 0.44;
    cursor: default;
}

.elv-close-arrows {
    width: 22px;
    height: 12px;
    color: #a1a1aa;
    display: flex;
    align-items: center;
    justify-content: center;
}

.elv-close-btn.active-ready .elv-close-arrows {
    color: #fca5a5;
}

.elv-close-kanji {
    font-family: var(--font-serif);
    font-size: 30px;
    font-weight: 900;
    line-height: 1;
}

/* ============================================================================
 * オーバーレイ＆モーダル（backdrop-filter完全不使用・純半透明rgbaのみ）
 * ============================================================================ */
.elv-overlay {
    position: absolute;
    inset: 0;
    z-index: 40;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-start;
    padding: 0 14px 20px 14px;
    background-color: rgba(0, 0, 0, 0.78);
    touch-action: none;
    overscroll-behavior: none;
}

.elv-overlay.is-dark {
    background-color: rgba(0, 0, 0, 0.86);
}

.elv-overlay.is-hidden {
    display: none;
}

.elv-card {
    width: 100%;
    max-width: 344px;
    border-radius: 16px;
    padding: 20px 16px;
    text-align: center;
    display: flex;
    flex-direction: column;
    gap: 16px;
}

.elv-card-danger {
    border-color: rgba(127, 29, 29, 0.75);
}

.elv-card-clear {
    max-height: calc(100% - 16px);
    gap: 12px;
}

/* 開始画面のシンプル3行ルール */
.elv-rule-list {
    list-style: none;
    margin: 0;
    padding: 16px 13px;
    background-color: #0d0f12;
    border: 1px solid #27272a;
    border-radius: 12px;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 11px;
    font-size: clamp(12px, 3.4vw, 13px);
    color: #e4e4e7;
    line-height: 1.4;
}

.elv-rule-item {
    display: flex;
    align-items: center;
    gap: 8px;
}

.elv-rule-dot {
    width: 7px;
    height: 7px;
    border-radius: 9999px;
    flex-shrink: 0;
}

.elv-dot-amber { background-color: #fbbf24; }
.elv-dot-red   { background-color: #ef4444; }
.elv-dot-zinc  { background-color: #71717a; }

.elv-em-amber { color: #fcd34d; font-weight: 700; }
.elv-em-red   { color: #f87171; font-weight: 700; }

/* モーダル見出し・本文 */
.elv-modal-title {
    margin: 0;
    font-size: 23px;
    font-weight: 900;
    letter-spacing: 0.04em;
    line-height: 1.25;
}

.elv-title-danger { color: #ef4444; }
.elv-title-clear  { color: #ffffff; margin-bottom: 4px; }

.elv-modal-sub {
    margin: 0;
    font-size: 14px;
    color: #d4d4d8;
    line-height: 1.4;
}

.elv-info-box {
    background-color: #0b0c0e;
    border: 1px solid rgba(127, 29, 29, 0.55);
    border-radius: 12px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.elv-info-floor {
    margin: 0;
    font-size: 16px;
    font-weight: 700;
    color: #f4f4f5;
    font-variant-numeric: tabular-nums;
    font-feature-settings: "tnum";
}

.elv-info-reason {
    margin: 0;
    font-size: 14px;
    color: rgba(254, 202, 202, 0.95);
    line-height: 1.55;
    white-space: pre-line;
}

/* クリア結果スコア枠 */
.elv-score-box {
    background-color: #0a0c0f;
    border: 1px solid rgba(63, 63, 70, 0.85);
    border-radius: 12px;
    padding: 12px 16px;
    display: flex;
    align-items: center;
    justify-content: space-around;
    flex-shrink: 0;
}

.elv-score-col {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
}

.elv-score-label {
    font-size: 12px;
    color: #a1a1aa;
}

.elv-score-val {
    font-family: var(--font-mono);
    font-size: 30px;
    font-weight: 700;
    line-height: 1.1;
    color: var(--led-amber);
    text-shadow: 0 0 8px rgba(255, 180, 40, 0.72);
    font-variant-numeric: tabular-nums;
    font-feature-settings: "tnum";
}

.elv-score-denom {
    font-size: 15px;
    color: #71717a;
    text-shadow: none;
}

.elv-score-sep {
    width: 1px;
    height: 36px;
    background-color: #27272a;
}

.elv-grade {
    font-family: var(--font-mono);
    font-size: 30px;
    font-weight: 700;
    line-height: 1.1;
}

.elv-grade-s { color: #34d399; }
.elv-grade-a { color: #fbbf24; }
.elv-grade-b { color: #38bdf8; }
.elv-grade-c { color: #d4d4d8; }
.elv-grade-q { color: #c084fc; }

/* 残した人間の記録リスト */
.elv-log-box {
    background-color: #0a0c0f;
    border: 1px solid #27272a;
    border-radius: 12px;
    padding: 12px;
    text-align: left;
    flex: 1 1 auto;
    min-height: 48px;
    max-height: 170px;
    overflow-y: auto;
}

.elv-log-box::-webkit-scrollbar {
    width: 4px;
}

.elv-log-box::-webkit-scrollbar-track {
    background: rgba(0, 0, 0, 0.3);
    border-radius: 4px;
}

.elv-log-box::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.22);
    border-radius: 4px;
}

.elv-log-heading {
    font-size: 12px;
    font-weight: 700;
    color: #a1a1aa;
    margin-bottom: 6px;
}

.elv-log-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 12px;
    color: #e4e4e7;
}

.elv-log-item {
    display: flex;
    align-items: baseline;
    gap: 8px;
    padding: 4px 0;
    border-bottom: 1px solid rgba(39, 39, 42, 0.75);
}

.elv-log-item:last-child {
    border-bottom: none;
}

.elv-log-floor {
    font-family: var(--font-mono);
    color: #fbbf24;
    flex-shrink: 0;
    font-variant-numeric: tabular-nums;
    font-feature-settings: "tnum";
}

.elv-log-missed {
    color: #fca5a5;
    font-weight: 600;
    flex-shrink: 0;
}

.elv-log-note {
    color: #a1a1aa;
    min-width: 0;
    flex: 1 1 auto;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.elv-log-perfect {
    color: #34d399;
    font-weight: 700;
    text-align: center;
    padding: 4px 0;
}

/* モーダル内アクションボタン（div[role="button"]統一） */
.elv-action-btn {
    width: 100%;
    min-height: 52px;
    padding: 14px 16px;
    border-radius: 12px;
    color: #ffffff;
    font-size: 17px;
    font-weight: 700;
    letter-spacing: 0.08em;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: transform 0.08s ease, filter 0.12s ease;
}

.elv-action-btn.is-pressed {
    transform: scale(0.97);
    filter: brightness(0.92);
}

.elv-btn-red {
    background: linear-gradient(180deg, #dc2626 0%, #991b1b 100%);
    border: 1px solid rgba(248, 113, 113, 0.45);
    box-shadow: 0 8px 18px rgba(69, 10, 10, 0.72);
}

.elv-btn-amber {
    background: linear-gradient(180deg, #d97706 0%, #92400e 100%);
    border: 1px solid rgba(251, 191, 36, 0.45);
    box-shadow: 0 8px 18px rgba(69, 26, 3, 0.65);
}

/* ============================================================================
 * 共通アニメーション
 * ============================================================================ */
@keyframes elvPulseOpacity {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.35; }
}
`;

/**
 * アプリ全体の自前CSSをDOMの<head>へ同期注入する（冪等・重複注入防止）
 * - main.js冒頭で mountDOM() の直前に必ず呼び出すこと（設計書 第1章 1.4 準拠）
 */
export function injectStyles() {
    if (typeof document === 'undefined') return;
    if (document.getElementById(STYLE_ELEMENT_ID)) return;

    const styleEl = document.createElement('style');
    styleEl.id = STYLE_ELEMENT_ID;
    styleEl.setAttribute('data-ver', STYLE_VER);
    styleEl.textContent = MASTER_CSS;

    const head = document.head || document.getElementsByTagName('head')[0] || document.documentElement;
    head.appendChild(styleEl);
}