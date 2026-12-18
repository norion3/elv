/**
 * director_pacing.js
 * @version v22.0 (Wall-Breaker Monster, Unbiased Random & Audio Polish - Phase 6)
 * @changes
 *   - [v22.0] 5体目のリアル怪物(ENTITY_KIND.REAL_BREAKER)対応として、prepareLeftBehindAmbush() および executeLeftBehindAmbushStrike() に breachPhase = 'chase' / breachTimer = 0 / breachYRatio = 1 への即時正規化ガードを追加（未出現から暗転追撃へ呼ばれた場合は breachStarted = false を維持し、壁穴が突然生える矛盾と破壊途中硬直を完全根絶）
 *   - [v22.0] revealLeftBehindAmbush() の BANG 激突シェイク強度連携へ ENTITY_KIND.REAL_BREAKER(shakeTime: 0.44 / shakeMagnitude: 14) を追加（安全階・通常防御階・暗転時間・その他全ロジックは完全無変更）
 *   - [v21.0] (Full-Screen Ambush Blackout & Reveal Flash - Phase 2)
 *            - PACING_CONFIG.AMBUSH_BLACKOUT_SEC を 0.62 → 0.72 へ延長し、暗闇襲撃音終了(0.455s)から再点灯までの完全漆黒・完全無音の溜めを 165ms → 265ms へ強化
 *            - executeLeftBehindAmbushStrike() の暗転突入時に worldState.hud.hintText = '……' へ切り替え、明転時('……外で何かが起きました')との対比を明確化（安全階・通常防御階・追撃＆凝視ロジックは完全無変更）
 *   - [v20.0] (Ambush Audio, Shoulder Chase Visibility & Blackout Silence Polish - Phase 3)
 *            - 暗転中・無音のタメ区間・固有予兆音ミュート区間の判定ヘルパー isAmbushBlackout(sc) / isAmbushSilenceHold(sc) / isAmbushCueMuted(sc) を実装し、directorPacing へ公開（0.25s 予兆音停止 ＋ 0.70s〜0.95s 完全無音のタメ ＋ 暗転凍結の2段階静寂ガード基盤）
 *            - 追撃化け物が中央の金属ドア支柱(0.409w〜0.591w)裏へ隠れる幾何問題を解消するため、追撃誘導レーンおよび未出現時初期レーンを人間の肩越しにくっきり覗く sideSign * 0.42(AMBUSH_CHASE_ABS_LANE) へ補正
 *            - 複数人間階でも他窓人間のノックが主役の無音のタメ(0.70s〜0.95s)へ割り込まないよう、shouldSuppressHumanSecondKnock() で isAmbushSilenceHold(sc) との同期抑止を追加（その他の進行・暗転・点灯・終了判定ロジックは完全無変更）
 *   - [v19.0] (Left-Behind Ambush Pacing & Per-Monster Reveal SFX - Phase 3)
 *            - audio_horror.js の高優先クールダウン干渉を完全に排除するため、暗転音＆点灯リビール音の参照先を新規モジュール audio_ambush.js(audioAmbush) へ切替
 *            - 人間が窓を必死に叩く時間を 0.38s → 0.95s へ延長し、shouldSuppressHumanSecondKnock() を hitGlassTime >= 0.70s 基準へ変更することで、化け物の初期距離に依らず「2連ノック×2回(計4打) → 250ms の無音のタメ → 3回目暴発ゼロ」を厳密保証
 *            - 追撃化け物の速度を残り距離連動の動的追撃速度(0.08〜0.78/s)へ変更し、開始位置より後ろへ戻さず入口到達(0.055)も防ぐ安全最小深度クランプ(0.14)により、背後足踏み硬直・後ろワープ・暗転前ガラス暴発を完全根絶
 *            - 暗転時間を 0.22s → 0.62s(0.00s停電スパーク → +0.07s〜0.455s暗闇襲撃音 → 165ms漆黒無音)へ延長し、暗転中は同フロア全エンティティの移動速度を 0 凍結して2体化け物階での割り込み発音を物理遮断
 *            - 暗転中のヒビ先浮きを廃止し、0.62s 後の再点灯瞬間に「1フレーム鮮明点灯(0.28s間 lightIntensity >= 0.72 保証で FLICKER 暗失敗ゼロ)＋人間消滅＆同じ窓の目の前に怪物＋BANG型のみ点灯瞬間ヒビ＆シェイク＋全14種怪物別リビール音 audioAmbush.playAmbushReveal()＋'……外で何かが起きました'」を 0ms 同時発火
 *            - 明転後の凍りつく凝視の間を 0.95s → 1.15s、襲撃階ハード上限を 3.40s → 4.80s へ拡張し、ぶつ切り発車を完全根絶（安全階・通常防御階・到着初動静寂は完全無変更）
 *   - [v18.0] (Horror Pacing, Foley Audio & Left-Behind Ambush - Phase 4)
 *            - 既存 simulation.js を肥大化させずにホラーの「間(ま)」と乗り遅れ襲撃シーケンスを一元制御する完全ステートレス演出ディレクターを新規作成
 *            - import.meta.url クエリ自動伝播(_Q + Promise.all)対応により、main.js の APP_VER からキャッシュ統一を自動継承
 *            - 乗り遅れ演出の厳格2分岐(怪物がいない安全階では暗転・消滅・襲撃音なし／怪物がいる階では背後追撃→暗転→同じ窓の目の前に化け物配置)を実装
 *            - 早送り感ゼロの POST_CLOSE 接近速度(STARE: 0.42 / BANG: 0.56 / 人間: 0.46)＋窓前凝視余韻(STARE: 1.05s / BANG: 0.92s)を実装
 *            - 到着直後 0.32s の遠方足音静寂保護(SPRINTER除外・stepAccum <= 0.85 クランプ)を実装
 *
 * 責務：ホラー演出の「間(ま)」、到着初動静寂、POST_CLOSE 窓前凝視余韻、および乗り遅れ人間への背後襲撃シーケンスの完全ステートレス制御
 *       ※Tier 2モジュールとして constants.js / world_state.js / audio_ambush.js のみ参照（循環参照ゼロ・リトライ残留状態ゼロ）
 */

