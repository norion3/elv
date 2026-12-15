/**
 * simulation.js
 * @version v2.0 (5-Axis Horror Expansion - Phase 6)
 * @changes
 *   - [v2.0] 全モジュール統一キャッシュバスターに伴い constants.js / world_state.js / audio.js / scenarios.js の参照を ?v=2 へ更新
 *   - [v2.0] 4本蛍光灯の個別制御(updateFloorLamps：allOn / farOut / midDead / sequentialOut / passOut / singleFlicker)および球切れ破裂音・蛍光灯環境ハム音量連動を実装
 *   - [v2.0] 誰も出ない部屋ドアが勝手に開閉するフェイント駆動(updateDoorFeints：ステレオ軋み音＆バタン閉鎖音付き)を実装
 *   - [v2.0] 新化け物3種(hatWoman / spiralMimic / splitShadow)の移動・擬態変貌・顔裂け進行度・固有予兆音(playPopopo / playVoidDrone)および左右ステレオパン連携を実装
 *   - [v2.0] ガラス閉鎖時の挙動を「叩きつけ(bang)」と「静かに見守る(stare：playGlassStare・ヒビ/シェイクなし静止凝視)」へ分岐
 *   - [v2.0] triggerJumpscare にて化け物別の6系統ゲームオーバー音(MONSTER_JUMPSCARE_STYLE)および演出系統別シェイク強度の連携を実装
 *   - [v1.0] (Initial Modular Architecture - Phase 6)
 *            - GRAVITYマスター設計書(v5.2.0)準拠のTier 3ゲーム進行・物理・判定モジュールを新規作成
 *            - 60Hz固定タイムステップ更新(stepSimulation)・仮想時計(simTimeMs)進行・開始待機ガード(isWaitingStart)を実装
 *            - setTimeoutを完全廃止し、ジャンプスケア＆1階脱出クリアの余韻遷移をメインループdt駆動へ統一
 *            - 同時発生主役音のWeb Audioクロック遅延分離・POST_CLOSE突進境界(0.55)整合・GCゼロ集計を実装
 *
 * 責務：ゲーム開始・階移動・到着・扉開閉・照明/電灯個別制御・ドアフェイント・エンティティ移動・擬態変貌・鉄壁防御＆ガラス演出・救助/終了判定
 */

import {
    ENTITY_KIND,
    GAME_CONFIG,
    GAME_STATE,
    GLASS_BEHAVIOR,
    JUMPSCARE_STYLE,
    LAMP_DEPTHS,
    LAMP_PATTERN,
    LIGHT_MODE,
    MONSTER_JUMPSCARE_STYLE,
    SIDE_DOOR_CONFIG,
    TIMING,
    clamp
} from './constants.js?v=2';

import {
    worldState,
    addGlassImpact,
    clearGlassImpacts,
    enqueueRescueToast,
    requestRedraw,
    resetFloorLamps,
    resetWorldState,
    setScenariosInPlace,
    triggerViewportShake
} from './world_state.js?v=2';

import { audioEngine } from './audio.js?v=2';
import { generateRunScenarios } from './scenarios.js?v=2';

/** 順次消灯（sequentialOut）の発火スケジュール（奥 index 3 → 2 → 1） */
const SEQUENTIAL_OUT_STEPS = Object.freeze([
    Object.freeze({ time: 0.60, lampIdx: 3 }),
    Object.freeze({ time: 1.30, lampIdx: 2 }),
    Object.freeze({ time: 2.00, lampIdx: 1 })
]);

/** 蛍光灯環境ハムの前回送信レベル（不要なAudioParam連続スケジュール防止用） */
let lastSentLampHumLevel = -1;

/**
 * 擬態系（人間に化けて近づく化け物）かどうかを判定する
 * @param {string} kind
 * @returns {boolean}
 */
function isMimicKind(kind) {
    return kind === ENTITY_KIND.MIMIC || kind === ENTITY_KIND.SPIRAL_MIMIC;
}

/**
 * エンティティの横位置 lane(-0.52..0.52) からステレオ定位パン(-0.75..0.75)を算出する
 * @param {number} lane
 * @returns {number}
 */
function calcPanFromLane(lane) {
    return clamp((Number.isFinite(lane) ? lane : 0) * 1.15, -0.75, 0.75);
}

/**
 * 部屋ドアキーからステレオ定位パンを算出する
 * @param {string} doorKey
 * @returns {number}
 */
function calcPanFromDoor(doorKey) {
    const cfg = SIDE_DOOR_CONFIG[doorKey];
    return cfg ? calcPanFromLane(cfg.lane) : 0;
}

