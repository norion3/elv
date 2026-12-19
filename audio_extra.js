/**
 * audio_extra.js
 * @version v28.0 (Audio Impact Polish & Clear List Scroll Lock - Phase 4)
 * @changes
 *   - [v28.0] playWallBreach() および EXTRA_SOUND_RECIPES.wallBreach を6レイヤー最適化版へ刷新（中央 sfxBus 重低音ボディ 0.40/0.42 ＋ iPhone 向け square 倍音 0.19/0.20 ＋ 低域空気圧 0.24/0.26 ＋ パン短破断アタック 0.28/0.30 ＋ 時間差・素材別破壊［横ドア：木板裂断2連・枠破砕・鉄枠軋み／上壁：亀裂3連・コンク崩落］＋ 5〜6連瓦礫崩落フォーリー［door: 0.510s終了／upperWall: 0.587s終了・後半高域帯域分離］＋ ホラー低不協和うなり／全アタック 2ms 立ち上がりでプチッ音防止・ローカル完了カウンタ remainingPanSources により panner を安全解放）
 *   - [v28.0] JUMPSCARE_STYLE.REAL_WALL_CRUSH に iPhone スピーカー向け square 倍音（210→66Hz / LPF 560Hz / gain 0.18 / 0.26s・2ms立上がり）を追加し、刷新後の壁破壊音との迫力序列を維持（その他すべての既存音種・ジャンプスケア音・クールダウン・自己登録は完全無変更）
 *   - [v22.0] (Wall-Breaker Monster, Unbiased Random & Audio Polish - Phase 2)
 *            - 5体目のリアル怪物(realBreaker: 壁を破る異質な化け物)専用のホラー破断音 playWallBreach(breachType, pan, delaySec) を追加し audioExtra へ公開（爆発感ゼロの2連破断クラック＋現実音圧の質量衝撃＋瓦礫散乱フォーリー＋極低不協和うなり／上壁破り upperWall 時は 0.32s 以内収束で +0.36s 着地音 playDropThud と完全非衝突）
 *            - リアル壁破り怪物専用のジャンプスケア音 JUMPSCARE_STYLE.REAL_WALL_CRUSH(cutDur: 0.95s／コンクリート＆鉄骨破砕ノイズ＋極重低音インパクト＋低不協和ドローン＋瓦礫＆監視カメラ砂嵐→無音カット)を追加し audioEngine.registerExtraJumpscareHandler() へ自己登録
 *            - 全音響横断監査に基づき playRealWomanMorph() の不協和うなりを高い 587/615Hz から低い擦弦帯域(311/330Hz・LPF 820→320Hz・gain: 0.14)へ統一補正しシンセ感を払拭（その他すべての既存音種・ジャンプスケア音は完全無変更）
 *   - [v10.0] (Real Woman & Real Woman Mimic Pair - Phase 2)
 *            - リアル女性擬態(realWomanMimic: 女性に化けた異質な化け物)専用の変貌音 playRealWomanMorph(delaySec, pan) を追加し audioExtra へ公開（引き攣った高めの掠れ息＋口が横に裂ける湿ったノイズ＋不協和ストリングス風うなり・単独再生・ステレオ定位・主役ダッキング対応）
 *            - リアル女性擬態専用のジャンプスケア音 JUMPSCARE_STYLE.REAL_WOMAN_SMILE(cutDur: 0.96s／引き攣った掠れ笑い風ノイズ＋耳鳴り高音＋不協和うなり＋監視カメラ砂嵐→無音カット)を追加し audioEngine.registerExtraJumpscareHandler() へ自己登録
 *   - [v7.0] (Plan A: Real Mimic & Real Human + realHood Polish - Phase 2)
 *            - リアル擬態(realMimic: 人に化けた異質な化け物)の変貌音 playRealMimicMorph(delaySec, pan) を追加し audioExtra へ公開（骨軋み＆顎外れ破裂音＋歪み不協和スイープ＋監視カメラ静電ノイズ・ステレオ定位・主役ダッキング対応）
 *            - リアル擬態専用のジャンプスケア音 JUMPSCARE_STYLE.REAL_JAW_SPLIT(cutDur: 0.94s／顎裂け破裂ノイズ＋重低音インパクト＋歪み絶叫クラスター＋監視カメラ砂嵐→無音カット)を追加し audioEngine.registerExtraJumpscareHandler() へ自己登録
 *            - v6.0 実機動画修正に伴い JUMPSCARE_STYLE.REAL_HOOD_PEEK の cutDur を 0.90s → 1.02s へ延長し、次フェーズの暗転演出と完全同期
 *   - [v6.0] (Candidate A: Second Real Monster realHood & v5.0 Polish - Phase 2)
 *            - 2体目のリアル怪物(realHood: 布を被った化け物)専用の布擦れ＆湿った吐息気配音 playClothWhisper(proximity, delaySec, pan) を追加し audioExtra へ公開
 *            - realHood 専用のジャンプスケア音 JUMPSCARE_STYLE.REAL_HOOD_PEEK(低い不協和唸り＋布覆い被さり＆監視カメラ砂嵐ノイズ＋至近距離の掠れ吐息＋急激な無音カット)を追加し audioEngine.registerExtraJumpscareHandler() へ自己登録
 *   - [v5.0] (Plan A: Real Icon Monster - Phase 2)
 *            - 1匹だけのリアル怪物(realMonster: 異質な化け物)専用の低周波監視カメラ気配音 playRealPresence(proximity, delaySec, pan) を追加し audioExtra へ公開
 *            - リアル怪物専用のジャンプスケア音 JUMPSCARE_STYLE.REAL_STARE(重低音ドローン＋監視カメラ砂嵐ノイズ＋微弱耳鳴り＋急激な無音カット)を追加し audioEngine.registerExtraJumpscareHandler() へ自己登録
 *   - [v4.0] (New Monsters: Drop Lurker & Sprinter - Phase 3)
 *            - 新化け物2種(dropLurker: 天井から落ちる化け物 / sprinter: 疾走する化け物)専用の拡張音響モジュールを新規作成
 *            - import.meta.url クエリ自動伝播(_Q + Promise.all)対応により、main.js の APP_VER からキャッシュ統一を自動継承
 *            - 天井軋み音(playCeilingCreak)・落下風切り＋床着地衝撃音(playDropThud)・高速連続ダッシュ足音(playSprintFootstep)を実装（ステレオ定位・聴覚保護・onended完全解放）
 *            - 新2系統ジャンプスケア音(JUMPSCARE_STYLE.CEILING_DROP / JUMPSCARE_STYLE.SPEED_BLUR)を audioEngine.registerExtraJumpscareHandler() へ自己登録
 *
 * 責務：追加化け物（dropLurker / sprinter / realMonster / realHood / realMimic / realWomanMimic / realBreaker）固有の効果音および専用ジャンプスケア音のリアルタイム波形合成
 *       ※audioEngine._getExtraPlayContext() 経由で安全ガード・マスターLPF・コンプレッサーを共用（循環参照ゼロ）
 */

const _Q = new URL(import.meta.url).search;
const [
    {
        AUDIO_CONFIG,
        JUMPSCARE_STYLE,
        clamp
    },
    { audioEngine }
] = await Promise.all([
    import(`./constants.js${_Q}`),
    import(`./audio.js${_Q}`)
]);

/**
 * ============================================================================
 * 新化け物専用 音色レシピ集約テーブル（iPhoneスピーカー最適化・聴覚保護準拠）
 * ============================================================================
 */
