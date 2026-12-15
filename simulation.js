/**
 * simulation.js
 * @version v1.0 (Initial Modular Architecture - Phase 6)
 * @changes
 *   - GRAVITYマスター設計書(v5.2.0)準拠のTier 3ゲーム進行・物理・判定モジュールを新規作成
 *   - 60Hz固定タイムステップ更新(stepSimulation)・仮想時計(simTimeMs)進行・開始待機ガード(isWaitingStart)を実装
 *   - setTimeoutを完全廃止し、ジャンプスケア＆1階脱出クリアの余韻遷移をメインループdt駆動へ統一
 *   - 同時発生主役音のWeb Audioクロック遅延分離・POST_CLOSE突進境界(0.55)整合・GCゼロ集計を実装
 *
 * 責務：ゲーム開始・階移動・到着・扉開閉・照明変動・エンティティ移動・擬態変貌・鉄壁防御＆ガラス激突・救助/終了判定
 */

import {
    ENTITY_KIND,
    GAME_CONFIG,
    GAME_STATE,
    LIGHT_MODE,
    SIDE_DOOR_CONFIG,
    TIMING,
    clamp
} from './constants.js?v=1';

import {
    worldState,
    addGlassImpact,
    clearGlassImpacts,
    enqueueRescueToast,
    requestRedraw,
    resetWorldState,
    setScenariosInPlace,
    triggerViewportShake
} from './world_state.js?v=1';

import { audioEngine } from './audio.js?v=1';
import { generateRunScenarios } from './scenarios.js?v=1';

/**
 * 新しいプレイ（50階→1階）を開始する
 * - 一元パージ関数(resetWorldState)で全状態・配列・プールを初期化してから開始
 */
export function startNewRun() {
    audioEngine.stopAllLoops();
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

    worldState.state = GAME_STATE.OPENING;
    worldState.stateTimer = 0;
    worldState.openElapsed = 0;
    worldState.heartbeatTimer = 0;
    clearGlassImpacts();

    // 到着ベル直後に扉スライド音を重ねずに分離再生
    audioEngine.playDoorSlide(true, 0.08);

    worldState.hud.closeBtnEnabled = true;
    worldState.hud.lampMode = 'open';
    worldState.hud.hintText = '人間を乗せて「閉」を押す';
    requestRedraw();
}

/**
 * 化け物がエレベーター内へ侵入した瞬間のジャンプスケア開始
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
    audioEngine.playJumpscare(0);

    worldState.shakeTime = 1.1;
    worldState.shakeMagnitude = 16;
    requestRedraw();
}

/**
 * 扉が完全に閉まりきった瞬間の記録・ガラス激突余韻の決定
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

    // 毎フレーム/遷移時の配列生成を避け、ループで近接・激突状況を集計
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
 * 締め出された化け物・人間が強化ガラス窓へ激突した瞬間の演出処理
 * @param {object} ent
 */
function onEntityHitGlass(ent) {
    audioEngine.playGlassImpact(ent.isMonster, 0);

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
 * 停車中フロアの照明揺らぎを更新（仮想経過時間 openElapsed ベース）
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
 * 現在フロアに配置された全エンティティの移動・変貌・ドア開閉・救助/衝突判定を更新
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

        // すでにガラス窓へ激突・張り付き済みの演出更新
        if (ent.hitGlass) {
            ent.hitGlassTime += dt;
            ent.phase += dt * (ent.isMonster ? 22 : 12);
            ent.bangAccum += dt;
            // 張り付いた直後にもう一度「ドンッ！」と叩く演出
            if (ent.bangAccum >= 0.48 && ent.hitGlassTime < 1.1) {
                ent.bangAccum = 0;
                audioEngine.playGlassImpact(ent.isMonster, 0);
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
                    audioEngine.playSideDoorCreak(0);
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

        // 擬態（mimic）が近づいて正体を現す瞬間
        if (ent.kind === ENTITY_KIND.MIMIC && !ent.revealed && ent.depth <= ent.revealDepth) {
            ent.revealed = true;
            ent.revealTimer = 0.28; // 首が折れる一瞬のタメ（視認しやすく）
            ent.speed = 0.25;       // 変貌後も確実に「閉」で間に合う適正スピード
            ent.glitchTimer = 0.35;
            if (worldState.state !== GAME_STATE.POST_CLOSE) {
                audioEngine.playTransformHorror(0);
                worldState.shakeTime = 0.20;
                worldState.shakeMagnitude = 5;
            }
        }

        if (ent.glitchTimer > 0) {
            ent.glitchTimer = Math.max(0, ent.glitchTimer - dt);
        }

        // 移動処理
        if (ent.revealTimer > 0) {
            ent.revealTimer = Math.max(0, ent.revealTimer - dt);
        } else {
            let speedMult = 1.0;
            if (ent.kind === ENTITY_KIND.MIMIC && ent.revealed) {
                // カクカクと不気味な歩調
                speedMult = ((((worldState.openElapsed * 12) | 0) % 3) === 0) ? 0.55 : 1.22;
            }
            // 扉を閉めた直後、すぐ外にいる相手(depth < 0.55)は確実にガラスへ激突するよう勢いよく突進
            if (worldState.state === GAME_STATE.POST_CLOSE && ent.depth < TIMING.POST_CLOSE_APPROACH_DEPTH) {
                speedMult *= 1.65;
            }
            ent.depth -= ent.speed * speedMult * dt;
            const phaseRate = (ent.kind === ENTITY_KIND.CRAWLER || ent.kind === ENTITY_KIND.CEILING) ? 14 : 8.5;
            ent.phase += dt * phaseRate;
        }

        // 足音生成
        const proximity = Math.max(0, 1 - ent.depth);
        const stepRate = (ent.kind === ENTITY_KIND.CRAWLER) ? 13 : 7.5;
        ent.stepAccum += dt * ent.speed * stepRate;
        if (ent.stepAccum >= 1.0 && ent.depth > 0.08 && ent.depth < 0.96) {
            ent.stepAccum -= 1.0;
            const soundKind = (ent.kind === ENTITY_KIND.MIMIC && !ent.revealed)
                ? ENTITY_KIND.HUMAN
                : ent.kind;
            if (soundKind !== ENTITY_KIND.GHOST) {
                const postCloseAtten = (worldState.state === GAME_STATE.POST_CLOSE) ? 0.5 : 1.0;
                audioEngine.playFootstep(soundKind, proximity * postCloseAtten, 0);
            }
        }

        if (ent.isMonster && (ent.kind !== ENTITY_KIND.MIMIC || ent.revealed)) {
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
                // 鉄壁の扉にブロックされ、強化ガラス窓の外側へ「ドンッ！！」と激突
                ent.depth = TIMING.ENTITY_GLASS_DEPTH;
                ent.hitGlass = true;
                ent.hitGlassTime = 0;
                ent.bangAccum = 0;
                // 擬態が未変貌のままガラスにぶつかった場合、窓越しに正体をむき出しにする
                if (ent.kind === ENTITY_KIND.MIMIC) {
                    ent.revealed = true;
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

        // 直前フロアでガラスに張り付いていた相手がいれば遠ざかる間も震え継続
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

    // 5. 現在フロアの照明と全エンティティを更新（閉鎖後もガラス越しに動き、激突する）
    const sc = worldState.currentScenario;
    if (sc) {
        worldState.openElapsed += dt;
        updateLighting(sc);
        updateEntities(sc, dt);
    }
}