/**
 * 現在の4本蛍光灯と全体照明から環境ハムの実効レベル(0..1)を算出する
 * @returns {number}
 */
function computeLampHumLevel() {
    const states = worldState.lampStates;
    const avgLamp = (states[0] + states[1] + states[2] + states[3]) * 0.25;
    const baseLight = clamp(worldState.lightIntensity, 0.1, 1.0);
    return clamp(avgLamp * baseLight, 0, 1);
}

/**
 * 新しいプレイ（50階→1階）を開始する
 * - 一元パージ関数(resetWorldState)で全状態・配列・プールを初期化してから開始
 */
export function startNewRun() {
    audioEngine.stopAllLoops();
    lastSentLampHumLevel = -1;
    resetWorldState(GAME_STATE.MOVING);
    worldState.isWaitingStart = false;
    worldState.isStaticRest = false;
    worldState.needsStaticRedraw = true;

    const scenarios = generateRunScenarios();
    setScenariosInPlace(scenarios);
    beginMovingToNextFloor();
}

/**
 * 「閉」ボタン押下リクエストを処理する
 * - 扉が開放中(OPENING)または開放済み(OPEN)のときのみ受理
 * @returns {boolean} 受理された場合 true
 */
export function requestCloseDoor() {
    if (worldState.isWaitingStart) return false;
    if (worldState.state !== GAME_STATE.OPEN && worldState.state !== GAME_STATE.OPENING) {
        return false;
    }

    audioEngine.playButtonClick(0);
    // クリック音とスライド音の0ms衝突を避けるため40msクロック遅延分離
    audioEngine.playDoorSlide(false, 0.04);

    worldState.state = GAME_STATE.CLOSING;
    worldState.stateTimer = 0;
    worldState.hud.closeBtnEnabled = false;
    worldState.hud.hintText = '扉を閉めています…';
    requestRedraw();
    return true;
}

/**
 * 次の停車階（または1階）へ向けて降下を開始する
 */
function beginMovingToNextFloor() {
    // 停車階の蛍光灯ハムを確実に停止
    audioEngine.stopLampHum();
    lastSentLampHumLevel = -1;

    // 直前の階の廊下＆張り付いた怪異を、降下開始時にガラス越しに上へ流し去るため退避
    worldState.prevScenario = worldState.currentScenario;
    worldState.scenarioIdx++;
    worldState.state = GAME_STATE.MOVING;
    worldState.stateTimer = 0;
    worldState.movingElapsed = 0;
    worldState.shaftScrollY = 0;
    worldState.floorMoveAccum = 0;
    worldState.doorOpen = 0;
    worldState.isStaticRest = false;

    const hasNextScenario = worldState.scenarioIdx < worldState.scenarios.length;
    const targetFloor = hasNextScenario
        ? worldState.scenarios[worldState.scenarioIdx].floor
        : GAME_CONFIG.GOAL_FLOOR;
    worldState.targetFloor = targetFloor;

    worldState.hud.closeBtnEnabled = false;
    worldState.hud.lampMode = 'moving';
    worldState.hud.dirArrowActive = true;
    worldState.hud.hintText = targetFloor === GAME_CONFIG.GOAL_FLOOR
        ? '1階へ移動中…'
        : '次の階へ移動中…';

    audioEngine.startElevatorHum();
    requestRedraw();
}

/**
 * 目標階（停車階または1階）へ到着したときの遷移処理
 */