const _Q = new URL(import.meta.url).search;
const [
    {
        ENTITY_KIND,
        GAME_STATE,
        GLASS_BEHAVIOR,
        TIMING,
        clamp
    },
    {
        worldState,
        addGlassImpact,
        triggerViewportShake
    },
    { audioAmbush }
] = await Promise.all([
    import(`./constants.js${_Q}`),
    import(`./world_state.js${_Q}`),
    import(`./audio_ambush.js${_Q}`)
]);

/**
 * ============================================================================
 * ホラー演出・間（ま）パラメータ集約テーブル
 * ============================================================================
 */
export const PACING_CONFIG = Object.freeze({
    /** 到着直後の「静寂の呼吸」：遠方足音のみ抑止する秒数（移動・判断猶予は不変） */
    ARRIVAL_SILENCE_SEC: 0.32,
    ARRIVAL_SILENCE_MIN_DEPTH: 0.72,
    ARRIVAL_SILENCE_STEP_CAP: 0.85,

    /** POST_CLOSE 閉鎖後の窓前接近速度（早送り感ゼロかつぶつ切りゼロの黄金比） */
    POST_CLOSE_STARE_MIN_SPEED: 0.42,
    POST_CLOSE_STARE_MULT: 1.65,
    POST_CLOSE_BANG_MIN_SPEED: 0.56,
    POST_CLOSE_BANG_MULT: 1.95,
    POST_CLOSE_HUMAN_MIN_SPEED: 0.46,
    POST_CLOSE_HUMAN_MULT: 1.85,

    /** ガラス窓前での凝視余韻（秒） */
    POST_CLOSE_STARE_HOLD_SEC: 1.05,
    POST_CLOSE_BANG_HOLD_SEC: TIMING.POST_CLOSE_AFTER_HIT_SEC,

    /** 乗り遅れ人間への背後襲撃シーケンス（怪物がいる階限定） */
    AMBUSH_SPAWN_DEPTH: 0.78,
    AMBUSH_CHASE_ABS_LANE: 0.42,
    AMBUSH_CHASE_MIN_SPEED: 0.08,
    AMBUSH_CHASE_MAX_SPEED: 0.78,
    AMBUSH_MIN_BEHIND_DEPTH: 0.14,
    AMBUSH_CUE_MUTE_SEC: 0.25,
    AMBUSH_KNOCK_STOP_SEC: 0.70,
    AMBUSH_TRIGGER_DEPTH: 0.24,
    AMBUSH_MIN_HUMAN_KNOCK_SEC: 0.95,
    AMBUSH_MAX_WAIT_SEC: 1.15,
    AMBUSH_BLACKOUT_SEC: 0.72,
    AMBUSH_REVEAL_LIGHT_HOLD_SEC: 0.28,
    AMBUSH_REVEAL_MIN_LIGHT: 0.72,
    AMBUSH_POST_HOLD_SEC: 1.15,
    AMBUSH_HARD_MAX_SEC: 4.80,
    AMBUSH_NEXT_BANG_ACCUM: -2.0
});

/**
 * 擬態系4種かどうかを判定する内部ヘルパー
 * @param {string} kind
 * @returns {boolean}
 */
