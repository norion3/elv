/**
 * director_pacing.js
 * @version v18.0 (Horror Pacing, Foley Audio & Left-Behind Ambush - Phase 4)
 * @changes
 *   - [v18.0] 既存 simulation.js を肥大化させずにホラーの「間(ま)」と乗り遅れ襲撃シーケンスを一元制御する完全ステートレス演出ディレクターを新規作成
 *   - [v18.0] import.meta.url クエリ自動伝播(_Q + Promise.all)対応により、main.js の APP_VER からキャッシュ統一を自動継承
 *   - [v18.0] 乗り遅れ演出の厳格2分岐を実装：
 *             ① 怪物がいない安全階(hasActiveMonsterOnFloor === false)では暗転・消滅・襲撃音を一切発火せず、今まで通り窓を叩いてそのまま降下
 *             ② 怪物がいる階で人間が乗り遅れた場合：既存または廊下奥暗がり(depth: 0.78)から出現させた化け物を同じ窓側へ急追撃(DROP_LURKERは即着地移行で硬直根絶) → 背後 depth <= 0.36 で人間の2回目ノックを抑止(一瞬の無音のタメ) → depth <= 0.24 到達(かつ人間ノック >= 0.38s／最長1.10s保険)で 0.22s 完全暗転＋playLeftBehindFate＋裏ヒビ刻み＋人間 takenAway 消滅＆同じ窓の目の前へ化け物を瞬間配置 → 明転後に '……外で何かが起きました' ＆ 凍りつく 0.95s 凝視の間を確保
 *   - [v18.0] 早送り感ゼロの POST_CLOSE 接近速度(STARE: 0.42 / BANG: 0.56 / 人間: 0.46)＋窓前凝視余韻(STARE: 1.05s / BANG: 0.92s・通常上限 2.65s / 乗り遅れ襲撃上限 3.40s)を実装
 *   - [v18.0] 到着直後 0.32s の遠方足音静寂保護(SPRINTER除外・stepAccum <= 0.85 クランプで解禁直後の連打防止)を実装
 *
 * 責務：ホラー演出の「間(ま)」、到着初動静寂、POST_CLOSE 窓前凝視余韻、および乗り遅れ人間への背後襲撃シーケンスの完全ステートレス制御
 *       ※Tier 2モジュールとして constants.js / world_state.js / audio_horror.js のみ参照（循環参照ゼロ・リトライ残留状態ゼロ）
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
        addGlassImpact
    },
    { audioHorror }
] = await Promise.all([
    import(`./constants.js${_Q}`),
    import(`./world_state.js${_Q}`),
    import(`./audio_horror.js${_Q}`)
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
    AMBUSH_CHASE_MIN_SPEED: 0.72,
    AMBUSH_CHASE_MULT: 2.40,
    AMBUSH_HOLD_BEHIND_DEPTH: 0.20,
    AMBUSH_SILENCE_DEPTH: 0.36,
    AMBUSH_TRIGGER_DEPTH: 0.24,
    AMBUSH_MIN_HUMAN_KNOCK_SEC: 0.38,
    AMBUSH_MAX_WAIT_SEC: 1.10,
    AMBUSH_BLACKOUT_SEC: 0.22,
    AMBUSH_POST_HOLD_SEC: 0.95,
    AMBUSH_HARD_MAX_SEC: 3.40,
    AMBUSH_NEXT_BANG_ACCUM: -0.35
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
 * 取り残された人間の2回目ノックを抑止すべきかを判定する
 * - 怪物がいる階で追撃化け物が背後(depth <= 0.36)まで迫った瞬間、人間のノックを止めて「一瞬の無音のタメ」を作る
 * - 怪物がいない安全階では常に false（通常通り切なくノックを続ける）
 * @param {object|null} sc
 * @param {object|null} ent
 * @returns {boolean}
 */