function arriveAtFloor() {
    audioEngine.stopElevatorHum();
    audioEngine.stopLampHum();
    lastSentLampHumLevel = -1;
    audioEngine.playDing(0);
    worldState.hud.dirArrowActive = false;

    // 1階到達ならクリア演出へ移行
    if (worldState.scenarioIdx >= worldState.scenarios.length) {
        worldState.currentDisplayFloor = GAME_CONFIG.GOAL_FLOOR;
        worldState.prevScenario = null;
        worldState.currentScenario = null;
        worldState.state = GAME_STATE.CLEAR;
        worldState.stateTimer = 0;
        worldState.arrivalSunlight = 0;
        worldState.modalShown = false;
        worldState.isStaticRest = false;

        // 到着ベル→扉スライド→安堵コードをWeb Audioクロックで分離再生
        audioEngine.playDoorSlide(true, 0.08);
        audioEngine.playClearChord(0.18);

        worldState.hud.closeBtnEnabled = false;
        worldState.hud.lampMode = 'clear';
        worldState.hud.hintText = '1階に到着しました';
        requestRedraw();
        return;
    }

    // 通常停車階へ到着
    const scenario = worldState.scenarios[worldState.scenarioIdx];
    worldState.prevScenario = null;
    worldState.currentScenario = scenario;
    worldState.currentDisplayFloor = scenario.floor;
    worldState.lightMode = scenario.lightMode;
    worldState.lightIntensity = 1.0;
    resetFloorLamps(scenario.lampPattern);

    worldState.state = GAME_STATE.OPENING;
    worldState.stateTimer = 0;
    worldState.openElapsed = 0;
    worldState.heartbeatTimer = 0;
    clearGlassImpacts();

    // 到着ベル直後に扉スライド音を重ねずに分離再生＆蛍光灯環境ハム開始
    audioEngine.playDoorSlide(true, 0.08);
    const initialHum = computeLampHumLevel();
    lastSentLampHumLevel = initialHum;
    audioEngine.startLampHum(initialHum);

    worldState.hud.closeBtnEnabled = true;
    worldState.hud.lampMode = 'open';
    worldState.hud.hintText = '人間を乗せて「閉」を押す';
    requestRedraw();
}

/**
 * 化け物がエレベーター内へ侵入した瞬間の6系統ジャンプスケア開始
 * @param {object} entity
 */
function triggerJumpscare(entity) {
    worldState.state = GAME_STATE.JUMPSCARE;
    worldState.jumpscareEntity = entity;
    worldState.jumpscareTimer = 0;
    worldState.modalShown = false;
    worldState.isStaticRest = false;

    worldState.hud.closeBtnEnabled = false;
    worldState.hud.dirArrowActive = false;

    audioEngine.stopElevatorHum();
    audioEngine.stopLampHum();
    lastSentLampHumLevel = -1;

    const style = MONSTER_JUMPSCARE_STYLE[entity.kind] || JUMPSCARE_STYLE.BITE;
    audioEngine.playJumpscare(0, style);

    // 演出系統に応じた画面シェイク強度（静の恐怖は控えめ、襲撃系は強振動）
    if (style === JUMPSCARE_STYLE.PALE_SMILE) {
        worldState.shakeTime = 0.25;
        worldState.shakeMagnitude = 4;
    } else if (style === JUMPSCARE_STYLE.BLACKOUT_PEEK) {
        worldState.shakeTime = 0.45;
        worldState.shakeMagnitude = 7;
    } else {
        worldState.shakeTime = 1.1;
        worldState.shakeMagnitude = 16;
    }
    requestRedraw();
}

/**
 * 扉が完全に閉まりきった瞬間の記録・ガラス激突／見守り余韻の決定
 */
function onDoorFullyClosed() {
    const sc = worldState.currentScenario;
    if (!sc) {
        beginMovingToNextFloor();
        return;
    }

    // この階の救助記録をインプレース追加
    const missed = Math.max(0, sc.totalHumans - sc.rescuedOnFloor);
    worldState.floorLogs.push({
        floor: sc.floor,
        total: sc.totalHumans,
        rescued: sc.rescuedOnFloor,
        missed,
        note: sc.note
    });

    // 毎フレーム/遷移時の配列生成を避け、ループで近接・到達状況を集計
    const entities = sc.entities;
    let alreadyHit = false;
    let hasApproaching = false;
    let minApproachingDepth = 99;

    for (let i = 0; i < entities.length; i++) {
        const ent = entities[i];
        if (ent.hitGlass) {
            alreadyHit = true;
        } else if (
            ent.spawned &&
            !ent.entered &&
            ent.depth < TIMING.POST_CLOSE_APPROACH_DEPTH
        ) {
            hasApproaching = true;
            if (ent.depth < minApproachingDepth) {
                minApproachingDepth = ent.depth;
            }
        }
    }

    worldState.state = GAME_STATE.POST_CLOSE;
    worldState.stateTimer = 0;

    if (alreadyHit) {
        worldState.postCloseDuration = TIMING.POST_CLOSE_ALREADY_HIT_SEC;
    } else if (hasApproaching) {
        const computed = minApproachingDepth * 2.1 + 0.55;
        worldState.postCloseDuration = clamp(
            computed,
            TIMING.POST_CLOSE_MIN_SEC,
            TIMING.POST_CLOSE_MAX_SEC
        );
    } else {
        worldState.postCloseDuration = TIMING.POST_CLOSE_DEFAULT_SEC;
    }
}

