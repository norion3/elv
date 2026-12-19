/**
 * audio.js
 * @version v28.0 (Audio Impact Polish & Clear List Scroll Lock - Phase 2)
 * @changes
 *   - [v28.0] playJumpscare() の初期3系統のみへ演出テーマに沿った控えめな個性別補強を追加（BITE: 重低音ボディ triangle 150→42Hz / gain 0.40 / 0.30s［追加ノイズなし］、RED_HAIR: 黒髪風圧ノイズ BP 1100→340Hz / gain 0.28 / 0.36s ＋ 暗衝撃 triangle 128→42Hz / gain 0.28 / 0.26s、SPIRAL_VOID: 飲み込み低音 triangle 118→38Hz / gain 0.28 / 0.34s ＋ 吸い込みノイズ BP 680→180Hz / gain 0.22 / 0.42s／他系統・全レシピ・ループ・5経路復旧ロジックは完全無変更）
 *   - [v18.0] (Horror Pacing, Foley Audio & Left-Behind Ambush - Phase 3)
 *            - 新規リアルフォーリー音響モジュール(audio_foley.js)を循環参照ゼロで受け入れる registerFoleyProvider(provider) を追加
 *            - _startElevatorHumDirect({nodes, mainGain}共有) / playDing / playDoorSlide(doorBus＆session＆finalizeSession共有) / playGlassImpact(人間ノック時) / playFootstep(スロットリング・密度減衰・パン共有) / playTransformHorror の6箇所へ安全なフォーリー委譲フックを追加（未登録時は既存音へ自動フォールバック・他の全音種・ループ・5経路復旧ロジックは完全無変更）
 *   - [v14.0] (Realistic Elevator Door Audio - Phase 2)
 *            - SOUND_RECIPES.doorSlide を古びた高層ビルの重厚な鉄扉向け 5 レイヤー構成へ刷新（SF高音撤廃・glassImpact の約 60% 音圧抑制・重いレール＆ローラー走行音の閉鎖瞬間急停止・古い扉駆動モーター減速・鉄扉衝突「ドスン」・ゴムパッキン＆鉄箱胴鳴り・+48ms 後の低い電磁ロック「…ガタン」、および控えめな開放音へ統一）
 *            - playDoorSlide(isOpening, delaySec = 0, durationScale = 1.0) へ後方互換の物理スケール同期引数を追加し、専用サブゲイン doorBus による 15ms クリーン上書き停止機構および最長ノード終了時の完全解放を実装
 *            - stopAllLoops() および playJumpscare() 冒頭へアクティブ扉音の即時停止(_stopActiveDoorSlide(true))を追加し、離脱・ミュート・侵入ジャンプスケア中の予約済み扉音漏れを完全に遮断（他の全音種・ループ・5経路復旧ロジックは完全無変更）
 *   - [v4.0] (New Monsters: Drop Lurker & Sprinter - Phase 2)
 *            - 拡張音響モジュール(audio_extra.js)へ安全に再生コンテキスト・バス・ノイズ・ステレオパン・ダッキング機能を提供する _getExtraPlayContext() を追加（事前確保オブジェクト再利用でGCゼロ）
 *            - 新系統ジャンプスケア音(CEILING_DROP / SPEED_BLUR)を外部登録・委譲するための registerExtraJumpscareHandler() および playJumpscare() 委譲フックを追加
 *   - [v3.0] (Real-Device Polish & Central Cache Buster - Phase 3)
 *            - constants.js の参照を import.meta.url クエリ自動伝播(_Q + Top-Level await import)へ移行し、今後の手動 ?v= 更新を永久に不要化
 *            - 実機動画フィードバック対応として lampHum を正弦波バラスト音(sine 100Hz + triangle 200Hz / lowpass 220Hz / maxGain 0.014)へ調整しブザー感を解消
 *            - sideDoorCreak(filterQ: 3.8 / gain: 0.13)および doorSlam(bodyGain: 0.34 / frameNoiseGain: 0.28 / ダッキング免除)の明瞭さを強化
 *            - popopo を遠距離下限0.11・filterHz: 480 / filterQ: 2.6 / maxGain: 0.28 の2連拍(0s / +0.26s)へ強化
 *   - [v2.0] (5-Axis Horror Expansion - Phase 3)
 *            - 全モジュール統一キャッシュバスターに伴い constants.js の参照を ?v=2 へ更新し、JUMPSCARE_STYLE を参照
 *            - 左右ステレオ定位ヘルパー(_createPanBus：StereoPannerNode非対応時の自動バイパス付き)を追加し、足音・ドア開閉音・ガラス音・固有予兆音をステレオ対応化
 *            - 停車中フロアの蛍光灯環境ハムループ(startLampHum / setLampHumLevel / stopLampHum)を追加し、stopAllLoops()・離脱復帰ハード初期化へ統合
 *            - 球切れ破裂音(playLampBurnout)、部屋ドア閉鎖衝撃音(playDoorSlam)、白い帽子固有音(playPopopo)、空間歪み低音(playVoidDrone)、静かな見守り音(playGlassStare)を追加
 *            - playJumpscare(delaySec, style) を6系統(BITE / BLACKOUT_PEEK / RED_HAIR / SPIRAL_VOID / PALE_SMILE / SPLIT_STATIC)の専用サウンドへ拡張
 *   - [v1.0] (Initial Modular Architecture - Phase 3)
 *            - GRAVITYマスター設計書(v5.2.0)第6章準拠のWeb Audio API動的音響エンジンを新規作成
 *            - 音デフォルトOFF必須(AudioContext未生成起動)・停止中(suspended/interrupted)発音完全遮断を実装
 *            - 画面切替→復帰時の強制ハード初期化(2段キャプチャ)＆5経路自動復旧(300msグレース・ゾンビ監視)を実装
 *            - マスターLPF(2.75kHz)＆コンプレッサー・15msフェードミュート・クロック遅延分離・密度減衰＆ダッキングを実装
 *            - 音色調整・拡張しやすいSOUND_RECIPES集約テーブル＆重低音直接レイヤー合成を実装
 *
 * 責務：全効果音・環境ループ音のリアルタイム波形合成、iPhone WebView音声復旧制御、聴覚保護・音色レシピ管理
 */

const _Q = new URL(import.meta.url).search;
const {
    AUDIO_CONFIG,
    ENTITY_KIND,
    JUMPSCARE_STYLE,
    clamp
} = await import(`./constants.js${_Q}`);

/**
 * ============================================================================
 * 音色レシピ集約テーブル（音にこだわる際はここを中心にパラメータ調整可能）
 * - iPhone内蔵スピーカーで迫力が出るよう、重低音は高音折り返しをせず
 *   「実効低音ボディ＋倍音アタック＋ローパスノイズ」のレイヤー構成で設計
 * ============================================================================
 */
export const SOUND_RECIPES = Object.freeze({
    /** マスター段・コンプレッサー設定 */
    master: Object.freeze({
        gain: 0.92,
        lowpassHz: AUDIO_CONFIG.MASTER_LOWPASS_HZ,
        compThreshold: -14,
        compKnee: 16,
        compRatio: 5,
        compAttack: 0.004,
        compRelease: 0.16
    }),

    /** 音量ON切替直後の控えめな確認音 */
    confirmOn: Object.freeze({
        freqStart: 587.33,
        freqEnd: 880.0,
        gain: 0.12,
        duration: 0.14
    }),

    /** 「閉」ボタン押下時の物理スイッチ音 */
    buttonClick: Object.freeze({
        bodyStartHz: 620,
        bodyEndHz: 145,
        bodyGain: 0.24,
        bodyDur: 0.048,
        clickNoiseHz: 1850,
        clickNoiseGain: 0.09,
        clickNoiseDur: 0.022
    }),

    /** エレベーター降下中の低いモーター＆ロープ唸りループ */
    elevatorHum: Object.freeze({
        baseHz: 56,
        harmonicHz: 112,
        subHz: 84,
        filterHz: 175,
        rumbleFilterHz: 240,
        gain: 0.13,
        rumbleGain: 0.045,
        fadeInSec: 0.24,
        fadeOutSec: 0.18
    }),

    /** 停車中フロアの蛍光灯バラスト微弱環境ハム（点灯率に連動・全消灯時は無音化） */
    lampHum: Object.freeze({
        baseHz: 100,
        overHz: 200,
        filterHz: 220,
        maxGain: 0.014,
        fadeInSec: 0.16,
        fadeOutSec: 0.12
    }),

    /** 蛍光灯の球切れ破裂音（パチッ…放電ノイズ） */
    lampBurnout: Object.freeze({
        sparkStartHz: 1850,
        sparkEndHz: 320,
        sparkQ: 2.2,
        sparkGain: 0.24,
        sparkDur: 0.11,
        popStartHz: 420,
        popEndHz: 95,
        popGain: 0.16,
        popDur: 0.055
    }),

    /** 階到着時の「チン♪」（わずかに不穏な倍音デチューン） */
    ding: Object.freeze({
        partials: Object.freeze([
            Object.freeze({ hz: 1174.66, gain: 0.17, dur: 1.25 }),
            Object.freeze({ hz: 2352.0,  gain: 0.055, dur: 0.92 }),
            Object.freeze({ hz: 3496.0,  gain: 0.02, dur: 0.65 })
        ])
    }),

    /** 重厚な金属エレベーター扉の5レイヤー開閉音（古びた高層ビル仕様・物理閉鎖同期） */
    doorSlide: Object.freeze({
        /** 物理同期基準時間（秒） */
        closeBaseImpactSec: 0.315,
        closeSlideStopLeadSec: 0.005,
        closeSlideCutFadeSec: 0.022,
        openBaseStopSec: 0.385,
        openSlowExtraRate: 0.492,
        cancelFadeSec: 0.015,
        cancelCleanupDelayMs: 25,

        /** Layer 1：重いレール＆ローラー走行 */
        rollerCloseStartHz: 150,
        rollerCloseEndHz: 105,
        rollerCloseGain: 0.14,
        rollerOpenStartHz: 110,
        rollerOpenEndHz: 155,
        rollerOpenGain: 0.12,
        rollerQ: 1.4,

        railCloseStartHz: 560,
        railCloseEndHz: 280,
        railCloseGain: 0.065,
        railOpenStartHz: 290,
        railOpenEndHz: 540,
        railOpenGain: 0.055,
        railQ: 2.0,

        /** Layer 2：古い扉駆動モーター（elevatorHum と同系統） */
        motorCloseStartHz: 86,
        motorCloseEndHz: 68,
        motorCloseGain: 0.042,
        motorOpenStartHz: 70,
        motorOpenEndHz: 88,
        motorOpenGain: 0.038,
        motorLowpassHz: 200,

        /** Layer 3：鉄扉衝突ボディ（ドスン／glassImpact の約 60% 音圧） */
        impactBodyStartHz: 108,
        impactBodyEndHz: 40,
        impactBodyGain: 0.28,
        impactBodyDur: 0.21,
        impactOverStartHz: 162,
        impactOverEndHz: 64,
        impactOverFilterHz: 340,
        impactOverGain: 0.11,
        impactOverDur: 0.14,

        /** Layer 4：ゴムパッキン圧着＆鉄箱胴鳴り */
        thudStartHz: 220,
        thudEndHz: 105,
        thudQ: 1.2,
        thudGain: 0.20,
        thudDur: 0.14,
        boxResHz: 440,
        boxResQ: 3.8,
        boxResGain: 0.075,
        boxResDur: 0.15,

        /** Layer 5：上部電磁ロック（+48ms 後の低い「…ガタン」・SF高音ゼロ） */
        latchOffsetSec: 0.048,
        latchNoiseStartHz: 1120,
        latchNoiseEndHz: 620,
        latchNoiseQ: 2.4,
        latchNoiseGain: 0.11,
        latchNoiseDur: 0.068,
        latchBodyStartHz: 250,
        latchBodyEndHz: 108,
        latchBodyGain: 0.10,
        latchBodyDur: 0.075,

        /** 開放時の初動ロック解除 ＆ 戸袋全開ストッパー（控えめ設計） */
        openUnlockHz: 1380,
        openUnlockQ: 2.6,
        openUnlockGain: 0.085,
        openUnlockDur: 0.045,
        openStopStartHz: 128,
        openStopEndHz: 58,
        openStopGain: 0.11,
        openStopDur: 0.09
    }),

    /** ガラス窓激突（化け物：重低音ボディ＋倍音アタック＋ガラス軋み／人間：切ない2連ノック） */
    glassImpact: Object.freeze({
        monsterBodyStartHz: 136,
        monsterBodyEndHz: 54,
        monsterBodyGain: 0.44,
        monsterOverStartHz: 204,
        monsterOverEndHz: 82,
        monsterOverGain: 0.20,
        monsterCrackStartHz: 2150,
        monsterCrackEndHz: 640,
        monsterCrackQ: 2.3,
        monsterCrackGain: 0.34,
        monsterDur: 0.34,

        humanKnockDelays: Object.freeze([0, 0.16]),
        humanStartHz: 265,
        humanEndHz: 92,
        humanGain: 0.22,
        humanDur: 0.10
    }),

    /** 叩かない化け物がガラス前で静かに静止した瞬間の不協和気配音 */
    glassStare: Object.freeze({
        freq1: 118,
        freq2: 125.5,
        subHz: 62,
        filterHz: 340,
        gain: 0.14,
        dur: 0.72
    }),

    /** 左右6枚の部屋ドアが開く軋み音 */
    sideDoorCreak: Object.freeze({
        startHz: 315,
        midHz: 475,
        endHz: 285,
        filterHz: 620,
        filterQ: 3.8,
        gain: 0.13,
        dur: 0.30
    }),

    /** 左右6枚の部屋ドアが勢いよくバタンと閉まる乾いた衝撃音 */
    doorSlam: Object.freeze({
        bodyStartHz: 160,
        bodyEndHz: 58,
        bodyGain: 0.34,
        bodyDur: 0.14,
        frameNoiseHz: 720,
        frameNoiseQ: 1.8,
        frameNoiseGain: 0.28,
        frameNoiseDur: 0.095
    }),

    /** 白い帽子の化け物（八尺系）の低くくぐもった2連断続音「ポ…ポ…」 */
    popopo: Object.freeze({
        startHz: 192,
        endHz: 166,
        overHz: 350,
        filterHz: 480,
        filterQ: 2.6,
        minGain: 0.11,
        maxGain: 0.28,
        pulseDelays: Object.freeze([0, 0.26]),
        dur: 0.17
    }),

    /** 渦顔／顔裂け接近時の空間歪み低周波うなり */
    voidDrone: Object.freeze({
        freq1: 86,
        freq2: 91.5,
        filterStartHz: 260,
        filterEndHz: 140,
        maxGain: 0.13,
        dur: 0.44
    }),

    /** 種別ごとの足音レシピ */
    footstep: Object.freeze({
        humanBandHz: 780,
        humanRandHz: 240,
        humanQ: 2.0,
        humanDur: 0.06,
        crawlerHighHz: 1450,
        crawlerDur: 0.048,
        heavyBodyStartHz: 122,
        heavyBodyEndHz: 52,
        heavyOverStartHz: 184,
        heavyOverEndHz: 78,
        heavyDur: 0.14
    }),

    /** 擬態が正体を現す瞬間の骨軋み＋不協和スティンガー */
    transformHorror: Object.freeze({
        freq1Start: 610,
        freq1End: 1160,
        freq2Start: 652,
        freq2End: 1225,
        filterHz: 1120,
        filterQ: 2.4,
        gain: 0.21,
        crackGain: 0.18,
        dur: 0.46
    }),

    /** 人間救助成功時の安堵チャイム */
    rescue: Object.freeze({
        notes: Object.freeze([523.25, 659.25]),
        stepSec: 0.085,
        gain: 0.14,
        dur: 0.36
    }),

    /** 接近時の心臓の鼓動（ドクン・ドクン） */
    heartbeat: Object.freeze({
        delays: Object.freeze([0, 0.16]),
        bodyHz: Object.freeze([88, 72]),
        endHz: Object.freeze([42, 36]),
        gains: Object.freeze([0.24, 0.15]),
        dur: 0.14
    }),

    /** 化け物侵入時の6系統ジャンプスケア音レシピ */
    jumpscare: Object.freeze({
        clusterHz: Object.freeze([185, 207, 311, 587, 622, 1244]),
        clusterGain: 0.10,
        noiseStartHz: 1420,
        noiseEndHz: 420,
        noiseQ: 1.25,
        noiseGain: 0.34,
        dur: 1.02,

        /** 停電・覗き込み系(tall / ceiling) */
        blackoutDroneHz1: 74,
        blackoutDroneHz2: 79,
        blackoutDroneGain: 0.24,
        blackoutSlamDelay: 0.82,

        /** 真紅侵食・黒髪カーテン系(ghost) */
        redRingHz: 2180,
        redRingGain: 0.11,
        redLowHz1: 98,
        redLowHz2: 105,
        redLowGain: 0.22,

        /** 渦飲み込み系(spiralMimic) */
        spiralStartHz: Object.freeze([740, 523, 370, 210]),
        spiralEndHz: Object.freeze([68, 54, 48, 42]),
        spiralGain: 0.13,

        /** 青白暗転・ゼロ距離微笑み系(hatWoman) */
        paleDelays: Object.freeze([0.12, 0.46, 0.78]),
        paleFreqs: Object.freeze([188, 174, 152]),
        paleGain: 0.26,

        /** 縦裂け・白ノイズ呑み込み系(splitShadow) */
        splitNoiseStartHz: 2250,
        splitNoiseEndHz: 360,
        splitNoiseGain: 0.38,
        splitCutDur: 0.68
    }),

    /** 1階到達クリア時の安堵コード */
    clearChord: Object.freeze({
        freqs: Object.freeze([261.63, 329.63, 392.0, 523.25]),
        staggerSec: 0.065,
        gain: 0.10,
        dur: 2.35
    })
});