export const EXTRA_SOUND_RECIPES = Object.freeze({
    /** 天井潜伏時のボード軋み音（ミシッ…ギィッ…） */
    ceilingCreak: Object.freeze({
        startHz: 185,
        midHz: 265,
        endHz: 142,
        filterHz: 780,
        filterQ: 3.4,
        gain: 0.16,
        dur: 0.34,
        crackHz: 1380,
        crackQ: 2.2,
        crackGain: 0.14,
        crackDur: 0.055
    }),

    /** 天井落下風切り＋床着地重低音衝撃（シュッ…ドスンッ！） */
    dropThud: Object.freeze({
        whooshStartHz: 1480,
        whooshEndHz: 360,
        whooshQ: 1.8,
        whooshGain: 0.18,
        whooshDur: 0.095,
        impactDelaySec: 0.045,
        bodyStartHz: 132,
        bodyEndHz: 46,
        bodyGain: 0.42,
        bodyDur: 0.32,
        overStartHz: 196,
        overEndHz: 70,
        overGain: 0.19,
        overDur: 0.21,
        floorNoiseHz: 340,
        floorNoiseQ: 1.4,
        floorNoiseGain: 0.30,
        floorNoiseDur: 0.22
    }),

    /** 疾走する化け物の高速連続ダッシュ足音（ダダダダダッ！） */
    sprintFootstep: Object.freeze({
        minGain: 0.065,
        maxGain: 0.27,
        attackBandHz: 1020,
        attackRandHz: 280,
        attackQ: 2.1,
        attackDur: 0.042,
        punchStartHz: 158,
        punchEndHz: 62,
        punchDur: 0.068,
        windBandHz: 1620,
        windQ: 1.5,
        windDur: 0.048
    }),

    /** リアル怪物(realMonster)専用の不穏な監視カメラ低周波気配音 */
    realPresence: Object.freeze({
        freq1: 68,
        freq2: 71.8,
        filterStartHz: 250,
        filterEndHz: 160,
        minGain: 0.045,
        maxGain: 0.17,
        staticHz: 1850,
        staticQ: 2.2,
        staticMaxGain: 0.045,
        dur: 0.62
    }),

    /** 2体目のリアル怪物(realHood)専用の布擦れ＆湿った吐息気配音 */
    clothWhisper: Object.freeze({
        rustleStartHz: 680,
        rustleEndHz: 420,
        rustleQ: 2.0,
        minGain: 0.045,
        maxGain: 0.17,
        rustleDur: 0.54,
        breathDelaySec: 0.11,
        breathStartHz: 1180,
        breathEndHz: 740,
        breathQ: 3.4,
        breathMaxGain: 0.11,
        breathDur: 0.42,
        throatStartHz: 126,
        throatEndHz: 94,
        throatFilterHz: 240,
        throatMaxGain: 0.075
    }),

    /** リアル擬態(realMimic)専用の首折れ・顎外れ変貌音（単独再生設計） */
    realMimicMorph: Object.freeze({
        crackHz1: 1120,
        crackQ1: 2.1,
        crackGain1: 0.30,
        crackDur1: 0.072,
        crackDelay2: 0.085,
        crackHz2: 860,
        crackQ2: 1.8,
        crackGain2: 0.28,
        crackDur2: 0.095,
        bodyStartHz: 148,
        bodyEndHz: 52,
        bodyGain: 0.28,
        bodyDur: 0.28,
        droneFreq1Start: 420,
        droneFreq1End: 138,
        droneFreq2Start: 452,
        droneFreq2End: 146,
        droneFilterStartHz: 1350,
        droneFilterEndHz: 320,
        droneGain: 0.20,
        droneDur: 0.52,
        staticStartHz: 1920,
        staticEndHz: 640,
        staticQ: 1.7,
        staticGain: 0.18,
        staticDur: 0.34
    }),

    /** リアル女性擬態(realWomanMimic)専用の口裂け笑顔変貌音（低い擦弦帯域へ統一補正・単独再生設計） */
    realWomanMorph: Object.freeze({
        gaspStartHz: 1720,
        gaspEndHz: 1140,
        gaspQ: 3.4,
        gaspGain: 0.26,
        gaspDur: 0.32,
        ripDelaySec: 0.055,
        ripStartHz: 960,
        ripPeakHz: 2140,
        ripEndHz: 720,
        ripQ: 2.3,
        ripGain: 0.24,
        ripDur: 0.22,
        stringFreq1Start: 311,
        stringFreq1End: 324,
        stringFreq2Start: 330,
        stringFreq2End: 304,
        stringFilterStartHz: 820,
        stringFilterEndHz: 320,
        stringQ: 1.4,
        stringGain: 0.14,
        stringDur: 0.54
    }),

    /** 5体目のリアル怪物(realBreaker)専用の壁・扉破断ホラー音（6レイヤー最適化・中央重低音＋定位破壊＆5〜6連瓦礫） */
    wallBreach: Object.freeze({
        attackSec: 0.002,
        duckDurDoor: 0.36,
        duckDurUpper: 0.28,

        /** L1：0.00s 重低音ボディ（中央 sfxBus） */
        bodyDoorStartHz: 138,
        bodyDoorEndHz: 40,
        bodyDoorGain: 0.40,
        bodyDoorDur: 0.32,
        bodyUpperStartHz: 128,
        bodyUpperEndHz: 36,
        bodyUpperGain: 0.42,
        bodyUpperDur: 0.26,

        /** L2：0.00s 倍音アタック（中央 sfxBus・iPhoneスピーカー向け） */
        overDoorStartHz: 206,
        overDoorEndHz: 70,
        overDoorLpHz: 560,
        overDoorGain: 0.19,
        overDoorDur: 0.18,
        overUpperStartHz: 192,
        overUpperEndHz: 64,
        overUpperLpHz: 500,
        overUpperGain: 0.20,
        overUpperDur: 0.16,

        /** L3a：0.00s 低域空気圧ノイズ（中央 sfxBus） */
        airDoorLpHz: 240,
        airDoorGain: 0.24,
        airDoorDur: 0.22,
        airUpperLpHz: 220,
        airUpperGain: 0.26,
        airUpperDur: 0.20,

        /** L3b：0.00s 短破断アタックノイズ（パン定位） */
        burstDoorHz: 1100,
        burstDoorGain: 0.28,
        burstUpperHz: 980,
        burstUpperGain: 0.30,
        burstQ: 0.65,
        burstDur: 0.075,

        /** L4：時間差・素材別破壊（パン定位） */
        cracksDoor: Object.freeze([
            Object.freeze({ delay: 0.028, hz: 1380, q: 2.0, gain: 0.25, dur: 0.052 }),
            Object.freeze({ delay: 0.068, hz: 920, q: 1.8, gain: 0.24, dur: 0.062 })
        ]),
        crushDoorDelaySec: 0.015,
        crushDoorStartHz: 760,
        crushDoorEndHz: 280,
        crushDoorQ: 1.0,
        crushDoorGain: 0.22,
        crushDoorDur: 0.20,
        clangDoorDelaySec: 0.048,
        clangDoorStartHz: 1720,
        clangDoorEndHz: 1320,
        clangDoorQ: 3.0,
        clangDoorGain: 0.14,
        clangDoorDur: 0.14,

        cracksUpper: Object.freeze([
            Object.freeze({ delay: 0.026, hz: 1260, q: 2.0, gain: 0.25, dur: 0.052 }),
            Object.freeze({ delay: 0.062, hz: 840, q: 1.8, gain: 0.24, dur: 0.058 }),
            Object.freeze({ delay: 0.102, hz: 1540, q: 2.1, gain: 0.20, dur: 0.052 })
        ]),
        crushUpperDelaySec: 0.018,
        crushUpperStartHz: 520,
        crushUpperEndHz: 185,
        crushUpperQ: 0.9,
        crushUpperGain: 0.24,
        crushUpperDur: 0.19,

        /** L5：瓦礫崩落フォーリー（パン定位・door: 5連 / upperWall: 6連） */
        debrisDoorDelays: Object.freeze([0.115, 0.175, 0.245, 0.340, 0.455]),
        debrisDoorHz: Object.freeze([1320, 960, 1680, 740, 1180]),
        debrisDoorGains: Object.freeze([0.16, 0.14, 0.115, 0.09, 0.07]),
        debrisDoorDur: 0.055,

        debrisUpperDelays: Object.freeze([0.105, 0.165, 0.230, 0.330, 0.425, 0.535]),
        debrisUpperHz: Object.freeze([680, 1180, 920, 1520, 1140, 1780]),
        debrisUpperGains: Object.freeze([0.17, 0.15, 0.125, 0.10, 0.08, 0.06]),
        debrisUpperDur: 0.052,
        debrisQ: 2.4,

        /** L6：ホラー低不協和うなり（パン定位） */
        droneDelaySec: 0.05,
        droneDoorHz1: 68,
        droneDoorHz2: 72.5,
        droneDoorLpStartHz: 220,
        droneDoorLpEndHz: 120,
        droneDoorDur: 0.41,
        droneUpperHz1: 64,
        droneUpperHz2: 68.5,
        droneUpperLpStartHz: 200,
        droneUpperLpEndHz: 115,
        droneUpperDur: 0.26,
        droneGain: 0.14
    }),

    /** 新ジャンプスケア系統7：天井崩落落下型(dropLurker) */
    jumpscareCeilingDrop: Object.freeze({
        crackStartHz: 1920,
        crackEndHz: 270,
        crackQ: 1.4,
        crackGain: 0.34,
        crackDur: 0.44,
        slamDelaySec: 0.14,
        slamBodyStartHz: 152,
        slamBodyEndHz: 38,
        slamBodyGain: 0.46,
        slamBodyDur: 0.38,
        clusterDelaySec: 0.15,
        clusterHz: Object.freeze([210, 233, 349, 659, 698]),
        clusterGain: 0.095,
        dur: 1.04
    }),

    /** 新ジャンプスケア系統8：超高速突進・残像衝突型(sprinter) */
    jumpscareSpeedBlur: Object.freeze({
        whooshStartHz: 380,
        whooshPeakHz: 2350,
        whooshEndHz: 480,
        whooshQ: 1.6,
        whooshGain: 0.34,
        sweepStartHz: 180,
        sweepEndHz: 720,
        sweepGain: 0.18,
        sweepDur: 0.26,
        hitDelaySec: 0.24,
        hitBodyStartHz: 168,
        hitBodyEndHz: 42,
        hitBodyGain: 0.46,
        hitNoiseHz: 1850,
        hitNoiseGain: 0.36,
        cutDur: 0.72
    }),

    /** 新ジャンプスケア系統9：リアル怪物ゼロ距離凝視・監視カメラ砂嵐暗転型(realMonster) */
    jumpscareRealStare: Object.freeze({
        droneHz1: 64,
        droneHz2: 69,
        droneFilterHz: 320,
        droneGain: 0.30,
        staticStartHz: 1950,
        staticEndHz: 480,
        staticQ: 1.4,
        staticGain: 0.34,
        ringHz: 2480,
        ringGain: 0.075,
        cutDur: 0.86
    }),

    /** 新ジャンプスケア系統10：ボロ布フード斜め覗き込み・暗転呑み込み型(realHood) */
    jumpscareRealHoodPeek: Object.freeze({
        droneHz1: 82,
        droneHz2: 88,
        droneFilterStartHz: 380,
        droneFilterEndHz: 175,
        droneGain: 0.28,
        shroudStartHz: 1450,
        shroudEndHz: 320,
        shroudQ: 1.5,
        shroudGain: 0.34,
        gaspDelaySec: 0.06,
        gaspStartHz: 2080,
        gaspEndHz: 860,
        gaspQ: 2.8,
        gaspGain: 0.22,
        gaspDur: 0.38,
        cutDur: 1.02
    }),

    /** 新ジャンプスケア系統11：リアル擬態・顎裂けゼロ距離襲撃＆砂嵐暗転型(realMimic) */
    jumpscareRealJawSplit: Object.freeze({
        ripStartHz: 2150,
        ripEndHz: 340,
        ripQ: 1.5,
        ripGain: 0.38,
        ripDur: 0.42,
        jawBodyStartHz: 158,
        jawBodyEndHz: 40,
        jawBodyGain: 0.44,
        jawBodyDur: 0.42,
        clusterDelaySec: 0.05,
        clusterHz: Object.freeze([146, 155, 293, 466, 622]),
        clusterGain: 0.095,
        staticDelaySec: 0.14,
        staticStartHz: 1850,
        staticEndHz: 520,
        staticQ: 1.35,
        staticGain: 0.34,
        cutDur: 0.94
    }),

    /** 新ジャンプスケア系統12：リアル女性擬態・口裂け笑顔ゼロ距離襲撃＆砂嵐暗転型(realWomanMimic) */
    jumpscareRealWomanSmile: Object.freeze({
        laughDelays: Object.freeze([0.00, 0.21, 0.43]),
        laughStartHz: Object.freeze([1680, 1840, 1560]),
        laughEndHz: Object.freeze([1080, 1220, 960]),
        laughQ: 3.1,
        laughGain: 0.30,
        laughDur: 0.19,
        ringStartHz: 2340,
        ringEndHz: 2160,
        ringGain: 0.085,
        droneHz1: 233,
        droneHz2: 247,
        droneFilterStartHz: 780,
        droneFilterEndHz: 290,
        droneGain: 0.24,
        staticDelaySec: 0.14,
        staticStartHz: 1980,
        staticEndHz: 540,
        staticQ: 1.4,
        staticGain: 0.32,
        cutDur: 0.96
    }),

    /** 新ジャンプスケア系統13：リアル壁破り怪物・巨体粉砕ゼロ距離襲撃＆砂嵐暗転型(realBreaker) */
    jumpscareRealWallCrush: Object.freeze({
        crushStartHz: 1960,
        crushEndHz: 290,
        crushQ: 1.35,
        crushGain: 0.40,
        crushDur: 0.44,
        impactBodyStartHz: 146,
        impactBodyEndHz: 36,
        impactBodyGain: 0.46,
        impactBodyDur: 0.46,
        overStartHz: 210,
        overEndHz: 66,
        overLpHz: 560,
        overGain: 0.18,
        overDur: 0.26,
        droneDelaySec: 0.04,
        droneHz1: 68,
        droneHz2: 73.5,
        droneLpStartHz: 360,
        droneLpEndHz: 140,
        droneGain: 0.30,
        staticDelaySec: 0.12,
        staticStartHz: 1820,
        staticEndHz: 460,
        staticQ: 1.3,
        staticGain: 0.34,
        cutDur: 0.95
    })
});

/** 疾走足音のクールダウン・連続密度指数減衰状態 */
let lastSprintStepWallMs = 0;
let sprintStepDensity = 0;

/** 落下衝撃音の重複発火ガード */
let lastDropThudWallMs = 0;

/** リアル怪物気配音の重複発火ガード */
let lastRealPresenceWallMs = 0;

/** 布擦れ＆吐息気配音の重複発火ガード */
let lastClothWhisperWallMs = 0;

/** リアル擬態変貌音の重複発火ガード */
let lastRealMimicMorphWallMs = 0;

/** リアル女性擬態変貌音の重複発火ガード */
let lastRealWomanMorphWallMs = 0;

/** 壁・扉破断音の重複発火ガード */
let lastWallBreachWallMs = 0;

/**
 * ============================================================================
 * 1. 天井から落ちる化け物（dropLurker）用：天井軋み音 ＆ 落下着地衝撃音
 * ============================================================================
 */

/**
 * 天井に潜伏した瞬間のボード軋み音（ミシッ…ギィッ…／ステレオ定位対応）
 * @param {number} [delaySec=0]
 * @param {number} [pan=0]
 */
export function playCeilingCreak(delaySec = 0, pan = 0) {
    const extra = audioEngine._getExtraPlayContext();
    if (!extra) return;

    const { ctx, noiseBuffer, createPanBus, safeDisconnectAll, safeExpVal } = extra;
    const r = EXTRA_SOUND_RECIPES.ceilingCreak;
    const t0 = ctx.currentTime + Math.max(0, delaySec);

    try {
        const { dest, panner } = createPanBus(pan);

        // レイヤー1：天井板が撓む不気味な軋み（鋸歯波＋バンドパス）
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(r.startHz, t0);
        osc.frequency.linearRampToValueAtTime(r.midHz, t0 + r.dur * 0.42);
        osc.frequency.exponentialRampToValueAtTime(r.endHz, t0 + r.dur);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(r.filterHz, t0);
        filter.Q.value = r.filterQ;

        gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        gain.gain.linearRampToValueAtTime(safeExpVal(r.gain), t0 + 0.04);
        gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        osc.onended = () => safeDisconnectAll([osc, filter, gain, panner]);
        osc.start(t0);
        osc.stop(t0 + r.dur + 0.025);

        // レイヤー2：ボードの乾いた「パキッ」という短い亀裂ノイズ
        if (noiseBuffer) {
            const nSrc = ctx.createBufferSource();
            nSrc.buffer = noiseBuffer;
            const nFilter = ctx.createBiquadFilter();
            nFilter.type = 'bandpass';
            nFilter.frequency.setValueAtTime(r.crackHz, t0 + 0.015);
            nFilter.Q.value = r.crackQ;

            const nGain = ctx.createGain();
            nGain.gain.setValueAtTime(safeExpVal(r.crackGain), t0 + 0.015);
            nGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.015 + r.crackDur);

            nSrc.connect(nFilter);
            nFilter.connect(nGain);
            nGain.connect(dest);
            nSrc.onended = () => safeDisconnectAll([nSrc, nFilter, nGain]);
            nSrc.start(t0 + 0.015);
            nSrc.stop(t0 + 0.015 + r.crackDur + 0.015);
        }
    } catch (_) {}
}

/**
 * 天井からの落下風切り＋床着地重低音衝撃（シュッ…ドスンッ！／ステレオ定位・主役ダッキング対応）
 * @param {number} [proximity=0.6] 0..1
 * @param {number} [delaySec=0]
 * @param {number} [pan=0]
 */