/**
 * 締め出された化け物・人間が強化ガラス窓へ到達した瞬間の演出処理
 * - bang：ガラスへ叩きつけ（重低音衝撃＋ヒビ＋画面シェイク）
 * - stare：叩かずにガラス前でピタッと止まり、静かにこちらを見守る（不協和気配音のみ）
 * @param {object} ent
 */
function onEntityHitGlass(ent) {
    const pan = calcPanFromLane(ent.lane);
    const isStare = ent.isMonster && ent.glassBehavior === GLASS_BEHAVIOR.STARE;

    if (isStare) {
        if (!ent.stareSoundPlayed) {
            ent.stareSoundPlayed = true;
            audioEngine.playGlassStare(0, pan);
        }
        worldState.hud.hintText = '化け物を防ぎました！';
        return;
    }

    audioEngine.playGlassImpact(ent.isMonster, 0, pan);

    const side = ent.lane < 0 ? 'left' : 'right';
    let baseOffsetY = 0.44;
    if (ent.kind === ENTITY_KIND.CEILING) {
        baseOffsetY = 0.24;
    } else if (ent.kind === ENTITY_KIND.CRAWLER) {
        baseOffsetY = 0.66;
    }
    const offsetY = baseOffsetY + (Math.random() - 0.5) * 0.06;
    addGlassImpact(side, ent.isMonster, offsetY, Math.random() * 100);

    if (ent.isMonster) {
        worldState.shakeTime = 0.42;
        worldState.shakeMagnitude = 11;
        triggerViewportShake();
        worldState.hud.hintText = '化け物を防ぎました！';
    } else {
        worldState.shakeTime = 0.16;
        worldState.shakeMagnitude = 3.5;
        worldState.hud.hintText = '人間が外に残りました…';
    }
}

/**
 * 停車中フロアの全体照明揺らぎを更新（仮想経過時間 openElapsed ベース）
 * @param {object} sc
 */
function updateLighting(sc) {
    const mode = sc.lightMode;
    const t = worldState.openElapsed;

    if (mode === LIGHT_MODE.NORMAL) {
        worldState.lightIntensity = 0.92 + Math.sin(t * 20) * 0.02;
    } else if (mode === LIGHT_MODE.DIM) {
        worldState.lightIntensity = 0.52 + Math.sin(t * 9) * 0.04;
    } else if (mode === LIGHT_MODE.FLICKER) {
        const n = Math.sin(t * 37) * Math.sin(t * 13.7);
        worldState.lightIntensity = n > 0.55 ? 0.22 : (0.78 + Math.random() * 0.12);
    } else if (mode === LIGHT_MODE.RED_EMERGENCY) {
        worldState.lightIntensity = 0.65 + Math.sin(t * 4.5) * 0.28;
    } else if (mode === LIGHT_MODE.BLACKOUT_FLICKER) {
        const cycle = t % 1.35;
        worldState.lightIntensity = (cycle < 0.24 || (cycle > 0.34 && cycle < 0.48)) ? 0.92 : 0.12;
    } else {
        worldState.lightIntensity = 0.92;
    }
}

/**
 * 4本蛍光灯の個別点灯・球切れ・通過消灯を更新し、蛍光灯環境ハム音量と同期する
 * @param {object} sc
 */
