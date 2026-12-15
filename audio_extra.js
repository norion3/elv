/**
 * audio_extra.js
 * @version v4.0 (New Monsters: Drop Lurker & Sprinter - Phase 3)
 * @changes
 *   - [v4.0] 新化け物2種(dropLurker: 天井から落ちる化け物 / sprinter: 疾走する化け物)専用の拡張音響モジュールを新規作成
 *   - [v4.0] import.meta.url クエリ自動伝播(_Q + Promise.all)対応により、main.js の APP_VER からキャッシュ統一を自動継承
 *   - [v4.0] 天井軋み音(playCeilingCreak)・落下風切り＋床着地衝撃音(playDropThud)・高速連続ダッシュ足音(playSprintFootstep)を実装（ステレオ定位・聴覚保護・onended完全解放）
 *   - [v4.0] 新2系統ジャンプスケア音(JUMPSCARE_STYLE.CEILING_DROP / JUMPSCARE_STYLE.SPEED_BLUR)を audioEngine.registerExtraJumpscareHandler() へ自己登録
 *
 * 責務：新化け物2種固有の効果音および新2系統ジャンプスケア音のリアルタイム波形合成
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
    })
});

/** 疾走足音のクールダウン・連続密度指数減衰状態 */
let lastSprintStepWallMs = 0;
let sprintStepDensity = 0;

/** 落下衝撃音の重複発火ガード */
let lastDropThudWallMs = 0;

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
 * 3. 新2系統ジャンプスケア音（audioEngine へ自己登録）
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

// ロード完了時に audioEngine へ新2系統ジャンプスケア音を自己登録
audioEngine.registerExtraJumpscareHandler(JUMPSCARE_STYLE.CEILING_DROP, playJumpscareCeilingDrop);
audioEngine.registerExtraJumpscareHandler(JUMPSCARE_STYLE.SPEED_BLUR, playJumpscareSpeedBlur);

/** 拡張音響APIまとめオブジェクト（simulation.js からの参照用） */
export const audioExtra = Object.freeze({
    playCeilingCreak,
    playDropThud,
    playSprintFootstep
});