export function playDropThud(proximity = 0.6, delaySec = 0, pan = 0) {
    const extra = audioEngine._getExtraPlayContext();
    if (!extra) return;

    const nowWall = performance.now();
    if (nowWall - lastDropThudWallMs < AUDIO_CONFIG.IMPACT_COOLDOWN_MS) return;
    lastDropThudWallMs = nowWall;

    const { ctx, noiseBuffer, createPanBus, triggerDucking, safeDisconnectAll, safeExpVal } = extra;
    const r = EXTRA_SOUND_RECIPES.dropThud;
    const t0 = ctx.currentTime + Math.max(0, delaySec);
    const prox = clamp(proximity, 0.25, 1.0);
    const volScale = 0.55 + prox * 0.45;

    triggerDucking(t0, 0.28);

    try {
        const { dest, panner } = createPanBus(pan);

        // レイヤー1：落下終盤の短い風切りノイズ
        if (noiseBuffer) {
            const wSrc = ctx.createBufferSource();
            wSrc.buffer = noiseBuffer;
            const wFilter = ctx.createBiquadFilter();
            wFilter.type = 'bandpass';
            wFilter.frequency.setValueAtTime(r.whooshStartHz, t0);
            wFilter.frequency.exponentialRampToValueAtTime(r.whooshEndHz, t0 + r.whooshDur);
            wFilter.Q.value = r.whooshQ;

            const wGain = ctx.createGain();
            wGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            wGain.gain.linearRampToValueAtTime(safeExpVal(r.whooshGain * volScale), t0 + 0.02);
            wGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.whooshDur);

            wSrc.connect(wFilter);
            wFilter.connect(wGain);
            wGain.connect(dest);
            wSrc.onended = () => safeDisconnectAll([wSrc, wFilter, wGain]);
            wSrc.start(t0);
            wSrc.stop(t0 + r.whooshDur + 0.015);
        }

        const it = t0 + r.impactDelaySec;

        // レイヤー2：床着地の実効低音ボディ（三角波 132Hz → 46Hz）
        const bodyOsc = ctx.createOscillator();
        const bodyGain = ctx.createGain();
        bodyOsc.type = 'triangle';
        bodyOsc.frequency.setValueAtTime(r.bodyStartHz, it);
        bodyOsc.frequency.exponentialRampToValueAtTime(r.bodyEndHz, it + r.bodyDur);
        bodyGain.gain.setValueAtTime(safeExpVal(r.bodyGain * volScale), it);
        bodyGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, it + r.bodyDur);
        bodyOsc.connect(bodyGain);
        bodyGain.connect(dest);
        bodyOsc.onended = () => safeDisconnectAll([bodyOsc, bodyGain, panner]);
        bodyOsc.start(it);
        bodyOsc.stop(it + r.bodyDur + 0.03);

        // レイヤー3：iPhoneスピーカー向け倍音アタック（矩形波＋ローパス）
        const overOsc = ctx.createOscillator();
        const overFilter = ctx.createBiquadFilter();
        const overGain = ctx.createGain();
        overOsc.type = 'square';
        overOsc.frequency.setValueAtTime(r.overStartHz, it);
        overOsc.frequency.exponentialRampToValueAtTime(r.overEndHz, it + r.overDur);
        overFilter.type = 'lowpass';
        overFilter.frequency.setValueAtTime(540, it);
        overGain.gain.setValueAtTime(safeExpVal(r.overGain * volScale), it);
        overGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, it + r.overDur);
        overOsc.connect(overFilter);
        overFilter.connect(overGain);
        overGain.connect(dest);
        overOsc.onended = () => safeDisconnectAll([overOsc, overFilter, overGain]);
        overOsc.start(it);
        overOsc.stop(it + r.overDur + 0.02);

        // レイヤー4：床面へ叩きつけられる重厚な衝撃ノイズ
        if (noiseBuffer) {
            const nSrc = ctx.createBufferSource();
            nSrc.buffer = noiseBuffer;
            const nFilter = ctx.createBiquadFilter();
            nFilter.type = 'bandpass';
            nFilter.frequency.setValueAtTime(r.floorNoiseHz, it);
            nFilter.Q.value = r.floorNoiseQ;

            const nGain = ctx.createGain();
            nGain.gain.setValueAtTime(safeExpVal(r.floorNoiseGain * volScale), it);
            nGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, it + r.floorNoiseDur);

            nSrc.connect(nFilter);
            nFilter.connect(nGain);
            nGain.connect(dest);
            nSrc.onended = () => safeDisconnectAll([nSrc, nFilter, nGain]);
            nSrc.start(it);
            nSrc.stop(it + r.floorNoiseDur + 0.02);
        }
    } catch (_) {}
}

/**
 * ============================================================================
 * 2. 疾走する化け物（sprinter）用：高速連続ダッシュ足音
 * ============================================================================
 */

/**
 * 通常の約2倍テンポで響く硬質ダッシュ足音（ダダダダダッ！／ステレオ定位・密度減衰対応）
 * @param {number} [proximity=0.5] 0..1
 * @param {number} [delaySec=0]
 * @param {number} [pan=0]
 */
export function playSprintFootstep(proximity = 0.5, delaySec = 0, pan = 0) {
    const extra = audioEngine._getExtraPlayContext();
    if (!extra || !extra.noiseBuffer) return;

    const nowWall = performance.now();
    const dtMs = nowWall - lastSprintStepWallMs;
    if (dtMs < AUDIO_CONFIG.FOOTSTEP_COOLDOWN_MS) return;
    lastSprintStepWallMs = nowWall;

    // 高速連打での聴覚疲労を防ぐ連続密度指数減衰
    sprintStepDensity = sprintStepDensity * Math.exp(-Math.max(0, dtMs) / 360) + 1;
    const densityAtten = 1 / (1 + Math.max(0, sprintStepDensity - 1) * 0.16);

    const { ctx, noiseBuffer, createPanBus, getSideGainFactor, safeDisconnectAll, safeExpVal } = extra;
    const r = EXTRA_SOUND_RECIPES.sprintFootstep;
    const t0 = ctx.currentTime + Math.max(0, delaySec);
    const prox = clamp(proximity, 0, 1);
    const sideFactor = getSideGainFactor(t0);
    const baseVol = (r.minGain + prox * (r.maxGain - r.minGain)) * densityAtten * sideFactor;

    try {
        const { dest, panner } = createPanBus(pan);

        // レイヤー1：床を強く蹴る硬質なアタック音（バンドパスノイズ）
        const nSrc = ctx.createBufferSource();
        nSrc.buffer = noiseBuffer;
        const nFilter = ctx.createBiquadFilter();
        nFilter.type = 'bandpass';
        nFilter.frequency.setValueAtTime(r.attackBandHz + Math.random() * r.attackRandHz, t0);
        nFilter.Q.value = r.attackQ;

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(safeExpVal(baseVol * 0.92), t0);
        nGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.attackDur);

        nSrc.connect(nFilter);
        nFilter.connect(nGain);
        nGain.connect(dest);
        nSrc.onended = () => safeDisconnectAll([nSrc, nFilter, nGain]);
        nSrc.start(t0);
        nSrc.stop(t0 + r.attackDur + 0.015);

        // レイヤー2：疾走の踏み込み低音パンチ（三角波 158Hz → 62Hz）
        const punchOsc = ctx.createOscillator();
        const punchGain = ctx.createGain();
        punchOsc.type = 'triangle';
        punchOsc.frequency.setValueAtTime(r.punchStartHz * (0.94 + Math.random() * 0.12), t0);
        punchOsc.frequency.exponentialRampToValueAtTime(r.punchEndHz, t0 + r.punchDur);

        punchGain.gain.setValueAtTime(safeExpVal(baseVol * 0.88), t0);
        punchGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.punchDur);

        punchOsc.connect(punchGain);
        punchGain.connect(dest);
        punchOsc.onended = () => safeDisconnectAll([punchOsc, punchGain, panner]);
        punchOsc.start(t0);
        punchOsc.stop(t0 + r.punchDur + 0.015);

        // レイヤー3：接近時のわずかな風切り感（proximity > 0.35）
        if (prox > 0.35) {
            const wSrc = ctx.createBufferSource();
            wSrc.buffer = noiseBuffer;
            const wFilter = ctx.createBiquadFilter();
            wFilter.type = 'bandpass';
            wFilter.frequency.setValueAtTime(r.windBandHz, t0);
            wFilter.Q.value = r.windQ;

            const wGain = ctx.createGain();
            wGain.gain.setValueAtTime(safeExpVal(baseVol * 0.32 * prox), t0);
            wGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.windDur);

            wSrc.connect(wFilter);
            wFilter.connect(wGain);
            wGain.connect(dest);
            wSrc.onended = () => safeDisconnectAll([wSrc, wFilter, wGain]);
            wSrc.start(t0);
            wSrc.stop(t0 + r.windDur + 0.015);
        }
    } catch (_) {}
}

/**
 * ============================================================================
 * 3. 1匹目のリアル怪物（realMonster）用：監視カメラ低周波気配音
 * ============================================================================
 */

/**
 * リアル怪物接近時の不穏な監視カメラ低周波うなり＋微弱静電ノイズ（ステレオ定位対応）
 * @param {number} [proximity=0.5] 0..1
 * @param {number} [delaySec=0]
 * @param {number} [pan=0]
 */
export function playRealPresence(proximity = 0.5, delaySec = 0, pan = 0) {
    const extra = audioEngine._getExtraPlayContext();
    if (!extra) return;

    const nowWall = performance.now();
    if (nowWall - lastRealPresenceWallMs < 300) return;
    lastRealPresenceWallMs = nowWall;

    const { ctx, noiseBuffer, createPanBus, getSideGainFactor, safeDisconnectAll, safeExpVal } = extra;
    const r = EXTRA_SOUND_RECIPES.realPresence;
    const t0 = ctx.currentTime + Math.max(0, delaySec);
    const prox = clamp(proximity, 0.05, 1.0);
    const sideFactor = getSideGainFactor(t0);
    const peakGain = safeExpVal((r.minGain + prox * (r.maxGain - r.minGain)) * sideFactor);

    try {
        const { dest, panner } = createPanBus(pan);

        // レイヤー1：不気味にうねる極低域ドローン（3.8Hzビート）
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(r.freq1, t0);
        osc1.frequency.linearRampToValueAtTime(r.freq1 * 0.94, t0 + r.dur);

        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(r.freq2, t0);
        osc2.frequency.linearRampToValueAtTime(r.freq2 * 0.96, t0 + r.dur);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(r.filterStartHz, t0);
        filter.frequency.exponentialRampToValueAtTime(r.filterEndHz, t0 + r.dur);

        gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.11);
        gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(dest);

        let cleaned = false;
        const cleanup = () => {
            if (cleaned) return;
            cleaned = true;
            safeDisconnectAll([osc1, osc2, filter, gain, panner]);
        };
        osc1.onended = cleanup;

        osc1.start(t0);
        osc2.start(t0);
        osc1.stop(t0 + r.dur + 0.03);
        osc2.stop(t0 + r.dur + 0.03);

        // レイヤー2：監視カメラ映像が乱れるような微細な静電ノイズ
        if (noiseBuffer) {
            const nSrc = ctx.createBufferSource();
            nSrc.buffer = noiseBuffer;
            const nFilter = ctx.createBiquadFilter();
            nFilter.type = 'bandpass';
            nFilter.frequency.setValueAtTime(r.staticHz, t0);
            nFilter.Q.value = r.staticQ;

            const nGain = ctx.createGain();
            const staticVol = safeExpVal(r.staticMaxGain * (0.25 + prox * 0.75) * sideFactor);
            nGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            nGain.gain.linearRampToValueAtTime(staticVol, t0 + 0.06);
            nGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur * 0.85);

            nSrc.connect(nFilter);
            nFilter.connect(nGain);
            nGain.connect(dest);
            nSrc.onended = () => safeDisconnectAll([nSrc, nFilter, nGain]);
            nSrc.start(t0);
            nSrc.stop(t0 + r.dur * 0.9);
        }
    } catch (_) {}
}

/**
 * ============================================================================
 * 4. 2体目のリアル怪物（realHood）用：布擦れ＆湿った吐息気配音
 * ============================================================================
 */

/**
 * ボロ布が床や壁に擦れるかすれ音＋途切れ途切れの湿った吐息気配音（ステレオ定位対応）
 * @param {number} [proximity=0.5] 0..1
 * @param {number} [delaySec=0]
 * @param {number} [pan=0]
 */