/**
 * ノード配列を安全に切断するヘルパー
 * @param {Array<AudioNode|null>} nodes
 */
function safeDisconnectAll(nodes) {
    for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (node) {
            try {
                node.disconnect();
            } catch (_) {
                // 既に切断済みの場合は無視
            }
        }
    }
}

/**
 * 指数ランプの安全目標値（0以下によるRangeError防止）
 * @param {number} val
 * @returns {number}
 */
function safeExpVal(val) {
    return val > AUDIO_CONFIG.MIN_EXP_GAIN ? val : AUDIO_CONFIG.MIN_EXP_GAIN;
}

/**
 * Web Audio API 動的音響エンジン本体
 */
class ElevatorAudioEngine {
    constructor() {
        /** 音はデフォルトOFF必須（設計書 第6章 6.1） */
        this._soundEnabled = AUDIO_CONFIG.DEFAULT_ENABLED;

        /** AudioContext・マスター段ノード（OFFの間はnull未生成維持） */
        this._ctx = null;
        this._sfxBus = null;
        this._loopBus = null;
        this._masterLowpass = null;
        this._masterCompressor = null;
        this._masterGain = null;
        this._noiseBuffer = null;

        /** 5経路自動復旧＆画面切替ハード初期化状態 */
        this._needsAudioRecovery = false;
        this._pendingTouchendUnlock = false;
        this._lastHardInitWallMs = 0;

        /** ゾンビcurrentTime監視用スナップショット */
        this._zombieLastWallMs = 0;
        this._zombieLastAudioTime = 0;

        /** 持続ループ音1（エレベーター駆動音）のノード管理＆離脱前状態 */
        this._humNodes = null;
        this._humGain = null;
        this._humStopTimer = null;
        this._shouldResumeHum = false;

        /** 持続ループ音2（蛍光灯環境ハム）のノード管理＆離脱前状態 */
        this._lampHumNodes = null;
        this._lampHumGain = null;
        this._lampHumStopTimer = null;
        this._shouldResumeLampHum = false;
        this._lampHumLevel = 0;

        /** アクティブな扉開閉音(doorBus)管理＆フェード破棄中セッション追跡 */
        this._activeDoorSession = null;
        this._dyingDoorSessions = new Set();

        /** 15msフェードミュート後のsuspendタイマー */
        this._muteSuspendTimer = null;

        /** スロットリング・連続密度指数減衰・主役ダッキング状態 */
        this._lastFootstepWallMs = 0;
        this._footstepDensity = 0;
        this._lastImpactWallMs = 0;
        this._lastBurnoutWallMs = 0;
        this._lastVoidDroneWallMs = 0;
        this._duckingUntilAudioSec = 0;

        /** リアルフォーリー音響プロバイダ(audio_foley.js からの自己登録先) */
        this._foleyProvider = null;

        /** 拡張音響モジュール(audio_extra.js)向けジャンプスケア登録マップ＆再利用コンテキスト */
        this._extraJumpscareHandlers = Object.create(null);
        this._extraCtxBuf = {
            ctx: null,
            sfxBus: null,
            noiseBuffer: null,
            createPanBus: (pan) => this._createPanBus(this._ctx, pan),
            triggerDucking: (startAudioSec, durationSec) => this._triggerDucking(startAudioSec, durationSec),
            getSideGainFactor: (audioSec) => this._getSideGainFactor(audioSec),
            safeDisconnectAll,
            safeExpVal
        };
    }

    /**
     * 現在音がONかどうかを返す
     * @returns {boolean}
     */
    isEnabled() {
        return this._soundEnabled;
    }

    /**
     * 音のON/OFFを切り替える（音量ボタンタップの同期イベント内から呼ぶ）
     * @returns {boolean} 切替後のsoundEnabled状態
     */
    toggleSound() {
        return this.setSoundEnabled(!this._soundEnabled);
    }

    /**
     * 音のON/OFFを明示設定する
     * - ON時：同期ハード初期化を実行し確認音を1回鳴らす
     * - OFF時：全ループ停止＋15ms線形フェードアウト→25ms後suspend（プチッ音防止）
     * @param {boolean} enabled
     * @returns {boolean}
     */
    setSoundEnabled(enabled) {
        const next = Boolean(enabled);
        this._soundEnabled = next;

        if (this._muteSuspendTimer !== null) {
            clearTimeout(this._muteSuspendTimer);
            this._muteSuspendTimer = null;
        }

        if (next) {
            this._needsAudioRecovery = false;
            this._pendingTouchendUnlock = false;
            this.hardInitAudio({ playConfirm: true });
        } else {
            this._needsAudioRecovery = false;
            this._pendingTouchendUnlock = false;
            this._shouldResumeHum = false;
            this._shouldResumeLampHum = false;
            this.stopAllLoops();
            this._fadeOutAndSuspend();
        }
        return this._soundEnabled;
    }

    /**
     * OFF切替時の15ms線形フェードミュート→25ms後suspend
     */
    _fadeOutAndSuspend() {
        const ctx = this._ctx;
        const mg = this._masterGain;
        if (!ctx || !mg) return;

        try {
            const now = ctx.currentTime;
            mg.gain.cancelScheduledValues(now);
            mg.gain.setValueAtTime(Math.max(AUDIO_CONFIG.MIN_EXP_GAIN, mg.gain.value), now);
            mg.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, now + AUDIO_CONFIG.MUTE_FADE_SEC);
        } catch (_) {
            // フェード失敗時もsuspendへ進む
        }