function isMimicEntityKind(kind) {
    return (
        kind === ENTITY_KIND.MIMIC ||
        kind === ENTITY_KIND.SPIRAL_MIMIC ||
        kind === ENTITY_KIND.REAL_MIMIC ||
        kind === ENTITY_KIND.REAL_WOMAN_MIMIC
    );
}

/**
 * 横位置 lane からステレオ定位パン(-0.75..0.75)を算出する
 * @param {number} lane
 * @returns {number}
 */
function calcPanFromLane(lane) {
    return clamp((Number.isFinite(lane) ? lane : 0) * 1.15, -0.75, 0.75);
}

/**
 * 進行中の乗り遅れ襲撃における主役被害者のノック経過秒数を安全に取得する
 * @param {object|null} sc
 * @returns {number}
 */
function getAmbushVictimKnockTime(sc) {
    if (!sc) return 0;
    const victim = sc.ambushVictim;
    if (victim && Number.isFinite(victim.hitGlassTime)) {
        return victim.hitGlassTime;
    }
    return Number.isFinite(sc.ambushWaitTimer) ? sc.ambushWaitTimer : 0;
}

/**
 * ============================================================================
 * 1. 到着直後の「静寂の呼吸」制御（遠方足音のみ抑止・判断猶予 100% 不変）
 * ============================================================================
 */

/**
 * 到着直後の静寂時間(openElapsed < 0.32s)における遠方エンティティの初動足音抑止を判定する
 * - 抑止中は stepAccum を 0.85 で頭打ちにし、解禁直後の不自然な2歩連打を防止する
 * @param {object} ent
 * @returns {boolean} 足音を抑止すべきなら true
 */
export function shouldSuppressArrivalFootstep(ent) {
    if (!ent || ent.kind === ENTITY_KIND.SPRINTER) return false;
    if (
        worldState.openElapsed < PACING_CONFIG.ARRIVAL_SILENCE_SEC &&
        ent.depth > PACING_CONFIG.ARRIVAL_SILENCE_MIN_DEPTH
    ) {
        if (ent.stepAccum > PACING_CONFIG.ARRIVAL_SILENCE_STEP_CAP) {
            ent.stepAccum = PACING_CONFIG.ARRIVAL_SILENCE_STEP_CAP;
        }
        return true;
    }
    return false;
}

/**
 * ============================================================================
 * 2. 乗り遅れ人間への厳格2分岐 ＆ 背後襲撃シーケンス
 * ============================================================================
 */

/**
 * 現在フロアに未侵入の化け物が1体以上存在するかを判定する
 * - false(怪物がいない安全階)の場合は暗転・消滅・襲撃音を一切起こさない
 * @param {object|null} sc
 * @returns {boolean}
 */
export function hasActiveMonsterOnFloor(sc) {
    if (!sc || !Array.isArray(sc.entities)) return false;
    const entities = sc.entities;
    for (let i = 0; i < entities.length; i++) {
        const e = entities[i];
        if (e.isMonster && !e.entered) {
            return true;
        }
    }
    return false;
}

/**
 * 指定エンティティが現在進行中の乗り遅れ襲撃の追撃化け物かどうかを返す
 * @param {object|null} sc
 * @param {object|null} ent
 * @returns {boolean}
 */
export function isAmbushAttacker(sc, ent) {
    return Boolean(sc && sc.ambushActive && ent && sc.ambushAttacker === ent);
}

/**
 * 現在、乗り遅れ襲撃の 0.72s 完全暗転中かどうかを返す
 * @param {object|null} sc
 * @returns {boolean}
 */
export function isAmbushBlackout(sc) {
    return Boolean(sc && sc.leftBehindFateTriggered && sc.leftBehindBlackoutTimer > 0);
}

/**
 * 現在、乗り遅れ襲撃の「無音のタメ区間」(0.70s〜0.95s)かどうかを返す
 * - 怪物がいない安全階では常に false
 * @param {object|null} sc
 * @returns {boolean}
 */
export function isAmbushSilenceHold(sc) {
    if (!sc || !sc.ambushActive || sc.leftBehindFateTriggered) return false;
    return getAmbushVictimKnockTime(sc) >= PACING_CONFIG.AMBUSH_KNOCK_STOP_SEC;
}

/**
 * 現在、化け物固有予兆音(4種)をミュートすべき区間(追撃中 0.25s〜 または暗転中)かどうかを返す
 * - 予兆音の余韻(最大0.62s)が無音のタメ(0.70s〜0.95s)および暗転へはみ出すのを根絶する
 * - 怪物がいない安全階では常に false
 * @param {object|null} sc
 * @returns {boolean}
 */
