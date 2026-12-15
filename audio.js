/**
 * audio.js
 * @version v1.0 (Initial Modular Architecture - Phase 3)
 * @changes
 *   - GRAVITYマスター設計書(v5.2.0)第6章準拠のWeb Audio API動的音響エンジンを新規作成
 *   - 音デフォルトOFF必須(AudioContext未生成起動)・停止中(suspended/interrupted)発音完全遮断を実装
 *   - 画面切替→復帰時の強制ハード初期化(2段キャプチャ)＆5経路自動復旧(300msグレース・ゾンビ監視)を実装
 *   - マスターLPF(2.75kHz)＆コンプレッサー・15msフェードミュート・クロック遅延分離・密度減衰＆ダッキングを実装
 *   - 音色調整・拡張しやすいSOUND_RECIPES集約テーブル＆重低音直接レイヤー合成を実装
 *
 * 責務：全効果音・環境ループ音のリアルタイム波形合成、iPhone WebView音声復旧制御、聴覚保護・音色レシピ管理
 */

import {
    AUDIO_CONFIG,
    ENTITY_KIND,
    clamp
} from './constants.js?v=1';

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

    /** 階到着時の「チン♪」（わずかに不穏な倍音デチューン） */
    ding: Object.freeze({
        partials: Object.freeze([
            Object.freeze({ hz: 1174.66, gain: 0.17, dur: 1.25 }),
            Object.freeze({ hz: 2352.0,  gain: 0.055, dur: 0.92 }),
            Object.freeze({ hz: 3496.0,  gain: 0.02, dur: 0.65 })
        ])
    }),

    /** 金属ドアのスライド開閉音＋閉鎖時ロック衝撃 */
    doorSlide: Object.freeze({
        openFreqStart: 270,
        openFreqEnd: 430,
        closeFreqStart: 390,
        closeFreqEnd: 185,
        noiseQ: 3.1,
        noiseGain: 0.15,
        dur: 0.46,
        lockDelay: 0.29,
        lockBodyStartHz: 132,
        lockBodyEndHz: 56,
        lockOverStartHz: 210,
        lockOverEndHz: 88,
        lockGain: 0.26,
        lockDur: 0.15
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

    /** 左右6枚の部屋ドアが開く軋み音 */
    sideDoorCreak: Object.freeze({
        startHz: 315,
        midHz: 475,
        endHz: 285,
        filterHz: 620,
        filterQ: 5.5,
        gain: 0.075,
        dur: 0.30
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

    /** 化け物侵入時のジャンプスケア不協和音＋叫びノイズ */
    jumpscare: Object.freeze({
        clusterHz: Object.freeze([185, 207, 311, 587, 622, 1244]),
        clusterGain: 0.10,
        noiseStartHz: 1420,
        noiseEndHz: 420,
        noiseQ: 1.25,
        noiseGain: 0.34,
        dur: 1.02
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

        /** 持続ループ音（エレベーター駆動音）のノード管理＆離脱前状態 */
        this._humNodes = null;
        this._humGain = null;
        this._humStopTimer = null;
        this._shouldResumeHum = false;

        /** 15msフェードミュート後のsuspendタイマー */
        this._muteSuspendTimer = null;

        /** スロットリング・連続密度指数減衰・主役ダッキング状態 */
        this._lastFootstepWallMs = 0;
        this._footstepDensity = 0;
        this._lastImpactWallMs = 0;
        this._duckingUntilAudioSec = 0;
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

            // 離脱前にエレベーター駆動音が鳴っていた場合は安全に再点火
            if (resumeHumAfter) {
                this._shouldResumeHum = false;
                this._startElevatorHumDirect();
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
     * 画面切替→復帰 5経路自動復旧インターフェース（設計書 第6章 6.2）
     * ========================================================================
     */

    /**
     * ステップ1：離脱検知（visibilitychange(hidden) / pagehide / blur）
     * - 持続ループ音を即停止・解放
     * - soundEnabled === true の場合のみ needsAudioRecovery = true を刻印
     */
    handleAppHidden() {
        if (this._humNodes !== null) {
            this._shouldResumeHum = true;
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
     * ========================================================================
     * 持続ループ音制御（セッション終了・離脱時は必ず stopAllLoops() で完全解放）
     * ========================================================================
     */

    /**
     * すべての持続ループ音を即時停止・ノード参照null解放する
     */
    stopAllLoops() {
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

        const r = SOUND_RECIPES.elevatorHum;
        try {
            const t0 = ctx.currentTime;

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
            this.stopAllLoops();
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
     * 階到着時の「チン♪」ベル音
     * @param {number} [delaySec=0]
     */
    playDing(delaySec = 0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus) return;
        const t0 = ctx.currentTime + Math.max(0, delaySec);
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
     * 金属ドアのスライド開閉音（閉鎖時は金属ロック衝撃音付き）
     * @param {boolean} isOpening
     * @param {number} [delaySec=0]
     */
    playDoorSlide(isOpening, delaySec = 0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus || !this._noiseBuffer) return;
        const r = SOUND_RECIPES.doorSlide;
        const t0 = ctx.currentTime + Math.max(0, delaySec);

        try {
            const src = ctx.createBufferSource();
            src.buffer = this._noiseBuffer;

            const filter = ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(isOpening ? r.openFreqStart : r.closeFreqStart, t0);
            filter.frequency.linearRampToValueAtTime(isOpening ? r.openFreqEnd : r.closeFreqEnd, t0 + r.dur * 0.9);
            filter.Q.value = r.noiseQ;

            const gain = ctx.createGain();
            gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            gain.gain.linearRampToValueAtTime(r.noiseGain, t0 + 0.07);
            gain.gain.linearRampToValueAtTime(r.noiseGain * 0.72, t0 + r.dur * 0.72);
            gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur);

            src.connect(filter);
            filter.connect(gain);
            gain.connect(this._sfxBus);
            src.onended = () => safeDisconnectAll([src, filter, gain]);
            src.start(t0);
            src.stop(t0 + r.dur + 0.03);

            // 閉鎖完了時の「ガチャン」という重低音＋倍音ロック衝撃
            if (!isOpening) {
                const lt = t0 + r.lockDelay;

                const bodyOsc = ctx.createOscillator();
                const bodyGain = ctx.createGain();
                bodyOsc.type = 'triangle';
                bodyOsc.frequency.setValueAtTime(r.lockBodyStartHz, lt);
                bodyOsc.frequency.exponentialRampToValueAtTime(r.lockBodyEndHz, lt + r.lockDur);
                bodyGain.gain.setValueAtTime(r.lockGain, lt);
                bodyGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, lt + r.lockDur);
                bodyOsc.connect(bodyGain);
                bodyGain.connect(this._sfxBus);
                bodyOsc.onended = () => safeDisconnectAll([bodyOsc, bodyGain]);
                bodyOsc.start(lt);
                bodyOsc.stop(lt + r.lockDur + 0.02);

                const overOsc = ctx.createOscillator();
                const overGain = ctx.createGain();
                overOsc.type = 'square';
                overOsc.frequency.setValueAtTime(r.lockOverStartHz, lt);
                overOsc.frequency.exponentialRampToValueAtTime(r.lockOverEndHz, lt + r.lockDur * 0.65);
                overGain.gain.setValueAtTime(r.lockGain * 0.28, lt);
                overGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, lt + r.lockDur * 0.7);
                overOsc.connect(overGain);
                overGain.connect(this._sfxBus);
                overOsc.onended = () => safeDisconnectAll([overOsc, overGain]);
                overOsc.start(lt);
                overOsc.stop(lt + r.lockDur + 0.01);
            }
        } catch (_) {}
    }

    /**
     * ガラス窓にぶつかる／叩きつける音
     * - isMonster=true：重低音ボディ＋倍音アタック＋強化ガラス軋みノイズ
     * - isMonster=false：締め出された人間の切ない2連ノック
     * @param {boolean} isMonster
     * @param {number} [delaySec=0]
     */
    playGlassImpact(isMonster, delaySec = 0) {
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

                // レイヤー1：実効低音ボディ（三角波 136Hz → 54Hz）
                const bodyOsc = ctx.createOscillator();
                const bodyGain = ctx.createGain();
                bodyOsc.type = 'triangle';
                bodyOsc.frequency.setValueAtTime(r.monsterBodyStartHz, t0);
                bodyOsc.frequency.exponentialRampToValueAtTime(r.monsterBodyEndHz, t0 + r.monsterDur);
                bodyGain.gain.setValueAtTime(r.monsterBodyGain, t0);
                bodyGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.monsterDur);
                bodyOsc.connect(bodyGain);
                bodyGain.connect(this._sfxBus);
                bodyOsc.onended = () => safeDisconnectAll([bodyOsc, bodyGain]);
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
                overGain.connect(this._sfxBus);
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
                nGain.connect(this._sfxBus);
                nSrc.onended = () => safeDisconnectAll([nSrc, nFilter, nGain]);
                nSrc.start(t0);
                nSrc.stop(t0 + r.monsterDur * 0.9);
            } else {
                const knocks = r.humanKnockDelays;
                for (let i = 0; i < knocks.length; i++) {
                    const kt = t0 + knocks[i];
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(r.humanStartHz, kt);
                    osc.frequency.exponentialRampToValueAtTime(r.humanEndHz, kt + r.humanDur * 0.85);
                    gain.gain.setValueAtTime(r.humanGain, kt);
                    gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, kt + r.humanDur);
                    osc.connect(gain);
                    gain.connect(this._sfxBus);
                    osc.onended = () => safeDisconnectAll([osc, gain]);
                    osc.start(kt);
                    osc.stop(kt + r.humanDur + 0.02);
                }
            }
        } catch (_) {}
    }

    /**
     * 左右6枚の部屋ドアが開くときの軋み音
     * @param {number} [delaySec=0]
     */
    playSideDoorCreak(delaySec = 0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus) return;
        const r = SOUND_RECIPES.sideDoorCreak;
        const t0 = ctx.currentTime + Math.max(0, delaySec);
        const sideFactor = this._getSideGainFactor(t0);

        try {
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
            gain.connect(this._sfxBus);
            osc.onended = () => safeDisconnectAll([osc, filter, gain]);
            osc.start(t0);
            osc.stop(t0 + r.dur + 0.025);
        } catch (_) {}
    }

    /**
     * 接近してくるエンティティの足音（種別・近接度・連続密度指数減衰・ダッキング対応）
     * @param {string} kind
     * @param {number} proximity 0.0(遠) 〜 1.0(近)
     * @param {number} [delaySec=0]
     */
    playFootstep(kind, proximity, delaySec = 0) {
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
        const r = SOUND_RECIPES.footstep;

        try {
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
                gain.connect(this._sfxBus);
                src.onended = () => safeDisconnectAll([src, filter, gain]);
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
                gain.connect(this._sfxBus);
                src.onended = () => safeDisconnectAll([src, filter, gain]);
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
                bodyGain.connect(this._sfxBus);
                bodyOsc.onended = () => safeDisconnectAll([bodyOsc, bodyGain]);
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
                overGain.connect(this._sfxBus);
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
     * 化け物侵入時のジャンプスケア音
     * @param {number} [delaySec=0]
     */
    playJumpscare(delaySec = 0) {
        const ctx = this._getPlayableAudio();
        if (!ctx || !this._sfxBus || !this._noiseBuffer) return;
        const r = SOUND_RECIPES.jumpscare;
        const t0 = ctx.currentTime + Math.max(0, delaySec);
        this._triggerDucking(t0, r.dur);

        try {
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