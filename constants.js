/**
 * constants.js
 * @version v28.0 (Audio Impact Polish & Clear List Scroll Lock - Phase 1)
 * @changes
 *   - [v28.0] キャッシュバージョン MODULE_VER を '28' へ更新
 *   - [v27.0] (Lower Floor Polish, RealBreaker Speed & Mimic Timing - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '27' へ更新
 *   - [v26.0] (Overtake Monsters, Women Duo & Pacing Optimization - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '26' へ更新
 *   - [v25.0] (Dual Blackout Floors, Real Duo & Deep Floor Polish - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '25' へ更新
 *            - 既存14種＋#21を削らず消灯階2パターン（何も起きない階／上壁・脇ドア飛び出し階）を両方必須収録するため、GAME_CONFIG.FLOOR_NUMBERS を全22停車階 → 全23停車階(48F〜2F・途中階すべて2〜3階差・1階差ゼロ)へ拡張（案B採用により LAMP_PATTERN は現行 SEQUENTIAL_OUT を維持・無変更）
 *   - [v24.0] (RealBreaker Rush Speed & Phase-Synced Motion - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '24' へ更新
 *   - [v23.0] (Empty Floor Random Breaker & RealBreaker Horror Face - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '23' へ更新
 *   - [v22.0] (Wall-Breaker Monster, Unbiased Random & Audio Polish - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '22' へ更新
 *            - 既存14種の化け物を1体も削らず新規22階枠(50%で新怪物／50%で安全人間階)を追加するため、GAME_CONFIG.FLOOR_NUMBERS を全21停車階 → 全22停車階(48F〜2F・ケーブル軋み節目 idx 5/9/14/18 はすべて3階差維持)へ拡張
 *            - 5体目のリアル怪物(ENTITY_KIND.REAL_BREAKER: 壁を破る異質な化け物)を追加し、MONSTER_GLASS_BEHAVIOR(BANG)・JUMPSCARE_STYLE.REAL_WALL_CRUSH・MONSTER_JUMPSCARE_STYLE・MONSTER_LABELS・MONSTER_TIPS を追加
 *   - [v21.0] (Full-Screen Ambush Blackout & Reveal Flash - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '21' へ更新
 *   - [v20.0] (Ambush Audio, Shoulder Chase Visibility & Blackout Silence Polish - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '20' へ更新
 *   - [v19.0] (Left-Behind Ambush Pacing & Per-Monster Reveal SFX - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '19' へ更新
 *   - [v18.0] (Horror Pacing, Foley Audio & Left-Behind Ambush - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '18' へ更新
 *            - ホラーの「間」立て直しのため TIMING.FLOOR_STEP_SEC(0.25 → 0.28)・TIMING.POST_CLOSE_AFTER_HIT_SEC(0.70 → 0.92)・TIMING.POST_CLOSE_HARD_MAX_SEC(2.20 → 2.65) を更新
 *   - [v17.0] (Left-Behind Fate, Deep Floor Atmosphere & Chase Variations - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '17' へ更新
 *   - [v16.0] (Real Trio Rush & 6-Mode Formation - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '16' へ更新
 *   - [v15.0] (RealHood Third Eye & Identification Polish - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '15' へ更新
 *            - 布を被った化け物(ENTITY_KIND.REAL_HOOD)の額の第三の目追加に伴い、MONSTER_TIPS[ENTITY_KIND.REAL_HOOD] を「ボロ布と額の第三の目を見たらすぐ「閉」を押しましょう。」へ更新
 *   - [v14.0] (Realistic Elevator Door Audio - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '14' へ更新
 *   - [v13.0] (Mimic Reveal Timing & Tension Rebalance - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '13' へ更新
 *   - [v12.0] (Unified Randomization, Sprinter Face & Female Hair/Coat Separation - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '12' へ更新
 *   - [v11.0] (Plan B: Dynamic Randomization & Visual Polish - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '11' へ更新
 *            - 実機動画フィードバック対応として TIMING.POST_CLOSE_APPROACH_DEPTH を 0.62 → 0.66 へ微調整し、背の高い化け物(tall)等の早閉め時における素通り感を解消
 *   - [v10.0] (Real Woman & Real Woman Mimic Pair - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '10' へ更新
 *            - 既存の全13種化け物を1体も削らず残したままリアル女性擬態を追加するため、GAME_CONFIG.FLOOR_NUMBERS を全20停車階 → 全21停車階(48F〜2F・ケーブル軋み節目 idx 5/9/14/18 はすべて3階差維持)へ拡張
 *            - 本物のリアル女性(ENTITY_KIND.REAL_WOMAN)およびリアル女性擬態(ENTITY_KIND.REAL_WOMAN_MIMIC)を追加し、MONSTER_GLASS_BEHAVIOR(STARE)・JUMPSCARE_STYLE.REAL_WOMAN_SMILE・MONSTER_JUMPSCARE_STYLE・MONSTER_LABELS(女性に化けた異質な化け物)・MONSTER_TIPS を追加
 *   - [v9.0] (Plan 1: Horror Audio & Balance Polish - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '9' へ更新
 *            - 実機動画フィードバック対応として TIMING.POST_CLOSE_HARD_MAX_SEC を 1.95 → 2.20 へ更新し、最終階(02F)2体時間差到達・realMonster・REAL_HUMAN 締め出し時の観察余韻切れを解消
 *   - [v8.0] (Horror Spot SFX audio_horror.js & Mid #12 Separation - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '8' へ更新
 *   - [v7.0] (Plan A: Real Mimic & Real Human + realHood Polish - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '7' へ更新
 *            - リアル擬態(REAL_MIMIC: 人に化けた異質な化け物)およびプランA用の本物リアル人間(REAL_HUMAN)を ENTITY_KIND へ追加
 *            - REAL_MIMIC のガラス挙動(MONSTER_GLASS_BEHAVIOR: BANG)、専用襲撃演出(JUMPSCARE_STYLE.REAL_JAW_SPLIT / MONSTER_JUMPSCARE_STYLE)、名称(MONSTER_LABELS)、敗因ヒント(MONSTER_TIPS)を追加
 *   - [v6.0] (Candidate A: Second Real Monster realHood & v5.0 Polish - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '6' へ更新
 *            - 2体目のリアル怪物(REAL_HOOD: 布を被った化け物)を ENTITY_KIND・MONSTER_GLASS_BEHAVIOR(STARE)・JUMPSCARE_STYLE(REAL_HOOD_PEEK)・MONSTER_JUMPSCARE_STYLE・MONSTER_LABELS・MONSTER_TIPS へ追加
 *   - [v5.0] (Plan A: Real Icon Monster - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '5' へ更新
 *            - 1匹だけのリアル怪物(REAL_MONSTER: 異質な化け物)を ENTITY_KIND・MONSTER_GLASS_BEHAVIOR(STARE)・JUMPSCARE_STYLE(REAL_STARE)・MONSTER_JUMPSCARE_STYLE・MONSTER_LABELS・MONSTER_TIPS へ追加
 *   - [v4.0] (New Monsters: Drop Lurker & Sprinter - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '4' へ更新
 *            - 新化け物2種(DROP_LURKER: 天井から落ちる化け物 / SPRINTER: 疾走する化け物)を ENTITY_KIND・MONSTER_GLASS_BEHAVIOR(BANG)・JUMPSCARE_STYLE(CEILING_DROP / SPEED_BLUR)・MONSTER_JUMPSCARE_STYLE・MONSTER_LABELS・MONSTER_TIPS へ追加
 *            - TIMING へ天井落下用タイミング定数(DROP_CLING_SEC: 0.65 / DROP_FALL_SEC: 0.34 / DROP_RUSH_SPEED: 0.25 / DROP_SPAWN_DEPTH: 0.56)を追加
 *   - [v3.0] (Real-Device Polish & Central Cache Buster - Phase 1)
 *            - キャッシュバージョン MODULE_VER を '3' へ更新
 *            - 実機動画フィードバック対応として TIMING.POST_CLOSE_APPROACH_DEPTH を 0.62 へ引き上げ、ガラス到達後の観察余韻 TIMING.POST_CLOSE_AFTER_HIT_SEC(0.70) およびハード上限 TIMING.POST_CLOSE_HARD_MAX_SEC(1.95) を追加
 *   - [v2.0] (5-Axis Horror Expansion - Phase 1)
 *            - 全モジュール統一キャッシュバスター MODULE_VER を '2' へ更新
 *            - 新化け物3種(hatWoman / spiralMimic / splitShadow)を ENTITY_KIND・MONSTER_LABELS・MONSTER_TIPS へ追加し、6系統の敗因ヒントを整備
 *            - ガラス閉鎖時挙動(GLASS_BEHAVIOR / MONSTER_GLASS_BEHAVIOR：bang vs stare)、6系統襲撃演出(JUMPSCARE_STYLE / MONSTER_JUMPSCARE_STYLE)、4本蛍光灯パターン(LAMP_PATTERN / LAMP_DEPTHS)を追加
 *            - 6系統ジャンプスケア演出に合わせて TIMING.JUMPSCARE_SEC を 1.30 へ更新
 *   - [v1.0] (Initial Modular Architecture - Phase 1)
 *            - GRAVITYマスター設計書(v5.2.0)準拠のTier 1共通定数モジュールを新規作成
 *            - 公開ベースURL(https://norion3.github.io/elv/)、60Hz固定刻み・12.0ms描画上限・6枚部屋ドア定義を実装
 *            - PlatformDetector(isInAppWebView/hasAgentSDK分離)、SafeStorage、escapeHTML、純粋算術ユーティリティを実装
 *
 * 責務：全モジュール共通の不変定数・タイミング規格・環境判定・安全な基本ユーティリティの提供（下位依存なし）
 */

