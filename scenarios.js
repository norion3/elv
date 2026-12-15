/**
 * scenarios.js
 * @version v1.0 (Initial Modular Architecture - Phase 4)
 * @changes
 *   - GRAVITYマスター設計書(v5.2.0)準拠のTier 2シナリオモジュールを新規作成
 *   - 50階→1階の全20停車階・合計15人生存者保証のシナリオ生成ロジック(generateRunScenarios)を実装
 *   - 一般人6種の外見スタイル定義(HUMAN_STYLES)および左右6枚部屋ドアへのランダム割り当てを独立化
 *   - 全エンティティへの明示フラグ(isMonster / isHuman)刻印とNaN防護を実装
 *
 * 責務：停車フロア構成・生存者＆化け物の出現タイミング・速度・ドア割り当て・一般人外見パターンの管理
 */

import {
    ENTITY_KIND,
    GAME_CONFIG,
    LIGHT_MODE,
    SIDE_DOOR_CONFIG
} from './constants.js?v=1';

/**
 * 一般人の外見・役職バリエーション（リプレイごとの視覚的変化用）
 */
export const HUMAN_STYLES = Object.freeze([
    Object.freeze({ role: '会社員', coat: '#323a45', shirt: '#d6dce2', skin: '#e5c2a8', hair: '#1d1b1a', hairType: 'short' }),
    Object.freeze({ role: '看護師', coat: '#d5dde5', shirt: '#eef4fa', skin: '#ebd0bc', hair: '#2a221f', hairType: 'bun' }),
    Object.freeze({ role: '学生', coat: '#243044', shirt: '#e6e8ec', skin: '#e8c7ae', hair: '#18181b', hairType: 'bob' }),
    Object.freeze({ role: '作業員', coat: '#4b5548', shirt: '#d4b86a', skin: '#d8b094', hair: '#24201e', hairType: 'short' }),
    Object.freeze({ role: 'コートの女性', coat: '#6b5344', shirt: '#e5ddd5', skin: '#edd0bc', hair: '#2d201a', hairType: 'long' }),
    Object.freeze({ role: 'パーカーの青年', coat: '#3c4d5e', shirt: '#8b9cad', skin: '#e2bfa3', hair: '#25211e', hairType: 'short' })
]);

/**
 * 配列からランダムに1要素を選ぶヘルパー
 * @template T
 * @param {readonly T[]} arr
 * @returns {T}
 */
function pickRandom(arr) {
    return arr[(Math.random() * arr.length) | 0];
}

/**
 * 一般人スタイルをランダムに1種返す
 * @returns {object}
 */
function pickRandomHumanStyle() {
    return HUMAN_STYLES[(Math.random() * HUMAN_STYLES.length) | 0];
}

/**
 * Fisher-Yates シャッフル（元の配列を変更せず新しい配列を返す）
 * @template T
 * @param {readonly T[]} arr
 * @returns {T[]}
 */
function shuffleCopy(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
    }
    return copy;
}

/**
 * 1プレイ分の停車フロアシナリオ群（50階→1階・全20停車階）を生成する
 * - どのシャッフル結果でも必ず合計15人の人間が出現する構成
 *   序盤（固定4階）：3人 ／ 中盤（シャッフル12階）：8人 ／ 終盤（シャッフル3階＋最終階）：4人
 * - 全化け物の速度は「見極めてから確実に閉めれば間に合う」適正バランス
 * - 左右6枚のどの部屋ドアから出てくるかリプレイ毎に変化する
 * @returns {Array<object>}
 */