export function playClothWhisper(proximity = 0.5, delaySec = 0, pan = 0) {
    const extra = audioEngine._getExtraPlayContext();
    if (!extra) return;

    const nowWall = performance.now();
    if (nowWall - lastClothWhisperWallMs < 320) return;
    lastClothWhisperWallMs = nowWall;

    const { ctx, noiseBuffer, createPanBus, getSideGainFactor, safeDisconnectAll, safeExpVal } = extra;
    const r = EXTRA_SOUND_RECIPES.clothWhisper;
    const t0 = ctx.currentTime + Math.max(0, delaySec);
    const prox = clamp(proximity, 0.05, 1.0);
    const sideFactor = getSideGainFactor(t0);
    const rustlePeak = safeExpVal((r.minGain + prox * (r.maxGain - r.minGain)) * sideFactor);

    try {
        const { dest, panner } = createPanBus(pan);

        // レイヤー1：古びたボロ布を引きずる低くかすれた擦れノイズ
        if (noiseBuffer) {
            const cSrc = ctx.createBufferSource();
            cSrc.buffer = noiseBuffer;
            const cFilter = ctx.createBiquadFilter();
            cFilter.type = 'bandpass';
            cFilter.frequency.setValueAtTime(r.rustleStartHz * (0.92 + Math.random() * 0.16), t0);
            cFilter.frequency.exponentialRampToValueAtTime(r.rustleEndHz, t0 + r.rustleDur);
            cFilter.Q.value = r.rustleQ;

            const cGain = ctx.createGain();
            cGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            cGain.gain.linearRampToValueAtTime(rustlePeak, t0 + 0.12);
            cGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.rustleDur);

            cSrc.connect(cFilter);
            cFilter.connect(cGain);
            cGain.connect(dest);
            cSrc.onended = () => safeDisconnectAll([cSrc, cFilter, cGain, panner]);
            cSrc.start(t0);
            cSrc.stop(t0 + r.rustleDur + 0.025);

            // レイヤー2：フードの奥から漏れる湿った掠れ吐息（わずかに遅れて抜ける）
            const bt = t0 + r.breathDelaySec;
            const bSrc = ctx.createBufferSource();
            bSrc.buffer = noiseBuffer;
            const bFilter = ctx.createBiquadFilter();
            bFilter.type = 'bandpass';
            bFilter.frequency.setValueAtTime(r.breathStartHz * (0.94 + Math.random() * 0.12), bt);
            bFilter.frequency.exponentialRampToValueAtTime(r.breathEndHz, bt + r.breathDur);
            bFilter.Q.value = r.breathQ;

            const bGain = ctx.createGain();
            const breathVol = safeExpVal(r.breathMaxGain * (0.25 + prox * 0.75) * sideFactor);
            bGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, bt);
            bGain.gain.linearRampToValueAtTime(breathVol, bt + 0.09);
            bGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, bt + r.breathDur);

            bSrc.connect(bFilter);
            bFilter.connect(bGain);
            bGain.connect(dest);
            bSrc.onended = () => safeDisconnectAll([bSrc, bFilter, bGain]);
            bSrc.start(bt);
            bSrc.stop(bt + r.breathDur + 0.02);
        }

        // レイヤー3：かすれた低い喉鳴り気配（三角波＋ローパス）
        const tOsc = ctx.createOscillator();
        const tFilter = ctx.createBiquadFilter();
        const tGain = ctx.createGain();
        const bt = t0 + r.breathDelaySec * 0.8;

        tOsc.type = 'triangle';
        tOsc.frequency.setValueAtTime(r.throatStartHz, bt);
        tOsc.frequency.exponentialRampToValueAtTime(r.throatEndHz, bt + r.breathDur);

        tFilter.type = 'lowpass';
        tFilter.frequency.setValueAtTime(r.throatFilterHz, bt);

        const throatVol = safeExpVal(r.throatMaxGain * (0.20 + prox * 0.80) * sideFactor);
        tGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, bt);
        tGain.gain.linearRampToValueAtTime(throatVol, bt + 0.10);
        tGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, bt + r.breathDur);

        tOsc.connect(tFilter);
        tFilter.connect(tGain);
        tGain.connect(dest);
        tOsc.onended = () => safeDisconnectAll([tOsc, tFilter, tGain, noiseBuffer ? null : panner]);
        tOsc.start(bt);
        tOsc.stop(bt + r.breathDur + 0.025);
    } catch (_) {}
}

/**
 * ============================================================================
 * 5. リアル擬態（realMimic）用：首折れ・顎外れ変貌音（単独再生設計）
 * ============================================================================
 */

/**
 * リアル擬態が普通の会社員から化け物へ豹変する瞬間の変貌音（ボキッ…ガクッ…＋歪み不協和スイープ＋監視カメラ静電歪み）
 * ※0ms重複衝突防止のため simulation.js 側から単独再生される
 * @param {number} [delaySec=0]
 * @param {number} [pan=0]
 */
export function playRealMimicMorph(delaySec = 0, pan = 0) {
    const extra = audioEngine._getExtraPlayContext();
    if (!extra) return;

    const nowWall = performance.now();
    if (nowWall - lastRealMimicMorphWallMs < 260) return;
    lastRealMimicMorphWallMs = nowWall;

    const { ctx, noiseBuffer, createPanBus, triggerDucking, safeDisconnectAll, safeExpVal } = extra;
    const r = EXTRA_SOUND_RECIPES.realMimicMorph;
    const t0 = ctx.currentTime + Math.max(0, delaySec);

    triggerDucking(t0, 0.36);

    try {
        const { dest, panner } = createPanBus(pan);

        // レイヤー1：首が折れて顎が外れる2連の骨軋み破裂ノイズ
        if (noiseBuffer) {
            const c1 = ctx.createBufferSource();
            c1.buffer = noiseBuffer;
            const f1 = ctx.createBiquadFilter();
            f1.type = 'bandpass';
            f1.frequency.setValueAtTime(r.crackHz1, t0);
            f1.Q.value = r.crackQ1;
            const g1 = ctx.createGain();
            g1.gain.setValueAtTime(safeExpVal(r.crackGain1), t0);
            g1.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.crackDur1);
            c1.connect(f1);
            f1.connect(g1);
            g1.connect(dest);
            c1.onended = () => safeDisconnectAll([c1, f1, g1]);
            c1.start(t0);
            c1.stop(t0 + r.crackDur1 + 0.015);

            const t2 = t0 + r.crackDelay2;
            const c2 = ctx.createBufferSource();
            c2.buffer = noiseBuffer;
            const f2 = ctx.createBiquadFilter();
            f2.type = 'bandpass';
            f2.frequency.setValueAtTime(r.crackHz2, t2);
            f2.Q.value = r.crackQ2;
            const g2 = ctx.createGain();
            g2.gain.setValueAtTime(safeExpVal(r.crackGain2), t2);
            g2.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t2 + r.crackDur2);
            c2.connect(f2);
            f2.connect(g2);
            g2.connect(dest);
            c2.onended = () => safeDisconnectAll([c2, f2, g2]);
            c2.start(t2);
            c2.stop(t2 + r.crackDur2 + 0.015);

            // 監視カメラ映像が一瞬歪む静電ノイズ
            const sSrc = ctx.createBufferSource();
            sSrc.buffer = noiseBuffer;
            const sFilter = ctx.createBiquadFilter();
            sFilter.type = 'bandpass';
            sFilter.frequency.setValueAtTime(r.staticStartHz, t0);
            sFilter.frequency.exponentialRampToValueAtTime(r.staticEndHz, t0 + r.staticDur);
            sFilter.Q.value = r.staticQ;
            const sGain = ctx.createGain();
            sGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            sGain.gain.linearRampToValueAtTime(safeExpVal(r.staticGain), t0 + 0.03);
            sGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.staticDur);
            sSrc.connect(sFilter);
            sFilter.connect(sGain);
            sGain.connect(dest);
            sSrc.onended = () => safeDisconnectAll([sSrc, sFilter, sGain]);
            sSrc.start(t0);
            sSrc.stop(t0 + r.staticDur + 0.02);
        }

        // レイヤー2：顎がガクッと落ちる低音ボディ衝撃
        const bodyOsc = ctx.createOscillator();
        const bodyGain = ctx.createGain();
        bodyOsc.type = 'triangle';
        bodyOsc.frequency.setValueAtTime(r.bodyStartHz, t0);
        bodyOsc.frequency.exponentialRampToValueAtTime(r.bodyEndHz, t0 + r.bodyDur);
        bodyGain.gain.setValueAtTime(safeExpVal(r.bodyGain), t0);
        bodyGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.bodyDur);
        bodyOsc.connect(bodyGain);
        bodyGain.connect(dest);
        bodyOsc.onended = () => safeDisconnectAll([bodyOsc, bodyGain]);
        bodyOsc.start(t0);
        bodyOsc.stop(t0 + r.bodyDur + 0.02);

        // レイヤー3：不気味に沈み込む半音ズレ歪みスイープ（最長ノード終了時にpanner解放）
        const dOsc1 = ctx.createOscillator();
        const dOsc2 = ctx.createOscillator();
        const dFilter = ctx.createBiquadFilter();
        const dGain = ctx.createGain();

        dOsc1.type = 'sawtooth';
        dOsc1.frequency.setValueAtTime(r.droneFreq1Start, t0);
        dOsc1.frequency.exponentialRampToValueAtTime(r.droneFreq1End, t0 + r.droneDur);

        dOsc2.type = 'square';
        dOsc2.frequency.setValueAtTime(r.droneFreq2Start, t0);
        dOsc2.frequency.exponentialRampToValueAtTime(r.droneFreq2End, t0 + r.droneDur);

        dFilter.type = 'lowpass';
        dFilter.frequency.setValueAtTime(r.droneFilterStartHz, t0);
        dFilter.frequency.exponentialRampToValueAtTime(r.droneFilterEndHz, t0 + r.droneDur);

        dGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        dGain.gain.linearRampToValueAtTime(safeExpVal(r.droneGain), t0 + 0.04);
        dGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.droneDur);

        dOsc1.connect(dFilter);
        dOsc2.connect(dFilter);
        dFilter.connect(dGain);
        dGain.connect(dest);

        let cleaned = false;
        const cleanupDrone = () => {
            if (cleaned) return;
            cleaned = true;
            safeDisconnectAll([dOsc1, dOsc2, dFilter, dGain, panner]);
        };
        dOsc1.onended = cleanupDrone;
        dOsc1.start(t0);
        dOsc2.start(t0);
        dOsc1.stop(t0 + r.droneDur + 0.03);
        dOsc2.stop(t0 + r.droneDur + 0.03);
    } catch (_) {}
}

/**
 * ============================================================================
 * 5-2. リアル女性擬態（realWomanMimic）用：口裂け笑顔変貌音（単独再生設計）
 * ============================================================================
 */

/**
 * リアル女性擬態が普通の女性から口裂け笑顔へ豹変する瞬間の変貌音
 * （引き攣った高めの掠れ息＋口が横に裂ける湿ったノイズ＋低い擦弦帯域の不協和うなり）
 * ※0ms重複衝突防止のため simulation.js 側から単独再生される
 * @param {number} [delaySec=0]
 * @param {number} [pan=0]
 */