/** GitHub Pages 公開ベースURL（完全絶対URL・末尾スラッシュ必須） */
export const ASSET_BASE_URL = 'https://norion3.github.io/elv/';

/** 全ESModule間で統一するキャッシュバスター番号（更新時は全ファイル一括で同一値へ変更） */
export const MODULE_VER = '28';

/** デバッグ機能3層遮断フラグ（本番時は必ず false） */
export const ENABLE_DEBUG_TOOLS = false;

/** ゲームループ・物理・演出タイミング定数（30Hz / 60Hz / 120Hz 完全一致規格） */
export const TIMING = Object.freeze({
    FIXED_FRAME_MS: 1000 / 60,
    FIXED_DT_SEC: 1 / 60,
    MAX_FRAME_DELTA_MS: (1000 / 60) * 2,
    RENDER_INTERVAL_MS: 12.0,
    MAX_DPR: 2,

    DOOR_OPEN_SEC: 0.48,
    DOOR_CLOSE_SEC: 0.36,
    DOOR_BLOCK_OPEN_THRESHOLD: 0.42,

    FLOOR_STEP_SEC: 0.28,
    JUMPSCARE_SEC: 1.30,
    CLEAR_MODAL_DELAY_SEC: 1.45,
    CLEAR_DOOR_OPEN_SEC: 0.85,
    CLEAR_SUNLIGHT_SEC: 1.2,

    POST_CLOSE_DEFAULT_SEC: 0.28,
    POST_CLOSE_ALREADY_HIT_SEC: 0.95,
    POST_CLOSE_MIN_SEC: 0.85,
    POST_CLOSE_MAX_SEC: 1.45,
    POST_CLOSE_APPROACH_DEPTH: 0.66,
    POST_CLOSE_AFTER_HIT_SEC: 0.92,
    POST_CLOSE_HARD_MAX_SEC: 2.65,

    DROP_CLING_SEC: 0.65,
    DROP_FALL_SEC: 0.34,
    DROP_RUSH_SPEED: 0.25,
    DROP_SPAWN_DEPTH: 0.56,

    ENTITY_ENTRY_DEPTH: 0.055,
    ENTITY_GLASS_DEPTH: 0.045,

    TOAST_LIFETIME_MS: 1350,
    TOAST_MAX_VISIBLE: 3
});