export function isAmbushCueMuted(sc) {
    if (isAmbushBlackout(sc)) return true;
    if (!sc || !sc.ambushActive || sc.leftBehindFateTriggered) return false;
    return getAmbushVictimKnockTime(sc) >= PACING_CONFIG.AMBUSH_CUE_MUTE_SEC;
}

/**
 * 取り残された人間の追加ノックを抑止すべきかを判定する
 * - 怪物がいる階では 1回目(0.00s/0.17s)＋2回目(0.48s/0.65s) の計4打完了後(hitGlassTime >= 0.70s)で抑止し、
 *   複数人間階でも他窓人間のノックを主役の無音のタメ(isAmbushSilenceHold)へ同期抑止する
 * - 怪物がいない安全階では常に false（通常通り切なくノックを続ける）
 * @param {object|null} sc
 * @param {object|null} ent
 * @returns {boolean}
 */
export function shouldSuppressHumanSecondKnock(sc, ent) {
    if (!sc || !ent || !ent.isHuman || !ent.hitGlass) return false;
    if (sc.leftBehindFateTriggered) return true;
    if (sc.ambushActive) {
        return isAmbushSilenceHold(sc) || ent.hitGlassTime >= PACING_CONFIG.AMBUSH_KNOCK_STOP_SEC;
    }
    return false;
}

/**
 * 乗り遅れ人間が閉まったガラス窓へ到達した際、同フロアに化け物が存在すれば背後追撃シーケンスを開始する
 * - 怪物がいない安全階では何もしない(false)
 * - 既に別窓へ貼り付いている化け物しかいない場合も不自然な瞬間移動を防ぐため起動しない(false)
 * @param {object|null} sc
 * @param {object|null} humanEnt
 * @returns {boolean}
 */
export function prepareLeftBehindAmbush(sc, humanEnt) {
    if (!sc || !humanEnt || !humanEnt.isHuman || !humanEnt.hitGlass) return false;
    if (sc.leftBehindFateTriggered || sc.ambushActive) return false;
    if (!hasActiveMonsterOnFloor(sc)) return false;

    const entities = sc.entities;
    let chosenSpawned = null;
    let chosenUnspawned = null;

    // 1. 優先：すでに出現済みでまだガラスへ到達していない最も近い化け物
    // 2. 次点：まだ出現前の化け物のうち最も delay が早い個体
    for (let i = 0; i < entities.length; i++) {
        const e = entities[i];
        if (!e.isMonster || e.entered || e.hitGlass) continue;
        if (e.spawned) {
            if (!chosenSpawned || e.depth < chosenSpawned.depth) {
                chosenSpawned = e;
            }
        } else {
            if (!chosenUnspawned || e.delay < chosenUnspawned.delay) {
                chosenUnspawned = e;
            }
        }
    }

    const attacker = chosenSpawned || chosenUnspawned;
    if (!attacker) return false;

    const targetSide = humanEnt.glassSide || (humanEnt.lane < 0 ? 'left' : 'right');
    const sideSign = (targetSide === 'left') ? -1 : 1;
    const targetLane = Number.isFinite(humanEnt.glassTargetLane) && humanEnt.glassTargetLane !== 0
        ? humanEnt.glassTargetLane
        : (sideSign * 0.33);
    // 中央の金属ドア支柱(0.409w〜0.591w)裏への隠れを回避し、窓内・人間の肩越しにくっきり覗く黄金追撃レーン
    const chaseLane = sideSign * PACING_CONFIG.AMBUSH_CHASE_ABS_LANE;

    // 未出現の化け物は廊下奥の暗がり(depth: 0.78・フェードイン領域)から肩越しレーンへ自然に出現させる
    if (!attacker.spawned) {
        attacker.spawned = true;
        attacker.source = 'far';
        attacker.depth = PACING_CONFIG.AMBUSH_SPAWN_DEPTH;
        attacker.lane = chaseLane;
        attacker.targetLane = chaseLane;
        if (attacker.kind === ENTITY_KIND.REAL_BREAKER) {
            // 未出現から暗転追撃へ呼ばれた場合は破壊口を突然生やさない
            attacker.breachStarted = false;
        }
    }

    // DROP_LURKER が天井潜伏(cling)のまま硬直するのを防ぐため即座に床這い追撃へ移行
    if (attacker.kind === ENTITY_KIND.DROP_LURKER && attacker.dropPhase !== 'rush') {
        attacker.dropPhase = 'rush';
        attacker.dropTimer = 0;
        attacker.dropYRatio = 1;
    }

    // REAL_BREAKER が破壊・落下途中(breaching)のまま硬直するのを防ぐため即座に追撃状態へ正規化
    if (attacker.kind === ENTITY_KIND.REAL_BREAKER && attacker.breachPhase !== 'chase') {
        attacker.breachPhase = 'chase';
        attacker.breachTimer = 0;
        attacker.breachYRatio = 1;
    }

    // 変貌タメ残留による硬直を防止
    attacker.revealTimer = 0;

    // 開始位置より後ろへワープさせず、かつ暗転前に入口到達(0.055)を踏まない安全下限深度を確定
    const minBehind = Math.max(
        TIMING.ENTITY_ENTRY_DEPTH + 0.025,
        Math.min(PACING_CONFIG.AMBUSH_MIN_BEHIND_DEPTH, attacker.depth)
    );

    sc.ambushActive = true;
    sc.ambushAttacker = attacker;
    sc.ambushVictim = humanEnt;
    sc.ambushTargetSide = targetSide;
    sc.ambushTargetLane = targetLane;
    sc.ambushChaseLane = chaseLane;
    sc.ambushMinDepth = minBehind;
    sc.ambushWaitTimer = 0;
    return true;
}