export function playRealWomanMorph(delaySec = 0, pan = 0) {
    const extra = audioEngine._getExtraPlayContext();
    if (!extra) return;

    const nowWall = performance.now();
    if (nowWall - lastRealWomanMorphWallMs < 260) return;
    lastRealWomanMorphWallMs = nowWall;

    const { ctx, noiseBuffer, createPanBus, triggerDucking, safeDisconnectAll, safeExpVal } = extra;
    const r = EXTRA_SOUND_RECIPES.realWomanMorph;
    const t0 = ctx.currentTime + Math.max(0, delaySec);

    triggerDucking(t0, 0.36);

    try {
        const { dest, panner } = createPanBus(pan);

        if (noiseBuffer) {
            // レイヤー1：引き攣った高めの掠れ息（ヒィッ…）
            const gSrc = ctx.createBufferSource();
            gSrc.buffer = noiseBuffer;
            const gFilter = ctx.createBiquadFilter();
            gFilter.type = 'bandpass';
            gFilter.frequency.setValueAtTime(r.gaspStartHz, t0);
            gFilter.frequency.exponentialRampToValueAtTime(r.gaspEndHz, t0 + r.gaspDur);
            gFilter.Q.value = r.gaspQ;

            const gGain = ctx.createGain();
            gGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            gGain.gain.linearRampToValueAtTime(safeExpVal(r.gaspGain), t0 + 0.035);
            gGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.gaspDur);

            gSrc.connect(gFilter);
            gFilter.connect(gGain);
            gGain.connect(dest);
            gSrc.onended = () => safeDisconnectAll([gSrc, gFilter, gGain]);
            gSrc.start(t0);
            gSrc.stop(t0 + r.gaspDur + 0.02);

            // レイヤー2：口角が耳元まで横に裂ける湿った引き裂きノイズ
            const rt = t0 + r.ripDelaySec;
            const rSrc = ctx.createBufferSource();
            rSrc.buffer = noiseBuffer;
            const rFilter = ctx.createBiquadFilter();
            rFilter.type = 'bandpass';
            rFilter.frequency.setValueAtTime(r.ripStartHz, rt);
            rFilter.frequency.exponentialRampToValueAtTime(r.ripPeakHz, rt + r.ripDur * 0.48);
            rFilter.frequency.exponentialRampToValueAtTime(r.ripEndHz, rt + r.ripDur);
            rFilter.Q.value = r.ripQ;

            const rGain = ctx.createGain();
            rGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, rt);
            rGain.gain.linearRampToValueAtTime(safeExpVal(r.ripGain), rt + 0.03);
            rGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, rt + r.ripDur);

            rSrc.connect(rFilter);
            rFilter.connect(rGain);
            rGain.connect(dest);
            rSrc.onended = () => safeDisconnectAll([rSrc, rFilter, rGain]);
            rSrc.start(rt);
            rSrc.stop(rt + r.ripDur + 0.02);
        }

        // レイヤー3：低い擦弦帯域の不協和うなり（311/330Hz, LPF 820→320Hz・最長ノード終了時にpanner解放）
        const sOsc1 = ctx.createOscillator();
        const sOsc2 = ctx.createOscillator();
        const sFilter = ctx.createBiquadFilter();
        const sGain = ctx.createGain();

        sOsc1.type = 'sawtooth';
        sOsc1.frequency.setValueAtTime(r.stringFreq1Start, t0);
        sOsc1.frequency.exponentialRampToValueAtTime(r.stringFreq1End, t0 + r.stringDur);

        sOsc2.type = 'triangle';
        sOsc2.frequency.setValueAtTime(r.stringFreq2Start, t0);
        sOsc2.frequency.exponentialRampToValueAtTime(r.stringFreq2End, t0 + r.stringDur);

        sFilter.type = 'lowpass';
        sFilter.frequency.setValueAtTime(r.stringFilterStartHz, t0);
        sFilter.frequency.exponentialRampToValueAtTime(r.stringFilterEndHz, t0 + r.stringDur);
        sFilter.Q.value = r.stringQ;

        sGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        sGain.gain.linearRampToValueAtTime(safeExpVal(r.stringGain), t0 + 0.045);
        sGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.stringDur);

        sOsc1.connect(sFilter);
        sOsc2.connect(sFilter);
        sFilter.connect(sGain);
        sGain.connect(dest);

        let cleaned = false;
        const cleanupStrings = () => {
            if (cleaned) return;
            cleaned = true;
            safeDisconnectAll([sOsc1, sOsc2, sFilter, sGain, panner]);
        };
        sOsc1.onended = cleanupStrings;
        sOsc1.start(t0);
        sOsc2.start(t0);
        sOsc1.stop(t0 + r.stringDur + 0.03);
        sOsc2.stop(t0 + r.stringDur + 0.03);
    } catch (_) {}
}

/**
 * ============================================================================
 * 5-3. 5体目のリアル怪物（realBreaker）用：壁・扉破断ホラー音
 * ============================================================================
 */

/**
 * 扉や上壁・天井を内側から突き破る6レイヤー最適化ホラー破断音
 * - L1〜L3a（0.00s）：中央 sfxBus へ重低音ボディ＋square倍音＋低域空気圧を出力（箱ごと揺れる重み＆びっくり感）
 * - L3b（0.00s）：パン定位で短い破断アタックノイズ（0.075s）
 * - L4（時間差・素材別破壊）：横ドア（木板裂断2連・枠破砕・鉄枠軋み）／上壁（亀裂3連・コンク崩落）
 * - L5（瓦礫崩落フォーリー）：横ドア 5連（0.510s終了）／上壁 6連（0.587s終了・後半高域のみ着地音と帯域分離）
 * - L6（ホラー低不協和うなり）：door 0.05〜0.46s／upperWall 0.05〜0.31s
 * - panner はローカル完了カウンタ remainingPanSources で最終ノード終了時に1回だけ安全解放
 * @param {'door'|'upperWall'} [breachType='door']
 * @param {number} [pan=0]
 * @param {number} [delaySec=0]
 */
export function playWallBreach(breachType = 'door', pan = 0, delaySec = 0) {
    const extra = audioEngine._getExtraPlayContext();
    if (!extra) return;

    const nowWall = performance.now();
    if (nowWall - lastWallBreachWallMs < AUDIO_CONFIG.IMPACT_COOLDOWN_MS) return;
    lastWallBreachWallMs = nowWall;

    const { ctx, sfxBus, noiseBuffer, createPanBus, triggerDucking, safeDisconnectAll, safeExpVal } = extra;
    const r = EXTRA_SOUND_RECIPES.wallBreach;
    const isUpper = (breachType === 'upperWall');
    const t0 = ctx.currentTime + Math.max(0, delaySec);
    const atk = r.attackSec;

    triggerDucking(t0, isUpper ? r.duckDurUpper : r.duckDurDoor);

    let panner = null;
    let remainingPanSources = 0;
    let pannerDisconnected = false;

    const releasePannerIfDone = () => {
        if (remainingPanSources <= 0 && panner && !pannerDisconnected) {
            pannerDisconnected = true;
            safeDisconnectAll([panner]);
        }
    };

    const attachPanCleanup = (srcNode, nodes) => {
        let cleaned = false;
        srcNode.onended = () => {
            if (cleaned) return;
            cleaned = true;
            safeDisconnectAll(nodes);
            remainingPanSources--;
            releasePannerIfDone();
        };
    };

    try {
        // --- L1：0.00s 重低音ボディ（中央 sfxBus） ---
        const bodyDur = isUpper ? r.bodyUpperDur : r.bodyDoorDur;
        const bodyOsc = ctx.createOscillator();
        const bodyGain = ctx.createGain();
        bodyOsc.type = 'triangle';
        bodyOsc.frequency.setValueAtTime(isUpper ? r.bodyUpperStartHz : r.bodyDoorStartHz, t0);
        bodyOsc.frequency.exponentialRampToValueAtTime(isUpper ? r.bodyUpperEndHz : r.bodyDoorEndHz, t0 + bodyDur);
        bodyGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        bodyGain.gain.linearRampToValueAtTime(safeExpVal(isUpper ? r.bodyUpperGain : r.bodyDoorGain), t0 + atk);
        bodyGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + bodyDur);
        bodyOsc.connect(bodyGain);
        bodyGain.connect(sfxBus);
        bodyOsc.onended = () => safeDisconnectAll([bodyOsc, bodyGain]);
        bodyOsc.start(t0);
        bodyOsc.stop(t0 + bodyDur + 0.015);

        // --- L2：0.00s 倍音アタック（中央 sfxBus・iPhoneスピーカー向け square 波） ---
        const overDur = isUpper ? r.overUpperDur : r.overDoorDur;
        const overOsc = ctx.createOscillator();
        const overLp = ctx.createBiquadFilter();
        const overGain = ctx.createGain();
        overOsc.type = 'square';
        overOsc.frequency.setValueAtTime(isUpper ? r.overUpperStartHz : r.overDoorStartHz, t0);
        overOsc.frequency.exponentialRampToValueAtTime(isUpper ? r.overUpperEndHz : r.overDoorEndHz, t0 + overDur);
        overLp.type = 'lowpass';
        overLp.frequency.setValueAtTime(isUpper ? r.overUpperLpHz : r.overDoorLpHz, t0);
        overGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        overGain.gain.linearRampToValueAtTime(safeExpVal(isUpper ? r.overUpperGain : r.overDoorGain), t0 + atk);
        overGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + overDur);
        overOsc.connect(overLp);
        overLp.connect(overGain);
        overGain.connect(sfxBus);
        overOsc.onended = () => safeDisconnectAll([overOsc, overLp, overGain]);
        overOsc.start(t0);
        overOsc.stop(t0 + overDur + 0.015);

        // --- L3a：0.00s 低域空気圧ノイズ（中央 sfxBus） ---
        if (noiseBuffer) {
            const airDur = isUpper ? r.airUpperDur : r.airDoorDur;
            const airSrc = ctx.createBufferSource();
            airSrc.buffer = noiseBuffer;
            const airLp = ctx.createBiquadFilter();
            airLp.type = 'lowpass';
            airLp.frequency.setValueAtTime(isUpper ? r.airUpperLpHz : r.airDoorLpHz, t0);
            const airGain = ctx.createGain();
            airGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            airGain.gain.linearRampToValueAtTime(safeExpVal(isUpper ? r.airUpperGain : r.airDoorGain), t0 + atk);
            airGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + airDur);
            airSrc.connect(airLp);
            airLp.connect(airGain);
            airGain.connect(sfxBus);
            airSrc.onended = () => safeDisconnectAll([airSrc, airLp, airGain]);
            airSrc.start(t0);
            airSrc.stop(t0 + airDur + 0.015);
        }

        // --- パン定位バス作成（L3b / L4 / L5 / L6 共用） ---
        const panBus = createPanBus(pan);
        const dest = panBus.dest;
        panner = panBus.panner;

        if (noiseBuffer) {
            // --- L3b：0.00s 短破断アタックノイズ ---
            const burstSrc = ctx.createBufferSource();
            burstSrc.buffer = noiseBuffer;
            const burstBp = ctx.createBiquadFilter();
            burstBp.type = 'bandpass';
            burstBp.frequency.setValueAtTime(isUpper ? r.burstUpperHz : r.burstDoorHz, t0);
            burstBp.Q.value = r.burstQ;
            const burstGain = ctx.createGain();
            burstGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            burstGain.gain.linearRampToValueAtTime(safeExpVal(isUpper ? r.burstUpperGain : r.burstDoorGain), t0 + atk);
            burstGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.burstDur);
            burstSrc.connect(burstBp);
            burstBp.connect(burstGain);
            burstGain.connect(dest);
            attachPanCleanup(burstSrc, [burstSrc, burstBp, burstGain]);
            burstSrc.start(t0);
            burstSrc.stop(t0 + r.burstDur + 0.015);
            remainingPanSources++;

            // --- L4：時間差・素材別破壊（裂断クラック＋破砕＋横ドアのみ鉄枠軋み） ---
            const cracks = isUpper ? r.cracksUpper : r.cracksDoor;
            for (let i = 0; i < cracks.length; i++) {
                const ck = cracks[i];
                const ct = t0 + ck.delay;
                const cSrc = ctx.createBufferSource();
                cSrc.buffer = noiseBuffer;
                const cFilter = ctx.createBiquadFilter();
                cFilter.type = 'bandpass';
                cFilter.frequency.setValueAtTime(ck.hz, ct);
                cFilter.Q.value = ck.q;
                const cGain = ctx.createGain();
                cGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, ct);
                cGain.gain.linearRampToValueAtTime(safeExpVal(ck.gain), ct + atk);
                cGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, ct + ck.dur);
                cSrc.connect(cFilter);
                cFilter.connect(cGain);
                cGain.connect(dest);
                attachPanCleanup(cSrc, [cSrc, cFilter, cGain]);
                cSrc.start(ct);
                cSrc.stop(ct + ck.dur + 0.015);
                remainingPanSources++;
            }

            const crT = t0 + (isUpper ? r.crushUpperDelaySec : r.crushDoorDelaySec);
            const crDur = isUpper ? r.crushUpperDur : r.crushDoorDur;
            const crSrc = ctx.createBufferSource();
            crSrc.buffer = noiseBuffer;
            const crFilter = ctx.createBiquadFilter();
            crFilter.type = 'bandpass';
            crFilter.frequency.setValueAtTime(isUpper ? r.crushUpperStartHz : r.crushDoorStartHz, crT);
            crFilter.frequency.exponentialRampToValueAtTime(
                isUpper ? r.crushUpperEndHz : r.crushDoorEndHz,
                crT + crDur
            );
            crFilter.Q.value = isUpper ? r.crushUpperQ : r.crushDoorQ;
            const crGain = ctx.createGain();
            crGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, crT);
            crGain.gain.linearRampToValueAtTime(safeExpVal(isUpper ? r.crushUpperGain : r.crushDoorGain), crT + atk);
            crGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, crT + crDur);
            crSrc.connect(crFilter);
            crFilter.connect(crGain);
            crGain.connect(dest);
            attachPanCleanup(crSrc, [crSrc, crFilter, crGain]);
            crSrc.start(crT);
            crSrc.stop(crT + crDur + 0.015);
            remainingPanSources++;

            if (!isUpper) {
                const clT = t0 + r.clangDoorDelaySec;
                const clSrc = ctx.createBufferSource();
                clSrc.buffer = noiseBuffer;
                const clFilter = ctx.createBiquadFilter();
                clFilter.type = 'bandpass';
                clFilter.frequency.setValueAtTime(r.clangDoorStartHz, clT);
                clFilter.frequency.exponentialRampToValueAtTime(r.clangDoorEndHz, clT + r.clangDoorDur);
                clFilter.Q.value = r.clangDoorQ;
                const clGain = ctx.createGain();
                clGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, clT);
                clGain.gain.linearRampToValueAtTime(safeExpVal(r.clangDoorGain), clT + atk);
                clGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, clT + r.clangDoorDur);
                clSrc.connect(clFilter);
                clFilter.connect(clGain);
                clGain.connect(dest);
                attachPanCleanup(clSrc, [clSrc, clFilter, clGain]);
                clSrc.start(clT);
                clSrc.stop(clT + r.clangDoorDur + 0.015);
                remainingPanSources++;
            }

            // --- L5：瓦礫崩落フォーリー（door: 5連 / upperWall: 6連） ---
            const delays = isUpper ? r.debrisUpperDelays : r.debrisDoorDelays;
            const freqs = isUpper ? r.debrisUpperHz : r.debrisDoorHz;
            const gains = isUpper ? r.debrisUpperGains : r.debrisDoorGains;
            const debDur = isUpper ? r.debrisUpperDur : r.debrisDoorDur;
            for (let i = 0; i < delays.length; i++) {
                const dt = t0 + delays[i];
                const dSrc = ctx.createBufferSource();
                dSrc.buffer = noiseBuffer;
                const dFilter = ctx.createBiquadFilter();
                dFilter.type = 'bandpass';
                dFilter.frequency.setValueAtTime(freqs[i], dt);
                dFilter.Q.value = r.debrisQ;
                const dGain = ctx.createGain();
                dGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, dt);
                dGain.gain.linearRampToValueAtTime(safeExpVal(gains[i]), dt + atk);
                dGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, dt + debDur);
                dSrc.connect(dFilter);
                dFilter.connect(dGain);
                dGain.connect(dest);
                attachPanCleanup(dSrc, [dSrc, dFilter, dGain]);
                dSrc.start(dt);
                dSrc.stop(dt + debDur + 0.012);
                remainingPanSources++;
            }
        }

        // --- L6：ホラー低不協和うなり ---
        const drT = t0 + r.droneDelaySec;
        const drDur = isUpper ? r.droneUpperDur : r.droneDoorDur;
        const drHz1 = isUpper ? r.droneUpperHz1 : r.droneDoorHz1;
        const drHz2 = isUpper ? r.droneUpperHz2 : r.droneDoorHz2;
        const dOsc1 = ctx.createOscillator();
        const dOsc2 = ctx.createOscillator();
        const dLp = ctx.createBiquadFilter();
        const dGain = ctx.createGain();

        dOsc1.type = 'sawtooth';
        dOsc1.frequency.setValueAtTime(drHz1, drT);
        dOsc1.frequency.linearRampToValueAtTime(drHz1 * 0.92, drT + drDur);

        dOsc2.type = 'triangle';
        dOsc2.frequency.setValueAtTime(drHz2, drT);
        dOsc2.frequency.linearRampToValueAtTime(drHz2 * 0.94, drT + drDur);

        dLp.type = 'lowpass';
        dLp.frequency.setValueAtTime(isUpper ? r.droneUpperLpStartHz : r.droneDoorLpStartHz, drT);
        dLp.frequency.exponentialRampToValueAtTime(isUpper ? r.droneUpperLpEndHz : r.droneDoorLpEndHz, drT + drDur);

        dGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, drT);
        dGain.gain.linearRampToValueAtTime(safeExpVal(r.droneGain), drT + 0.035);
        dGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, drT + drDur);

        dOsc1.connect(dLp);
        dOsc2.connect(dLp);
        dLp.connect(dGain);
        dGain.connect(dest);

        attachPanCleanup(dOsc1, [dOsc1, dOsc2, dLp, dGain]);
        dOsc1.start(drT);
        dOsc1.stop(drT + drDur + 0.015);
        remainingPanSources++;
        dOsc2.start(drT);
        dOsc2.stop(drT + drDur + 0.015);

        releasePannerIfDone();
    } catch (_) {
        releasePannerIfDone();
    }
}