export function shouldSuppressHumanSecondKnock(sc, ent) {
    if (!sc || !ent || !ent.isHuman || !ent.hitGlass) return false;
    if (sc.leftBehindFateTriggered) return true;
    if (sc.ambushActive && sc.ambushAttacker) {
        return sc.ambushAttacker.depth <= PACING_CONFIG.AMBUSH_SILENCE_DEPTH;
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
    const targetLane = Number.isFinite(humanEnt.glassTargetLane) && humanEnt.glassTargetLane !== 0
        ? humanEnt.glassTargetLane
        : (targetSide === 'left' ? -0.33 : 0.33);

    // 未出現の化け物は廊下奥の暗がり(depth: 0.78・フェードイン領域)から自然に出現させる
    if (!attacker.spawned) {
        attacker.spawned = true;
        attacker.source = 'far';
        attacker.depth = PACING_CONFIG.AMBUSH_SPAWN_DEPTH;
        attacker.lane = targetLane * 0.45;
        attacker.targetLane = targetLane * 0.70;
    }

    // DROP_LURKER が天井潜伏(cling)のまま硬直するのを防ぐため即座に床這い追撃へ移行
    if (attacker.kind === ENTITY_KIND.DROP_LURKER && attacker.dropPhase !== 'rush') {
        attacker.dropPhase = 'rush';
        attacker.dropTimer = 0;
        attacker.dropYRatio = 1;
    }

    // 変貌タメ残留による硬直を防止
    attacker.revealTimer = 0;

    sc.ambushActive = true;
    sc.ambushAttacker = attacker;
    sc.ambushVictim = humanEnt;
    sc.ambushTargetSide = targetSide;
    sc.ambushTargetLane = targetLane;
    sc.ambushWaitTimer = 0;
    return true;
}

/**
 * 背後追撃中の化け物が、人間の最低ノック見せ時間(0.38s)完了前に窓へ先行到達してしまうのを防ぐクランプ
 * @param {object|null} sc
 * @param {object|null} ent
 */
export function clampAmbushAttackerDepth(sc, ent) {
    if (!isAmbushAttacker(sc, ent)) return;
    const victim = sc.ambushVictim;
    const victimKnockTime = (victim && Number.isFinite(victim.hitGlassTime))
        ? victim.hitGlassTime
        : (sc.ambushWaitTimer || 0);

    if (
        victimKnockTime < PACING_CONFIG.AMBUSH_MIN_HUMAN_KNOCK_SEC &&
        ent.depth < PACING_CONFIG.AMBUSH_HOLD_BEHIND_DEPTH
    ) {
        ent.depth = PACING_CONFIG.AMBUSH_HOLD_BEHIND_DEPTH;
    }
}

/**
 * 背後到達の瞬間に暗転＋こもった襲撃音＋人間消滅＋同じ窓の目の前への化け物瞬間配置を実行する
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

    // 暗転と同時にガラス越しにこもった鈍い衝撃＋掠れ声風ノイズを発火
    audioHorror.playLeftBehindFate(0, calcPanFromLane(targetLane));

    // 外に取り残されていた出現済み人間を全員暗闇へ消す
    const entities = sc.entities;
    for (let i = 0; i < entities.length; i++) {
        const other = entities[i];
        if (!other.entered && other.isHuman && other.spawned) {
            other.takenAway = true;
        }
    }

    // 後ろから迫った化け物を「さっきまで人間が叩いていた同じ窓の目の前」へ瞬間配置
    if (attacker && !attacker.entered) {
        attacker.spawned = true;
        attacker.depth = TIMING.ENTITY_GLASS_DEPTH;
        attacker.glassSide = side;
        attacker.glassTargetLane = targetLane;
        attacker.lane = targetLane;
        attacker.hitGlass = true;
        attacker.hitGlassTime = 0;
        // 明転直後の大音量連打被りを防ぎ、凍りつく凝視の間を確保
        attacker.bangAccum = PACING_CONFIG.AMBUSH_NEXT_BANG_ACCUM;
        attacker.revealTimer = 0;
        // 明転直後に playGlassStare が playLeftBehindFate の余韻と重なるのを防ぐ
        attacker.stareSoundPlayed = true;

        if (isMimicEntityKind(attacker.kind)) {
            attacker.revealed = true;
        }
        if (attacker.kind === ENTITY_KIND.DROP_LURKER) {
            attacker.dropPhase = 'rush';
            attacker.dropTimer = 0;
            attacker.dropYRatio = 1;
        }
        if (attacker.kind === ENTITY_KIND.SPLIT_SHADOW) {
            attacker.splitAmount = 1.0;
        }

        // BANG 型化け物の場合は暗転の裏で窓へヒビだけを刻んでおく（明転時の音被りゼロ）
        if (attacker.glassBehavior !== GLASS_BEHAVIOR.STARE) {
            let baseOffsetY = 0.44;
            if (attacker.kind === ENTITY_KIND.CEILING) {
                baseOffsetY = 0.24;
            } else if (attacker.kind === ENTITY_KIND.CRAWLER || attacker.kind === ENTITY_KIND.DROP_LURKER) {
                baseOffsetY = 0.66;
            } else if (attacker.kind === ENTITY_KIND.REAL_MIMIC) {
                baseOffsetY = 0.48;
            }
            addGlassImpact(side, true, baseOffsetY + (Math.random() - 0.5) * 0.04, Math.random() * 100);
            worldState.shakeTime = Math.max(worldState.shakeTime, 0.22);
            worldState.shakeMagnitude = Math.max(worldState.shakeMagnitude, 6);
        }
    }
}

/**
 * 乗り遅れ襲撃シーケンスおよび暗転→明転テキスト切替を毎フレーム更新する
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

    // 2. 背後追撃フェーズ：化け物を人間と同じ窓側へ寄せつつ、背後到達の瞬間で暗転発火
    if (sc.ambushActive && !sc.leftBehindFateTriggered) {
        sc.ambushWaitTimer = (Number.isFinite(sc.ambushWaitTimer) ? sc.ambushWaitTimer : 0) + dt;
        const attacker = sc.ambushAttacker;
        const victim = sc.ambushVictim;

        if (!attacker || attacker.entered) {
            sc.ambushActive = false;
            return;
        }

        // 視覚的に人間の真後ろへ回り込むレーン誘導
        if (!attacker.hitGlass && Number.isFinite(sc.ambushTargetLane)) {
            const chaseLane = sc.ambushTargetLane * 0.72;
            attacker.lane += (chaseLane - attacker.lane) * Math.min(1, dt * 6.5);
        }

        const victimKnockTime = (victim && Number.isFinite(victim.hitGlassTime))
            ? victim.hitGlassTime
            : sc.ambushWaitTimer;

        const reachedBehind = attacker.hitGlass || attacker.depth <= PACING_CONFIG.AMBUSH_TRIGGER_DEPTH;
        const timedOut = sc.ambushWaitTimer >= PACING_CONFIG.AMBUSH_MAX_WAIT_SEC;

        if ((victimKnockTime >= PACING_CONFIG.AMBUSH_MIN_HUMAN_KNOCK_SEC && reachedBehind) || timedOut) {
            executeLeftBehindAmbushStrike(sc);
        }
    }

    // 3. 暗転〜明転フェーズ：0.22s 完全暗転(lightIntensity = 0.03) → 明転時にメッセージ切替＆0.95s凝視の間
    if (sc.leftBehindFateTriggered) {
        sc.leftBehindPostTimer = (Number.isFinite(sc.leftBehindPostTimer) ? sc.leftBehindPostTimer : 0) + dt;
        if (sc.leftBehindBlackoutTimer > 0) {
            sc.leftBehindBlackoutTimer = Math.max(0, sc.leftBehindBlackoutTimer - dt);
            if (sc.leftBehindBlackoutTimer > 0) {
                worldState.lightIntensity = 0.03;
            } else {
                worldState.hud.hintText = '……外で何かが起きました';
            }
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
 * - 乗り遅れ襲撃の追撃化け物は素早く背後へ迫る(>= 0.72/s)
 * - 通常接近中の STARE 型は早送り感のない自然な歩幅詰め(>= 0.42/s)
 * - BANG 型は迫力ある突進(>= 0.56/s)、人間は必死の駆け寄り(>= 0.46/s)
 * @param {object|null} sc
 * @param {object} ent
 * @param {number} baseSpeed
 * @returns {number}
 */
export function getPostCloseEffectiveSpeed(sc, ent, baseSpeed) {
    if (worldState.state !== GAME_STATE.POST_CLOSE) {
        return baseSpeed;
    }

    if (isAmbushAttacker(sc, ent)) {
        return Math.max(PACING_CONFIG.AMBUSH_CHASE_MIN_SPEED, baseSpeed * PACING_CONFIG.AMBUSH_CHASE_MULT);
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
 * - 通常上限：TIMING.POST_CLOSE_HARD_MAX_SEC(2.65s) ／ 乗り遅れ襲撃階のみ 3.40s
 * - 乗り遅れ襲撃の追撃中(ambushActive)は暗転発火まで待機
 * - 乗り遅れ暗転発動後は 暗転(0.22s) ＋ 明転後の凍りつく凝視の間(0.95s) ＝ 1.17s を完遂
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

    // 乗り遅れ襲撃の背後追撃中または明転後0.95s凝視未了の間は発車しない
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
    shouldSuppressHumanSecondKnock,
    prepareLeftBehindAmbush,
    clampAmbushAttackerDepth,
    updateLeftBehindAmbush,
    getPostCloseEffectiveSpeed,
    shouldFinishPostClose
});