/** ゲーム進行・階数基本定数 */
export const GAME_CONFIG = Object.freeze({
    START_FLOOR: 50,
    GOAL_FLOOR: 1,
    TOTAL_HUMANS: 15,
    FLOOR_NUMBERS: Object.freeze([
        48, 46, 44, 42, 40, 37, 35, 33, 31, 29,
        27, 25, 23, 21, 18, 16, 14, 12, 10, 8, 6, 4, 2
    ])
});

/** ゲーム状態列挙（明示ステート管理） */
export const GAME_STATE = Object.freeze({
    TITLE: 'TITLE',
    MOVING: 'MOVING',
    OPENING: 'OPENING',
    OPEN: 'OPEN',
    CLOSING: 'CLOSING',
    POST_CLOSE: 'POST_CLOSE',
    JUMPSCARE: 'JUMPSCARE',
    GAMEOVER: 'GAMEOVER',
    CLEAR: 'CLEAR'
});

/** エンティティ種別列挙（人間3種＋化け物15種） */
export const ENTITY_KIND = Object.freeze({
    HUMAN: 'human',
    REAL_HUMAN: 'realHuman',
    REAL_WOMAN: 'realWoman',
    CRAWLER: 'crawler',
    TALL: 'tall',
    MIMIC: 'mimic',
    GHOST: 'ghost',
    CEILING: 'ceiling',
    HAT_WOMAN: 'hatWoman',
    SPIRAL_MIMIC: 'spiralMimic',
    SPLIT_SHADOW: 'splitShadow',
    DROP_LURKER: 'dropLurker',
    SPRINTER: 'sprinter',
    REAL_MONSTER: 'realMonster',
    REAL_HOOD: 'realHood',
    REAL_MIMIC: 'realMimic',
    REAL_WOMAN_MIMIC: 'realWomanMimic',
    REAL_BREAKER: 'realBreaker'
});

