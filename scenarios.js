/**
 * scenarios.js
 * @version v10.0 (Real Woman & Real Woman Mimic Pair - Phase 5)
 * @changes
 *   - [v10.0] isHuman 判定へ ENTITY_KIND.REAL_WOMAN を追加し、本物のリアル女性の正常救助および全21停車階・合計15人生存者保証を担保
 *   - [v10.0] 中盤#6を「1人目 横ドア2D人間(leftMid/rightMid, delay: 0.45, speed: 0.23) → 2人目 奥の本物リアル女性(ENTITY_KIND.REAL_WOMAN, source: 'far', delay: 0.90, speed: 0.20, lane: 0.0, forcedStyleIdx: 4［コートの女性］)」へ分離配置（照明: LIGHT_MODE.NORMAL ＋ ランダム ALL_ON/MID_DEAD）
 *   - [v10.0] 中盤プールへリアル女性擬態(ENTITY_KIND.REAL_WOMAN_MIMIC: 女性に化けた異質な化け物／LIGHT_MODE.NORMAL ＋ ランダム ALL_ON/MID_DEAD・source: 'far'・delay: 0.25・speed: 0.19・lane: 0.0・revealDepth: 0.54)専用階を＋1階純増追加し、既存13種の化け物を1体も削らず全21停車階で全14種と遭遇できる構成へ拡張
 *   - [v9.0] (Plan 1: Horror Audio & Balance Polish - Phase 3)
 *            - 実機動画フィードバック対応として序盤#4・無人#7・終盤#19の doorFeints と farKnock の音響タイムライン衝突を完全解消（序盤#4: フェイント0.45s→farKnock 1.28s→人間1.65s ／ 無人#7: farKnock 1.55s・フェイント2 2.18s・フェイント3 3.05s ／ 終盤#19: farKnock 1.08s・フェイント2 1.48s・人間2.10s）
 *            - 最終階(02F)の ghost(delay: 2.05→2.35, lane: -0.14→-0.18) と crawler(delay: 2.35→2.65) を視覚分離＆フェアな閉鎖猶予(1.605s)へ調整
 *   - [v8.0] (Horror Spot SFX audio_horror.js & Mid #12 Separation - Phase 3)
 *            - v7.0 実機動画(00:18)で確認された中盤#12の 2D人間 × REAL_HUMAN 横並び衝突およびメタ読み漏れを解消するため、1人目を横ドア2D人間(leftMid/rightMid, delay: 0.45, speed: 0.23)、2人目を奥 REAL_HUMAN(source: 'far', delay: 0.90, speed: 0.20, lane: 0.0, forcedStyleIdx: 0)へ時間分離し不要フェイントを除去
 *            - 全エンティティへ要所ホラー音(audio_horror.js)の1回限り発火管理フラグ(closeCuePlayed: false / glassScratchPlayed: false)を追加
 *            - 静寂・遅れ階の3箇所(序盤#4: 0.95s / 無人#7: 2.95s / 終盤#19: 1.35s)へ遠方ノック定義(farKnock: { time, door, played })を追加
 *   - [v7.0] (Plan A: Real Mimic & Real Human + realHood Polish - Phase 7)
 *            - isHuman 判定を (sp.kind === ENTITY_KIND.HUMAN || sp.kind === ENTITY_KIND.REAL_HUMAN) へ拡張し、本物リアル人間の正常救助および全20停車階・合計15人生存者保証を担保
 *            - 中盤#8をリアル擬態(ENTITY_KIND.REAL_MIMIC: 人に化けた異質な化け物／LIGHT_MODE.NORMAL ＋ ランダム ALL_ON/MID_DEAD・source: 'far'・delay: 0.25・speed: 0.19・revealDepth: 0.54)へ更新し、1周で全13種の化け物全員と遭遇できる構成へ拡張
 *            - 中盤#12の1人目を本物リアル人間(ENTITY_KIND.REAL_HUMAN／forcedStyleIdx: 0 会社員固定・delay: 0.20・speed: 0.20・lane: 0.0・中盤#8と同一のランダム電灯パターン)へ更新し、速度・照明・見た目・足音によるメタ読みを封鎖
 *   - [v6.0] (Candidate A: Second Real Monster realHood & v5.0 Polish - Phase 6)
 *            - 全20停車階・合計15人生存者保証を維持したまま、中盤#5を2体目のリアル怪物(realHood: 布を被った化け物)専用階(LIGHT_MODE.DIM ＋ LAMP_PATTERN.MID_DEAD / source: 'far' / delay: 0.25 / speed: 0.19)へ更新し、中盤(realHood)＋終盤(realMonster)の2体分散配置および1周での全12種化け物遭遇を両立
 *   - [v5.0] (Plan A: Real Icon Monster - Phase 5)
 *            - 全20停車階・合計15人生存者保証を維持したまま、終盤#18を1匹だけのリアル怪物(realMonster: 異質な化け物)専用階(LIGHT_MODE.BLACKOUT_FLICKER ＋ LAMP_PATTERN.ALL_ON / source: 'far' / delay: 0.25 / speed: 0.18)へ更新し、1周で全11種の化け物全員と遭遇できる構成へ拡張
 *   - [v4.0] (New Monsters: Drop Lurker & Sprinter - Phase 6)
 *            - 全20停車階・合計15人生存者保証を維持したまま新化け物2種を組み込み、1周で全10種の化け物と遭遇できる構成へ拡張
 *            - 中盤#8へ dropLurker(単体・奥2本消灯)、中盤#13へ sprinter(赤色非常灯・最奥 speed:0.43)、中盤#16へ人間乗車直後(delay:2.20)の dropLurker チェイスを配置
 *            - 全エンティティへ落下用初期プロパティ(dropPhase / dropTimer / dropYRatio)を追加し、dropLurker 初期深度を TIMING.DROP_SPAWN_DEPTH(0.56) へ設定
 *   - [v3.0] (Real-Device Polish & Central Cache Buster - Phase 4)
 *            - constants.js の参照を import.meta.url クエリ自動伝播(_Q + Top-Level await import)へ移行し、今後の手動 ?v= 更新を永久に不要化
 *            - 中盤#10(白い帽子の化け物)の delay を 1.55 → 1.30 へ調整し、人間乗車直後に即閉めしてもガラス前の静かな見守りへ確実に繋がるよう最適化
 *            - 最終階(2F)の crawler 出現ドアを rightFar 固定とし、左窓 ghost(静見守り) vs 右窓 crawler(ヒビ激突) の左右窓分離を100%保証
 *            - 全エンティティへガラス窓側(glassSide)・目標レーン(glassTargetLane)の事前プロパティ確保を追加
 *   - [v2.0] (5-Axis Horror Expansion - Phase 4)
 *            - 全モジュール統一キャッシュバスターに伴い constants.js の参照を ?v=2 へ更新
 *            - 新化け物3種(hatWoman / spiralMimic / splitShadow)をシナリオへ組み込み、全20停車階・合計15人生存者保証と1周での全8種登場を両立
 *            - 各停車階へ4本蛍光灯パターン(lampPattern：allOn / farOut / midDead / sequentialOut / passOut / singleFlicker)を追加
 *            - 誰も出ない部屋ドアが勝手に開閉するフェイントイベント(doorFeints)と、実出現ドアとの重複を物理排除する安全解決ヘルパー(buildSafeDoorFeints)を実装
 *            - 各エンティティへガラス挙動(glassBehavior：bang/stare)・静見守り音済みフラグ(stareSoundPlayed)・固有予兆音タイマー(cueTimer)・顔裂け進行度(splitAmount)を追加
 *   - [v1.0] (Initial Modular Architecture - Phase 4)
 *            - GRAVITYマスター設計書(v5.2.0)準拠のTier 2シナリオモジュールを新規作成
 *            - 50階→1階の全20停車階・合計15人生存者保証のシナリオ生成ロジック(generateRunScenarios)を実装
 *            - 一般人6種の外見スタイル定義(HUMAN_STYLES)および左右6枚部屋ドアへのランダム割り当てを独立化
 *            - 全エンティティへの明示フラグ(isMonster / isHuman)刻印とNaN防護を実装
 *
 * 責務：停車フロア構成・生存者＆化け物の出現タイミング・速度・ドア割り当て・電灯パターン・ドアフェイント・遠方ノック定義・一般人外見パターンの管理
 */