        const targetCtx = ctx;
        this._muteSuspendTimer = setTimeout(() => {
            this._muteSuspendTimer = null;
            if (!this._soundEnabled && this._ctx === targetCtx && targetCtx.state === 'running') {
                targetCtx.suspend().catch(() => {});
            }
        }, AUDIO_CONFIG.MUTE_SUSPEND_DELAY_MS);
    }

    /**
     * 同期ハード初期化（設計書 第6章 6.1・6.2 準拠）
     * - ユーザー操作の同期コールバック内から呼び出すこと
     * - 旧AudioContextはawaitせず非同期close()し、完全に新規Contextを生成・再配線
     * - resume()と同時に1サンプル無音バッファを同期再生してiOSオーディオセッションを強制アンロック
     * @param {{ playConfirm?: boolean }} [opts]
     * @returns {boolean}
     */
    hardInitAudio(opts = {}) {
        if (!this._soundEnabled) return false;

        if (this._muteSuspendTimer !== null) {
            clearTimeout(this._muteSuspendTimer);
            this._muteSuspendTimer = null;
        }

        const resumeHumAfter = this._shouldResumeHum || (this._humNodes !== null);
        const resumeLampAfter = this._shouldResumeLampHum || (this._lampHumNodes !== null);
        const savedLampLevel = this._lampHumLevel;
        this.stopAllLoops();

        // 旧AudioContextは非同期に破棄（awaitせず同期フローを止めない）
        const oldCtx = this._ctx;
        if (oldCtx) {
            try {
                oldCtx.onstatechange = null;
            } catch (_) {}
            try {
                if (oldCtx.state !== 'closed') {
                    oldCtx.close().catch(() => {});
                }
            } catch (_) {}
        }

        this._ctx = null;
        this._sfxBus = null;
        this._loopBus = null;
        this._masterLowpass = null;
        this._masterCompressor = null;
        this._masterGain = null;
        this._noiseBuffer = null;

        const AudioCtx = (typeof window !== 'undefined')
            ? (window.AudioContext || window.webkitAudioContext)
            : null;
        if (!AudioCtx) return false;

        try {
            const ctx = new AudioCtx();
            const m = SOUND_RECIPES.master;

            const sfxBus = ctx.createGain();
            sfxBus.gain.value = 1.0;

            const loopBus = ctx.createGain();
            loopBus.gain.value = 1.0;

            const lowpass = ctx.createBiquadFilter();
            lowpass.type = 'lowpass';
            lowpass.frequency.value = m.lowpassHz;
            lowpass.Q.value = 0.7;

            const comp = ctx.createDynamicsCompressor();
            comp.threshold.value = m.compThreshold;
            comp.knee.value = m.compKnee;
            comp.ratio.value = m.compRatio;
            comp.attack.value = m.compAttack;
            comp.release.value = m.compRelease;

            const masterGain = ctx.createGain();
            masterGain.gain.value = m.gain;

            sfxBus.connect(lowpass);
            loopBus.connect(lowpass);
            lowpass.connect(comp);
            comp.connect(masterGain);
            masterGain.connect(ctx.destination);

            this._ctx = ctx;
            this._sfxBus = sfxBus;
            this._loopBus = loopBus;
            this._masterLowpass = lowpass;
            this._masterCompressor = comp;
            this._masterGain = masterGain;
            this._noiseBuffer = this._createNoiseBuffer(ctx);

            const nowWall = performance.now();
            this._lastHardInitWallMs = nowWall;
            this._zombieLastWallMs = nowWall;
            this._zombieLastAudioTime = ctx.currentTime;
            this._duckingUntilAudioSec = 0;

            // 経路4：onstatechange監視（300msグレース期間外でinterrupted/suspendedへ落ちたら復旧フラグ点灯）
            ctx.onstatechange = () => {
                if (this._ctx !== ctx || !this._soundEnabled) return;
                const elapsed = performance.now() - this._lastHardInitWallMs;
                if (elapsed < AUDIO_CONFIG.RECOVERY_GRACE_MS) return;
                if (ctx.state === 'interrupted' || ctx.state === 'suspended') {
                    this._needsAudioRecovery = true;
                }
            };

            // iOSアンロック：resume()＋1サンプル無音バッファ同期再生
            this._unlockWithSilentPulse(ctx);

            // 音量ON直後の専用確認音（通常発音ガードを通さず同期再生）
            if (opts.playConfirm) {
                this._playConfirmSoundDirect(ctx, sfxBus);
            }

            // 離脱前に持続ループ音が鳴っていた場合は安全に再点火
            if (resumeHumAfter) {
                this._shouldResumeHum = false;
                this._startElevatorHumDirect();
            }
            if (resumeLampAfter) {
                this._shouldResumeLampHum = false;
                this._startLampHumDirect(savedLampLevel);
            }

            return true;
        } catch (err) {
            console.warn('[Audio] hardInitAudio failed:', err);
            return false;
        }
    }

    /**
     * 1サンプル無音バッファの同期再生＋resume()でiOSオーディオセッションをアンロック
     * @param {AudioContext} ctx
     */
    _unlockWithSilentPulse(ctx) {
        if (!ctx || ctx.state === 'closed') return;
        try {
            if (ctx.state !== 'running') {
                ctx.resume().catch(() => {});
            }
            const silentBuf = ctx.createBuffer(1, 1, Math.max(22050, ctx.sampleRate || 44100));
            const src = ctx.createBufferSource();
            src.buffer = silentBuf;
            src.connect(ctx.destination);
            src.onended = () => safeDisconnectAll([src]);
            src.start(0);
        } catch (_) {
            // アンロック例外時は次回操作で再試行
        }
    }

    /**
     * 共有ホワイトノイズAudioBufferを生成してキャッシュ
     * @param {AudioContext} ctx
     * @returns {AudioBuffer}
     */
    _createNoiseBuffer(ctx) {
        const length = Math.max(1, Math.floor(ctx.sampleRate * AUDIO_CONFIG.NOISE_BUFFER_SEC));
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        return buffer;
    }

    /**
     * 左右ステレオ定位用の出力先ノードを取得する（StereoPannerNode非対応時は_sfxBusへ自動バイパス）
     * @param {AudioContext} ctx
     * @param {number} pan -0.75..0.75
     * @returns {{ dest: AudioNode, panner: StereoPannerNode|null }}
     */
    _createPanBus(ctx, pan) {
        const clampedPan = clamp(pan, -0.75, 0.75);
        if (Math.abs(clampedPan) > 0.02 && typeof ctx.createStereoPanner === 'function') {
            try {
                const panner = ctx.createStereoPanner();
                panner.pan.value = clampedPan;
                panner.connect(this._sfxBus);
                return { dest: panner, panner };
            } catch (_) {
                // 非対応時はモノラルへ安全フォールバック
            }
        }
        return { dest: this._sfxBus, panner: null };
    }

    /**
     * 音量ONボタン直後の控えめな確認音（ハード初期化直後に直接再生）
     * @param {AudioContext} ctx
     * @param {GainNode} bus
     */
    _playConfirmSoundDirect(ctx, bus) {
        const r = SOUND_RECIPES.confirmOn;
        try {
            const t0 = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(r.freqStart, t0);
            osc.frequency.exponentialRampToValueAtTime(r.freqEnd, t0 + r.duration * 0.55);

            gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            gain.gain.linearRampToValueAtTime(r.gain, t0 + 0.012);
            gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.duration);

            osc.connect(gain);
            gain.connect(bus);
            osc.onended = () => safeDisconnectAll([osc, gain]);
            osc.start(t0);
            osc.stop(t0 + r.duration + 0.02);
        } catch (_) {}
    }

    /**
     * ========================================================================
     * 拡張音響モジュール(audio_extra.js / audio_foley.js)向け 安全アクセサ ＆ 外部登録フック
     * ========================================================================
     */

    /**
     * リアルフォーリー音響プロバイダ(audio_foley.js)を登録する
     * @param {object} provider
     */
    registerFoleyProvider(provider) {
        if (provider && typeof provider === 'object') {
            this._foleyProvider = provider;
        }
    }

    /**
     * 拡張音響モジュールへ安全な再生コンテキスト・バス・共通ユーティリティを提供する
     * - 音OFF／suspended／interrupted／復旧待機中は null を返し発音を完全遮断する
     * @returns {{
     *   ctx: AudioContext,
     *   sfxBus: GainNode,
     *   noiseBuffer: AudioBuffer|null,
     *   createPanBus: (pan: number) => { dest: AudioNode, panner: StereoPannerNode|null },
     *   triggerDucking: (startAudioSec: number, durationSec?: number) => void,
     *   getSideGainFactor: (audioSec: number) => number,
     *   safeDisconnectAll: (nodes: Array<AudioNode|null>) => void,
     *   safeExpVal: (val: number) => number
     * }|null}
     */
    _getExtraPlayContext() {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus) return null;
        this._extraCtxBuf.ctx = ctx;
        this._extraCtxBuf.sfxBus = this._sfxBus;
        this._extraCtxBuf.noiseBuffer = this._noiseBuffer;
        return this._extraCtxBuf;
    }

    /**
     * 新系統ジャンプスケア音の再生ハンドラを外部モジュール(audio_extra.js)から登録する
     * @param {string} style JUMPSCARE_STYLE
     * @param {(extraCtx: object, t0: number) => void} handler
     */
    registerExtraJumpscareHandler(style, handler) {
        if (typeof style === 'string' && style.length > 0 && typeof handler === 'function') {
            this._extraJumpscareHandlers[style] = handler;
        }
    }

    /**
     * ========================================================================
     * 画面切替→復帰 5経路自動復旧インターフェース（設計書 第6章 6.2）
     * ========================================================================
     */

    /**
     * ステップ1：離脱検知（visibilitychange(hidden) / pagehide / blur）
     * - 持続ループ音（駆動音・蛍光灯ハム）を即停止・解放
     * - soundEnabled === true の場合のみ needsAudioRecovery = true を刻印
     */
    handleAppHidden() {
        if (this._humNodes !== null) {
            this._shouldResumeHum = true;
        }
        if (this._lampHumNodes !== null) {
            this._shouldResumeLampHum = true;
        }
        this.stopAllLoops();

        if (this._soundEnabled) {
            this._needsAudioRecovery = true;
            this._pendingTouchendUnlock = false;
        }
    }

    /**
     * ステップ2：画面復帰検知（visibilitychange(!hidden) / pageshow / focus）
     * - resume()は補助試行するが、needsAudioRecoveryは絶対にfalseへ戻さない
     */
    handleAppVisible() {
        if (!this._soundEnabled || !this._ctx) return;
        try {
            if (this._ctx.state === 'suspended' || this._ctx.state === 'interrupted') {
                this._ctx.resume().catch(() => {});
            }
        } catch (_) {}
    }

    /**
     * ステップ3（1段目）：復帰後の最初の操作開始（touchstart / mousedown capture）
     * - 音量ボタン自身のタップは除外して二重発火を防止
     * - soundEnabled && needsAudioRecovery なら無条件にハード初期化を実行
     * @param {boolean} [isSoundBtnTap=false]
     */
    handleFirstGestureStart(isSoundBtnTap = false) {
        if (isSoundBtnTap || !this._soundEnabled) return;

        if (this._needsAudioRecovery || !this._ctx || this._ctx.state === 'closed') {
            this._needsAudioRecovery = false;
            this._pendingTouchendUnlock = true;
            this.hardInitAudio({ playConfirm: false });
        } else if (this._ctx.state !== 'running') {
            this._pendingTouchendUnlock = true;
            this._unlockWithSilentPulse(this._ctx);
        }
    }

    /**
     * ステップ3（2段目）：復帰後の指離し瞬間（touchend / click capture）
     * - 既存Contextを壊さずresume()＋無音バッファでダメ押しアンロック
     * @param {boolean} [isSoundBtnTap=false]
     */
    handleFirstGestureEnd(isSoundBtnTap = false) {
        if (isSoundBtnTap || !this._soundEnabled || !this._pendingTouchendUnlock) return;
        this._pendingTouchendUnlock = false;
        if (this._ctx) {
            this._unlockWithSilentPulse(this._ctx);
        }
    }

    /**
     * 経路5：ゾンビcurrentTime監視（メインループから定期呼び出し）
     * - state === 'running' なのに壁時計180ms経過でcurrentTimeが0.001s未満しか進まない場合、
     *   ゾンビ化と判定して needsAudioRecovery = true を立てる（非ジェスチャー内では再構築しない）
     * @param {number} nowWallMs
     */
    checkAudioHealth(nowWallMs) {
        if (!this._soundEnabled || !this._ctx || this._needsAudioRecovery) return;
        if (nowWallMs - this._lastHardInitWallMs < AUDIO_CONFIG.RECOVERY_GRACE_MS) {
            this._zombieLastWallMs = nowWallMs;
            this._zombieLastAudioTime = this._ctx.currentTime;
            return;
        }

        const ctx = this._ctx;
        if (ctx.state !== 'running') {
            this._needsAudioRecovery = true;
            return;
        }

        const wallDelta = nowWallMs - this._zombieLastWallMs;
        if (wallDelta >= AUDIO_CONFIG.ZOMBIE_CHECK_WALL_MS) {
            const curAudio = ctx.currentTime;
            const audioDelta = curAudio - this._zombieLastAudioTime;
            this._zombieLastWallMs = nowWallMs;
            this._zombieLastAudioTime = curAudio;

            if (audioDelta < AUDIO_CONFIG.ZOMBIE_MIN_AUDIO_ADVANCE_SEC) {
                this._needsAudioRecovery = true;
            }
        }
    }

    /**
     * 通常効果音の再生可否ガード（設計書 第6章 6.1：suspended/interrupted中は完全遮断）
     * @returns {AudioContext|null}
     */
    _getPlayableAudio() {
        if (!this._soundEnabled || !this._ctx || this._needsAudioRecovery) {
            return null;
        }
        const ctx = this._ctx;
        if (ctx.state !== 'running') {
            try {
                ctx.resume().catch(() => {});
            } catch (_) {}
            return null;
        }
        return ctx;
    }

    /**
     * 主役音優先ダッキングを登録（脇役音・ループ音の濁りを軽減）
     * @param {number} startAudioSec
     * @param {number} [durationSec]
     */
    _triggerDucking(startAudioSec, durationSec = AUDIO_CONFIG.DUCKING_DURATION_SEC) {
        const until = startAudioSec + durationSec;
        if (until > this._duckingUntilAudioSec) {
            this._duckingUntilAudioSec = until;
        }
        if (this._ctx && this._loopBus && this._ctx.state === 'running') {
            try {
                const g = this._loopBus.gain;
                g.cancelScheduledValues(startAudioSec);
                g.setValueAtTime(Math.max(0.2, g.value), startAudioSec);
                g.linearRampToValueAtTime(0.42, startAudioSec + 0.025);
                g.linearRampToValueAtTime(1.0, until + 0.14);
            } catch (_) {}
        }
    }

    /**
     * 脇役音に適用するダッキング係数を返す
     * @param {number} audioSec
     * @returns {number}
     */
    _getSideGainFactor(audioSec) {
        return audioSec < this._duckingUntilAudioSec ? 0.55 : 1.0;
    }

    /**
     * アクティブな扉開閉音セッション(doorBus)を安全に停止・解放する
     * - immediate=true ：即座に全ノードを停止・切断（stopAllLoops / playJumpscare 用）
     * - immediate=false：doorBus.gain を 15ms フェードアウト後、25ms 後に全ノード停止・切断（未来予約ノードも例外ゼロで遮断）
     * @param {boolean} [immediate=false]
     */
    _stopActiveDoorSlide(immediate = false) {
        const disposeSession = (session) => {
            if (!session || session.cleaned) return;
            session.cleaned = true;
            if (session.timerId !== null) {
                clearTimeout(session.timerId);
                session.timerId = null;
            }
            this._dyingDoorSessions.delete(session);
            const nodes = session.nodes;
            for (let i = 0; i < nodes.length; i++) {
                const n = nodes[i];
                if (!n) continue;
                try {
                    if (typeof n.stop === 'function') n.stop();
                } catch (_) {}
            }
            safeDisconnectAll(nodes);
        };

        if (immediate && this._dyingDoorSessions.size > 0) {
            const dying = Array.from(this._dyingDoorSessions);
            for (let i = 0; i < dying.length; i++) {
                disposeSession(dying[i]);
            }
        }

        const current = this._activeDoorSession;
        if (!current) return;
        this._activeDoorSession = null;

        if (immediate || !this._ctx || this._ctx.state !== 'running') {
            disposeSession(current);
            return;
        }

        const r = SOUND_RECIPES.doorSlide;
        try {
            const now = this._ctx.currentTime;
            current.bus.gain.cancelScheduledValues(now);
            current.bus.gain.setValueAtTime(safeExpVal(current.bus.gain.value), now);
            current.bus.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, now + r.cancelFadeSec);
        } catch (_) {
            disposeSession(current);
            return;
        }

        this._dyingDoorSessions.add(current);
        current.timerId = setTimeout(() => {
            disposeSession(current);
        }, r.cancelCleanupDelayMs);
    }

    /**
     * ========================================================================
     * 持続ループ音制御（セッション終了・離脱時は必ず stopAllLoops() で完全解放）
     * ========================================================================
     */

    /**
     * すべての持続ループ音（駆動音・蛍光灯環境ハム）およびアクティブな扉開閉音を即時停止・ノード参照null解放する
     */
    stopAllLoops() {
        this._stopActiveDoorSlide(true);

        if (this._humStopTimer !== null) {
            clearTimeout(this._humStopTimer);
            this._humStopTimer = null;
        }
        if (this._humNodes) {
            const nodes = this._humNodes;
            for (let i = 0; i < nodes.length; i++) {
                const n = nodes[i];
                if (!n) continue;
                try {
                    if (typeof n.stop === 'function') n.stop();
                } catch (_) {}
            }
            safeDisconnectAll(nodes);
        }
        this._humNodes = null;
        this._humGain = null;

        if (this._lampHumStopTimer !== null) {
            clearTimeout(this._lampHumStopTimer);
            this._lampHumStopTimer = null;
        }
        if (this._lampHumNodes) {
            const lNodes = this._lampHumNodes;
            for (let i = 0; i < lNodes.length; i++) {
                const n = lNodes[i];
                if (!n) continue;
                try {
                    if (typeof n.stop === 'function') n.stop();
                } catch (_) {}
            }
            safeDisconnectAll(lNodes);
        }
        this._lampHumNodes = null;
        this._lampHumGain = null;
    }

    /**
     * エレベーター降下中のモーター＆ロープ唸り音を開始
     */
    startElevatorHum() {
        this._shouldResumeHum = true;
        if (!this._getPlayableAudio()) return;
        this._startElevatorHumDirect();
    }

    /**
     * 内部用：駆動音ループを立ち上げる
     */
    _startElevatorHumDirect() {
        const ctx = this._ctx;
        if (!ctx || !this._loopBus || this._humNodes) return;

        if (this._humStopTimer !== null) {
            clearTimeout(this._humStopTimer);
            this._humStopTimer = null;
        }

        const t0 = ctx.currentTime;

        // リアルフォーリー音響プロバイダ登録時は暗シャフト風圧主役ループへ委譲（ライフサイクルはaudio.js一元管理）
        if (this._foleyProvider && typeof this._foleyProvider.buildElevatorHum === 'function') {
            try {
                const built = this._foleyProvider.buildElevatorHum(ctx, this._loopBus, this._noiseBuffer, t0);
                if (built && Array.isArray(built.nodes) && built.nodes.length > 0) {
                    this._humNodes = built.nodes;
                    this._humGain = built.mainGain || null;
                    return;
                }
            } catch (_) {}
        }

        const r = SOUND_RECIPES.elevatorHum;
        try {
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const osc3 = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();

            osc1.type = 'sawtooth';
            osc1.frequency.setValueAtTime(r.baseHz, t0);
            osc2.type = 'triangle';
            osc2.frequency.setValueAtTime(r.subHz, t0);
            osc3.type = 'sine';
            osc3.frequency.setValueAtTime(r.harmonicHz, t0);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(r.filterHz, t0);
            filter.Q.value = 1.1;

            gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            gain.gain.linearRampToValueAtTime(r.gain, t0 + r.fadeInSec);

            osc1.connect(filter);
            osc2.connect(filter);
            osc3.connect(filter);
            filter.connect(gain);
            gain.connect(this._loopBus);

            osc1.start(t0);
            osc2.start(t0);
            osc3.start(t0);

            const activeNodes = [osc1, osc2, osc3, filter, gain];

            // 低域の微細なシャフト風切りノイズを追加（立体感向上）
            if (this._noiseBuffer) {
                const nSrc = ctx.createBufferSource();
                nSrc.buffer = this._noiseBuffer;
                nSrc.loop = true;

                const nFilter = ctx.createBiquadFilter();
                nFilter.type = 'lowpass';
                nFilter.frequency.setValueAtTime(r.rumbleFilterHz, t0);

                const nGain = ctx.createGain();
                nGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
                nGain.gain.linearRampToValueAtTime(r.rumbleGain, t0 + r.fadeInSec);

                nSrc.connect(nFilter);
                nFilter.connect(nGain);
                nGain.connect(this._loopBus);
                nSrc.start(t0);

                activeNodes.push(nSrc, nFilter, nGain);
            }

            this._humNodes = activeNodes;
            this._humGain = gain;
        } catch (_) {
            this.stopAllLoops();
        }
    }

    /**
     * エレベーター降下中のモーター音をフェード停止
     */
    stopElevatorHum() {
        this._shouldResumeHum = false;
        if (!this._humNodes || !this._ctx) {
            if (this._humStopTimer !== null) {
                clearTimeout(this._humStopTimer);
                this._humStopTimer = null;
            }
            this._humNodes = null;
            this._humGain = null;
            return;
        }

        const r = SOUND_RECIPES.elevatorHum;
        const nodesToStop = this._humNodes;
        const humGain = this._humGain;
        this._humNodes = null;
        this._humGain = null;

        try {
            const t0 = this._ctx.currentTime;
            if (humGain) {
                humGain.gain.cancelScheduledValues(t0);
                humGain.gain.setValueAtTime(safeExpVal(humGain.gain.value), t0);
                humGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.fadeOutSec);
            }
            // ノイズ側Gainノードがあれば同時に減衰
            for (let i = 0; i < nodesToStop.length; i++) {
                const n = nodesToStop[i];
                if (n && n !== humGain && n.gain && typeof n.gain.exponentialRampToValueAtTime === 'function') {
                    n.gain.cancelScheduledValues(t0);
                    n.gain.setValueAtTime(safeExpVal(n.gain.value), t0);
                    n.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.fadeOutSec);
                }
            }
        } catch (_) {}

        if (this._humStopTimer !== null) {
            clearTimeout(this._humStopTimer);
        }
        this._humStopTimer = setTimeout(() => {
            this._humStopTimer = null;
            for (let i = 0; i < nodesToStop.length; i++) {
                const n = nodesToStop[i];
                if (!n) continue;
                try {
                    if (typeof n.stop === 'function') n.stop();
                } catch (_) {}
            }
            safeDisconnectAll(nodesToStop);
        }, Math.ceil((r.fadeOutSec + 0.04) * 1000));
    }

    /**
     * 停車中フロアの蛍光灯バラスト微弱環境ハムを開始
     * @param {number} [initialLevel=1.0] 0..1 点灯率
     */
    startLampHum(initialLevel = 1.0) {
        this._lampHumLevel = clamp(initialLevel, 0, 1);
        this._shouldResumeLampHum = true;
        if (!this._getPlayableAudio()) return;
        this._startLampHumDirect(this._lampHumLevel);
    }

    /**
     * 内部用：蛍光灯環境ハムループを立ち上げる（正弦波＋三角波の柔らかなバラスト音）
     * @param {number} level 0..1
     */
    _startLampHumDirect(level) {
        const ctx = this._ctx;
        if (!ctx || !this._loopBus || this._lampHumNodes) return;

        if (this._lampHumStopTimer !== null) {
            clearTimeout(this._lampHumStopTimer);
            this._lampHumStopTimer = null;
        }

        const r = SOUND_RECIPES.lampHum;
        const targetGain = Math.max(AUDIO_CONFIG.MIN_EXP_GAIN, r.maxGain * clamp(level, 0, 1));
        try {
            const t0 = ctx.currentTime;
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();

            osc1.type = 'sine';
            osc1.frequency.setValueAtTime(r.baseHz, t0);
            osc2.type = 'triangle';
            osc2.frequency.setValueAtTime(r.overHz, t0);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(r.filterHz, t0);
            filter.Q.value = 0.8;

            gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            gain.gain.linearRampToValueAtTime(targetGain, t0 + r.fadeInSec);

            osc1.connect(filter);
            osc2.connect(filter);
            filter.connect(gain);
            gain.connect(this._loopBus);

            osc1.start(t0);
            osc2.start(t0);

            this._lampHumNodes = [osc1, osc2, filter, gain];
            this._lampHumGain = gain;
        } catch (_) {
            this.stopLampHum();
        }
    }

    /**
     * 点灯中の蛍光灯割合に合わせて環境ハム音量を滑らかに更新する（全消灯で無音へ）
     * @param {number} level 0..1
     */
    setLampHumLevel(level) {
        const clamped = clamp(level, 0, 1);
        this._lampHumLevel = clamped;
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._lampHumGain) return;

        const r = SOUND_RECIPES.lampHum;
        const target = clamped <= 0.02
            ? AUDIO_CONFIG.MIN_EXP_GAIN
            : Math.max(AUDIO_CONFIG.MIN_EXP_GAIN, r.maxGain * clamped);
        try {
            const t0 = ctx.currentTime;
            this._lampHumGain.gain.cancelScheduledValues(t0);
            this._lampHumGain.gain.setValueAtTime(safeExpVal(this._lampHumGain.gain.value), t0);
            this._lampHumGain.gain.linearRampToValueAtTime(target, t0 + 0.045);
        } catch (_) {}
    }

    /**
     * 蛍光灯バラスト環境ハムをフェード停止する
     */
    stopLampHum() {
        this._shouldResumeLampHum = false;
        this._lampHumLevel = 0;

        if (!this._lampHumNodes || !this._ctx) {
            if (this._lampHumStopTimer !== null) {
                clearTimeout(this._lampHumStopTimer);
                this._lampHumStopTimer = null;
            }
            this._lampHumNodes = null;
            this._lampHumGain = null;
            return;
        }

        const r = SOUND_RECIPES.lampHum;
        const nodesToStop = this._lampHumNodes;
        const gainNode = this._lampHumGain;
        this._lampHumNodes = null;
        this._lampHumGain = null;

        try {
            const t0 = this._ctx.currentTime;
            if (gainNode) {
                gainNode.gain.cancelScheduledValues(t0);
                gainNode.gain.setValueAtTime(safeExpVal(gainNode.gain.value), t0);
                gainNode.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.fadeOutSec);
            }
        } catch (_) {}

        if (this._lampHumStopTimer !== null) {
            clearTimeout(this._lampHumStopTimer);
        }
        this._lampHumStopTimer = setTimeout(() => {
            this._lampHumStopTimer = null;
            for (let i = 0; i < nodesToStop.length; i++) {
                const n = nodesToStop[i];
                if (!n) continue;
                try {
                    if (typeof n.stop === 'function') n.stop();
                } catch (_) {}
            }
            safeDisconnectAll(nodesToStop);
        }, Math.ceil((r.fadeOutSec + 0.04) * 1000));
    }

    /**
     * ========================================================================
     * 単発効果音群（すべてクロック遅延分離 delaySec 対応・onendedで完全解放）
     * ========================================================================
     */

    /**
     * 「閉」ボタンや開始ボタンのカチッという機械音
     * @param {number} [delaySec=0]
     */
    playButtonClick(delaySec = 0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus) return;
        const r = SOUND_RECIPES.buttonClick;
        const t0 = ctx.currentTime + Math.max(0, delaySec);

        try {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(r.bodyStartHz, t0);
            osc.frequency.exponentialRampToValueAtTime(r.bodyEndHz, t0 + r.bodyDur);

            gain.gain.setValueAtTime(r.bodyGain, t0);
            gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.bodyDur + 0.006);

            osc.connect(gain);
            gain.connect(this._sfxBus);
            osc.onended = () => safeDisconnectAll([osc, gain]);
            osc.start(t0);
            osc.stop(t0 + r.bodyDur + 0.015);

            // スイッチ接点の乾いたクリックノイズ
            if (this._noiseBuffer) {
                const nSrc = ctx.createBufferSource();
                nSrc.buffer = this._noiseBuffer;
                const filter = ctx.createBiquadFilter();
                filter.type = 'bandpass';
                filter.frequency.setValueAtTime(r.clickNoiseHz, t0);
                filter.Q.value = 3.0;
                const nGain = ctx.createGain();
                nGain.gain.setValueAtTime(r.clickNoiseGain, t0);
                nGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.clickNoiseDur);

                nSrc.connect(filter);
                filter.connect(nGain);
                nGain.connect(this._sfxBus);
                nSrc.onended = () => safeDisconnectAll([nSrc, filter, nGain]);
                nSrc.start(t0);
                nSrc.stop(t0 + r.clickNoiseDur + 0.01);
            }
        } catch (_) {}
    }

    /**
     * 蛍光灯の球切れ破裂音（パチッ…という短い放電ノイズ＋電気切断音）
     * @param {number} [delaySec=0]
     */
    playLampBurnout(delaySec = 0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus || !this._noiseBuffer) return;

        const nowWall = performance.now();
        if (nowWall - this._lastBurnoutWallMs < 75) return;
        this._lastBurnoutWallMs = nowWall;

        const r = SOUND_RECIPES.lampBurnout;
        const t0 = ctx.currentTime + Math.max(0, delaySec);

        try {
            const nSrc = ctx.createBufferSource();
            nSrc.buffer = this._noiseBuffer;
            const nFilter = ctx.createBiquadFilter();
            nFilter.type = 'bandpass';
            nFilter.frequency.setValueAtTime(r.sparkStartHz, t0);
            nFilter.frequency.exponentialRampToValueAtTime(r.sparkEndHz, t0 + r.sparkDur);
            nFilter.Q.value = r.sparkQ;

            const nGain = ctx.createGain();
            nGain.gain.setValueAtTime(r.sparkGain, t0);
            nGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.sparkDur);

            nSrc.connect(nFilter);
            nFilter.connect(nGain);
            nGain.connect(this._sfxBus);
            nSrc.onended = () => safeDisconnectAll([nSrc, nFilter, nGain]);
            nSrc.start(t0);
            nSrc.stop(t0 + r.sparkDur + 0.015);

            const osc = ctx.createOscillator();
            const oGain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(r.popStartHz, t0);
            osc.frequency.exponentialRampToValueAtTime(r.popEndHz, t0 + r.popDur);
            oGain.gain.setValueAtTime(r.popGain, t0);
            oGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.popDur);

            osc.connect(oGain);
            oGain.connect(this._sfxBus);
            osc.onended = () => safeDisconnectAll([osc, oGain]);
            osc.start(t0);
            osc.stop(t0 + r.popDur + 0.015);
        } catch (_) {}
    }

    /**
     * 階到着時の「チン♪」ベル音
     * @param {number} [delaySec=0]
     */
    playDing(delaySec = 0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus) return;
        const t0 = ctx.currentTime + Math.max(0, delaySec);

        if (this._foleyProvider && typeof this._foleyProvider.playDing === 'function') {
            if (this._foleyProvider.playDing(ctx, this._sfxBus, t0)) return;
        }

        const partials = SOUND_RECIPES.ding.partials;

        try {
            for (let i = 0; i < partials.length; i++) {
                const p = partials[i];
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(p.hz, t0);

                gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
                gain.gain.linearRampToValueAtTime(p.gain, t0 + 0.006);
                gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + p.dur);

                osc.connect(gain);
                gain.connect(this._sfxBus);
                osc.onended = () => safeDisconnectAll([osc, gain]);
                osc.start(t0);
                osc.stop(t0 + p.dur + 0.03);
            }
        } catch (_) {}
    }

    /**
     * 重厚な金属エレベーター扉の5レイヤー開閉音（物理スケール同期・doorBus クリーン上書き停止対応）
     * - 閉鎖時：重いレール＆ローラー＋古い扉モーターが閉鎖瞬間に急停止 → 鉄扉衝突「ドスン」＋パッキン＆鉄箱胴鳴り → +48ms 後に低い電磁ロック「…ガタン」
     * - 開放時：控えめなロック解除 → 重いローラー＆モーター走行 → 戸袋ストッパー収束
     * @param {boolean} isOpening
     * @param {number} [delaySec=0]
     * @param {number} [durationScale=1.0] 現在の扉開度や1Fクリア開放に合わせた物理時間スケール
     */
    playDoorSlide(isOpening, delaySec = 0, durationScale = 1.0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus || !this._noiseBuffer) return;

        // 途中キャンセル閉鎖等で前の扉音が残っている場合は 15ms でクリーン上書き停止
        this._stopActiveDoorSlide(false);

        const r = SOUND_RECIPES.doorSlide;
        const t0 = ctx.currentTime + Math.max(0, delaySec);
        const scale = clamp(Number.isFinite(durationScale) ? durationScale : 1.0, 0.18, 2.0);

        try {
            const doorBus = ctx.createGain();
            doorBus.gain.setValueAtTime(1.0, ctx.currentTime);
            doorBus.connect(this._sfxBus);

            const nodes = [doorBus];
            const session = {
                bus: doorBus,
                nodes,
                timerId: null,
                cleaned: false
            };
            this._activeDoorSession = session;

            const finalizeSession = () => {
                if (session.cleaned) return;
                session.cleaned = true;
                if (session.timerId !== null) {
                    clearTimeout(session.timerId);
                    session.timerId = null;
                }
                if (this._activeDoorSession === session) {
                    this._activeDoorSession = null;
                }
                this._dyingDoorSessions.delete(session);
                safeDisconnectAll(session.nodes);
            };

            // リアルフォーリー音響プロバイダ登録時は doorBus / session / finalizeSession を共有して委譲
            if (this._foleyProvider && typeof this._foleyProvider.playDoorSlide === 'function') {
                const handled = this._foleyProvider.playDoorSlide(
                    ctx,
                    doorBus,
                    this._noiseBuffer,
                    isOpening,
                    t0,
                    scale,
                    nodes,
                    finalizeSession
                );
                if (handled) return;
                if (nodes.length > 1) {
                    this._stopActiveDoorSlide(true);
                    return;
                }
            }

            const travelDur = isOpening
                ? (scale > 1.0
                    ? (r.openBaseStopSec + (scale - 1.0) * r.openSlowExtraRate)
                    : (r.openBaseStopSec * scale))
                : (r.closeBaseImpactSec * scale);

            const slideEnd = isOpening
                ? (t0 + travelDur + 0.005)
                : (t0 + travelDur + r.closeSlideStopLeadSec);
            const attackSec = Math.min(0.045, travelDur * 0.28);
            const cutStart = Math.max(t0 + attackSec, slideEnd - r.closeSlideCutFadeSec);

            // --- Layer 1A：重い滑車・ローラーの低域転がりノイズ ---
            const rollerSrc = ctx.createBufferSource();
            rollerSrc.buffer = this._noiseBuffer;
            const rollerFilter = ctx.createBiquadFilter();
            rollerFilter.type = 'bandpass';
            rollerFilter.frequency.setValueAtTime(isOpening ? r.rollerOpenStartHz : r.rollerCloseStartHz, t0);
            rollerFilter.frequency.linearRampToValueAtTime(isOpening ? r.rollerOpenEndHz : r.rollerCloseEndHz, slideEnd);
            rollerFilter.Q.value = r.rollerQ;

            const rollerPeak = isOpening ? r.rollerOpenGain : r.rollerCloseGain;
            const rollerGain = ctx.createGain();
            rollerGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            rollerGain.gain.linearRampToValueAtTime(rollerPeak, t0 + attackSec);
            rollerGain.gain.linearRampToValueAtTime(rollerPeak * 0.82, cutStart);
            rollerGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, slideEnd);

            rollerSrc.connect(rollerFilter);
            rollerFilter.connect(rollerGain);
            rollerGain.connect(doorBus);
            rollerSrc.onended = () => safeDisconnectAll([rollerSrc, rollerFilter, rollerGain]);
            rollerSrc.start(t0);
            rollerSrc.stop(slideEnd + 0.015);
            nodes.push(rollerSrc, rollerFilter, rollerGain);

            // --- Layer 1B：金属レールの低い擦過ノイズ ---
            const railSrc = ctx.createBufferSource();
            railSrc.buffer = this._noiseBuffer;
            const railFilter = ctx.createBiquadFilter();
            railFilter.type = 'bandpass';
            railFilter.frequency.setValueAtTime(isOpening ? r.railOpenStartHz : r.railCloseStartHz, t0);
            railFilter.frequency.linearRampToValueAtTime(isOpening ? r.railOpenEndHz : r.railCloseEndHz, slideEnd);
            railFilter.Q.value = r.railQ;

            const railPeak = isOpening ? r.railOpenGain : r.railCloseGain;
            const railGain = ctx.createGain();
            railGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            railGain.gain.linearRampToValueAtTime(railPeak, t0 + attackSec);
            railGain.gain.linearRampToValueAtTime(railPeak * 0.72, cutStart);
            railGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, slideEnd);

            railSrc.connect(railFilter);
            railFilter.connect(railGain);
            railGain.connect(doorBus);
            railSrc.onended = () => safeDisconnectAll([railSrc, railFilter, railGain]);
            railSrc.start(t0);
            railSrc.stop(slideEnd + 0.015);
            nodes.push(railSrc, railFilter, railGain);

            // --- Layer 2：古い扉駆動モーターの低い唸り（閉鎖直前の減速感） ---
            const motorOsc = ctx.createOscillator();
            const motorFilter = ctx.createBiquadFilter();
            const motorGain = ctx.createGain();
            motorOsc.type = 'sawtooth';
            motorOsc.frequency.setValueAtTime(isOpening ? r.motorOpenStartHz : r.motorCloseStartHz, t0);
            motorOsc.frequency.linearRampToValueAtTime(isOpening ? r.motorOpenEndHz : r.motorCloseEndHz, slideEnd);

            motorFilter.type = 'lowpass';
            motorFilter.frequency.setValueAtTime(r.motorLowpassHz, t0);
            motorFilter.Q.value = 0.9;

            const motorPeak = isOpening ? r.motorOpenGain : r.motorCloseGain;
            motorGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            motorGain.gain.linearRampToValueAtTime(motorPeak, t0 + attackSec);
            motorGain.gain.linearRampToValueAtTime(motorPeak * 0.75, cutStart);
            motorGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, slideEnd);

            motorOsc.connect(motorFilter);
            motorFilter.connect(motorGain);
            motorGain.connect(doorBus);
            motorOsc.onended = () => safeDisconnectAll([motorOsc, motorFilter, motorGain]);
            motorOsc.start(t0);
            motorOsc.stop(slideEnd + 0.015);
            nodes.push(motorOsc, motorFilter, motorGain);

            if (isOpening) {
                // 開放初動：控えめな金属ロック解除音「カチャッ」
                const unlockSrc = ctx.createBufferSource();
                unlockSrc.buffer = this._noiseBuffer;
                const unlockFilter = ctx.createBiquadFilter();
                unlockFilter.type = 'bandpass';
                unlockFilter.frequency.setValueAtTime(r.openUnlockHz, t0);
                unlockFilter.Q.value = r.openUnlockQ;

                const unlockGain = ctx.createGain();
                unlockGain.gain.setValueAtTime(safeExpVal(r.openUnlockGain), t0);
                unlockGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.openUnlockDur);

                unlockSrc.connect(unlockFilter);
                unlockFilter.connect(unlockGain);
                unlockGain.connect(doorBus);
                unlockSrc.onended = () => safeDisconnectAll([unlockSrc, unlockFilter, unlockGain]);
                unlockSrc.start(t0);
                unlockSrc.stop(t0 + r.openUnlockDur + 0.015);
                nodes.push(unlockSrc, unlockFilter, unlockGain);

                // 全開完了：戸袋へ収まる控えめなストッパー音（最長終了ノードでセッション完全解放）
                const st = t0 + travelDur;
                const stopOsc = ctx.createOscillator();
                const stopGain = ctx.createGain();
                stopOsc.type = 'triangle';
                stopOsc.frequency.setValueAtTime(r.openStopStartHz, st);
                stopOsc.frequency.exponentialRampToValueAtTime(r.openStopEndHz, st + r.openStopDur);

                stopGain.gain.setValueAtTime(safeExpVal(r.openStopGain), st);
                stopGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + r.openStopDur);

                stopOsc.connect(stopGain);
                stopGain.connect(doorBus);
                stopOsc.onended = finalizeSession;
                stopOsc.start(st);
                stopOsc.stop(st + r.openStopDur + 0.02);
                nodes.push(stopOsc, stopGain);
                return;
            }

            // 閉鎖完了瞬間：Layer 3〜5 で「ドスン…ガタン」の重厚な鉄扉密閉を合成
            const it = t0 + travelDur;

            // --- Layer 3A：鉄扉衝突の実効低音ボディ（ドスン・最長終了ノードでセッション完全解放） ---
            const bodyOsc = ctx.createOscillator();
            const bodyGain = ctx.createGain();
            bodyOsc.type = 'triangle';
            bodyOsc.frequency.setValueAtTime(r.impactBodyStartHz, it);
            bodyOsc.frequency.exponentialRampToValueAtTime(r.impactBodyEndHz, it + r.impactBodyDur);

            bodyGain.gain.setValueAtTime(safeExpVal(r.impactBodyGain), it);
            bodyGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, it + r.impactBodyDur);

            bodyOsc.connect(bodyGain);
            bodyGain.connect(doorBus);
            bodyOsc.onended = finalizeSession;
            bodyOsc.start(it);
            bodyOsc.stop(it + r.impactBodyDur + 0.025);
            nodes.push(bodyOsc, bodyGain);

            // --- Layer 3B：iPhoneスピーカー向け低域倍音補強 ---
            const overOsc = ctx.createOscillator();
            const overFilter = ctx.createBiquadFilter();
            const overGain = ctx.createGain();
            overOsc.type = 'triangle';
            overOsc.frequency.setValueAtTime(r.impactOverStartHz, it);
            overOsc.frequency.exponentialRampToValueAtTime(r.impactOverEndHz, it + r.impactOverDur);

            overFilter.type = 'lowpass';
            overFilter.frequency.setValueAtTime(r.impactOverFilterHz, it);

            overGain.gain.setValueAtTime(safeExpVal(r.impactOverGain), it);
            overGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, it + r.impactOverDur);

            overOsc.connect(overFilter);
            overFilter.connect(overGain);
            overGain.connect(doorBus);
            overOsc.onended = () => safeDisconnectAll([overOsc, overFilter, overGain]);
            overOsc.start(it);
            overOsc.stop(it + r.impactOverDur + 0.02);
            nodes.push(overOsc, overFilter, overGain);

            // --- Layer 4A：ゴムパッキン圧着の重い打撃ノイズ ---
            const thudSrc = ctx.createBufferSource();
            thudSrc.buffer = this._noiseBuffer;
            const thudFilter = ctx.createBiquadFilter();
            thudFilter.type = 'bandpass';
            thudFilter.frequency.setValueAtTime(r.thudStartHz, it);
            thudFilter.frequency.exponentialRampToValueAtTime(r.thudEndHz, it + r.thudDur);
            thudFilter.Q.value = r.thudQ;

            const thudGain = ctx.createGain();
            thudGain.gain.setValueAtTime(safeExpVal(r.thudGain), it);
            thudGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, it + r.thudDur);

            thudSrc.connect(thudFilter);
            thudFilter.connect(thudGain);
            thudGain.connect(doorBus);
            thudSrc.onended = () => safeDisconnectAll([thudSrc, thudFilter, thudGain]);
            thudSrc.start(it);
            thudSrc.stop(it + r.thudDur + 0.02);
            nodes.push(thudSrc, thudFilter, thudGain);

            // --- Layer 4B：密閉エレベーター鉄箱の暗い胴鳴り共鳴 ---
            const boxSrc = ctx.createBufferSource();
            boxSrc.buffer = this._noiseBuffer;
            const boxFilter = ctx.createBiquadFilter();
            boxFilter.type = 'bandpass';
            boxFilter.frequency.setValueAtTime(r.boxResHz, it);
            boxFilter.Q.value = r.boxResQ;

            const boxGain = ctx.createGain();
            boxGain.gain.setValueAtTime(safeExpVal(r.boxResGain), it);
            boxGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, it + r.boxResDur);

            boxSrc.connect(boxFilter);
            boxFilter.connect(boxGain);
            boxGain.connect(doorBus);
            boxSrc.onended = () => safeDisconnectAll([boxSrc, boxFilter, boxGain]);
            boxSrc.start(it);
            boxSrc.stop(it + r.boxResDur + 0.02);
            nodes.push(boxSrc, boxFilter, boxGain);

            // --- Layer 5：+48ms 後に上部電磁ロック金具が落ちる低い「…ガタン」（SF高音なし） ---
            const lt = it + r.latchOffsetSec;

            const latchNoiseSrc = ctx.createBufferSource();
            latchNoiseSrc.buffer = this._noiseBuffer;
            const latchNoiseFilter = ctx.createBiquadFilter();
            latchNoiseFilter.type = 'bandpass';
            latchNoiseFilter.frequency.setValueAtTime(r.latchNoiseStartHz, lt);
            latchNoiseFilter.frequency.exponentialRampToValueAtTime(r.latchNoiseEndHz, lt + r.latchNoiseDur);
            latchNoiseFilter.Q.value = r.latchNoiseQ;

            const latchNoiseGain = ctx.createGain();
            latchNoiseGain.gain.setValueAtTime(safeExpVal(r.latchNoiseGain), lt);
            latchNoiseGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, lt + r.latchNoiseDur);

            latchNoiseSrc.connect(latchNoiseFilter);
            latchNoiseFilter.connect(latchNoiseGain);
            latchNoiseGain.connect(doorBus);
            latchNoiseSrc.onended = () => safeDisconnectAll([latchNoiseSrc, latchNoiseFilter, latchNoiseGain]);
            latchNoiseSrc.start(lt);
            latchNoiseSrc.stop(lt + r.latchNoiseDur + 0.015);
            nodes.push(latchNoiseSrc, latchNoiseFilter, latchNoiseGain);

            const latchBodyOsc = ctx.createOscillator();
            const latchBodyGain = ctx.createGain();
            latchBodyOsc.type = 'triangle';
            latchBodyOsc.frequency.setValueAtTime(r.latchBodyStartHz, lt);
            latchBodyOsc.frequency.exponentialRampToValueAtTime(r.latchBodyEndHz, lt + r.latchBodyDur);

            latchBodyGain.gain.setValueAtTime(safeExpVal(r.latchBodyGain), lt);
            latchBodyGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, lt + r.latchBodyDur);

            latchBodyOsc.connect(latchBodyGain);
            latchBodyGain.connect(doorBus);
            latchBodyOsc.onended = () => safeDisconnectAll([latchBodyOsc, latchBodyGain]);
            latchBodyOsc.start(lt);
            latchBodyOsc.stop(lt + r.latchBodyDur + 0.015);
            nodes.push(latchBodyOsc, latchBodyGain);
        } catch (_) {
            this._stopActiveDoorSlide(true);
        }
    }

    /**
     * ガラス窓にぶつかる／叩きつける音（ステレオ定位対応）
     * - isMonster=true：重低音ボディ＋倍音アタック＋強化ガラス軋みノイズ
     * - isMonster=false：締め出された人間の切ない2連ノック
     * @param {boolean} isMonster
     * @param {number} [delaySec=0]
     * @param {number} [pan=0]
     */
    playGlassImpact(isMonster, delaySec = 0, pan = 0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus || !this._noiseBuffer) return;

        const nowWall = performance.now();
        if (nowWall - this._lastImpactWallMs < AUDIO_CONFIG.IMPACT_COOLDOWN_MS) return;
        this._lastImpactWallMs = nowWall;

        const r = SOUND_RECIPES.glassImpact;
        const t0 = ctx.currentTime + Math.max(0, delaySec);

        try {
            if (isMonster) {
                this._triggerDucking(t0, 0.28);
                const { dest, panner } = this._createPanBus(ctx, pan);

                // レイヤー1：実効低音ボディ（三角波 136Hz → 54Hz）
                const bodyOsc = ctx.createOscillator();
                const bodyGain = ctx.createGain();
                bodyOsc.type = 'triangle';
                bodyOsc.frequency.setValueAtTime(r.monsterBodyStartHz, t0);
                bodyOsc.frequency.exponentialRampToValueAtTime(r.monsterBodyEndHz, t0 + r.monsterDur);
                bodyGain.gain.setValueAtTime(r.monsterBodyGain, t0);
                bodyGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.monsterDur);
                bodyOsc.connect(bodyGain);
                bodyGain.connect(dest);
                bodyOsc.onended = () => safeDisconnectAll([bodyOsc, bodyGain, panner]);
                bodyOsc.start(t0);
                bodyOsc.stop(t0 + r.monsterDur + 0.03);

                // レイヤー2：倍音アタック（矩形波 204Hz → 82Hz、iPhoneスピーカーでの重み補強）
                const overOsc = ctx.createOscillator();
                const overFilter = ctx.createBiquadFilter();
                const overGain = ctx.createGain();
                overOsc.type = 'square';
                overOsc.frequency.setValueAtTime(r.monsterOverStartHz, t0);
                overOsc.frequency.exponentialRampToValueAtTime(r.monsterOverEndHz, t0 + r.monsterDur * 0.55);
                overFilter.type = 'lowpass';
                overFilter.frequency.setValueAtTime(620, t0);
                overGain.gain.setValueAtTime(r.monsterOverGain, t0);
                overGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.monsterDur * 0.65);
                overOsc.connect(overFilter);
                overFilter.connect(overGain);
                overGain.connect(dest);
                overOsc.onended = () => safeDisconnectAll([overOsc, overFilter, overGain]);
                overOsc.start(t0);
                overOsc.stop(t0 + r.monsterDur * 0.72);

                // レイヤー3：強化ガラスがビリッと軋むバンドパスノイズ
                const nSrc = ctx.createBufferSource();
                nSrc.buffer = this._noiseBuffer;
                const nFilter = ctx.createBiquadFilter();
                nFilter.type = 'bandpass';
                nFilter.frequency.setValueAtTime(r.monsterCrackStartHz, t0);
                nFilter.frequency.exponentialRampToValueAtTime(r.monsterCrackEndHz, t0 + r.monsterDur * 0.75);
                nFilter.Q.value = r.monsterCrackQ;
                const nGain = ctx.createGain();
                nGain.gain.setValueAtTime(r.monsterCrackGain, t0);
                nGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.monsterDur * 0.85);
                nSrc.connect(nFilter);
                nFilter.connect(nGain);
                nGain.connect(dest);
                nSrc.onended = () => safeDisconnectAll([nSrc, nFilter, nGain]);
                nSrc.start(t0);
                nSrc.stop(t0 + r.monsterDur * 0.9);
            } else {
                if (this._foleyProvider && typeof this._foleyProvider.playHumanGlassKnock === 'function') {
                    const foleyBus = this._createPanBus(ctx, pan);
                    if (this._foleyProvider.playHumanGlassKnock(
                        ctx,
                        foleyBus.dest,
                        foleyBus.panner,
                        this._noiseBuffer,
                        t0
                    )) {
                        return;
                    }
                }

                const knocks = r.humanKnockDelays;
                for (let i = 0; i < knocks.length; i++) {
                    const kt = t0 + knocks[i];
                    const { dest, panner } = this._createPanBus(ctx, pan);
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(r.humanStartHz, kt);
                    osc.frequency.exponentialRampToValueAtTime(r.humanEndHz, kt + r.humanDur * 0.85);
                    gain.gain.setValueAtTime(r.humanGain, kt);
                    gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, kt + r.humanDur);
                    osc.connect(gain);
                    gain.connect(dest);
                    osc.onended = () => safeDisconnectAll([osc, gain, panner]);
                    osc.start(kt);
                    osc.stop(kt + r.humanDur + 0.02);
                }
            }
        } catch (_) {}
    }

    /**
     * 叩かない化け物が閉まったガラス窓の向こうで静かに見守り始めた瞬間の不協和気配音
     * @param {number} [delaySec=0]
     * @param {number} [pan=0]
     */
    playGlassStare(delaySec = 0, pan = 0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus) return;
        const r = SOUND_RECIPES.glassStare;
        const t0 = ctx.currentTime + Math.max(0, delaySec);
        this._triggerDucking(t0, 0.35);

        try {
            const { dest, panner } = this._createPanBus(ctx, pan);
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const sub = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();

            osc1.type = 'triangle';
            osc1.frequency.setValueAtTime(r.freq1, t0);
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(r.freq2, t0);
            sub.type = 'sine';
            sub.frequency.setValueAtTime(r.subHz, t0);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(r.filterHz, t0);

            gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            gain.gain.linearRampToValueAtTime(r.gain, t0 + 0.09);
            gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur);

            osc1.connect(filter);
            osc2.connect(filter);
            sub.connect(filter);
            filter.connect(gain);
            gain.connect(dest);

            let cleaned = false;
            const cleanup = () => {
                if (cleaned) return;
                cleaned = true;
                safeDisconnectAll([osc1, osc2, sub, filter, gain, panner]);
            };
            osc1.onended = cleanup;

            osc1.start(t0);
            osc2.start(t0);
            sub.start(t0);
            osc1.stop(t0 + r.dur + 0.03);
            osc2.stop(t0 + r.dur + 0.03);
            sub.stop(t0 + r.dur + 0.03);
        } catch (_) {}
    }

    /**
     * 左右6枚の部屋ドアが開くときの軋み音（左右ステレオ定位対応）
     * @param {number} [delaySec=0]
     * @param {number} [pan=0]
     */
    playSideDoorCreak(delaySec = 0, pan = 0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus) return;
        const r = SOUND_RECIPES.sideDoorCreak;
        const t0 = ctx.currentTime + Math.max(0, delaySec);
        const sideFactor = this._getSideGainFactor(t0);

        try {
            const { dest, panner } = this._createPanBus(ctx, pan);
            const osc = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();

            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(r.startHz, t0);
            osc.frequency.linearRampToValueAtTime(r.midHz, t0 + r.dur * 0.46);
            osc.frequency.linearRampToValueAtTime(r.endHz, t0 + r.dur);

            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(r.filterHz, t0);
            filter.Q.value = r.filterQ;

            gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            gain.gain.linearRampToValueAtTime(r.gain * sideFactor, t0 + 0.045);
            gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(dest);
            osc.onended = () => safeDisconnectAll([osc, filter, gain, panner]);
            osc.start(t0);
            osc.stop(t0 + r.dur + 0.025);
        } catch (_) {}
    }

    /**
     * 部屋ドアが勢いよくバタンと閉まる乾いた衝撃音（フェイント開閉用・ステレオ定位対応・ダッキング免除）
     * @param {number} [delaySec=0]
     * @param {number} [pan=0]
     */
    playDoorSlam(delaySec = 0, pan = 0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus || !this._noiseBuffer) return;
        const r = SOUND_RECIPES.doorSlam;
        const t0 = ctx.currentTime + Math.max(0, delaySec);

        try {
            const { dest, panner } = this._createPanBus(ctx, pan);

            const bodyOsc = ctx.createOscillator();
            const bodyGain = ctx.createGain();
            bodyOsc.type = 'triangle';
            bodyOsc.frequency.setValueAtTime(r.bodyStartHz, t0);
            bodyOsc.frequency.exponentialRampToValueAtTime(r.bodyEndHz, t0 + r.bodyDur);
            bodyGain.gain.setValueAtTime(safeExpVal(r.bodyGain), t0);
            bodyGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.bodyDur);
            bodyOsc.connect(bodyGain);
            bodyGain.connect(dest);
            bodyOsc.onended = () => safeDisconnectAll([bodyOsc, bodyGain, panner]);
            bodyOsc.start(t0);
            bodyOsc.stop(t0 + r.bodyDur + 0.02);

            const nSrc = ctx.createBufferSource();
            nSrc.buffer = this._noiseBuffer;
            const nFilter = ctx.createBiquadFilter();
            nFilter.type = 'bandpass';
            nFilter.frequency.setValueAtTime(r.frameNoiseHz, t0);
            nFilter.Q.value = r.frameNoiseQ;
            const nGain = ctx.createGain();
            nGain.gain.setValueAtTime(safeExpVal(r.frameNoiseGain), t0);
            nGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.frameNoiseDur);
            nSrc.connect(nFilter);
            nFilter.connect(nGain);
            nGain.connect(dest);
            nSrc.onended = () => safeDisconnectAll([nSrc, nFilter, nGain]);
            nSrc.start(t0);
            nSrc.stop(t0 + r.frameNoiseDur + 0.02);
        } catch (_) {}
    }

    /**
     * 白い帽子の化け物固有の低くくぐもった2連断続音「ポ…ポ…」（ステレオ定位対応）
     * @param {number} [proximity=0.5] 0..1
     * @param {number} [delaySec=0]
     * @param {number} [pan=0]
     */
    playPopopo(proximity = 0.5, delaySec = 0, pan = 0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus) return;
        const r = SOUND_RECIPES.popopo;
        const baseT = ctx.currentTime + Math.max(0, delaySec);
        const prox = clamp(proximity, 0.05, 1.0);
        const sideFactor = this._getSideGainFactor(baseT);
        const basePeakGain = (r.minGain + prox * (r.maxGain - r.minGain)) * sideFactor;
        const pitchJitter = 0.96 + Math.random() * 0.08;

        try {
            const delays = r.pulseDelays;
            for (let i = 0; i < delays.length; i++) {
                const t0 = baseT + delays[i];
                const pulseGain = safeExpVal(basePeakGain * (i === 0 ? 1.0 : 0.88));
                const pulsePitch = pitchJitter * (i === 0 ? 1.0 : 0.96);

                const { dest, panner } = this._createPanBus(ctx, pan);
                const osc = ctx.createOscillator();
                const over = ctx.createOscillator();
                const filter = ctx.createBiquadFilter();
                const gain = ctx.createGain();

                osc.type = 'triangle';
                osc.frequency.setValueAtTime(r.startHz * pulsePitch, t0);
                osc.frequency.exponentialRampToValueAtTime(r.endHz * pulsePitch, t0 + r.dur);

                over.type = 'sine';
                over.frequency.setValueAtTime(r.overHz * pulsePitch, t0);
                over.frequency.exponentialRampToValueAtTime(r.endHz * 1.9 * pulsePitch, t0 + r.dur);

                filter.type = 'bandpass';
                filter.frequency.setValueAtTime(r.filterHz, t0);
                filter.Q.value = r.filterQ;

                gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
                gain.gain.linearRampToValueAtTime(pulseGain, t0 + 0.028);
                gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur);

                osc.connect(filter);
                over.connect(filter);
                filter.connect(gain);
                gain.connect(dest);

                let cleaned = false;
                const cleanup = () => {
                    if (cleaned) return;
                    cleaned = true;
                    safeDisconnectAll([osc, over, filter, gain, panner]);
                };
                osc.onended = cleanup;

                osc.start(t0);
                over.start(t0);
                osc.stop(t0 + r.dur + 0.025);
                over.stop(t0 + r.dur + 0.025);
            }
        } catch (_) {}
    }

    /**
     * 渦顔／顔裂け接近時の空間が歪む低周波うなり（ステレオ定位・クールダウン対応）
     * @param {number} [proximity=0.5] 0..1
     * @param {number} [delaySec=0]
     * @param {number} [pan=0]
     */
    playVoidDrone(proximity = 0.5, delaySec = 0, pan = 0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus) return;

        const nowWall = performance.now();
        if (nowWall - this._lastVoidDroneWallMs < 260) return;
        this._lastVoidDroneWallMs = nowWall;

        const r = SOUND_RECIPES.voidDrone;
        const t0 = ctx.currentTime + Math.max(0, delaySec);
        const prox = clamp(proximity, 0.05, 1.0);
        const sideFactor = this._getSideGainFactor(t0);
        const peakGain = safeExpVal((0.025 + prox * (r.maxGain - 0.025)) * sideFactor);

        try {
            const { dest, panner } = this._createPanBus(ctx, pan);
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();

            osc1.type = 'sawtooth';
            osc1.frequency.setValueAtTime(r.freq1, t0);
            osc1.frequency.linearRampToValueAtTime(r.freq1 * 0.88, t0 + r.dur);

            osc2.type = 'triangle';
            osc2.frequency.setValueAtTime(r.freq2, t0);
            osc2.frequency.linearRampToValueAtTime(r.freq2 * 0.94, t0 + r.dur);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(r.filterStartHz, t0);
            filter.frequency.exponentialRampToValueAtTime(r.filterEndHz, t0 + r.dur);

            gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.08);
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
        } catch (_) {}
    }

    /**
     * 接近してくるエンティティの足音（種別・近接度・連続密度指数減衰・ダッキング・ステレオ定位対応）
     * @param {string} kind
     * @param {number} proximity 0.0(遠) 〜 1.0(近)
     * @param {number} [delaySec=0]
     * @param {number} [pan=0]
     */
    playFootstep(kind, proximity, delaySec = 0, pan = 0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus || !this._noiseBuffer) return;

        const nowWall = performance.now();
        const dtMs = nowWall - this._lastFootstepWallMs;
        if (dtMs < AUDIO_CONFIG.FOOTSTEP_COOLDOWN_MS) return;
        this._lastFootstepWallMs = nowWall;

        // 連続密度の指数減衰（複数体同時の耳障りな重なりを自動で丸める）
        this._footstepDensity = this._footstepDensity * Math.exp(-Math.max(0, dtMs) / 450) + 1;
        const densityAtten = 1 / (1 + Math.max(0, this._footstepDensity - 1) * 0.22);

        const t0 = ctx.currentTime + Math.max(0, delaySec);
        const sideFactor = this._getSideGainFactor(t0);
        const prox = clamp(proximity, 0, 1);
        const baseVol = Math.min(0.24, 0.03 + prox * 0.20) * densityAtten * sideFactor;

        if (this._foleyProvider && typeof this._foleyProvider.playFootstep === 'function') {
            const foleyBus = this._createPanBus(ctx, pan);
            if (this._foleyProvider.playFootstep(
                ctx,
                foleyBus.dest,
                foleyBus.panner,
                this._noiseBuffer,
                kind,
                prox,
                baseVol,
                t0
            )) {
                return;
            }
        }

        const r = SOUND_RECIPES.footstep;

        try {
            const { dest, panner } = this._createPanBus(ctx, pan);

            if (kind === ENTITY_KIND.HUMAN) {
                const src = ctx.createBufferSource();
                src.buffer = this._noiseBuffer;
                const filter = ctx.createBiquadFilter();
                filter.type = 'bandpass';
                filter.frequency.setValueAtTime(r.humanBandHz + Math.random() * r.humanRandHz, t0);
                filter.Q.value = r.humanQ;
                const gain = ctx.createGain();
                gain.gain.setValueAtTime(safeExpVal(baseVol * 0.85), t0);
                gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.humanDur);

                src.connect(filter);
                filter.connect(gain);
                gain.connect(dest);
                src.onended = () => safeDisconnectAll([src, filter, gain, panner]);
                src.start(t0);
                src.stop(t0 + r.humanDur + 0.015);
            } else if (kind === ENTITY_KIND.CRAWLER || kind === ENTITY_KIND.CEILING) {
                const src = ctx.createBufferSource();
                src.buffer = this._noiseBuffer;
                const filter = ctx.createBiquadFilter();
                filter.type = 'bandpass';
                filter.frequency.setValueAtTime(r.crawlerHighHz + Math.random() * 260, t0);
                filter.Q.value = 1.6;
                const gain = ctx.createGain();
                gain.gain.setValueAtTime(safeExpVal(baseVol * 0.68), t0);
                gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.crawlerDur);

                src.connect(filter);
                filter.connect(gain);
                gain.connect(dest);
                src.onended = () => safeDisconnectAll([src, filter, gain, panner]);
                src.start(t0);
                src.stop(t0 + r.crawlerDur + 0.015);
            } else {
                // 重い歩み（長身化け物・変貌後擬態）：実効低音＋倍音レイヤー
                const bodyOsc = ctx.createOscillator();
                const bodyGain = ctx.createGain();
                bodyOsc.type = 'triangle';
                bodyOsc.frequency.setValueAtTime(r.heavyBodyStartHz, t0);
                bodyOsc.frequency.exponentialRampToValueAtTime(r.heavyBodyEndHz, t0 + r.heavyDur);
                bodyGain.gain.setValueAtTime(safeExpVal(baseVol * 1.05), t0);
                bodyGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.heavyDur);
                bodyOsc.connect(bodyGain);
                bodyGain.connect(dest);
                bodyOsc.onended = () => safeDisconnectAll([bodyOsc, bodyGain, panner]);
                bodyOsc.start(t0);
                bodyOsc.stop(t0 + r.heavyDur + 0.02);

                const overOsc = ctx.createOscillator();
                const overGain = ctx.createGain();
                overOsc.type = 'sine';
                overOsc.frequency.setValueAtTime(r.heavyOverStartHz, t0);
                overOsc.frequency.exponentialRampToValueAtTime(r.heavyOverEndHz, t0 + r.heavyDur * 0.7);
                overGain.gain.setValueAtTime(safeExpVal(baseVol * 0.35), t0);
                overGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.heavyDur * 0.75);
                overOsc.connect(overGain);
                overGain.connect(dest);
                overOsc.onended = () => safeDisconnectAll([overOsc, overGain]);
                overOsc.start(t0);
                overOsc.stop(t0 + r.heavyDur * 0.8);
            }
        } catch (_) {}
    }

    /**
     * 擬態が正体を現した瞬間の「グキッ…ギィッ！」ホラースティンガー
     * @param {number} [delaySec=0]
     */
    playTransformHorror(delaySec = 0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus) return;
        const r = SOUND_RECIPES.transformHorror;
        const t0 = ctx.currentTime + Math.max(0, delaySec);
        this._triggerDucking(t0, 0.30);

        if (this._foleyProvider && typeof this._foleyProvider.playTransformHorror === 'function') {
            if (this._foleyProvider.playTransformHorror(ctx, this._sfxBus, this._noiseBuffer, t0)) {
                return;
            }
        }

        try {
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();

            osc1.type = 'sawtooth';
            osc2.type = 'square';
            osc1.frequency.setValueAtTime(r.freq1Start, t0);
            osc1.frequency.exponentialRampToValueAtTime(r.freq1End, t0 + r.dur * 0.55);
            osc2.frequency.setValueAtTime(r.freq2Start, t0);
            osc2.frequency.exponentialRampToValueAtTime(r.freq2End, t0 + r.dur * 0.55);

            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(r.filterHz, t0);
            filter.Q.value = r.filterQ;

            gain.gain.setValueAtTime(r.gain, t0);
            gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur);

            osc1.connect(filter);
            osc2.connect(filter);
            filter.connect(gain);
            gain.connect(this._sfxBus);

            let cleaned = false;
            const cleanup = () => {
                if (cleaned) return;
                cleaned = true;
                safeDisconnectAll([osc1, osc2, filter, gain]);
            };
            osc1.onended = cleanup;
            osc1.start(t0);
            osc2.start(t0);
            osc1.stop(t0 + r.dur + 0.03);
            osc2.stop(t0 + r.dur + 0.03);

            // 首が折れる瞬間の短い乾いた破裂ノイズ
            if (this._noiseBuffer) {
                const nSrc = ctx.createBufferSource();
                nSrc.buffer = this._noiseBuffer;
                const nFilter = ctx.createBiquadFilter();
                nFilter.type = 'bandpass';
                nFilter.frequency.setValueAtTime(920, t0);
                nFilter.Q.value = 1.8;
                const nGain = ctx.createGain();
                nGain.gain.setValueAtTime(r.crackGain, t0);
                nGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.065);
                nSrc.connect(nFilter);
                nFilter.connect(nGain);
                nGain.connect(this._sfxBus);
                nSrc.onended = () => safeDisconnectAll([nSrc, nFilter, nGain]);
                nSrc.start(t0);
                nSrc.stop(t0 + 0.08);
            }
        } catch (_) {}
    }

    /**
     * 人間を無事に救助したときのホッとするチャイム音
     * @param {number} [delaySec=0]
     */
    playRescue(delaySec = 0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus) return;
        const r = SOUND_RECIPES.rescue;
        const t0 = ctx.currentTime + Math.max(0, delaySec);
        this._triggerDucking(t0, 0.18);

        try {
            for (let i = 0; i < r.notes.length; i++) {
                const nt = t0 + i * r.stepSec;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(r.notes[i], nt);

                gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, nt);
                gain.gain.linearRampToValueAtTime(r.gain, nt + 0.012);
                gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, nt + r.dur);

                osc.connect(gain);
                gain.connect(this._sfxBus);
                osc.onended = () => safeDisconnectAll([osc, gain]);
                osc.start(nt);
                osc.stop(nt + r.dur + 0.03);
            }
        } catch (_) {}
    }

    /**
     * 化け物接近時の緊張感ある心拍音
     * @param {number} [intensity=0.5]
     * @param {number} [delaySec=0]
     */
    playHeartbeat(intensity = 0.5, delaySec = 0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus) return;
        const r = SOUND_RECIPES.heartbeat;
        const t0 = ctx.currentTime + Math.max(0, delaySec);
        const clampedInt = clamp(intensity, 0.1, 1.0);

        try {
            for (let i = 0; i < r.delays.length; i++) {
                const bt = t0 + r.delays[i];
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(r.bodyHz[i], bt);
                osc.frequency.exponentialRampToValueAtTime(r.endHz[i], bt + r.dur * 0.85);

                const vol = safeExpVal(r.gains[i] * clampedInt);
                gain.gain.setValueAtTime(vol, bt);
                gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, bt + r.dur);

                osc.connect(gain);
                gain.connect(this._sfxBus);
                osc.onended = () => safeDisconnectAll([osc, gain]);
                osc.start(bt);
                osc.stop(bt + r.dur + 0.025);
            }
        } catch (_) {}
    }

    /**
     * 化け物侵入時のジャンプスケア音（基本6系統＋audio_extra.js外部登録系統）
     * @param {number} [delaySec=0]
     * @param {string} [style=JUMPSCARE_STYLE.BITE]
     */
    playJumpscare(delaySec = 0, style = JUMPSCARE_STYLE.BITE) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus || !this._noiseBuffer) return;

        // CLOSING 中に化け物が侵入した場合、予約済みの閉鎖衝撃音を即時遮断
        this._stopActiveDoorSlide(true);

        const r = SOUND_RECIPES.jumpscare;
        const t0 = ctx.currentTime + Math.max(0, delaySec);
        this._triggerDucking(t0, r.dur);

        const extraHandler = this._extraJumpscareHandlers[style];
        if (typeof extraHandler === 'function') {
            try {
                const extraCtx = this._getExtraPlayContext();
                if (extraCtx) {
                    extraHandler(extraCtx, t0);
                }
            } catch (_) {}
            return;
        }

        try {
            if (style === JUMPSCARE_STYLE.BLACKOUT_PEEK) {
                // 2. 停電パチッ音 → 低音ドローン → 最後に重い遮断音
                this._playBurnoutBurstInternal(ctx, t0);

                const osc1 = ctx.createOscillator();
                const osc2 = ctx.createOscillator();
                const filter = ctx.createBiquadFilter();
                const gain = ctx.createGain();
                osc1.type = 'sawtooth';
                osc1.frequency.setValueAtTime(r.blackoutDroneHz1, t0 + 0.06);
                osc2.type = 'triangle';
                osc2.frequency.setValueAtTime(r.blackoutDroneHz2, t0 + 0.06);
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(240, t0 + 0.06);
                filter.frequency.linearRampToValueAtTime(520, t0 + r.blackoutSlamDelay);

                gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.06);
                gain.gain.linearRampToValueAtTime(r.blackoutDroneGain, t0 + 0.24);
                gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur);

                osc1.connect(filter);
                osc2.connect(filter);
                filter.connect(gain);
                gain.connect(this._sfxBus);
                let cleaned = false;
                const cleanup = () => {
                    if (cleaned) return;
                    cleaned = true;
                    safeDisconnectAll([osc1, osc2, filter, gain]);
                };
                osc1.onended = cleanup;
                osc1.start(t0 + 0.06);
                osc2.start(t0 + 0.06);
                osc1.stop(t0 + r.dur + 0.04);
                osc2.stop(t0 + r.dur + 0.04);

                // 最後に視界を塞ぐ重い遮断音
                const st = t0 + r.blackoutSlamDelay;
                const slamOsc = ctx.createOscillator();
                const slamGain = ctx.createGain();
                slamOsc.type = 'triangle';
                slamOsc.frequency.setValueAtTime(140, st);
                slamOsc.frequency.exponentialRampToValueAtTime(42, st + 0.22);
                slamGain.gain.setValueAtTime(0.45, st);
                slamGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + 0.24);
                slamOsc.connect(slamGain);
                slamGain.connect(this._sfxBus);
                slamOsc.onended = () => safeDisconnectAll([slamOsc, slamGain]);
                slamOsc.start(st);
                slamOsc.stop(st + 0.26);
                return;
            }

            if (style === JUMPSCARE_STYLE.RED_HAIR) {
                // 3. 高音の耳鳴りキーン音＋うねる低音＋黒髪が覆う風圧ノイズ＆控えめな暗衝撃
                const hairSrc = ctx.createBufferSource();
                hairSrc.buffer = this._noiseBuffer;
                const hairFilter = ctx.createBiquadFilter();
                hairFilter.type = 'bandpass';
                hairFilter.frequency.setValueAtTime(1100, t0);
                hairFilter.frequency.exponentialRampToValueAtTime(340, t0 + 0.36);
                hairFilter.Q.value = 1.5;
                const hairGain = ctx.createGain();
                hairGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
                hairGain.gain.linearRampToValueAtTime(0.28, t0 + 0.012);
                hairGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.36);
                hairSrc.connect(hairFilter);
                hairFilter.connect(hairGain);
                hairGain.connect(this._sfxBus);
                hairSrc.onended = () => safeDisconnectAll([hairSrc, hairFilter, hairGain]);
                hairSrc.start(t0);
                hairSrc.stop(t0 + 0.38);

                const hitOsc = ctx.createOscillator();
                const hitGain = ctx.createGain();
                hitOsc.type = 'triangle';
                hitOsc.frequency.setValueAtTime(128, t0);
                hitOsc.frequency.exponentialRampToValueAtTime(42, t0 + 0.26);
                hitGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
                hitGain.gain.linearRampToValueAtTime(0.28, t0 + 0.003);
                hitGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.26);
                hitOsc.connect(hitGain);
                hitGain.connect(this._sfxBus);
                hitOsc.onended = () => safeDisconnectAll([hitOsc, hitGain]);
                hitOsc.start(t0);
                hitOsc.stop(t0 + 0.28);

                const ring = ctx.createOscillator();
                const ringGain = ctx.createGain();
                ring.type = 'sine';
                ring.frequency.setValueAtTime(r.redRingHz, t0);
                ring.frequency.linearRampToValueAtTime(r.redRingHz * 0.94, t0 + r.dur);
                ringGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
                ringGain.gain.linearRampToValueAtTime(r.redRingGain, t0 + 0.05);
                ringGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur);
                ring.connect(ringGain);
                ringGain.connect(this._sfxBus);
                ring.onended = () => safeDisconnectAll([ring, ringGain]);
                ring.start(t0);
                ring.stop(t0 + r.dur + 0.04);

                const low1 = ctx.createOscillator();
                const low2 = ctx.createOscillator();
                const lFilter = ctx.createBiquadFilter();
                const lGain = ctx.createGain();
                low1.type = 'sawtooth';
                low1.frequency.setValueAtTime(r.redLowHz1, t0);
                low2.type = 'sawtooth';
                low2.frequency.setValueAtTime(r.redLowHz2, t0);
                lFilter.type = 'lowpass';
                lFilter.frequency.setValueAtTime(420, t0);
                lGain.gain.setValueAtTime(r.redLowGain, t0);
                lGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur);
                low1.connect(lFilter);
                low2.connect(lFilter);
                lFilter.connect(lGain);
                lGain.connect(this._sfxBus);
                let cleaned = false;
                const cleanup = () => {
                    if (cleaned) return;
                    cleaned = true;
                    safeDisconnectAll([low1, low2, lFilter, lGain]);
                };
                low1.onended = cleanup;
                low1.start(t0);
                low2.start(t0);
                low1.stop(t0 + r.dur + 0.04);
                low2.stop(t0 + r.dur + 0.04);
                return;
            }

            if (style === JUMPSCARE_STYLE.SPIRAL_VOID) {
                // 4. 周波数が螺旋状に沈み込む不協和スイープ音＋飲み込み低音＆吸い込みノイズ
                const voidOsc = ctx.createOscillator();
                const voidGain = ctx.createGain();
                voidOsc.type = 'triangle';
                voidOsc.frequency.setValueAtTime(118, t0);
                voidOsc.frequency.exponentialRampToValueAtTime(38, t0 + 0.34);
                voidGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
                voidGain.gain.linearRampToValueAtTime(0.28, t0 + 0.004);
                voidGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.34);
                voidOsc.connect(voidGain);
                voidGain.connect(this._sfxBus);
                voidOsc.onended = () => safeDisconnectAll([voidOsc, voidGain]);
                voidOsc.start(t0);
                voidOsc.stop(t0 + 0.36);

                const pullSrc = ctx.createBufferSource();
                pullSrc.buffer = this._noiseBuffer;
                const pullFilter = ctx.createBiquadFilter();
                pullFilter.type = 'bandpass';
                pullFilter.frequency.setValueAtTime(680, t0);
                pullFilter.frequency.exponentialRampToValueAtTime(180, t0 + 0.42);
                pullFilter.Q.value = 1.6;
                const pullGain = ctx.createGain();
                pullGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
                pullGain.gain.linearRampToValueAtTime(0.22, t0 + 0.015);
                pullGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.42);
                pullSrc.connect(pullFilter);
                pullFilter.connect(pullGain);
                pullGain.connect(this._sfxBus);
                pullSrc.onended = () => safeDisconnectAll([pullSrc, pullFilter, pullGain]);
                pullSrc.start(t0);
                pullSrc.stop(t0 + 0.44);

                for (let i = 0; i < r.spiralStartHz.length; i++) {
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
                    osc.frequency.setValueAtTime(r.spiralStartHz[i], t0);
                    osc.frequency.exponentialRampToValueAtTime(r.spiralEndHz[i], t0 + r.dur * 0.94);

                    gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
                    gain.gain.linearRampToValueAtTime(r.spiralGain, t0 + 0.06);
                    gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur);

                    osc.connect(gain);
                    gain.connect(this._sfxBus);
                    osc.onended = () => safeDisconnectAll([osc, gain]);
                    osc.start(t0);
                    osc.stop(t0 + r.dur + 0.04);
                }
                return;
            }

            if (style === JUMPSCARE_STYLE.PALE_SMILE) {
                // 5. 静寂カット → 至近距離の低い「ポ…ポッ…ポ…」
                for (let i = 0; i < r.paleDelays.length; i++) {
                    const pt = t0 + r.paleDelays[i];
                    const osc = ctx.createOscillator();
                    const filter = ctx.createBiquadFilter();
                    const gain = ctx.createGain();

                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(r.paleFreqs[i], pt);
                    osc.frequency.exponentialRampToValueAtTime(r.paleFreqs[i] * 0.84, pt + 0.20);

                    filter.type = 'bandpass';
                    filter.frequency.setValueAtTime(360, pt);
                    filter.Q.value = 3.6;

                    gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, pt);
                    gain.gain.linearRampToValueAtTime(r.paleGain, pt + 0.025);
                    gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, pt + 0.22);

                    osc.connect(filter);
                    filter.connect(gain);
                    gain.connect(this._sfxBus);
                    osc.onended = () => safeDisconnectAll([osc, filter, gain]);
                    osc.start(pt);
                    osc.stop(pt + 0.24);
                }
                return;
            }

            if (style === JUMPSCARE_STYLE.SPLIT_STATIC) {
                // 6. 裂けるような帯域ノイズ＋急激な無音カット
                const nSrc = ctx.createBufferSource();
                nSrc.buffer = this._noiseBuffer;
                const nFilter = ctx.createBiquadFilter();
                nFilter.type = 'bandpass';
                nFilter.frequency.setValueAtTime(r.splitNoiseStartHz, t0);
                nFilter.frequency.exponentialRampToValueAtTime(r.splitNoiseEndHz, t0 + r.splitCutDur);
                nFilter.Q.value = 1.6;

                const nGain = ctx.createGain();
                nGain.gain.setValueAtTime(r.splitNoiseGain, t0);
                nGain.gain.setValueAtTime(r.splitNoiseGain * 0.85, t0 + r.splitCutDur - 0.03);
                nGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.splitCutDur);

                nSrc.connect(nFilter);
                nFilter.connect(nGain);
                nGain.connect(this._sfxBus);
                nSrc.onended = () => safeDisconnectAll([nSrc, nFilter, nGain]);
                nSrc.start(t0);
                nSrc.stop(t0 + r.splitCutDur + 0.02);

                // 低音スプリット衝撃
                const subOsc = ctx.createOscillator();
                const subGain = ctx.createGain();
                subOsc.type = 'sawtooth';
                subOsc.frequency.setValueAtTime(168, t0);
                subOsc.frequency.exponentialRampToValueAtTime(48, t0 + 0.28);
                subGain.gain.setValueAtTime(0.28, t0);
                subGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.30);
                subOsc.connect(subGain);
                subGain.connect(this._sfxBus);
                subOsc.onended = () => safeDisconnectAll([subOsc, subGain]);
                subOsc.start(t0);
                subOsc.stop(t0 + 0.32);
                return;
            }

            // 1. デフォルト（BITE：crawler / mimic）：初動重低音ボディ＋強烈な不協和音クラスター＋叫びノイズ
            const biteOsc = ctx.createOscillator();
            const biteGain = ctx.createGain();
            biteOsc.type = 'triangle';
            biteOsc.frequency.setValueAtTime(150, t0);
            biteOsc.frequency.exponentialRampToValueAtTime(42, t0 + 0.30);
            biteGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            biteGain.gain.linearRampToValueAtTime(0.40, t0 + 0.003);
            biteGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.30);
            biteOsc.connect(biteGain);
            biteGain.connect(this._sfxBus);
            biteOsc.onended = () => safeDisconnectAll([biteOsc, biteGain]);
            biteOsc.start(t0);
            biteOsc.stop(t0 + 0.32);

            for (let i = 0; i < r.clusterHz.length; i++) {
                const baseF = r.clusterHz[i];
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(baseF, t0);
                osc.frequency.linearRampToValueAtTime(baseF * (0.86 + Math.random() * 0.28), t0 + r.dur * 0.88);

                gain.gain.setValueAtTime(r.clusterGain, t0);
                gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur);

                osc.connect(gain);
                gain.connect(this._sfxBus);
                osc.onended = () => safeDisconnectAll([osc, gain]);
                osc.start(t0);
                osc.stop(t0 + r.dur + 0.04);
            }

            const nSrc = ctx.createBufferSource();
            nSrc.buffer = this._noiseBuffer;
            const nFilter = ctx.createBiquadFilter();
            nFilter.type = 'bandpass';
            nFilter.frequency.setValueAtTime(r.noiseStartHz, t0);
            nFilter.frequency.exponentialRampToValueAtTime(r.noiseEndHz, t0 + r.dur * 0.88);
            nFilter.Q.value = r.noiseQ;

            const nGain = ctx.createGain();
            nGain.gain.setValueAtTime(r.noiseGain, t0);
            nGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur * 0.96);

            nSrc.connect(nFilter);
            nFilter.connect(nGain);
            nGain.connect(this._sfxBus);
            nSrc.onended = () => safeDisconnectAll([nSrc, nFilter, nGain]);
            nSrc.start(t0);
            nSrc.stop(t0 + r.dur + 0.04);
        } catch (_) {}
    }

    /**
     * 内部用：停電パチッ音バースト（BLACKOUT_PEEK 襲撃演出から共用）
     * @param {AudioContext} ctx
     * @param {number} t0
     */
    _playBurnoutBurstInternal(ctx, t0) {
        const b = SOUND_RECIPES.lampBurnout;
        const nSrc = ctx.createBufferSource();
        nSrc.buffer = this._noiseBuffer;
        const nFilter = ctx.createBiquadFilter();
        nFilter.type = 'bandpass';
        nFilter.frequency.setValueAtTime(b.sparkStartHz, t0);
        nFilter.frequency.exponentialRampToValueAtTime(b.sparkEndHz, t0 + b.sparkDur);
        nFilter.Q.value = b.sparkQ;
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(b.sparkGain * 1.15, t0);
        nGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + b.sparkDur);
        nSrc.connect(nFilter);
        nFilter.connect(nGain);
        nGain.connect(this._sfxBus);
        nSrc.onended = () => safeDisconnectAll([nSrc, nFilter, nGain]);
        nSrc.start(t0);
        nSrc.stop(t0 + b.sparkDur + 0.02);
    }

    /**
     * 1階到達クリア時の安堵コード
     * @param {number} [delaySec=0]
     */
    playClearChord(delaySec = 0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus) return;
        const r = SOUND_RECIPES.clearChord;
        const t0 = ctx.currentTime + Math.max(0, delaySec);

        try {
            for (let i = 0; i < r.freqs.length; i++) {
                const nt = t0 + i * r.staggerSec;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(r.freqs[i], nt);

                gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, nt);
                gain.gain.linearRampToValueAtTime(r.gain, nt + 0.14);
                gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, nt + r.dur);

                osc.connect(gain);
                gain.connect(this._sfxBus);
                osc.onended = () => safeDisconnectAll([osc, gain]);
                osc.start(nt);
                osc.stop(nt + r.dur + 0.05);
            }
        } catch (_) {}
    }
}

/** シングルトン音響エンジンインスタンス */
export const audioEngine = new ElevatorAudioEngine();