/** 廊下の照明モード列挙 */
export const LIGHT_MODE = Object.freeze({
    NORMAL: 'normal',
    DIM: 'dim',
    FLICKER: 'flicker',
    RED_EMERGENCY: 'redEmergency',
    BLACKOUT_FLICKER: 'blackoutFlicker'
});

/** 4本蛍光灯の奥行き配置（0:手前 → 3:最奥／simulation.jsとrender_scene.jsで共通参照） */
export const LAMP_DEPTHS = Object.freeze([0.18, 0.42, 0.66, 0.86]);

/** 4本蛍光灯の個別制御パターン列挙 */
export const LAMP_PATTERN = Object.freeze({
    ALL_ON: 'allOn',
    FAR_OUT: 'farOut',
    MID_DEAD: 'midDead',
    SEQUENTIAL_OUT: 'sequentialOut',
    PASS_OUT: 'passOut',
    SINGLE_FLICKER: 'singleFlicker'
});

/** ガラス閉鎖時の挙動区分（叩きつけ激突 vs 静かに見守る） */
export const GLASS_BEHAVIOR = Object.freeze({
    BANG: 'bang',
    STARE: 'stare'
});

/** 化け物種別ごとのガラス閉鎖時挙動マップ */
export const MONSTER_GLASS_BEHAVIOR = Object.freeze({
    [ENTITY_KIND.CRAWLER]: GLASS_BEHAVIOR.BANG,
    [ENTITY_KIND.MIMIC]: GLASS_BEHAVIOR.BANG,
    [ENTITY_KIND.SPIRAL_MIMIC]: GLASS_BEHAVIOR.BANG,
    [ENTITY_KIND.DROP_LURKER]: GLASS_BEHAVIOR.BANG,
    [ENTITY_KIND.SPRINTER]: GLASS_BEHAVIOR.BANG,
    [ENTITY_KIND.REAL_MIMIC]: GLASS_BEHAVIOR.BANG,
    [ENTITY_KIND.REAL_BREAKER]: GLASS_BEHAVIOR.BANG,
    [ENTITY_KIND.TALL]: GLASS_BEHAVIOR.STARE,
    [ENTITY_KIND.GHOST]: GLASS_BEHAVIOR.STARE,
    [ENTITY_KIND.CEILING]: GLASS_BEHAVIOR.STARE,
    [ENTITY_KIND.HAT_WOMAN]: GLASS_BEHAVIOR.STARE,
    [ENTITY_KIND.SPLIT_SHADOW]: GLASS_BEHAVIOR.STARE,
    [ENTITY_KIND.REAL_MONSTER]: GLASS_BEHAVIOR.STARE,
    [ENTITY_KIND.REAL_HOOD]: GLASS_BEHAVIOR.STARE,
    [ENTITY_KIND.REAL_WOMAN_MIMIC]: GLASS_BEHAVIOR.STARE
});