function updateFloorLamps(sc) {
    const pattern = worldState.lampPattern;
    const states = worldState.lampStates;
    const burned = worldState.lampBurnedOut;
    const t = worldState.openElapsed;

    if (pattern === LAMP_PATTERN.MID_DEAD) {
        states[0] = 0.95;
        states[1] = 0.08;
        const flick = Math.sin(t * 29) * Math.sin(t * 11.3);
        states[2] = flick > 0.48 ? 0.14 : 0.88;
        states[3] = 0.85;
    } else if (pattern === LAMP_PATTERN.SINGLE_FLICKER) {
        states[0] = 0.42;
        const flick = Math.sin(t * 34) * Math.sin(t * 15.1);
        states[1] = flick > 0.35 ? 0.12 : 0.96;
        states[2] = 0.32;
        states[3] = 0.22;
    } else if (pattern === LAMP_PATTERN.SEQUENTIAL_OUT) {
        // 奥から順番にパチッ！と球切れ（0.6s → 1.3s → 2.0s）
        while (worldState.lampSeqFiredCount < SEQUENTIAL_OUT_STEPS.length) {
            const step = SEQUENTIAL_OUT_STEPS[worldState.lampSeqFiredCount];
            if (t >= step.time) {
                worldState.lampSeqFiredCount++;
                if (!burned[step.lampIdx]) {
                    burned[step.lampIdx] = true;
                    states[step.lampIdx] = 0;
                    audioEngine.playLampBurnout(0);
                }
            } else {
                break;
            }
        }
        // 手前の残り1本だけ不安定に微弱揺らぎ
        if (!burned[0]) {
            states[0] = 0.86 + Math.sin(t * 24) * 0.06;
        }
    } else if (pattern === LAMP_PATTERN.PASS_OUT) {
        // 出現済み化け物が各蛍光灯の奥行きを通過した瞬間に真上の蛍光灯が「パチッ！」と切れる
        const entities = sc.entities;
        for (let i = 0; i < entities.length; i++) {
            const ent = entities[i];
            if (!ent.spawned || ent.entered || !ent.isMonster) continue;
            for (let lampIdx = 3; lampIdx >= 0; lampIdx--) {
                if (!burned[lampIdx] && ent.depth <= LAMP_DEPTHS[lampIdx]) {
                    burned[lampIdx] = true;
                    states[lampIdx] = 0;
                    audioEngine.playLampBurnout(0);
                }
            }
        }
    }

    // 点灯率に連動した蛍光灯バラスト環境ハムの滑らか更新（全消灯で無音へ）
    const nextHum = computeLampHumLevel();
    if (Math.abs(nextHum - lastSentLampHumLevel) >= 0.03) {
        lastSentLampHumLevel = nextHum;
        audioEngine.setLampHumLevel(nextHum);
    }
}

/**
 * 誰も出てこない部屋ドアが勝手に開いたり閉まったりするフェイントイベントを更新する
 * @param {object} sc
 * @param {number} dt
 */
function updateDoorFeints(sc, dt) {
    const feints = sc.doorFeints;
    if (!feints || feints.length === 0) return;

    const isPostClose = (worldState.state === GAME_STATE.POST_CLOSE);

    for (let i = 0; i < feints.length; i++) {
        const f = feints[i];
        if (f.phase === 'done') continue;

        if (f.phase === 'idle') {
            if (isPostClose) continue;
            if (worldState.openElapsed >= f.startTime) {
                f.phase = 'opening';
                f.timer = 0;
                audioEngine.playSideDoorCreak(0, calcPanFromDoor(f.door));
            }
            continue;
        }

        if (f.phase === 'opening') {
            const cur = sc.doorStates[f.door] || 0;
            const next = Math.min(f.peakOpen, cur + dt * 3.4);
            sc.doorStates[f.door] = next;
            if (next >= f.peakOpen) {
                f.phase = 'holding';
                f.timer = 0;
            }
            continue;
        }

        if (f.phase === 'holding') {
            f.timer += dt;
            if (f.timer >= f.holdSec) {
                f.phase = 'closing';
            }
            continue;
        }

        if (f.phase === 'closing') {
            const cur = sc.doorStates[f.door] || 0;
            const closeSpeed = f.slam ? 7.5 : 3.2;
            const next = Math.max(0, cur - dt * closeSpeed);
            sc.doorStates[f.door] = next;
            if (next <= 0) {
                f.phase = 'done';
                if (f.slam) {
                    audioEngine.playDoorSlam(0, calcPanFromDoor(f.door));
                }
            }
        }
    }
}

/**
 * 現在フロアに配置された全エンティティの移動・変貌・ドア開閉・固有予兆音・救助/衝突判定を更新
 * @param {object} sc
 * @param {number} dt 固定ステップ秒(1/60)
 */