/**
 * ============================================================================
 * 6. 拡張ジャンプスケア音群（audioEngine へ自己登録）
 * ============================================================================
 */

/**
 * 系統7：天井崩落落下型ジャンプスケア音（dropLurker）
 * - 天井ボード崩落ノイズ → 重低音落下衝撃 → 不協和絶叫クラスター
 * @param {object} extra
 * @param {number} t0
 */
function playJumpscareCeilingDrop(extra, t0) {
    const { ctx, sfxBus, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    const r = EXTRA_SOUND_RECIPES.jumpscareCeilingDrop;

    // 1. 天井ボードが裂け落ちる崩落ノイズ
    if (noiseBuffer) {
        const cSrc = ctx.createBufferSource();
        cSrc.buffer = noiseBuffer;
        const cFilter = ctx.createBiquadFilter();
        cFilter.type = 'bandpass';
        cFilter.frequency.setValueAtTime(r.crackStartHz, t0);
        cFilter.frequency.exponentialRampToValueAtTime(r.crackEndHz, t0 + r.crackDur);
        cFilter.Q.value = r.crackQ;

        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(safeExpVal(r.crackGain), t0);
        cGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.crackDur);

        cSrc.connect(cFilter);
        cFilter.connect(cGain);
        cGain.connect(sfxBus);
        cSrc.onended = () => safeDisconnectAll([cSrc, cFilter, cGain]);
        cSrc.start(t0);
        cSrc.stop(t0 + r.crackDur + 0.03);
    }

    // 2. 頭上から叩きつけられる特大重低音インパクト
    const st = t0 + r.slamDelaySec;
    const slamOsc = ctx.createOscillator();
    const slamGain = ctx.createGain();
    slamOsc.type = 'triangle';
    slamOsc.frequency.setValueAtTime(r.slamBodyStartHz, st);
    slamOsc.frequency.exponentialRampToValueAtTime(r.slamBodyEndHz, st + r.slamBodyDur);
    slamGain.gain.setValueAtTime(safeExpVal(r.slamBodyGain), st);
    slamGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + r.slamBodyDur);
    slamOsc.connect(slamGain);
    slamGain.connect(sfxBus);
    slamOsc.onended = () => safeDisconnectAll([slamOsc, slamGain]);
    slamOsc.start(st);
    slamOsc.stop(st + r.slamBodyDur + 0.03);

    // 3. 絶叫不協和音クラスター
    const ct = t0 + r.clusterDelaySec;
    const clusterDur = Math.max(0.2, r.dur - r.clusterDelaySec);
    for (let i = 0; i < r.clusterHz.length; i++) {
        const baseF = r.clusterHz[i];
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(baseF, ct);
        osc.frequency.linearRampToValueAtTime(baseF * (0.82 + Math.random() * 0.24), ct + clusterDur * 0.9);

        gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, ct);
        gain.gain.linearRampToValueAtTime(safeExpVal(r.clusterGain), ct + 0.03);
        gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, ct + clusterDur);

        osc.connect(gain);
        gain.connect(sfxBus);
        osc.onended = () => safeDisconnectAll([osc, gain]);
        osc.start(ct);
        osc.stop(ct + clusterDur + 0.03);
    }
}

/**
 * 系統8：超高速突進・残像衝突型ジャンプスケア音（sprinter）
 * - 鋭いドップラー風切りスイープ → ゼロ距離重衝撃 → 急激な無音カット
 * @param {object} extra
 * @param {number} t0
 */
function playJumpscareSpeedBlur(extra, t0) {
    const { ctx, sfxBus, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    const r = EXTRA_SOUND_RECIPES.jumpscareSpeedBlur;

    // 1. 鋭く駆け抜けるドップラー風切りノイズ
    if (noiseBuffer) {
        const wSrc = ctx.createBufferSource();
        wSrc.buffer = noiseBuffer;
        const wFilter = ctx.createBiquadFilter();
        wFilter.type = 'bandpass';
        wFilter.frequency.setValueAtTime(r.whooshStartHz, t0);
        wFilter.frequency.exponentialRampToValueAtTime(r.whooshPeakHz, t0 + r.sweepDur * 0.85);
        wFilter.frequency.exponentialRampToValueAtTime(r.whooshEndHz, t0 + r.cutDur);
        wFilter.Q.value = r.whooshQ;

        const wGain = ctx.createGain();
        wGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        wGain.gain.linearRampToValueAtTime(safeExpVal(r.whooshGain), t0 + r.sweepDur * 0.78);
        wGain.gain.setValueAtTime(safeExpVal(r.whooshGain * 0.78), t0 + r.cutDur - 0.03);
        wGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.cutDur);

        wSrc.connect(wFilter);
        wFilter.connect(wGain);
        wGain.connect(sfxBus);
        wSrc.onended = () => safeDisconnectAll([wSrc, wFilter, wGain]);
        wSrc.start(t0);
        wSrc.stop(t0 + r.cutDur + 0.02);
    }

    // 2. 突進スピード感を強調する上昇スイープ音
    const sweepOsc = ctx.createOscillator();
    const sweepGain = ctx.createGain();
    sweepOsc.type = 'sawtooth';
    sweepOsc.frequency.setValueAtTime(r.sweepStartHz, t0);
    sweepOsc.frequency.exponentialRampToValueAtTime(r.sweepEndHz, t0 + r.sweepDur);
    sweepGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
    sweepGain.gain.linearRampToValueAtTime(safeExpVal(r.sweepGain), t0 + r.sweepDur * 0.85);
    sweepGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.sweepDur + 0.05);
    sweepOsc.connect(sweepGain);
    sweepGain.connect(sfxBus);
    sweepOsc.onended = () => safeDisconnectAll([sweepOsc, sweepGain]);
    sweepOsc.start(t0);
    sweepOsc.stop(t0 + r.sweepDur + 0.07);

    // 3. ゼロ距離衝突の重低音インパクト＋衝撃ノイズ（cutDur で急停止）
    const ht = t0 + r.hitDelaySec;
    const remainDur = Math.max(0.15, r.cutDur - r.hitDelaySec);

    const hitOsc = ctx.createOscillator();
    const hitGain = ctx.createGain();
    hitOsc.type = 'triangle';
    hitOsc.frequency.setValueAtTime(r.hitBodyStartHz, ht);
    hitOsc.frequency.exponentialRampToValueAtTime(r.hitBodyEndHz, ht + remainDur * 0.85);
    hitGain.gain.setValueAtTime(safeExpVal(r.hitBodyGain), ht);
    hitGain.gain.setValueAtTime(safeExpVal(r.hitBodyGain * 0.45), ht + remainDur - 0.03);
    hitGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, ht + remainDur);
    hitOsc.connect(hitGain);
    hitGain.connect(sfxBus);
    hitOsc.onended = () => safeDisconnectAll([hitOsc, hitGain]);
    hitOsc.start(ht);
    hitOsc.stop(ht + remainDur + 0.02);

    if (noiseBuffer) {
        const hSrc = ctx.createBufferSource();
        hSrc.buffer = noiseBuffer;
        const hFilter = ctx.createBiquadFilter();
        hFilter.type = 'bandpass';
        hFilter.frequency.setValueAtTime(r.hitNoiseHz, ht);
        hFilter.Q.value = 1.3;
        const hGain = ctx.createGain();
        hGain.gain.setValueAtTime(safeExpVal(r.hitNoiseGain), ht);
        hGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, ht + Math.min(0.28, remainDur));
        hSrc.connect(hFilter);
        hFilter.connect(hGain);
        hGain.connect(sfxBus);
        hSrc.onended = () => safeDisconnectAll([hSrc, hFilter, hGain]);
        hSrc.start(ht);
        hSrc.stop(ht + Math.min(0.30, remainDur + 0.02));
    }
}

/**
 * 系統9：リアル怪物ゼロ距離凝視・監視カメラ砂嵐暗転型ジャンプスケア音（realMonster）
 * - 圧迫感のある重低音ドローン＋監視カメラ砂嵐ノイズ＋微弱な耳鳴り → 急激な無音カット
 * @param {object} extra
 * @param {number} t0
 */