export function generateRunScenarios() {
    // 序盤（固定順4階・合計人間：3人）— ルール・ガラス衝突・チェイス・奥の部屋ドアを順に体感
    const earlyPool = [
        // 1: 基本の人間1人
        {
            lightMode: LIGHT_MODE.NORMAL,
            note: '廊下の奥から走ってきた人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.2, speed: 0.22, lane: 0.02 }
            ]
        },
        // 2: 背の高い化け物（落ち着いて閉めればガラスに激突する演出を体感）
        {
            lightMode: LIGHT_MODE.FLICKER,
            note: '背の高い化け物',
            spawns: [
                { kind: ENTITY_KIND.TALL, source: 'far', delay: 0.15, speed: 0.19, lane: -0.04 }
            ]
        },
        // 3: 化け物に追われてくる人間（人間乗車後に約1.8秒の閉鎖猶予）
        {
            lightMode: LIGHT_MODE.NORMAL,
            note: '化け物に追われてきた人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.1, speed: 0.25, lane: -0.08 },
                { kind: ENTITY_KIND.CRAWLER, source: 'far', delay: 2.15, speed: 0.25, lane: 0.08 }
            ]
        },
        // 4: 誰もいないと思わせて奥の部屋から遅れて出る人間
        {
            lightMode: LIGHT_MODE.DIM,
            note: '奥の部屋から遅れて出た人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: pickRandom(['leftFar', 'rightFar']), delay: 1.35, speed: 0.22 }
            ]
        }
    ];

    // 中盤プール（シャッフル12階・合計人間：8人）
    const midPool = [
        // 5: 擬態（変貌後に約1.8秒以上の判断猶予）
        {
            lightMode: LIGHT_MODE.NORMAL,
            note: '人間に化けた化け物',
            spawns: [
                { kind: ENTITY_KIND.MIMIC, source: 'far', delay: 0.2, speed: 0.19, lane: 0.0, revealDepth: 0.52 }
            ]
        },
        // 6: 2人連続で走ってくる人間
        {
            lightMode: LIGHT_MODE.NORMAL,
            note: '2人連続で走ってきた人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.15, speed: 0.24, lane: -0.14 },
                { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 1.35, speed: 0.23, lane: 0.14 }
            ]
        },
        // 7: 誰もいない不気味なフェイク階
        {
            lightMode: LIGHT_MODE.FLICKER,
            note: '誰もいない階',
            spawns: []
        },
        // 8: 天井を這う化け物
        {
            lightMode: LIGHT_MODE.DIM,
            note: '天井を這う化け物',
            spawns: [
                { kind: ENTITY_KIND.CEILING, source: 'far', delay: 0.25, speed: 0.21, lane: 0.0 }
            ]
        },
        // 9: 看護師＋背後から赤い服の化け物
        {
            lightMode: LIGHT_MODE.FLICKER,
            note: '赤い服の化け物に追われる人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.1, speed: 0.25, lane: 0.05, forcedStyleIdx: 1 },
                { kind: ENTITY_KIND.GHOST, source: 'far', delay: 2.05, speed: 0.24, lane: -0.05 }
            ]
        },
        // 10: 中ほどの部屋から人間＋奥から背の高い化け物
        {
            lightMode: LIGHT_MODE.NORMAL,
            note: '横の部屋から出た人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: pickRandom(['leftMid', 'rightMid']), delay: 0.7, speed: 0.23 },
                { kind: ENTITY_KIND.TALL, source: 'far', delay: 1.55, speed: 0.20, lane: 0.0 }
            ]
        },
        // 11: 奥の部屋から擬態が出てくる罠
        {
            lightMode: LIGHT_MODE.DIM,
            note: '奥の部屋から出た化け物',
            spawns: [
                { kind: ENTITY_KIND.MIMIC, source: pickRandom(['leftFar', 'rightFar']), delay: 0.65, speed: 0.19, revealDepth: 0.50 }
            ]
        },
        // 12: 奥の人間1人＋遅れて横の部屋からもう1人
        {
            lightMode: LIGHT_MODE.NORMAL,
            note: '奥の人間と横の部屋から出た人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.15, speed: 0.23, lane: 0.08 },
                { kind: ENTITY_KIND.HUMAN, source: pickRandom(['leftNear', 'rightMid']), delay: 2.1, speed: 0.21 }
            ]
        },
        // 13: 赤色非常灯の中で這い寄る化け物
        {
            lightMode: LIGHT_MODE.RED_EMERGENCY,
            note: '這い寄る化け物',
            spawns: [
                { kind: ENTITY_KIND.CRAWLER, source: 'far', delay: 0.15, speed: 0.27, lane: 0.0 }
            ]
        },
        // 14: 人間の後ろから擬態が紛れ込む
        {
            lightMode: LIGHT_MODE.FLICKER,
            note: '人間の後ろに紛れた化け物',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.15, speed: 0.25, lane: -0.12 },
                { kind: ENTITY_KIND.MIMIC, source: 'far', delay: 1.95, speed: 0.20, lane: 0.12, revealDepth: 0.52 }
            ]
        },
        // 15: 奥の部屋から赤い服の化け物
        {
            lightMode: LIGHT_MODE.DIM,
            note: '奥の部屋から出た赤い服の化け物',
            spawns: [
                { kind: ENTITY_KIND.GHOST, source: pickRandom(['leftFar', 'rightFar']), delay: 1.15, speed: 0.24 }
            ]
        },
        // 16: 非常灯フロアで横の部屋から人間1人
        {
            lightMode: LIGHT_MODE.RED_EMERGENCY,
            note: '赤い灯りの中、横の部屋から出た人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: pickRandom(['leftMid', 'rightMid']), delay: 0.55, speed: 0.22 }
            ]
        }
    ];

    // 終盤プール（3階シャッフル＋最終階固定・合計人間：4人 → 総合計 15人）
    const lateShuffledPool = [
        // 17: 2人の人間＋天井の化け物
        {
            lightMode: LIGHT_MODE.FLICKER,
            note: '2人の人間と天井の化け物',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: pickRandom(['leftMid', 'rightMid']), delay: 0.15, speed: 0.23 },
                { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.65, speed: 0.24, lane: 0.10 },
                { kind: ENTITY_KIND.CEILING, source: 'far', delay: 2.75, speed: 0.24, lane: 0.0 }
            ]
        },
        // 18: 暗闇点滅の中で奥の部屋から出る擬態
        {
            lightMode: LIGHT_MODE.BLACKOUT_FLICKER,
            note: '暗闇の中で化けていた化け物',
            spawns: [
                { kind: ENTITY_KIND.MIMIC, source: pickRandom(['leftFar', 'rightFar']), delay: 0.25, speed: 0.19, revealDepth: 0.52 }
            ]
        },
        // 19: 遅れて奥の部屋から出る人間
        {
            lightMode: LIGHT_MODE.DIM,
            note: '奥の部屋から遅れて出た人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: pickRandom(['leftFar', 'rightFar']), delay: 1.65, speed: 0.23 }
            ]
        }
    ];

    // 20: 最終階（2F）固定 — 最後の人間と2体の迫る化け物
    const finalStage = {
        lightMode: LIGHT_MODE.RED_EMERGENCY,
        note: '最後の人間と迫る化け物',
        spawns: [
            { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.1, speed: 0.26, lane: 0.0 },
            { kind: ENTITY_KIND.GHOST, source: 'far', delay: 2.05, speed: 0.26, lane: -0.14 },
            { kind: ENTITY_KIND.CRAWLER, source: pickRandom(['leftFar', 'rightFar']), delay: 2.35, speed: 0.27 }
        ]
    };

    const orderedTemplates = [
        ...earlyPool,
        ...shuffleCopy(midPool),
        ...shuffleCopy(lateShuffledPool),
        finalStage
    ];

    const floorNumbers = GAME_CONFIG.FLOOR_NUMBERS;
    const count = Math.min(orderedTemplates.length, floorNumbers.length);
    const scenarios = new Array(count);

    for (let idx = 0; idx < count; idx++) {
        const tpl = orderedTemplates[idx];
        const floorNum = floorNumbers[idx];
        const entities = new Array(tpl.spawns.length);
        let totalHumansOnFloor = 0;

        for (let eIdx = 0; eIdx < tpl.spawns.length; eIdx++) {
            const sp = tpl.spawns[eIdx];
            const isHuman = (sp.kind === ENTITY_KIND.HUMAN);
            const isMonster = !isHuman;
            if (isHuman) totalHumansOnFloor++;

            const style = (typeof sp.forcedStyleIdx === 'number' && HUMAN_STYLES[sp.forcedStyleIdx])
                ? HUMAN_STYLES[sp.forcedStyleIdx]
                : pickRandomHumanStyle();

            const doorCfg = SIDE_DOOR_CONFIG[sp.source] || null;
            const startDepth = doorCfg ? doorCfg.spawnDepth : 1.0;
            const startLane = doorCfg ? doorCfg.lane : (Number.isFinite(sp.lane) ? sp.lane : 0);
            const targetLane = doorCfg ? doorCfg.targetLane : (Number.isFinite(sp.lane) ? sp.lane : 0);

            entities[eIdx] = {
                id: `${floorNum}-${eIdx}`,
                kind: sp.kind,
                isHuman,
                isMonster,
                source: sp.source,
                delay: Number.isFinite(sp.delay) ? sp.delay : 0,
                spawned: false,
                depth: startDepth,
                lane: startLane,
                targetLane,
                speed: Number.isFinite(sp.speed) ? sp.speed : 0.22,
                style,
                revealDepth: Number.isFinite(sp.revealDepth) ? sp.revealDepth : 0.52,
                revealed: false,
                revealTimer: 0,
                phase: Math.random() * Math.PI * 2,
                stepAccum: 0,
                entered: false,
                hitGlass: false,
                hitGlassTime: 0,
                bangAccum: 0,
                glitchTimer: 0
            };
        }

        scenarios[idx] = {
            floor: floorNum,
            lightMode: tpl.lightMode,
            note: tpl.note,
            entities,
            totalHumans: totalHumansOnFloor,
            rescuedOnFloor: 0,
            doorStates: {
                leftNear: 0,
                rightNear: 0,
                leftMid: 0,
                rightMid: 0,
                leftFar: 0,
                rightFar: 0
            }
        };
    }

    return scenarios;
}