/**
 * 背後追撃中の化け物が暗転前に入口到達判定(0.055)を踏んで通常ガラス衝突が暴発するのを防ぐ安全クランプ
 * - 開始時にすでに 0.14 より近かった場合でも後ろへ引き戻さない（後ろワープ 0 件）
 * @param {object|null} sc
 * @param {object|null} ent
 */
export function clampAmbushAttackerDepth(sc, ent) {
    if (!isAmbushAttacker(sc, ent)) return;
    const minDepth = Number.isFinite(sc.ambushMinDepth)
        ? sc.ambushMinDepth
        : PACING_CONFIG.AMBUSH_MIN_BEHIND_DEPTH;

    if (ent.depth < minDepth) {
        ent.depth = minDepth;
    }
}

/**
 * 暗転突入瞬間(0.95s)の処理：0.72s 完全暗転開始＋停電＆暗闇襲撃音＋人間消滅＋同じ窓の目の前への怪物配置
 * ※ヒビ・シェイク・怪物別点灯リビール音は暗転明け(revealLeftBehindAmbush)まで保留し、ヒビ先浮きを完全根絶
 * @param {object} sc
 */
function executeLeftBehindAmbushStrike(sc) {
    if (!sc || sc.leftBehindFateTriggered) return;

    const attacker = sc.ambushAttacker;
    const victim = sc.ambushVictim;
    const side = sc.ambushTargetSide || (victim && victim.glassSide) || 'right';
    const absLane = (attacker && attacker.kind === ENTITY_KIND.TALL) ? 0.39 : 0.33;
    const targetLane = (side === 'left') ? -absLane : absLane;

    sc.leftBehindFateTriggered = true;
    sc.ambushActive = false;
    sc.leftBehindBlackoutTimer = PACING_CONFIG.AMBUSH_BLACKOUT_SEC;
    sc.leftBehindPostTimer = 0;
    sc.leftBehindRevealed = false;
    sc.leftBehindRevealLightTimer = 0;
    sc.ambushRevealSide = side;
    sc.ambushRevealLane = targetLane;

    // 突入フレームから即座に完全暗転を適用し、下部テキストも途絶えさせる
    worldState.lightIntensity = 0.02;
    worldState.hud.hintText = '……';

    // クールダウン干渉ゼロの停電スパーク(0.00s)＋暗闇襲撃音(+0.12s〜0.48s)を発火（以降 240ms 漆黒無音）
    audioAmbush.playAmbushBlackoutAndFate(calcPanFromLane(targetLane), 0);

    // 外に取り残されていた出現済み人間を全員暗闇へ消す
    const entities = sc.entities;
    for (let i = 0; i < entities.length; i++) {
        const other = entities[i];
        if (!other.entered && other.isHuman && other.spawned) {
            other.takenAway = true;
        }
    }

    // 暗闇の裏で、後ろから迫った化け物を「さっきまで人間が叩いていた同じ窓の目の前」へ瞬間配置
    if (attacker && !attacker.entered) {
        attacker.spawned = true;
        attacker.depth = TIMING.ENTITY_GLASS_DEPTH;
        attacker.glassSide = side;
        attacker.glassTargetLane = targetLane;
        attacker.lane = targetLane;
        attacker.hitGlass = true;
        attacker.hitGlassTime = 0;
        // 明転後の余計な汎用連打ノック・汎用見守り音・爪擦れを完全抑止
        attacker.bangAccum = PACING_CONFIG.AMBUSH_NEXT_BANG_ACCUM;
        attacker.revealTimer = 0;
        attacker.stareSoundPlayed = true;
        attacker.glassScratchPlayed = true;

        if (isMimicEntityKind(attacker.kind)) {
            attacker.revealed = true;
        }
        if (attacker.kind === ENTITY_KIND.DROP_LURKER) {
            attacker.dropPhase = 'rush';
            attacker.dropTimer = 0;
            attacker.dropYRatio = 1;
        }
        if (attacker.kind === ENTITY_KIND.REAL_BREAKER) {
            attacker.breachPhase = 'chase';
            attacker.breachTimer = 0;
            attacker.breachYRatio = 1;
        }
        if (attacker.kind === ENTITY_KIND.SPLIT_SHADOW) {
            attacker.splitAmount = 1.0;
        }
    }
}