function updateEntities(sc, dt) {
    const entities = sc.entities;
    let closestMonsterDist = 99;

    // 扉が「閉まりつつある途中(0.42未満)」または「完全閉鎖直後」は鉄壁ガード成立
    const isDoorBlocking =
        (worldState.state === GAME_STATE.POST_CLOSE) ||
        (worldState.state === GAME_STATE.CLOSING && worldState.doorOpen < TIMING.DOOR_BLOCK_OPEN_THRESHOLD);

    for (let i = 0; i < entities.length; i++) {
        const ent = entities[i];
        if (ent.entered) continue;

        // すでにガラス窓前へ到達済みの演出更新（bang vs stare 分岐）
        if (ent.hitGlass) {
            ent.hitGlassTime += dt;
            if (ent.isMonster && ent.glassBehavior === GLASS_BEHAVIOR.STARE) {
                // 静かに見守る化け物：叩かずに窓の外でピタッと静止
                continue;
            }
            ent.phase += dt * (ent.isMonster ? 22 : 12);
            ent.bangAccum += dt;
            // 張り付いた直後にもう一度「ドンッ！」と叩く演出
            if (ent.bangAccum >= 0.48 && ent.hitGlassTime < 1.1) {
                ent.bangAccum = 0;
                audioEngine.playGlassImpact(ent.isMonster, 0, calcPanFromLane(ent.lane));
                if (ent.isMonster) {
                    worldState.shakeTime = 0.22;
                    worldState.shakeMagnitude = 7;
                }
            }
            continue;
        }

        // 出現待機チェック（扉が完全に閉まった後の新規出現は抑止）
        if (!ent.spawned) {
            if (worldState.state === GAME_STATE.POST_CLOSE) continue;
            if (worldState.openElapsed >= ent.delay) {
                ent.spawned = true;
                if (SIDE_DOOR_CONFIG[ent.source]) {
                    audioEngine.playSideDoorCreak(0, calcPanFromDoor(ent.source));
                }
            } else {
                continue;
            }
        }

        // 左右6枚の部屋ドア開閉アニメーション＆廊下中央寄りへのレーン合流
        if (SIDE_DOOR_CONFIG[ent.source]) {
            const curDoor = sc.doorStates[ent.source] || 0;
            sc.doorStates[ent.source] = Math.min(1, curDoor + dt * 3.8);
            ent.lane += (ent.targetLane - ent.lane) * Math.min(1, dt * 3.2);
        }

        const pan = calcPanFromLane(ent.lane);

        // 擬態系（mimic / spiralMimic）が近づいて正体を現す瞬間
        if (isMimicKind(ent.kind) && !ent.revealed && ent.depth <= ent.revealDepth) {
            ent.revealed = true;
            ent.revealTimer = 0.28; // 首が折れる／渦が開く一瞬のタメ（視認しやすく）
            ent.speed = 0.25;       // 変貌後も確実に「閉」で間に合う適正スピード
            ent.glitchTimer = 0.35;
            if (worldState.state !== GAME_STATE.POST_CLOSE) {
                audioEngine.playTransformHorror(0);
                if (ent.kind === ENTITY_KIND.SPIRAL_MIMIC) {
                    audioEngine.playVoidDrone(clamp(1 - ent.depth, 0.2, 1), 0.12, pan);
                }
                worldState.shakeTime = 0.20;
                worldState.shakeMagnitude = 5;
            }
        }

        // 顔が裂ける化け物（splitShadow）の接近に応じた縦裂け進行度
        if (ent.kind === ENTITY_KIND.SPLIT_SHADOW) {
            ent.splitAmount = clamp((0.76 - ent.depth) / 0.42, 0, 1);
        }

        if (ent.glitchTimer > 0) {
            ent.glitchTimer = Math.max(0, ent.glitchTimer - dt);
        }

        // 移動処理
        if (ent.revealTimer > 0) {
            ent.revealTimer = Math.max(0, ent.revealTimer - dt);
        } else {
            let speedMult = 1.0;
            if (isMimicKind(ent.kind) && ent.revealed) {
                // カクカクと不気味な歩調
                speedMult = ((((worldState.openElapsed * 12) | 0) % 3) === 0) ? 0.55 : 1.22;
            }
            // 扉を閉めた直後、すぐ外にいる相手(depth < 0.55)は確実にガラスへ到達するよう勢いよく突進
            if (worldState.state === GAME_STATE.POST_CLOSE && ent.depth < TIMING.POST_CLOSE_APPROACH_DEPTH) {
                speedMult *= 1.65;
            }
            ent.depth -= ent.speed * speedMult * dt;
            const phaseRate = (ent.kind === ENTITY_KIND.CRAWLER || ent.kind === ENTITY_KIND.CEILING) ? 14 : 8.5;
            ent.phase += dt * phaseRate;
        }

        const proximity = clamp(1 - ent.depth, 0, 1);
        const postCloseAtten = (worldState.state === GAME_STATE.POST_CLOSE) ? 0.5 : 1.0;

        // 新化け物固有の予兆サウンド（白い帽子：ポ…ポ…／渦顔・顔裂け：空間歪みうなり）
        if (ent.depth > 0.08 && ent.depth < 0.96) {
            if (ent.kind === ENTITY_KIND.HAT_WOMAN) {
                ent.cueTimer -= dt;
                if (ent.cueTimer <= 0) {
                    audioEngine.playPopopo(proximity * postCloseAtten, 0, pan);
                    ent.cueTimer = 0.72 + Math.random() * 0.28;
                }
            } else if (
                (ent.kind === ENTITY_KIND.SPIRAL_MIMIC && ent.revealed) ||
                (ent.kind === ENTITY_KIND.SPLIT_SHADOW && ent.splitAmount > 0.15)
            ) {
                ent.cueTimer -= dt;
                if (ent.cueTimer <= 0) {
                    audioEngine.playVoidDrone(proximity * postCloseAtten, 0, pan);
                    ent.cueTimer = 0.95 + Math.random() * 0.35;
                }
            }
        }

        // 足音生成（左右ステレオパン付き・浮遊系 ghost / splitShadow は無音）
        const stepRate = (ent.kind === ENTITY_KIND.CRAWLER)
            ? 13
            : (ent.kind === ENTITY_KIND.HAT_WOMAN ? 5.5 : 7.5);
        ent.stepAccum += dt * ent.speed * stepRate;
        if (ent.stepAccum >= 1.0 && ent.depth > 0.08 && ent.depth < 0.96) {
            ent.stepAccum -= 1.0;
            const soundKind = (isMimicKind(ent.kind) && !ent.revealed)
                ? ENTITY_KIND.HUMAN
                : ent.kind;
            if (soundKind !== ENTITY_KIND.GHOST && soundKind !== ENTITY_KIND.SPLIT_SHADOW) {
                audioEngine.playFootstep(soundKind, proximity * postCloseAtten, 0, pan);
            }
        }

        if (ent.isMonster && (!isMimicKind(ent.kind) || ent.revealed)) {
            if (ent.depth < closestMonsterDist) {
                closestMonsterDist = ent.depth;
            }
        }

        // エレベーター入口到達判定（depth <= 0.055）
        if (ent.depth <= TIMING.ENTITY_ENTRY_DEPTH) {
            if (!isDoorBlocking && worldState.doorOpen >= TIMING.DOOR_BLOCK_OPEN_THRESHOLD) {
                // 扉が開いている → 乗車または化け物侵入
                ent.entered = true;
                if (ent.isMonster) {
                    triggerJumpscare(ent);
                    return;
                } else {
                    worldState.rescuedTotal++;
                    sc.rescuedOnFloor++;
                    audioEngine.playRescue(0);
                    enqueueRescueToast(ent.style.role);
                }
            } else {
                // 鉄壁の扉にブロックされ、強化ガラス窓の外側へ到達（bang=激突 / stare=静見守り）
                ent.depth = TIMING.ENTITY_GLASS_DEPTH;
                ent.hitGlass = true;
                ent.hitGlassTime = 0;
                ent.bangAccum = 0;
                if (isMimicKind(ent.kind)) {
                    ent.revealed = true;
                } else if (ent.kind === ENTITY_KIND.SPLIT_SHADOW) {
                    ent.splitAmount = 1.0;
                }
                onEntityHitGlass(ent);
            }
        }
    }

    // 化け物接近時の心臓の鼓動演出
    if (
        closestMonsterDist < 0.65 &&
        worldState.state !== GAME_STATE.CLOSING &&
        worldState.state !== GAME_STATE.POST_CLOSE
    ) {
        worldState.heartbeatTimer -= dt;
        if (worldState.heartbeatTimer <= 0) {
            const intensity = Math.min(1, (0.72 - closestMonsterDist) * 1.5);
            audioEngine.playHeartbeat(intensity, 0);
            worldState.heartbeatTimer = Math.max(0.36, closestMonsterDist * 1.2);
        }
    }
}