/** 化け物侵入時の13系統ゲームオーバー襲撃演出スタイル */
export const JUMPSCARE_STYLE = Object.freeze({
    BITE: 'bite',
    BLACKOUT_PEEK: 'blackoutPeek',
    RED_HAIR: 'redHair',
    SPIRAL_VOID: 'spiralVoid',
    PALE_SMILE: 'paleSmile',
    SPLIT_STATIC: 'splitStatic',
    CEILING_DROP: 'ceilingDrop',
    SPEED_BLUR: 'speedBlur',
    REAL_STARE: 'realStare',
    REAL_HOOD_PEEK: 'realHoodPeek',
    REAL_JAW_SPLIT: 'realJawSplit',
    REAL_WOMAN_SMILE: 'realWomanSmile',
    REAL_WALL_CRUSH: 'realWallCrush'
});

/** 化け物種別ごとの襲撃演出スタイルマップ */
export const MONSTER_JUMPSCARE_STYLE = Object.freeze({
    [ENTITY_KIND.CRAWLER]: JUMPSCARE_STYLE.BITE,
    [ENTITY_KIND.MIMIC]: JUMPSCARE_STYLE.BITE,
    [ENTITY_KIND.TALL]: JUMPSCARE_STYLE.BLACKOUT_PEEK,
    [ENTITY_KIND.CEILING]: JUMPSCARE_STYLE.BLACKOUT_PEEK,
    [ENTITY_KIND.GHOST]: JUMPSCARE_STYLE.RED_HAIR,
    [ENTITY_KIND.SPIRAL_MIMIC]: JUMPSCARE_STYLE.SPIRAL_VOID,
    [ENTITY_KIND.HAT_WOMAN]: JUMPSCARE_STYLE.PALE_SMILE,
    [ENTITY_KIND.SPLIT_SHADOW]: JUMPSCARE_STYLE.SPLIT_STATIC,
    [ENTITY_KIND.DROP_LURKER]: JUMPSCARE_STYLE.CEILING_DROP,
    [ENTITY_KIND.SPRINTER]: JUMPSCARE_STYLE.SPEED_BLUR,
    [ENTITY_KIND.REAL_MONSTER]: JUMPSCARE_STYLE.REAL_STARE,
    [ENTITY_KIND.REAL_HOOD]: JUMPSCARE_STYLE.REAL_HOOD_PEEK,
    [ENTITY_KIND.REAL_MIMIC]: JUMPSCARE_STYLE.REAL_JAW_SPLIT,
    [ENTITY_KIND.REAL_WOMAN_MIMIC]: JUMPSCARE_STYLE.REAL_WOMAN_SMILE,
    [ENTITY_KIND.REAL_BREAKER]: JUMPSCARE_STYLE.REAL_WALL_CRUSH
});

/** 化け物名称（ゲーム内表記を「人間」「化け物」で一貫統一） */
export const MONSTER_LABELS = Object.freeze({
    [ENTITY_KIND.CRAWLER]: '這い寄る化け物',
    [ENTITY_KIND.TALL]: '背の高い化け物',
    [ENTITY_KIND.MIMIC]: '人間に化けた化け物',
    [ENTITY_KIND.GHOST]: '赤い服の化け物',
    [ENTITY_KIND.CEILING]: '天井の化け物',
    [ENTITY_KIND.HAT_WOMAN]: '白い帽子の化け物',
    [ENTITY_KIND.SPIRAL_MIMIC]: '顔が渦の化け物',
    [ENTITY_KIND.SPLIT_SHADOW]: '顔が裂ける化け物',
    [ENTITY_KIND.DROP_LURKER]: '天井から落ちる化け物',
    [ENTITY_KIND.SPRINTER]: '疾走する化け物',
    [ENTITY_KIND.REAL_MONSTER]: '異質な化け物',
    [ENTITY_KIND.REAL_HOOD]: '布を被った化け物',
    [ENTITY_KIND.REAL_MIMIC]: '人に化けた異質な化け物',
    [ENTITY_KIND.REAL_WOMAN_MIMIC]: '女性に化けた異質な化け物',
    [ENTITY_KIND.REAL_BREAKER]: '壁を破る異質な化け物'
});