const _Q = new URL(import.meta.url).search;
const {
    ENTITY_KIND,
    GAME_CONFIG,
    GLASS_BEHAVIOR,
    LAMP_PATTERN,
    LIGHT_MODE,
    MONSTER_GLASS_BEHAVIOR,
    SIDE_DOOR_CONFIG,
    SIDE_DOOR_DRAW_ORDER,
    TIMING
} = await import(`./constants.js${_Q}`);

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

/** 左右反転ドア対応マップ（実出現ドアの逆側へフェイントを配置する用） */
const OPPOSITE_DOOR_MAP = Object.freeze({
    leftNear: 'rightNear',
    rightNear: 'leftNear',
    leftMid: 'rightMid',
    rightMid: 'leftMid',
    leftFar: 'rightFar',
    rightFar: 'leftFar'
});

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
 * 実出現エンティティが使用する部屋ドア集合と絶対に衝突しないフェイント配列を構築する
 * @param {Array<object>|undefined} rawFeints
 * @param {Array<object>} spawns
 * @returns {Array<object>}
 */
function buildSafeDoorFeints(rawFeints, spawns) {
    if (!Array.isArray(rawFeints) || rawFeints.length === 0) {
        return [];
    }

    // この階で実際にエンティティが出るドアを収集（衝突厳禁）
    const occupiedDoors = new Set();
    for (let i = 0; i < spawns.length; i++) {
        const src = spawns[i].source;
        if (SIDE_DOOR_CONFIG[src]) {
            occupiedDoors.add(src);
        }
    }

    const resolved = [];
    for (let i = 0; i < rawFeints.length; i++) {
        const f = rawFeints[i];
        let doorKey = f.door;

        // 指定ドアが実出現ドアと重なっている場合は逆側 → 未使用ドアの順で安全回避
        if (!SIDE_DOOR_CONFIG[doorKey] || occupiedDoors.has(doorKey)) {
            const opp = OPPOSITE_DOOR_MAP[doorKey];
            if (opp && !occupiedDoors.has(opp)) {
                doorKey = opp;
            } else {
                doorKey = null;
                for (let k = 0; k < SIDE_DOOR_DRAW_ORDER.length; k++) {
                    const candidate = SIDE_DOOR_DRAW_ORDER[k];
                    if (!occupiedDoors.has(candidate)) {
                        doorKey = candidate;
                        break;
                    }
                }
            }
        }

        if (!doorKey) continue;

        resolved.push({
            door: doorKey,
            startTime: Number.isFinite(f.startTime) ? f.startTime : 0.6,
            holdSec: Number.isFinite(f.holdSec) ? f.holdSec : 0.4,
            peakOpen: Number.isFinite(f.peakOpen) ? f.peakOpen : 0.62,
            slam: Boolean(f.slam),
            phase: 'idle', // 'idle' | 'opening' | 'holding' | 'closing' | 'done'
            timer: 0
        });
    }

    return resolved;
}