/**
 * 60Hz基準 固定タイムステップ更新関数（メインループのアキュムレータから 1/60 秒刻みで呼ばれる）
 * @param {number} [dtSec=TIMING.FIXED_DT_SEC]
 */
export function stepSimulation(dtSec = TIMING.FIXED_DT_SEC) {
    const dt = Number.isFinite(dtSec) && dtSec > 0 ? dtSec : TIMING.FIXED_DT_SEC;

    // 画面シェイク減衰（全ステート共通）
    if (worldState.shakeTime > 0) {
        worldState.shakeTime = Math.max(0, worldState.shakeTime - dt);
    }

    // 開始待機中・タイトル・ゲームオーバー静止中は進行・判定を完全停止（設計書 第3章 3.4）
    if (
        worldState.isWaitingStart ||
        worldState.state === GAME_STATE.TITLE ||
        worldState.state === GAME_STATE.GAMEOVER
    ) {
        if (worldState.shakeTime <= 0) {
            worldState.isStaticRest = true;
        }
        return;
    }

    // ゲーム内仮想時計を加算（iPhone BG復帰の壁時計ギャップに影響されない）
    worldState.simTimeMs += dt * 1000;

    // 1. ジャンプスケア余韻（setTimeout廃止・メインループdt駆動）
    if (worldState.state === GAME_STATE.JUMPSCARE) {
        worldState.jumpscareTimer += dt;
        if (worldState.jumpscareTimer >= TIMING.JUMPSCARE_SEC && !worldState.modalShown) {
            worldState.modalShown = true;
            worldState.state = GAME_STATE.GAMEOVER;
            worldState.uiTriggers.pendingModal = 'GAMEOVER';
            worldState.isStaticRest = true;
            requestRedraw();
        }
        return;
    }

    // 2. 1階到着・脱出クリア余韻（setTimeout廃止・メインループdt駆動）
    if (worldState.state === GAME_STATE.CLEAR) {
        worldState.stateTimer += dt;
        worldState.doorOpen = Math.min(1, worldState.doorOpen + dt / TIMING.CLEAR_DOOR_OPEN_SEC);
        worldState.arrivalSunlight = Math.min(1, worldState.arrivalSunlight + dt / TIMING.CLEAR_SUNLIGHT_SEC);

        if (worldState.stateTimer >= TIMING.CLEAR_MODAL_DELAY_SEC && !worldState.modalShown) {
            worldState.modalShown = true;
            worldState.uiTriggers.pendingModal = 'CLEAR';
            requestRedraw();
        }
        // 扉全開・朝日最大・モーダル表示済み・シェイク終了後は省電力静止へ移行
        if (
            worldState.modalShown &&
            worldState.doorOpen >= 1 &&
            worldState.arrivalSunlight >= 1 &&
            worldState.shakeTime <= 0
        ) {
            worldState.isStaticRest = true;
        }
        return;
    }

    // 3. 階移動中（LEDカウントダウン＋ガラス越しシャフトスクロール）
    if (worldState.state === GAME_STATE.MOVING) {
        worldState.stateTimer += dt;
        worldState.movingElapsed += dt;

        const vh = Math.max(300, worldState.viewHeight || 0);
        const scrollSpeed = Math.min(vh * 2.8, vh * (0.9 + worldState.movingElapsed * 4.2));
        worldState.shaftScrollY += scrollSpeed * dt;

        // 直前フロアでガラス前にいた相手がいれば遠ざかる間も経過時間を継続
        const prevSc = worldState.prevScenario;
        if (prevSc && worldState.shaftScrollY < vh * 1.25) {
            const prevEnts = prevSc.entities;
            for (let i = 0; i < prevEnts.length; i++) {
                if (prevEnts[i].hitGlass) {
                    prevEnts[i].hitGlassTime += dt;
                }
            }
        }

        worldState.floorMoveAccum += dt;
        if (worldState.floorMoveAccum >= TIMING.FLOOR_STEP_SEC) {
            worldState.floorMoveAccum -= TIMING.FLOOR_STEP_SEC;
            if (worldState.currentDisplayFloor > worldState.targetFloor) {
                worldState.currentDisplayFloor--;
            } else {
                arriveAtFloor();
            }
        }
        return;
    }

    // 4. 扉開放中 / 開放状態 / 閉鎖中 / 閉鎖直後のガラス越し観察タイム
    if (worldState.state === GAME_STATE.OPENING) {
        worldState.doorOpen = Math.min(1, worldState.doorOpen + dt / TIMING.DOOR_OPEN_SEC);
        if (worldState.doorOpen >= 1) {
            worldState.state = GAME_STATE.OPEN;
        }
    } else if (worldState.state === GAME_STATE.CLOSING) {
        worldState.doorOpen = Math.max(0, worldState.doorOpen - dt / TIMING.DOOR_CLOSE_SEC);
        if (worldState.doorOpen <= 0) {
            onDoorFullyClosed();
            return;
        }
    } else if (worldState.state === GAME_STATE.POST_CLOSE) {
        worldState.stateTimer += dt;
        if (worldState.stateTimer >= worldState.postCloseDuration) {
            beginMovingToNextFloor();
            return;
        }
    }

    // 5. 現在フロアの照明・4本蛍光灯・部屋ドアフェイント・全エンティティを更新
    const sc = worldState.currentScenario;
    if (sc) {
        worldState.openElapsed += dt;
        updateLighting(sc);
        updateDoorFeints(sc, dt);
        updateEntities(sc, dt);
        updateFloorLamps(sc);
    }
}