function playJumpscareRealStare(extra, t0) {
    const { ctx, sfxBus, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    const r = EXTRA_SOUND_RECIPES.jumpscareRealStare;
    const cutT = t0 + r.cutDur;

    // 1. 圧迫感のある重低音ドローン（cutDur で急停止）
    const dOsc1 = ctx.createOscillator();
    const dOsc2 = ctx.createOscillator();
    const dFilter = ctx.createBiquadFilter();
    const dGain = ctx.createGain();

    dOsc1.type = 'sawtooth';
    dOsc1.frequency.setValueAtTime(r.droneHz1, t0);
    dOsc1.frequency.linearRampToValueAtTime(r.droneHz1 * 0.88, cutT);

    dOsc2.type = 'triangle';
    dOsc2.frequency.setValueAtTime(r.droneHz2, t0);
    dOsc2.frequency.linearRampToValueAtTime(r.droneHz2 * 0.92, cutT);

    dFilter.type = 'lowpass';
    dFilter.frequency.setValueAtTime(r.droneFilterHz, t0);

    dGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
    dGain.gain.linearRampToValueAtTime(safeExpVal(r.droneGain), t0 + 0.05);
    dGain.gain.setValueAtTime(safeExpVal(r.droneGain * 0.92), cutT - 0.02);
    dGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, cutT);

    dOsc1.connect(dFilter);
    dOsc2.connect(dFilter);
    dFilter.connect(dGain);
    dGain.connect(sfxBus);

    let cleaned = false;
    const cleanupDrone = () => {
        if (cleaned) return;
        cleaned = true;
        safeDisconnectAll([dOsc1, dOsc2, dFilter, dGain]);
    };
    dOsc1.onended = cleanupDrone;
    dOsc1.start(t0);
    dOsc2.start(t0);
    dOsc1.stop(cutT + 0.025);
    dOsc2.stop(cutT + 0.025);

    // 2. 監視カメラの激しい砂嵐ノイズ（cutDur でプツッと無音カット）
    if (noiseBuffer) {
        const sSrc = ctx.createBufferSource();
        sSrc.buffer = noiseBuffer;
        const sFilter = ctx.createBiquadFilter();
        sFilter.type = 'bandpass';
        sFilter.frequency.setValueAtTime(r.staticStartHz, t0);
        sFilter.frequency.exponentialRampToValueAtTime(r.staticEndHz, cutT);
        sFilter.Q.value = r.staticQ;

        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(safeExpVal(r.staticGain), t0);
        sGain.gain.setValueAtTime(safeExpVal(r.staticGain * 0.85), cutT - 0.02);
        sGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, cutT);

        sSrc.connect(sFilter);
        sFilter.connect(sGain);
        sGain.connect(sfxBus);
        sSrc.onended = () => safeDisconnectAll([sSrc, sFilter, sGain]);
        sSrc.start(t0);
        sSrc.stop(cutT + 0.02);
    }

    // 3. 異質さを際立たせる細い耳鳴りトーン（cutDur で急停止）
    const rOsc = ctx.createOscillator();
    const rGain = ctx.createGain();
    rOsc.type = 'sine';
    rOsc.frequency.setValueAtTime(r.ringHz, t0);
    rOsc.frequency.linearRampToValueAtTime(r.ringHz * 0.96, cutT);
    rGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
    rGain.gain.linearRampToValueAtTime(safeExpVal(r.ringGain), t0 + 0.04);
    rGain.gain.setValueAtTime(safeExpVal(r.ringGain * 0.8), cutT - 0.02);
    rGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, cutT);
    rOsc.connect(rGain);
    rGain.connect(sfxBus);
    rOsc.onended = () => safeDisconnectAll([rOsc, rGain]);
    rOsc.start(t0);
    rOsc.stop(cutT + 0.02);
}

/**
 * 系統10：ボロ布フード斜め覗き込み・暗転呑み込み型ジャンプスケア音（realHood）
 * - 低い不協和唸り＋布が覆い被さる重い擦れ＆監視カメラ砂嵐ノイズ＋至近距離の掠れ吐息 → 1.02s で急激な無音カット
 * @param {object} extra
 * @param {number} t0
 */
function playJumpscareRealHoodPeek(extra, t0) {
    const { ctx, sfxBus, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    const r = EXTRA_SOUND_RECIPES.jumpscareRealHoodPeek;
    const cutT = t0 + r.cutDur;

    // 1. 低い不協和唸り（cutDur で急停止）
    const dOsc1 = ctx.createOscillator();
    const dOsc2 = ctx.createOscillator();
    const dFilter = ctx.createBiquadFilter();
    const dGain = ctx.createGain();

    dOsc1.type = 'sawtooth';
    dOsc1.frequency.setValueAtTime(r.droneHz1, t0);
    dOsc1.frequency.linearRampToValueAtTime(r.droneHz1 * 0.84, cutT);

    dOsc2.type = 'triangle';
    dOsc2.frequency.setValueAtTime(r.droneHz2, t0);
    dOsc2.frequency.linearRampToValueAtTime(r.droneHz2 * 0.90, cutT);

    dFilter.type = 'lowpass';
    dFilter.frequency.setValueAtTime(r.droneFilterStartHz, t0);
    dFilter.frequency.exponentialRampToValueAtTime(r.droneFilterEndHz, cutT);

    dGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
    dGain.gain.linearRampToValueAtTime(safeExpVal(r.droneGain), t0 + 0.06);
    dGain.gain.setValueAtTime(safeExpVal(r.droneGain * 0.88), cutT - 0.02);
    dGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, cutT);

    dOsc1.connect(dFilter);
    dOsc2.connect(dFilter);
    dFilter.connect(dGain);
    dGain.connect(sfxBus);

    let cleaned = false;
    const cleanupDrone = () => {
        if (cleaned) return;
        cleaned = true;
        safeDisconnectAll([dOsc1, dOsc2, dFilter, dGain]);
    };
    dOsc1.onended = cleanupDrone;
    dOsc1.start(t0);
    dOsc2.start(t0);
    dOsc1.stop(cutT + 0.025);
    dOsc2.stop(cutT + 0.025);

    if (noiseBuffer) {
        // 2. ボロ布が視界を飲み込む重い擦れ＋監視カメラ砂嵐ノイズ（cutDur で無音カット）
        const sSrc = ctx.createBufferSource();
        sSrc.buffer = noiseBuffer;
        const sFilter = ctx.createBiquadFilter();
        sFilter.type = 'bandpass';
        sFilter.frequency.setValueAtTime(r.shroudStartHz, t0);
        sFilter.frequency.exponentialRampToValueAtTime(r.shroudEndHz, cutT);
        sFilter.Q.value = r.shroudQ;

        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        sGain.gain.linearRampToValueAtTime(safeExpVal(r.shroudGain), t0 + 0.05);
        sGain.gain.setValueAtTime(safeExpVal(r.shroudGain * 0.86), cutT - 0.02);
        sGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, cutT);

        sSrc.connect(sFilter);
        sFilter.connect(sGain);
        sGain.connect(sfxBus);
        sSrc.onended = () => safeDisconnectAll([sSrc, sFilter, sGain]);
        sSrc.start(t0);
        sSrc.stop(cutT + 0.02);

        // 3. 至近距離で耳元に吹きかかる湿った掠れ吐息
        const gt = t0 + r.gaspDelaySec;
        const gSrc = ctx.createBufferSource();
        gSrc.buffer = noiseBuffer;
        const gFilter = ctx.createBiquadFilter();
        gFilter.type = 'bandpass';
        gFilter.frequency.setValueAtTime(r.gaspStartHz, gt);
        gFilter.frequency.exponentialRampToValueAtTime(r.gaspEndHz, gt + r.gaspDur);
        gFilter.Q.value = r.gaspQ;

        const gGain = ctx.createGain();
        gGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, gt);
        gGain.gain.linearRampToValueAtTime(safeExpVal(r.gaspGain), gt + 0.05);
        gGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, gt + r.gaspDur);

        gSrc.connect(gFilter);
        gFilter.connect(gGain);
        gGain.connect(sfxBus);
        gSrc.onended = () => safeDisconnectAll([gSrc, gFilter, gGain]);
        gSrc.start(gt);
        gSrc.stop(gt + r.gaspDur + 0.02);
    }
}

/**
 * 系統11：リアル擬態・顎裂けゼロ距離襲撃＆砂嵐暗転型ジャンプスケア音（realMimic）
 * - 顎が裂ける破裂ノイズ＋重低音顎外れインパクト＋不協和絶叫クラスター＋監視カメラ砂嵐 → 0.94s で急激な無音カット
 * @param {object} extra
 * @param {number} t0
 */
function playJumpscareRealJawSplit(extra, t0) {
    const { ctx, sfxBus, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    const r = EXTRA_SOUND_RECIPES.jumpscareRealJawSplit;
    const cutT = t0 + r.cutDur;

    // 1. 顎が縦に裂け開く鋭い破裂・引き裂きノイズ
    if (noiseBuffer) {
        const ripSrc = ctx.createBufferSource();
        ripSrc.buffer = noiseBuffer;
        const ripFilter = ctx.createBiquadFilter();
        ripFilter.type = 'bandpass';
        ripFilter.frequency.setValueAtTime(r.ripStartHz, t0);
        ripFilter.frequency.exponentialRampToValueAtTime(r.ripEndHz, t0 + r.ripDur);
        ripFilter.Q.value = r.ripQ;

        const ripGain = ctx.createGain();
        ripGain.gain.setValueAtTime(safeExpVal(r.ripGain), t0);
        ripGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.ripDur);

        ripSrc.connect(ripFilter);
        ripFilter.connect(ripGain);
        ripGain.connect(sfxBus);
        ripSrc.onended = () => safeDisconnectAll([ripSrc, ripFilter, ripGain]);
        ripSrc.start(t0);
        ripSrc.stop(t0 + r.ripDur + 0.02);
    }

    // 2. 顎外れ＆ゼロ距離衝突の重低音インパクト
    const jawOsc = ctx.createOscillator();
    const jawGain = ctx.createGain();
    jawOsc.type = 'triangle';
    jawOsc.frequency.setValueAtTime(r.jawBodyStartHz, t0);
    jawOsc.frequency.exponentialRampToValueAtTime(r.jawBodyEndHz, t0 + r.jawBodyDur);
    jawGain.gain.setValueAtTime(safeExpVal(r.jawBodyGain), t0);
    jawGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.jawBodyDur);
    jawOsc.connect(jawGain);
    jawGain.connect(sfxBus);
    jawOsc.onended = () => safeDisconnectAll([jawOsc, jawGain]);
    jawOsc.start(t0);
    jawOsc.stop(t0 + r.jawBodyDur + 0.025);

    // 3. 歪んだ不協和絶叫クラスター（cutDur で急停止）
    const ct = t0 + r.clusterDelaySec;
    for (let i = 0; i < r.clusterHz.length; i++) {
        const baseF = r.clusterHz[i];
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = i % 2 === 0 ? 'sawtooth' : 'square';
        osc.frequency.setValueAtTime(baseF, ct);
        osc.frequency.linearRampToValueAtTime(baseF * (0.78 + Math.random() * 0.24), cutT);

        gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, ct);
        gain.gain.linearRampToValueAtTime(safeExpVal(r.clusterGain), ct + 0.03);
        gain.gain.setValueAtTime(safeExpVal(r.clusterGain * 0.84), cutT - 0.02);
        gain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, cutT);

        osc.connect(gain);
        gain.connect(sfxBus);
        osc.onended = () => safeDisconnectAll([osc, gain]);
        osc.start(ct);
        osc.stop(cutT + 0.025);
    }

    // 4. 監視カメラの激しい砂嵐ノイズ（cutDur でプツッと無音カット）
    if (noiseBuffer) {
        const st = t0 + r.staticDelaySec;
        const sSrc = ctx.createBufferSource();
        sSrc.buffer = noiseBuffer;
        const sFilter = ctx.createBiquadFilter();
        sFilter.type = 'bandpass';
        sFilter.frequency.setValueAtTime(r.staticStartHz, st);
        sFilter.frequency.exponentialRampToValueAtTime(r.staticEndHz, cutT);
        sFilter.Q.value = r.staticQ;

        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st);
        sGain.gain.linearRampToValueAtTime(safeExpVal(r.staticGain), st + 0.04);
        sGain.gain.setValueAtTime(safeExpVal(r.staticGain * 0.88), cutT - 0.02);
        sGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, cutT);

        sSrc.connect(sFilter);
        sFilter.connect(sGain);
        sGain.connect(sfxBus);
        sSrc.onended = () => safeDisconnectAll([sSrc, sFilter, sGain]);
        sSrc.start(st);
        sSrc.stop(cutT + 0.02);
    }
}

/**
 * 系統12：リアル女性擬態・口裂け笑顔ゼロ距離襲撃＆砂嵐暗転型ジャンプスケア音（realWomanMimic）
 * - 引き攣った掠れ笑い風ノイズ＋耳鳴り高音＋不協和うなり＋監視カメラ砂嵐 → 0.96s で急激な無音カット
 * @param {object} extra
 * @param {number} t0
 */