/**
 * 0.72s 暗転明けの再点灯瞬間(1.67s)の処理：
 * - 1フレームでパッと鮮明に点灯(0.28s間 lightIntensity >= 0.72 保証で FLICKER 暗失敗ゼロ)
 * - BANG 型のみこの点灯瞬間に初めてヒビ＆強シェイクを炸裂
 * - 全15種 怪物ごとの専用点灯リビール効果音 audioAmbush.playAmbushReveal() を発火
 * @param {object} sc
 */
function revealLeftBehindAmbush(sc) {
    if (!sc || sc.leftBehindRevealed) return;

    sc.leftBehindRevealed = true;
    sc.leftBehindRevealLightTimer = PACING_CONFIG.AMBUSH_REVEAL_LIGHT_HOLD_SEC;
    worldState.lightIntensity = Math.max(
        worldState.lightIntensity,
        PACING_CONFIG.AMBUSH_REVEAL_MIN_LIGHT
    );
    worldState.hud.hintText = '……外で何かが起きました';

    const attacker = sc.ambushAttacker;
    if (!attacker || attacker.entered) return;

    const side = sc.ambushRevealSide || attacker.glassSide || 'right';
    const targetLane = Number.isFinite(sc.ambushRevealLane)
        ? sc.ambushRevealLane
        : (attacker.glassTargetLane || attacker.lane);
    const pan = calcPanFromLane(targetLane);
    const isBang = attacker.glassBehavior !== GLASS_BEHAVIOR.STARE;

    // 点灯瞬間からポーズ・呼吸アニメーションの経過をクリーンに開始
    attacker.hitGlassTime = 0;
    attacker.bangAccum = PACING_CONFIG.AMBUSH_NEXT_BANG_ACCUM;

    if (isBang) {
        let baseOffsetY = 0.44;
        if (attacker.kind === ENTITY_KIND.CEILING) {
            baseOffsetY = 0.24;
        } else if (attacker.kind === ENTITY_KIND.CRAWLER || attacker.kind === ENTITY_KIND.DROP_LURKER) {
            baseOffsetY = 0.66;
        } else if (attacker.kind === ENTITY_KIND.REAL_MIMIC) {
            baseOffsetY = 0.48;
        }
        addGlassImpact(side, true, baseOffsetY + (Math.random() - 0.5) * 0.04, Math.random() * 100);

        if (attacker.kind === ENTITY_KIND.SPRINTER || attacker.kind === ENTITY_KIND.REAL_BREAKER) {
            worldState.shakeTime = Math.max(worldState.shakeTime, 0.44);
            worldState.shakeMagnitude = Math.max(worldState.shakeMagnitude, 14);
        } else if (attacker.kind === ENTITY_KIND.REAL_MIMIC) {
            worldState.shakeTime = Math.max(worldState.shakeTime, 0.40);
            worldState.shakeMagnitude = Math.max(worldState.shakeMagnitude, 12);
        } else {
            worldState.shakeTime = Math.max(worldState.shakeTime, 0.38);
            worldState.shakeMagnitude = Math.max(worldState.shakeMagnitude, 11);
        }
        triggerViewportShake();
    }

    // 全15種の化け物それぞれの専用点灯リビール効果音を発火
    audioAmbush.playAmbushReveal(attacker.kind, pan, isBang, 0);
}

/**
 * 乗り遅れ襲撃シーケンスおよび暗転→再点灯リビール演出を毎フレーム更新する
 * - 怪物がいない安全階では何もしない（通常通り窓を叩いてそのまま降下）
 * @param {object|null} sc
 * @param {number} dt
 */