/** ゲームオーバー時の簡潔な敗因ヒント（iPhone幅で読みやすい2行統一） */
export const MONSTER_TIPS = Object.freeze({
    [ENTITY_KIND.MIMIC]: '近づいたときの異変を見たら「閉」を押しましょう。',
    [ENTITY_KIND.CEILING]: '床だけでなく天井も確認しましょう。',
    [ENTITY_KIND.CRAWLER]: '見つけたらすぐに「閉」を押しましょう。',
    [ENTITY_KIND.GHOST]: '人間の後ろにも目を向けましょう。',
    [ENTITY_KIND.TALL]: '背の高さと首の異変を見極めましょう。',
    [ENTITY_KIND.HAT_WOMAN]: '白い帽子と不気味な音に注意しましょう。',
    [ENTITY_KIND.SPIRAL_MIMIC]: '近づいたときの顔の異変をよく見ましょう。',
    [ENTITY_KIND.SPLIT_SHADOW]: '白い影が近づいたときの変化に注意しましょう。',
    [ENTITY_KIND.DROP_LURKER]: '天井の異変と落下音に気づいたらすぐ「閉」を押しましょう。',
    [ENTITY_KIND.SPRINTER]: '猛スピードの足音と人影を見たら迷わず「閉」を押しましょう。',
    [ENTITY_KIND.REAL_MONSTER]: '暗闇の向こうに潜む異質な人影を見たらすぐ「閉」を押しましょう。',
    [ENTITY_KIND.REAL_HOOD]: 'ボロ布と額の第三の目を見たらすぐ「閉」を押しましょう。',
    [ENTITY_KIND.REAL_MIMIC]: '近づいたときの顔や首の異変を見たらすぐ「閉」を押しましょう。',
    [ENTITY_KIND.REAL_WOMAN_MIMIC]: '近づいたときの口元や目の異変を見たらすぐ「閉」を押しましょう。',
    [ENTITY_KIND.REAL_BREAKER]: '壁や扉が破れたら、人間を乗せてすぐ「閉」を押しましょう。'
});

/** 廊下左右に奥まで並ぶ6枚の部屋ドア定義（手前・中・奥） */
export const SIDE_DOOR_CONFIG = Object.freeze({
    leftNear:  Object.freeze({ side: 'left',  t1: 0.72, t2: 0.56, spawnDepth: 0.42, lane: -0.52, targetLane: -0.18, roomSuffix: '01' }),
    rightNear: Object.freeze({ side: 'right', t1: 0.72, t2: 0.56, spawnDepth: 0.42, lane:  0.52, targetLane:  0.18, roomSuffix: '02' }),
    leftMid:   Object.freeze({ side: 'left',  t1: 0.45, t2: 0.31, spawnDepth: 0.64, lane: -0.52, targetLane: -0.16, roomSuffix: '03' }),
    rightMid:  Object.freeze({ side: 'right', t1: 0.45, t2: 0.31, spawnDepth: 0.64, lane:  0.52, targetLane:  0.16, roomSuffix: '04' }),
    leftFar:   Object.freeze({ side: 'left',  t1: 0.23, t2: 0.12, spawnDepth: 0.84, lane: -0.52, targetLane: -0.14, roomSuffix: '05' }),
    rightFar:  Object.freeze({ side: 'right', t1: 0.23, t2: 0.12, spawnDepth: 0.84, lane:  0.52, targetLane:  0.14, roomSuffix: '06' })
});

/** 部屋ドア描画順（奥 → 手前の固定配列で毎フレーム配列生成を防止） */
export const SIDE_DOOR_DRAW_ORDER = Object.freeze([
    'leftFar',
    'rightFar',
    'leftMid',
    'rightMid',
    'leftNear',
    'rightNear'
]);

/** 音響エンジン規約・安全パラメータ（音デフォルトOFF必須・iPhoneスピーカー最適化） */
export const AUDIO_CONFIG = Object.freeze({
    DEFAULT_ENABLED: false,
    RECOVERY_GRACE_MS: 300,
    ZOMBIE_CHECK_WALL_MS: 180,
    ZOMBIE_MIN_AUDIO_ADVANCE_SEC: 0.001,
    MASTER_LOWPASS_HZ: 2750,
    MUTE_FADE_SEC: 0.015,
    MUTE_SUSPEND_DELAY_MS: 25,
    MIN_EXP_GAIN: 0.0001,
    FOOTSTEP_COOLDOWN_MS: 65,
    IMPACT_COOLDOWN_MS: 85,
    DUCKING_DURATION_SEC: 0.22,
    NOISE_BUFFER_SEC: 2.0
});