function playJumpscareRealWomanSmile(extra, t0) {
    const { ctx, sfxBus, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    const r = EXTRA_SOUND_RECIPES.jumpscareRealWomanSmile;
    const cutT = t0 + r.cutDur;

    // 1. 引き攣った3連の掠れ笑い風ノイズ（ヒッ…ヒッ…フッ…）
    if (noiseBuffer) {
        for (let i = 0; i < r.laughDelays.length; i++) {
            const lt = t0 + r.laughDelays[i];
            const lSrc = ctx.createBufferSource();
            lSrc.buffer = noiseBuffer;
            const lFilter = ctx.createBiquadFilter();
            lFilter.type = 'bandpass';
            lFilter.frequency.setValueAtTime(r.laughStartHz[i], lt);
            lFilter.frequency.exponentialRampToValueAtTime(r.laughEndHz[i], lt + r.laughDur);
            lFilter.Q.value = r.laughQ;

            const lGain = ctx.createGain();
            lGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, lt);
            lGain.gain.linearRampToValueAtTime(safeExpVal(r.laughGain * (i === 1 ? 1.0 : 0.88)), lt + 0.025);
            lGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, lt + r.laughDur);

            lSrc.connect(lFilter);
            lFilter.connect(lGain);
            lGain.connect(sfxBus);
            lSrc.onended = () => safeDisconnectAll([lSrc, lFilter, lGain]);
            lSrc.start(lt);
            lSrc.stop(lt + r.laughDur + 0.02);
        }
    }

    // 2. 冷たく刺さる高音の耳鳴りトーン（cutDur で急停止）
    const rOsc = ctx.createOscillator();
    const rGain = ctx.createGain();
    rOsc.type = 'sine';
    rOsc.frequency.setValueAtTime(r.ringStartHz, t0);
    rOsc.frequency.linearRampToValueAtTime(r.ringEndHz, cutT);
    rGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
    rGain.gain.linearRampToValueAtTime(safeExpVal(r.ringGain), t0 + 0.04);
    rGain.gain.setValueAtTime(safeExpVal(r.ringGain * 0.85), cutT - 0.02);
    rGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, cutT);
    rOsc.connect(rGain);
    rGain.connect(sfxBus);
    rOsc.onended = () => safeDisconnectAll([rOsc, rGain]);
    rOsc.start(t0);
    rOsc.stop(cutT + 0.02);

    // 3. 圧迫感のある不協和うなり（cutDur で急停止）
    const dOsc1 = ctx.createOscillator();
    const dOsc2 = ctx.createOscillator();
    const dFilter = ctx.createBiquadFilter();
    const dGain = ctx.createGain();

    dOsc1.type = 'sawtooth';
    dOsc1.frequency.setValueAtTime(r.droneHz1, t0);
    dOsc1.frequency.linearRampToValueAtTime(r.droneHz1 * 0.90, cutT);

    dOsc2.type = 'triangle';
    dOsc2.frequency.setValueAtTime(r.droneHz2, t0);
    dOsc2.frequency.linearRampToValueAtTime(r.droneHz2 * 0.95, cutT);

    dFilter.type = 'lowpass';
    dFilter.frequency.setValueAtTime(r.droneFilterStartHz, t0);
    dFilter.frequency.exponentialRampToValueAtTime(r.droneFilterEndHz, cutT);

    dGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
    dGain.gain.linearRampToValueAtTime(safeExpVal(r.droneGain), t0 + 0.05);
    dGain.gain.setValueAtTime(safeExpVal(r.droneGain * 0.88), cutT - 0.02);
    dGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, cutT);

    dOsc1.connect(dFilter);
    dOsc2.connect(dFilter);
    dFilter.connect(dGain);
    dGain.connect(sfxBus);

    let cleaned = false;
    const cleanupDrone = () => {
        if (cleaned) return;
        cleaned = true;
        safeDisconnectAll([dOsc1, dOsc2, dFilter, dGain]);
    };
    dOsc1.onended = cleanupDrone;
    dOsc1.start(t0);
    dOsc2.start(t0);
    dOsc1.stop(cutT + 0.025);
    dOsc2.stop(cutT + 0.025);

    // 4. 監視カメラの激しい砂嵐ノイズ（cutDur でプツッと無音カット）
    if (noiseBuffer) {
        const st = t0 + r.staticDelaySec;
        const sSrc = ctx.createBufferSource();
        sSrc.buffer = noiseBuffer;
        const sFilter = ctx.createBiquadFilter();
        sFilter.type = 'bandpass';
        sFilter.frequency.setValueAtTime(r.staticStartHz, st);
        sFilter.frequency.exponentialRampToValueAtTime(r.staticEndHz, cutT);
        sFilter.Q.value = r.staticQ;

        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st);
        sGain.gain.linearRampToValueAtTime(safeExpVal(r.staticGain), st + 0.04);
        sGain.gain.setValueAtTime(safeExpVal(r.staticGain * 0.88), cutT - 0.02);
        sGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, cutT);

        sSrc.connect(sFilter);
        sFilter.connect(sGain);
        sGain.connect(sfxBus);
        sSrc.onended = () => safeDisconnectAll([sSrc, sFilter, sGain]);
        sSrc.start(st);
        sSrc.stop(cutT + 0.02);
    }
}

/**
 * 系統13：リアル壁破り怪物・巨体粉砕ゼロ距離襲撃＆砂嵐暗転型ジャンプスケア音（realBreaker）
 * - コンクリート＆鉄骨破砕ノイズ＋極重低音インパクト＋square倍音補強＋低不協和ドローン＋監視カメラ砂嵐 → 0.95s で急激な無音カット
 * @param {object} extra
 * @param {number} t0
 */
function playJumpscareRealWallCrush(extra, t0) {
    const { ctx, sfxBus, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    const r = EXTRA_SOUND_RECIPES.jumpscareRealWallCrush;
    const cutT = t0 + r.cutDur;

    // 1. 鉄骨＆コンクリートが砕け散る鋭い破砕ノイズ
    if (noiseBuffer) {
        const cSrc = ctx.createBufferSource();
        cSrc.buffer = noiseBuffer;
        const cFilter = ctx.createBiquadFilter();
        cFilter.type = 'bandpass';
        cFilter.frequency.setValueAtTime(r.crushStartHz, t0);
        cFilter.frequency.exponentialRampToValueAtTime(r.crushEndHz, t0 + r.crushDur);
        cFilter.Q.value = r.crushQ;

        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(safeExpVal(r.crushGain), t0);
        cGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.crushDur);

        cSrc.connect(cFilter);
        cFilter.connect(cGain);
        cGain.connect(sfxBus);
        cSrc.onended = () => safeDisconnectAll([cSrc, cFilter, cGain]);
        cSrc.start(t0);
        cSrc.stop(t0 + r.crushDur + 0.02);
    }

    // 2. 巨体の両拳がゼロ距離へ叩き込まれる極重低音インパクト
    const impOsc = ctx.createOscillator();
    const impGain = ctx.createGain();
    impOsc.type = 'triangle';
    impOsc.frequency.setValueAtTime(r.impactBodyStartHz, t0);
    impOsc.frequency.exponentialRampToValueAtTime(r.impactBodyEndHz, t0 + r.impactBodyDur);
    impGain.gain.setValueAtTime(safeExpVal(r.impactBodyGain), t0);
    impGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.impactBodyDur);
    impOsc.connect(impGain);
    impGain.connect(sfxBus);
    impOsc.onended = () => safeDisconnectAll([impOsc, impGain]);
    impOsc.start(t0);
    impOsc.stop(t0 + r.impactBodyDur + 0.025);

    // 2b. iPhoneスピーカー向け低域倍音補強（square 210 → 66Hz / LPF 560Hz）
    const overOsc = ctx.createOscillator();
    const overLp = ctx.createBiquadFilter();
    const overGain = ctx.createGain();
    overOsc.type = 'square';
    overOsc.frequency.setValueAtTime(r.overStartHz, t0);
    overOsc.frequency.exponentialRampToValueAtTime(r.overEndHz, t0 + r.overDur);
    overLp.type = 'lowpass';
    overLp.frequency.setValueAtTime(r.overLpHz, t0);
    overGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
    overGain.gain.linearRampToValueAtTime(safeExpVal(r.overGain), t0 + 0.002);
    overGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.overDur);
    overOsc.connect(overLp);
    overLp.connect(overGain);
    overGain.connect(sfxBus);
    overOsc.onended = () => safeDisconnectAll([overOsc, overLp, overGain]);
    overOsc.start(t0);
    overOsc.stop(t0 + r.overDur + 0.02);

    // 3. 圧迫感のある極低不協和ドローン（cutDur で急停止）
    const dt = t0 + r.droneDelaySec;
    const dOsc1 = ctx.createOscillator();
    const dOsc2 = ctx.createOscillator();
    const dFilter = ctx.createBiquadFilter();
    const dGain = ctx.createGain();

    dOsc1.type = 'sawtooth';
    dOsc1.frequency.setValueAtTime(r.droneHz1, dt);
    dOsc1.frequency.linearRampToValueAtTime(r.droneHz1 * 0.86, cutT);

    dOsc2.type = 'triangle';
    dOsc2.frequency.setValueAtTime(r.droneHz2, dt);
    dOsc2.frequency.linearRampToValueAtTime(r.droneHz2 * 0.90, cutT);

    dFilter.type = 'lowpass';
    dFilter.frequency.setValueAtTime(r.droneLpStartHz, dt);
    dFilter.frequency.exponentialRampToValueAtTime(r.droneLpEndHz, cutT);

    dGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, dt);
    dGain.gain.linearRampToValueAtTime(safeExpVal(r.droneGain), dt + 0.045);
    dGain.gain.setValueAtTime(safeExpVal(r.droneGain * 0.90), cutT - 0.02);
    dGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, cutT);

    dOsc1.connect(dFilter);
    dOsc2.connect(dFilter);
    dFilter.connect(dGain);
    dGain.connect(sfxBus);

    let cleaned = false;
    dOsc1.onended = () => {
        if (cleaned) return;
        cleaned = true;
        safeDisconnectAll([dOsc1, dOsc2, dFilter, dGain]);
    };
    dOsc1.start(dt);
    dOsc2.start(dt);
    dOsc1.stop(cutT + 0.025);
    dOsc2.stop(cutT + 0.025);

    // 4. 監視カメラの激しい砂嵐ノイズ（cutDur でプツッと無音カット）
    if (noiseBuffer) {
        const st = t0 + r.staticDelaySec;
        const sSrc = ctx.createBufferSource();
        sSrc.buffer = noiseBuffer;
        const sFilter = ctx.createBiquadFilter();
        sFilter.type = 'bandpass';
        sFilter.frequency.setValueAtTime(r.staticStartHz, st);
        sFilter.frequency.exponentialRampToValueAtTime(r.staticEndHz, cutT);
        sFilter.Q.value = r.staticQ;

        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st);
        sGain.gain.linearRampToValueAtTime(safeExpVal(r.staticGain), st + 0.04);
        sGain.gain.setValueAtTime(safeExpVal(r.staticGain * 0.88), cutT - 0.02);
        sGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, cutT);

        sSrc.connect(sFilter);
        sFilter.connect(sGain);
        sGain.connect(sfxBus);
        sSrc.onended = () => safeDisconnectAll([sSrc, sFilter, sGain]);
        sSrc.start(st);
        sSrc.stop(cutT + 0.02);
    }
}

// ロード完了時に audioEngine へ拡張ジャンプスケア音群を自己登録
audioEngine.registerExtraJumpscareHandler(JUMPSCARE_STYLE.CEILING_DROP, playJumpscareCeilingDrop);
audioEngine.registerExtraJumpscareHandler(JUMPSCARE_STYLE.SPEED_BLUR, playJumpscareSpeedBlur);
audioEngine.registerExtraJumpscareHandler(JUMPSCARE_STYLE.REAL_STARE, playJumpscareRealStare);
audioEngine.registerExtraJumpscareHandler(JUMPSCARE_STYLE.REAL_HOOD_PEEK, playJumpscareRealHoodPeek);
audioEngine.registerExtraJumpscareHandler(JUMPSCARE_STYLE.REAL_JAW_SPLIT, playJumpscareRealJawSplit);
audioEngine.registerExtraJumpscareHandler(JUMPSCARE_STYLE.REAL_WOMAN_SMILE, playJumpscareRealWomanSmile);
audioEngine.registerExtraJumpscareHandler(JUMPSCARE_STYLE.REAL_WALL_CRUSH, playJumpscareRealWallCrush);

/** 拡張音響APIまとめオブジェクト（simulation.js からの参照用） */
export const audioExtra = Object.freeze({
    playCeilingCreak,
    playDropThud,
    playSprintFootstep,
    playRealPresence,
    playClothWhisper,
    playRealMimicMorph,
    playRealWomanMorph,
    playWallBreach
});