export function updateLeftBehindAmbush(sc, dt) {
    if (!sc || !Array.isArray(sc.entities)) return;

    const isObserveState =
        worldState.state === GAME_STATE.POST_CLOSE ||
        worldState.state === GAME_STATE.CLOSING;

    // 1. 閉鎖観察中にガラス到達済みの人間がいて、かつ同階に化け物がいる場合のみ追撃を開始
    if (isObserveState && !sc.leftBehindFateTriggered && !sc.ambushActive && hasActiveMonsterOnFloor(sc)) {
        const entities = sc.entities;
        for (let i = 0; i < entities.length; i++) {
            const e = entities[i];
            if (e.isHuman && e.hitGlass && !e.entered && !e.takenAway) {
                prepareLeftBehindAmbush(sc, e);
                break;
            }
        }
    }

    // 2. 背後追撃フェーズ：人間が 0.95s 叩き切り、かつ化け物が背後へ迫った瞬間に 0.72s 暗転発火
    if (sc.ambushActive && !sc.leftBehindFateTriggered) {
        sc.ambushWaitTimer = (Number.isFinite(sc.ambushWaitTimer) ? sc.ambushWaitTimer : 0) + dt;
        const attacker = sc.ambushAttacker;

        if (!attacker || attacker.entered) {
            sc.ambushActive = false;
            return;
        }

        // 中央の金属ドア支柱裏を避け、人間の肩越し(sideSign * 0.42)にくっきり姿が覗くレーンへ滑らか誘導
        if (!attacker.hitGlass) {
            const fallbackSign = (sc.ambushTargetSide === 'left') ? -1 : 1;
            const chaseLane = Number.isFinite(sc.ambushChaseLane)
                ? sc.ambushChaseLane
                : (fallbackSign * PACING_CONFIG.AMBUSH_CHASE_ABS_LANE);
            attacker.lane += (chaseLane - attacker.lane) * Math.min(1, dt * 6.5);
        }

        const victimKnockTime = getAmbushVictimKnockTime(sc);
        const reachedBehind = attacker.hitGlass || attacker.depth <= PACING_CONFIG.AMBUSH_TRIGGER_DEPTH;
        const timedOut = sc.ambushWaitTimer >= PACING_CONFIG.AMBUSH_MAX_WAIT_SEC;

        if ((victimKnockTime >= PACING_CONFIG.AMBUSH_MIN_HUMAN_KNOCK_SEC && reachedBehind) || timedOut) {
            executeLeftBehindAmbushStrike(sc);
        }
    }

    // 3. 暗転(0.72s) → 1フレーム鮮明点灯＆怪物別リビール音 → 1.15s 凝視の間
    if (sc.leftBehindFateTriggered) {
        sc.leftBehindPostTimer = (Number.isFinite(sc.leftBehindPostTimer) ? sc.leftBehindPostTimer : 0) + dt;
        if (sc.leftBehindBlackoutTimer > 0) {
            sc.leftBehindBlackoutTimer = Math.max(0, sc.leftBehindBlackoutTimer - dt);
            if (sc.leftBehindBlackoutTimer > 0) {
                worldState.lightIntensity = 0.02;
            } else {
                revealLeftBehindAmbush(sc);
            }
        } else if (sc.leftBehindRevealLightTimer > 0) {
            sc.leftBehindRevealLightTimer = Math.max(0, sc.leftBehindRevealLightTimer - dt);
            // 点灯直後 0.28s 間は FLICKER 暗フレームでも確実に目の前の怪物を照らし出す（白飛びなし）
            worldState.lightIntensity = Math.max(
                worldState.lightIntensity,
                PACING_CONFIG.AMBUSH_REVEAL_MIN_LIGHT
            );
        }
    }
}

/**
 * ============================================================================
 * 3. POST_CLOSE 閉鎖後接近速度 ＆ 窓前凝視余韻のハイブリッド終了判定
 * ============================================================================
 */

/**
 * POST_CLOSE 中のエンティティ実効速度を算出する
 * - 乗り遅れ暗転中(isAmbushBlackout)は同フロア全個体を 0 凍結し、2体目の割り込み発音を完全遮断
 * - 乗り遅れ襲撃の追撃化け物は残り距離連動の動的追撃速度(0.08〜0.78/s)で 0.95s ちょうどに背後へ滑らか到達
 * - 通常接近中の STARE 型は早送り感のない自然な歩幅詰め(>= 0.42/s)、BANG 型は >= 0.56/s、人間は >= 0.46/s
 * @param {object|null} sc
 * @param {object} ent
 * @param {number} baseSpeed
 * @returns {number}
 */