/** タッチ入力・iPhone誤操作防止パラメータ */
export const INPUT_CONFIG = Object.freeze({
    GHOST_MOUSE_MS: 550,
    SAFE_TAP_MOVE_PX: 24,
    SAFE_TAP_DEBOUNCE_MS: 350,
    DOUBLE_TAP_SUPPRESS_MS: 300,
    CLOSE_BTN_PRESS_FEEDBACK_MS: 120
});

/**
 * 環境判定（GRAVITYアプリ内WebView判定 と AgentSDK存在判定 の厳格分離）
 * - isInAppWebView: --safe-top の 52px / 8px 分岐に使用
 * - hasAgentSDK: SDK有無の判定に使用（本ゲームはシングル専用だが共通基盤として保持）
 */
export const PlatformDetector = (() => {
    const hasWindow = typeof window !== 'undefined';
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
    const hasAgentSDK = hasWindow && typeof window.AgentSDK !== 'undefined';
    const isGravityUA = /gravity/i.test(ua);
    const isIOS = /(iPhone|iPad|iPod)/i.test(ua);
    const isIOSWebView = isIOS && !/Safari\//i.test(ua);
    const isInAppWebView = hasAgentSDK || isGravityUA || isIOSWebView;
    return Object.freeze({ hasAgentSDK, isInAppWebView, isIOS });
})();

/**
 * localStorage 安全ラッパー（iOS WebViewの制限・プライベートモード例外防護）
 */
export const SafeStorage = {
    _mem: new Map(),
    get(key, fallback = null) {
        try {
            const v = window.localStorage.getItem(key);
            return v !== null ? v : fallback;
        } catch (_) {
            return this._mem.has(key) ? this._mem.get(key) : fallback;
        }
    },
    set(key, val) {
        const strVal = String(val);
        this._mem.set(key, strVal);
        try {
            window.localStorage.setItem(key, strVal);
        } catch (_) {
            // ストレージ例外時はメモリフォールバックのみで安全継続
        }
    }
};

/**
 * XSS完全防止HTMLエスケープ
 * @param {unknown} str
 * @returns {string}
 */
export function escapeHTML(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * 数値クランプ（NaN / Infinity 防護付き）
 * @param {number} val
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clamp(val, min, max) {
    if (!Number.isFinite(val)) return min;
    if (val < min) return min;
    if (val > max) return max;
    return val;
}

/**
 * 線形補間
 * @param {number} a
 * @param {number} b
 * @param {number} t
 * @returns {number}
 */
export function lerp(a, b, t) {
    return a + (b - a) * t;
}

/**
 * 純粋算術の小数第1位丸め（toFixed禁止・文字列生成ゼロ）
 * @param {number} v
 * @returns {number}
 */
export function round1(v) {
    return Number.isFinite(v) ? Math.round(v * 10) / 10 : 0;
}

/**
 * 16進数カラー文字列をRGB整数タプルへ変換（キャッシュ付き）
 */
const _hexRgbCache = new Map();
export function parseHexRGB(hex) {
    let cached = _hexRgbCache.get(hex);
    if (cached) return cached;
    const clean = hex.charCodeAt(0) === 35 ? hex.slice(1) : hex;
    const num = parseInt(clean, 16) || 0;
    cached = Object.freeze([(num >> 16) & 255, (num >> 8) & 255, num & 255]);
    _hexRgbCache.set(hex, cached);
    return cached;
}

/**
 * 距離・照明係数に応じた暗さ補正RGB文字列を返す（8段階量子化キャッシュでGC削減）
 * @param {string} hex
 * @param {number} factor
 * @returns {string}
 */
const _shadedColorCache = new Map();
export function shadeHexColor(hex, factor) {
    const f = clamp(factor, 0.15, 1.0);
    // 20段階（0.05刻み）に量子化してキャッシュヒット率を極大化
    const q = Math.round(f * 20);
    const cacheKey = `${hex}_${q}`;
    let result = _shadedColorCache.get(cacheKey);
    if (result) return result;

    const rgb = parseHexRGB(hex);
    const ratio = q / 20;
    const r = (rgb[0] * ratio) | 0;
    const g = (rgb[1] * ratio) | 0;
    const b = (rgb[2] * ratio) | 0;
    result = `rgb(${r},${g},${b})`;
    if (_shadedColorCache.size > 512) {
        _shadedColorCache.clear();
    }
    _shadedColorCache.set(cacheKey, result);
    return result;
}