/**
 * 1プレイ分の停車フロアシナリオ群（50階→1階・全21停車階）を生成する
 * - どのシャッフル結果でも必ず合計15人の人間（通常人間13人＋本物リアル男性1人＋本物リアル女性1人）が出現する構成
 *   序盤（固定4階）：3人 ／ 中盤（シャッフル13階）：8人 ／ 終盤（シャッフル3階＋最終階）：4人
 * - 全14種の化け物（既存13種＋リアル女性擬態 realWomanMimic）が1周で漏れなく登場
 * - 全化け物の速度は「見極めてから確実に閉めれば間に合う」適正バランス
 * - 左右6枚のどの部屋ドアから出てくるかリプレイ毎に変化し、空きドアのフェイント開閉も安全連動
 * @returns {Array<object>}
 */
export function generateRunScenarios() {
    // 序盤（固定順4階・合計人間：3人）— ルール・奥消灯・チェイス・ドアフェイントを順に自然学習
    const early4Door = pickRandom(['leftFar', 'rightFar']);
    const earlyPool = [
        // 1: 基本の人間1人
        {
            lightMode: LIGHT_MODE.NORMAL,
            lampPattern: LAMP_PATTERN.ALL_ON,
            note: '廊下の奥から走ってきた人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.2, speed: 0.22, lane: 0.02 }
            ]
        },
        // 2: 背の高い化け物（奥2本消灯＋静かにガラスで見守る演出を体感）
        {
            lightMode: LIGHT_MODE.FLICKER,
            lampPattern: LAMP_PATTERN.FAR_OUT,
            note: '背の高い化け物',
            spawns: [
                { kind: ENTITY_KIND.TALL, source: 'far', delay: 0.15, speed: 0.19, lane: -0.04 }
            ]
        },
        // 3: 化け物に追われてくる人間（人間乗車後に約1.8秒の閉鎖猶予）
        {
            lightMode: LIGHT_MODE.NORMAL,
            lampPattern: LAMP_PATTERN.ALL_ON,
            note: '化け物に追われてきた人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.1, speed: 0.25, lane: -0.08 },
                { kind: ENTITY_KIND.CRAWLER, source: 'far', delay: 2.15, speed: 0.25, lane: 0.08 }
            ]
        },
        // 4: 誰もいないと思わせて逆側の空きドアがチラ開き→静寂後の遠方ノック→奥の部屋から遅れて出る人間
        {
            lightMode: LIGHT_MODE.DIM,
            lampPattern: LAMP_PATTERN.ALL_ON,
            note: '奥の部屋から遅れて出た人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: early4Door, delay: 1.65, speed: 0.22 }
            ],
            doorFeints: [
                { door: OPPOSITE_DOOR_MAP[early4Door], startTime: 0.45, holdSec: 0.35, peakOpen: 0.55, slam: true }
            ],
            farKnock: { time: 1.28, door: early4Door }
        }
    ];

    // 中盤プール（シャッフル13階・合計人間：8人／リアル男女の本物＆擬態ペア4階を同条件で心理戦配置）
    const mid6LampPattern = pickRandom([LAMP_PATTERN.ALL_ON, LAMP_PATTERN.MID_DEAD]);
    const mid6FirstDoor = pickRandom(['leftMid', 'rightMid']);
    const mid8LampPattern = pickRandom([LAMP_PATTERN.ALL_ON, LAMP_PATTERN.MID_DEAD]);
    const mid10HumanDoor = pickRandom(['leftMid', 'rightMid']);
    const mid11Door = pickRandom(['leftFar', 'rightFar']);
    const mid12LampPattern = pickRandom([LAMP_PATTERN.ALL_ON, LAMP_PATTERN.MID_DEAD]);
    const mid12FirstDoor = pickRandom(['leftMid', 'rightMid']);
    const mid15Door = pickRandom(['leftFar', 'rightFar']);
    const mid16Door = pickRandom(['leftMid', 'rightMid']);
    const midWomanMimicLampPattern = pickRandom([LAMP_PATTERN.ALL_ON, LAMP_PATTERN.MID_DEAD]);

    const midPool = [
        // 5: 中央球切れの薄暗い廊下からゆっくり現れる2体目のリアル怪物（布を被った化け物）
        {
            lightMode: LIGHT_MODE.DIM,
            lampPattern: LAMP_PATTERN.MID_DEAD,
            note: '布を被った化け物',
            spawns: [
                { kind: ENTITY_KIND.REAL_HOOD, source: 'far', delay: 0.25, speed: 0.19, lane: 0.0 }
            ]
        },
        // 6: 横の部屋から2D人間が先に乗車→遅れて奥から本物のリアル女性が単独対峙（横並び衝突＆メタ読み解消）
        {
            lightMode: LIGHT_MODE.NORMAL,
            lampPattern: mid6LampPattern,
            note: '奥の女性と横の部屋から出た人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: mid6FirstDoor, delay: 0.45, speed: 0.23 },
                { kind: ENTITY_KIND.REAL_WOMAN, source: 'far', delay: 0.90, speed: 0.20, lane: 0.0, forcedStyleIdx: 4 }
            ]
        },
        // 7: 誰もいないフェイク階（ポルターガイスト開閉＋順次消灯＋静寂の合間の遠方ノック）
        {
            lightMode: LIGHT_MODE.FLICKER,
            lampPattern: LAMP_PATTERN.SEQUENTIAL_OUT,
            note: '誰もいない階',
            spawns: [],
            doorFeints: [
                { door: 'leftFar', startTime: 0.55, holdSec: 0.35, peakOpen: 0.65, slam: true },
                { door: 'rightMid', startTime: 2.18, holdSec: 0.40, peakOpen: 0.72, slam: true },
                { door: 'leftNear', startTime: 3.05, holdSec: 0.32, peakOpen: 0.58, slam: true }
            ],
            farKnock: { time: 1.55, door: 'rightFar' }
        },
        // 8: リアルな普通の会社員に化け、近づいた瞬間に顎が裂けて豹変する化け物（リアル擬態）
        {
            lightMode: LIGHT_MODE.NORMAL,
            lampPattern: mid8LampPattern,
            note: '人に化けた異質な化け物',
            spawns: [
                { kind: ENTITY_KIND.REAL_MIMIC, source: 'far', delay: 0.25, speed: 0.19, lane: 0.0, revealDepth: 0.54 }
            ]
        },
        // 9: 看護師＋背後から赤い服の化け物（化け物通過に合わせて電灯が後ろからパチッと切れる）
        {
            lightMode: LIGHT_MODE.FLICKER,
            lampPattern: LAMP_PATTERN.PASS_OUT,
            note: '赤い服の化け物に追われる人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.1, speed: 0.25, lane: 0.05, forcedStyleIdx: 1 },
                { kind: ENTITY_KIND.GHOST, source: 'far', delay: 2.05, speed: 0.24, lane: -0.05 }
            ]
        },
        // 10: 中ほどの部屋から人間＋奥から白い帽子の化け物（ポ…ポ…音＆静かに見守る）
        {
            lightMode: LIGHT_MODE.NORMAL,
            lampPattern: LAMP_PATTERN.SINGLE_FLICKER,
            note: '横の部屋から出た人間と白い帽子の化け物',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: mid10HumanDoor, delay: 0.7, speed: 0.23 },
                { kind: ENTITY_KIND.HAT_WOMAN, source: 'far', delay: 1.30, speed: 0.19, lane: 0.0 }
            ],
            doorFeints: [
                { door: OPPOSITE_DOOR_MAP[mid10HumanDoor], startTime: 0.35, holdSec: 0.28, peakOpen: 0.48, slam: true }
            ]
        },
        // 11: 奥の部屋から顔が渦の化け物（擬態第2系統・中央球切れ）
        {
            lightMode: LIGHT_MODE.DIM,
            lampPattern: LAMP_PATTERN.MID_DEAD,
            note: '奥の部屋から出た顔が渦の化け物',
            spawns: [
                { kind: ENTITY_KIND.SPIRAL_MIMIC, source: mid11Door, delay: 0.65, speed: 0.19, revealDepth: 0.52 }
            ]
        },
        // 12: 横の部屋から2D人間が先に乗車→遅れて奥から本物のリアル会社員が単独対峙（横並び衝突＆メタ読み解消）
        {
            lightMode: LIGHT_MODE.NORMAL,
            lampPattern: mid12LampPattern,
            note: '奥の人間と横の部屋から出た人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: mid12FirstDoor, delay: 0.45, speed: 0.23 },
                { kind: ENTITY_KIND.REAL_HUMAN, source: 'far', delay: 0.90, speed: 0.20, lane: 0.0, forcedStyleIdx: 0 }
            ]
        },
        // 13: 赤色非常灯の中で最奥から猛スピードで疾走する化け物（新種：通過消灯）
        {
            lightMode: LIGHT_MODE.RED_EMERGENCY,
            lampPattern: LAMP_PATTERN.PASS_OUT,
            note: '疾走する化け物',
            spawns: [
                { kind: ENTITY_KIND.SPRINTER, source: 'far', delay: 0.15, speed: 0.43, lane: 0.0 }
            ]
        },
        // 14: 人間の後ろから擬態が紛れ込む
        {
            lightMode: LIGHT_MODE.FLICKER,
            lampPattern: LAMP_PATTERN.SINGLE_FLICKER,
            note: '人間の後ろに紛れた化け物',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.15, speed: 0.25, lane: -0.12 },
                { kind: ENTITY_KIND.MIMIC, source: 'far', delay: 1.95, speed: 0.20, lane: 0.12, revealDepth: 0.52 }
            ]
        },
        // 15: 奥の部屋から顔が裂ける化け物（奥消灯＋逆側ドアチラ開きフェイント）
        {
            lightMode: LIGHT_MODE.DIM,
            lampPattern: LAMP_PATTERN.FAR_OUT,
            note: '奥の部屋から出た顔が裂ける化け物',
            spawns: [
                { kind: ENTITY_KIND.SPLIT_SHADOW, source: mid15Door, delay: 0.85, speed: 0.23 }
            ],
            doorFeints: [
                { door: OPPOSITE_DOOR_MAP[mid15Door], startTime: 0.35, holdSec: 0.34, peakOpen: 0.56, slam: true }
            ]
        },
        // 16: 非常灯フロアで横の部屋から人間1人＋乗車直後に背後へ天井から落ちる化け物（チェイス）
        {
            lightMode: LIGHT_MODE.RED_EMERGENCY,
            lampPattern: LAMP_PATTERN.SEQUENTIAL_OUT,
            note: '赤い灯りの中、横の部屋から出た人間と天井の化け物',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: mid16Door, delay: 0.55, speed: 0.22 },
                { kind: ENTITY_KIND.DROP_LURKER, source: 'far', delay: 2.20, speed: TIMING.DROP_RUSH_SPEED, lane: 0.0 }
            ],
            doorFeints: [
                { door: OPPOSITE_DOOR_MAP[mid16Door], startTime: 1.45, holdSec: 0.38, peakOpen: 0.64, slam: true }
            ]
        },
        // 17: リアルな普通のトレンチコート女性に化け、近づいた瞬間に口裂け笑顔へ豹変する化け物（リアル女性擬態）
        {
            lightMode: LIGHT_MODE.NORMAL,
            lampPattern: midWomanMimicLampPattern,
            note: '女性に化けた異質な化け物',
            spawns: [
                { kind: ENTITY_KIND.REAL_WOMAN_MIMIC, source: 'far', delay: 0.25, speed: 0.19, lane: 0.0, revealDepth: 0.54 }
            ]
        }
    ];

    // 終盤プール（3階シャッフル＋最終階固定・合計人間：4人 → 総合計 15人）
    const late19Door = pickRandom(['leftFar', 'rightFar']);
    const late19FeintDoor = OPPOSITE_DOOR_MAP[late19Door];

    const lateShuffledPool = [
        // 18: 2人の人間＋天井の化け物
        {
            lightMode: LIGHT_MODE.FLICKER,
            lampPattern: LAMP_PATTERN.SINGLE_FLICKER,
            note: '2人の人間と天井の化け物',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: pickRandom(['leftMid', 'rightMid']), delay: 0.15, speed: 0.23 },
                { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.65, speed: 0.24, lane: 0.10 },
                { kind: ENTITY_KIND.CEILING, source: 'far', delay: 2.75, speed: 0.24, lane: 0.0 }
            ]
        },
        // 19: 暗闇点滅の中で最奥から静かに迫る1匹目のリアル怪物（異質な化け物）
        {
            lightMode: LIGHT_MODE.BLACKOUT_FLICKER,
            lampPattern: LAMP_PATTERN.ALL_ON,
            note: '異質な化け物',
            spawns: [
                { kind: ENTITY_KIND.REAL_MONSTER, source: 'far', delay: 0.25, speed: 0.18, lane: 0.0 }
            ]
        },
        // 20: 奥消灯＋連続ノック風チラ開きフェイント＋静寂の合間の遠方ノック後、遅れて奥の部屋から出る人間
        {
            lightMode: LIGHT_MODE.DIM,
            lampPattern: LAMP_PATTERN.FAR_OUT,
            note: '奥の部屋から遅れて出た人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: late19Door, delay: 2.10, speed: 0.23 }
            ],
            doorFeints: [
                { door: late19FeintDoor, startTime: 0.45, holdSec: 0.22, peakOpen: 0.44, slam: false },
                { door: late19FeintDoor, startTime: 1.48, holdSec: 0.28, peakOpen: 0.62, slam: true }
            ],
            farKnock: { time: 1.08, door: late19Door }
        }
    ];

    // 21: 最終階（2F）固定 — 最後の人間と2体の迫る化け物（左窓ghost／右窓crawlerを100%分離＋フェアな視覚・猶予調整）
    const finalCrawlerDoor = 'rightFar';
    const finalStage = {
        lightMode: LIGHT_MODE.RED_EMERGENCY,
        lampPattern: LAMP_PATTERN.PASS_OUT,
        note: '最後の人間と迫る化け物',
        spawns: [
            { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.1, speed: 0.26, lane: 0.0 },
            { kind: ENTITY_KIND.GHOST, source: 'far', delay: 2.35, speed: 0.26, lane: -0.18 },
            { kind: ENTITY_KIND.CRAWLER, source: finalCrawlerDoor, delay: 2.65, speed: 0.27 }
        ],
        doorFeints: [
            { door: OPPOSITE_DOOR_MAP[finalCrawlerDoor], startTime: 1.35, holdSec: 0.30, peakOpen: 0.58, slam: true }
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
            const isHuman = (
                sp.kind === ENTITY_KIND.HUMAN ||
                sp.kind === ENTITY_KIND.REAL_HUMAN ||
                sp.kind === ENTITY_KIND.REAL_WOMAN
            );
            const isMonster = !isHuman;
            const isDropLurker = (sp.kind === ENTITY_KIND.DROP_LURKER);
            if (isHuman) totalHumansOnFloor++;

            const style = (typeof sp.forcedStyleIdx === 'number' && HUMAN_STYLES[sp.forcedStyleIdx])
                ? HUMAN_STYLES[sp.forcedStyleIdx]
                : pickRandomHumanStyle();

            const doorCfg = SIDE_DOOR_CONFIG[sp.source] || null;
            const startDepth = isDropLurker
                ? TIMING.DROP_SPAWN_DEPTH
                : (doorCfg ? doorCfg.spawnDepth : 1.0);
            const startLane = doorCfg ? doorCfg.lane : (Number.isFinite(sp.lane) ? sp.lane : 0);
            const targetLane = doorCfg ? doorCfg.targetLane : (Number.isFinite(sp.lane) ? sp.lane : 0);
            const glassBehavior = isMonster
                ? (MONSTER_GLASS_BEHAVIOR[sp.kind] || GLASS_BEHAVIOR.BANG)
                : GLASS_BEHAVIOR.BANG;

            entities[eIdx] = {
                id: `${floorNum}-${eIdx}`,
                kind: sp.kind,
                isHuman,
                isMonster,
                glassBehavior,
                source: sp.source,
                delay: Number.isFinite(sp.delay) ? sp.delay : 0,
                spawned: false,
                depth: startDepth,
                lane: startLane,
                targetLane,
                glassSide: '',
                glassTargetLane: 0,
                speed: Number.isFinite(sp.speed) ? sp.speed : 0.22,
                style,
                revealDepth: Number.isFinite(sp.revealDepth) ? sp.revealDepth : 0.52,
                revealed: false,
                revealTimer: 0,
                dropPhase: isDropLurker ? 'cling' : '',
                dropTimer: 0,
                dropYRatio: isDropLurker ? 0 : 1,
                phase: Math.random() * Math.PI * 2,
                stepAccum: 0,
                cueTimer: 0.35 + Math.random() * 0.30,
                splitAmount: 0,
                entered: false,
                hitGlass: false,
                hitGlassTime: 0,
                stareSoundPlayed: false,
                closeCuePlayed: false,
                glassScratchPlayed: false,
                bangAccum: 0,
                glitchTimer: 0
            };
        }

        const farKnock = (tpl.farKnock && Number.isFinite(tpl.farKnock.time))
            ? {
                time: tpl.farKnock.time,
                door: tpl.farKnock.door || '',
                played: false
            }
            : null;

        scenarios[idx] = {
            floor: floorNum,
            lightMode: tpl.lightMode,
            lampPattern: tpl.lampPattern || LAMP_PATTERN.ALL_ON,
            note: tpl.note,
            entities,
            totalHumans: totalHumansOnFloor,
            rescuedOnFloor: 0,
            doorFeints: buildSafeDoorFeints(tpl.doorFeints, tpl.spawns),
            farKnock,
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