export function getPostCloseEffectiveSpeed(sc, ent, baseSpeed) {
    // 暗転中(0.72s)は漆黒の静寂と無音の溜めを守るため同フロア全個体の進行を凍結
    if (isAmbushBlackout(sc)) {
        return 0;
    }

    if (worldState.state !== GAME_STATE.POST_CLOSE) {
        return baseSpeed;
    }

    if (isAmbushAttacker(sc, ent)) {
        const victimKnockTime = getAmbushVictimKnockTime(sc);
        const remainTime = Math.max(0.18, PACING_CONFIG.AMBUSH_MIN_HUMAN_KNOCK_SEC - victimKnockTime);
        const remainDist = Math.max(0, ent.depth - PACING_CONFIG.AMBUSH_TRIGGER_DEPTH);
        return clamp(
            remainDist / remainTime,
            PACING_CONFIG.AMBUSH_CHASE_MIN_SPEED,
            PACING_CONFIG.AMBUSH_CHASE_MAX_SPEED
        );
    }

    if (ent.depth < TIMING.POST_CLOSE_APPROACH_DEPTH) {
        if (ent.isMonster) {
            if (ent.glassBehavior === GLASS_BEHAVIOR.STARE) {
                return Math.max(PACING_CONFIG.POST_CLOSE_STARE_MIN_SPEED, baseSpeed * PACING_CONFIG.POST_CLOSE_STARE_MULT);
            }
            return Math.max(PACING_CONFIG.POST_CLOSE_BANG_MIN_SPEED, baseSpeed * PACING_CONFIG.POST_CLOSE_BANG_MULT);
        }
        return Math.max(PACING_CONFIG.POST_CLOSE_HUMAN_MIN_SPEED, baseSpeed * PACING_CONFIG.POST_CLOSE_HUMAN_MULT);
    }

    return baseSpeed;
}

/**
 * POST_CLOSE の終了条件をハイブリッド判定する（GCゼロ・早送り感＆ぶつ切り発車＆無限待機を完全防止）
 * - 通常上限：TIMING.POST_CLOSE_HARD_MAX_SEC(2.65s) ／ 乗り遅れ襲撃階のみ 4.80s
 * - 乗り遅れ襲撃の追撃中(ambushActive)は暗転発火まで待機
 * - 乗り遅れ暗転発動後は 暗転(0.72s) ＋ 明転後の凍りつく凝視の間(1.15s) ＝ 1.87s を完遂
 * - 各到達個体は種別ごとの凝視余韻(STARE: 1.05s / BANG・人間: 0.92s)を満了するまで待機
 * @param {object|null} sc
 * @returns {boolean}
 */
export function shouldFinishPostClose(sc) {
    const isAmbushFloor = Boolean(sc && (sc.leftBehindFateTriggered || sc.ambushActive));
    const hardMax = isAmbushFloor
        ? PACING_CONFIG.AMBUSH_HARD_MAX_SEC
        : TIMING.POST_CLOSE_HARD_MAX_SEC;

    if (worldState.stateTimer >= hardMax) {
        return true;
    }
    if (!sc || !Array.isArray(sc.entities)) {
        return worldState.stateTimer >= worldState.postCloseDuration;
    }

    // 乗り遅れ襲撃の背後追撃中または明転後 1.15s 凝視未了の間は発車しない
    if (sc.ambushActive) {
        return false;
    }
    if (
        sc.leftBehindFateTriggered &&
        sc.leftBehindPostTimer < (PACING_CONFIG.AMBUSH_BLACKOUT_SEC + PACING_CONFIG.AMBUSH_POST_HOLD_SEC)
    ) {
        return false;
    }

    const entities = sc.entities;
    let hitCount = 0;
    let allHitsSatisfied = true;
    let approachingCount = 0;

    for (let i = 0; i < entities.length; i++) {
        const ent = entities[i];
        if (ent.entered || ent.takenAway) continue;

        if (ent.hitGlass) {
            hitCount++;
            const requiredHold = (ent.isMonster && ent.glassBehavior === GLASS_BEHAVIOR.STARE)
                ? PACING_CONFIG.POST_CLOSE_STARE_HOLD_SEC
                : PACING_CONFIG.POST_CLOSE_BANG_HOLD_SEC;
            if (ent.hitGlassTime < requiredHold) {
                allHitsSatisfied = false;
            }
        } else if (ent.spawned && ent.depth < TIMING.POST_CLOSE_APPROACH_DEPTH) {
            approachingCount++;
        }
    }

    if (approachingCount > 0) {
        return false;
    }
    if (hitCount > 0) {
        return allHitsSatisfied && worldState.stateTimer >= worldState.postCloseDuration;
    }
    return worldState.stateTimer >= worldState.postCloseDuration;
}

/** 演出・間ディレクター API まとめオブジェクト（simulation.js からの参照用） */
export const directorPacing = Object.freeze({
    shouldSuppressArrivalFootstep,
    hasActiveMonsterOnFloor,
    isAmbushAttacker,
    isAmbushBlackout,
    isAmbushSilenceHold,
    isAmbushCueMuted,
    shouldSuppressHumanSecondKnock,
    prepareLeftBehindAmbush,
    clampAmbushAttackerDepth,
    updateLeftBehindAmbush,
    getPostCloseEffectiveSpeed,
    shouldFinishPostClose
});