/**
 * audio_foley.js
 * @version v28.0 (Audio Impact Polish & Clear List Scroll Lock - Phase 3)
 * @changes
 *   - [v28.0] playFoleyTransformHorror() に 0.00s 低音ボディ1層（triangle 142→50Hz / gain 0.20 / 0.18s・プチッ音防止3ms立上がり）を追加し、2D擬態変貌時の手前豹変の衝撃を補強（リアル擬態 0.28 との格差維持・FOLEY_SOUND_RECIPES および他5音種は完全無変更）
 *   - [v18.0] (Horror Pacing, Foley Audio & Left-Behind Ambush - Phase 2)
 *            - 既存 audio.js を肥大化させずに日常物理音・環境音・2D擬態変貌音をリアルホラー質感へ全面刷新する独立フォーリーモジュールを新規作成
 *            - import.meta.url クエリ自動伝播(_Q + Promise.all)対応により、main.js の APP_VER からキャッシュ統一を自動継承
 *            - 6種のリアルフォーリー音を実装し audioEngine.registerFoleyProvider() へ自己登録：
 *              ① playFootstep：木魚クリック感(高Q単一フィルタ)を完全撤廃し、ヒール着地ボディ＋硬質床響き＋中近距離擦れ＋左右足(L/R)交互ピッチ差＆距離こもりフィルタのリアル靴音へ刷新
 *              ② playDoorSlide：audio.js 管理の doorBus / session / finalizeSession 契約を完全継承し、のこぎり波＆高音三角波を撤廃した重い滑車転がり・鈍い鉄扉衝突「ドッ…」・+56ms 後の乾いた金属噛み合いノイズのみ＋控えめ開放音へ刷新
 *              ③ buildElevatorHum：{ nodes, mainGain } 返却契約により audio.js の離脱・復帰・停止管理を100%継承しつつ、のこぎり波ブザー感を撤廃した暗シャフト風圧ノイズ主役＋低正弦波うなりへ刷新
 *              ④ playDing：明るく軽い D6 を古びた深夜ビルの低め金属チャイム A5(880Hz + 881.8Hz 金属うなり)へ刷新
 *              ⑤ playTransformHorror：SFレーザー風上昇スイープを完全撤廃し、鋭い2連骨軋みクラック＋沈み込む不協和うなり＋湿った擦過ノイズへ刷新
 *              ⑥ playHumanGlassKnock：電子ポコン音を撤廃し、厚い強化ガラスを手のひらで叩く乾いた2連ノック＆低いガラス面共鳴へ刷新
 *
 * 責務：リアルな深夜ビルホラーの日常物理音・環境音・変貌音の波形合成と audioEngine への自己登録
 *       ※Tier 1拡張モジュールとして constants.js / audio.js のみ参照し、マスターLPF(2750Hz)・コンプレッサー(-14dB)・音デフォルトOFF・iPhoneスピーカー帯域最適化・5経路自動復旧を100%継承
 */

const _Q = new URL(import.meta.url).search;
const [
    {
        AUDIO_CONFIG,
        ENTITY_KIND,
        clamp
    },
    { audioEngine }
] = await Promise.all([
    import(`./constants.js${_Q}`),
    import(`./audio.js${_Q}`)
]);

/**
 * ============================================================================
 * リアルホラー・フォーリー音色レシピ集約テーブル（iPhone内蔵スピーカー帯域最適化）
 * ============================================================================
 */
export const FOLEY_SOUND_RECIPES = Object.freeze({
    /** 1. 種別ごとのリアル足音（木魚感ゼロ・L/R交互音色差・距離こもり） */
    footstep: Object.freeze({
        humanHeelStartHz: 195,
        humanHeelEndHz: 88,
        humanHeelDur: 0.028,
        humanFloorMinHz: 420,
        humanFloorSpanHz: 100,
        humanFloorQ: 1.1,
        humanFloorDur: 0.058,
        humanScuffHz: 1350,
        humanScuffQ: 0.9,
        humanScuffDur: 0.044,
        humanDistLpBaseHz: 750,
        humanDistLpSpanHz: 1250,

        crawlerScratchHz: 1280,
        crawlerScratchRandHz: 240,
        crawlerScratchQ: 1.25,
        crawlerScratchDur: 0.046,
        crawlerTapStartHz: 260,
        crawlerTapEndHz: 110,
        crawlerTapDur: 0.036,

        heavyBodyStartHz: 126,
        heavyBodyEndHz: 48,
        heavyOverStartHz: 188,
        heavyOverEndHz: 76,
        heavyOverLpHz: 340,
        heavyFloorHz: 280,
        heavyFloorQ: 1.1,
        heavyDur: 0.145
    }),

    /** 2. 重厚な古びた鉄扉開閉音（のこぎり波＆高音三角波完全撤廃・物理閉鎖同期） */
    doorSlide: Object.freeze({
        closeBaseImpactSec: 0.315,
        closeSlideStopLeadSec: 0.005,
        closeSlideCutFadeSec: 0.022,
        openBaseStopSec: 0.385,
        openSlowExtraRate: 0.492,

        /** Layer 1：重い滑車・ローラー転がり＆乾いたレール擦れ */
        rollerCloseStartHz: 125,
        rollerCloseEndHz: 88,
        rollerCloseGain: 0.16,
        rollerOpenStartHz: 92,
        rollerOpenEndHz: 130,
        rollerOpenGain: 0.088,
        rollerQ: 1.3,

        railCloseStartHz: 460,
        railCloseEndHz: 240,
        railCloseGain: 0.062,
        railOpenStartHz: 250,
        railOpenEndHz: 440,
        railOpenGain: 0.036,
        railQ: 1.4,

        /** Layer 2：古い巻上・駆動の柔らかな低うなり（のこぎり波ゼロ） */
        driveCloseStartHz: 76,
        driveCloseEndHz: 60,
        driveCloseGain: 0.036,
        driveOpenStartHz: 64,
        driveOpenEndHz: 78,
        driveOpenGain: 0.022,
        driveLowpassHz: 170,

        /** Layer 3：空気圧縮の鈍い鉄扉衝突「ドッ…」（glassImpact の約 55〜60% 音圧） */
        impactBodyStartHz: 116,
        impactBodyEndHz: 42,
        impactBodyGain: 0.27,
        impactBodyDur: 0.20,
        impactOverStartHz: 172,
        impactOverEndHz: 66,
        impactOverLpHz: 320,
        impactOverGain: 0.10,
        impactOverDur: 0.13,
        thudStartHz: 210,
        thudEndHz: 100,
        thudQ: 1.1,
        thudGain: 0.21,
        thudDur: 0.135,
        boxResHz: 420,
        boxResQ: 3.2,
        boxResGain: 0.065,
        boxResDur: 0.14,

        /** Layer 4：+56ms 後の渋く乾いた金属噛み合いノイズのみ（電子三角波ゼロ） */
        latchOffsetSec: 0.056,
        latchHighStartHz: 1080,
        latchHighEndHz: 580,
        latchHighQ: 2.1,
        latchHighGain: 0.115,
        latchHighDur: 0.064,
        latchLowHz: 320,
        latchLowQ: 1.8,
        latchLowGain: 0.085,
        latchLowDur: 0.052,

        /** 開放時の控えめなロック解除 ＆ 戸袋ストッパー（到着直後の静寂を保護） */
        openUnlockHz: 1240,
        openUnlockQ: 2.2,
        openUnlockGain: 0.068,
        openUnlockDur: 0.042,
        openStopStartHz: 118,
        openStopEndHz: 56,
        openStopGain: 0.075,
        openStopDur: 0.085,
        openStopNoiseHz: 230,
        openStopNoiseGain: 0.065,
        openStopNoiseDur: 0.060
    }),

    /** 3. 暗シャフト降下移動音（のこぎり波ブザー撤廃・風圧ノイズ主役＋柔らかな低うなり） */
    elevatorHum: Object.freeze({
        windLpHz: 185,
        windLpGain: 0.11,
        shaftBandHz: 130,
        shaftBandQ: 1.2,
        shaftBandGain: 0.075,
        motorSineHz: 68,
        motorTriHz: 102,
        motorLpHz: 165,
        motorGain: 0.052,
        fadeInSec: 0.24
    }),

    /** 4. 古びた深夜ビルの低め到着ベル（A5: 880Hz ＋ 1.8Hz 金属うなり） */
    ding: Object.freeze({
        attackSec: 0.012,
        partials: Object.freeze([
            Object.freeze({ hz: 880.0,  gain: 0.135, dur: 1.38 }),
            Object.freeze({ hz: 881.8,  gain: 0.062, dur: 1.32 }),
            Object.freeze({ hz: 1763.0, gain: 0.036, dur: 0.88 }),
            Object.freeze({ hz: 2638.0, gain: 0.014, dur: 0.52 })
        ])
    }),

    /** 5. 2D擬態変貌音（SF上昇スイープ撤廃・鋭い2連骨軋み＋低不協和うなり＋湿った擦過） */
    transformHorror: Object.freeze({
        crack1Hz: 1080,
        crack1Q: 2.0,
        crack1Gain: 0.28,
        crack1Dur: 0.065,
        crack2DelaySec: 0.078,
        crack2Hz: 780,
        crack2Q: 1.8,
        crack2Gain: 0.25,
        crack2Dur: 0.085,
        drone1StartHz: 235,
        drone1EndHz: 105,
        drone2StartHz: 249,
        drone2EndHz: 111,
        droneLpStartHz: 760,
        droneLpEndHz: 260,
        droneGain: 0.18,
        droneDur: 0.48,
        fleshStartHz: 1420,
        fleshEndHz: 520,
        fleshQ: 1.9,
        fleshGain: 0.16,
        fleshDur: 0.26
    }),

    /** 6. 強化ガラス手のひら人間ノック音（電子ポコン撤廃・乾いた2連打＋低いガラス共鳴） */
    humanGlassKnock: Object.freeze({
        delays: Object.freeze([0, 0.17]),
        bodyStartHz: 172,
        bodyEndHz: 78,
        bodyLpHz: 320,
        bodyGain: 0.21,
        bodyDur: 0.095,
        palmHz: 520,
        palmQ: 1.6,
        palmGain: 0.18,
        palmDur: 0.055,
        skinAttackHz: 1480,
        skinAttackQ: 1.8,
        skinAttackGain: 0.085,
        skinAttackDur: 0.028
    })
});

/** 人間靴音の左右足（L/R）交互差パリティ */
let humanStepParity = 0;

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
            } catch (_) {}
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
 * ============================================================================
 * 1. リアル靴音 ＆ 化け物足音（木魚感撤廃・L/R交互差・距離こもり対応）
 * ============================================================================
 */

/**
 * audio.js のスロットリング・密度減衰・ステレオパンを継承して足音を合成する
 * @param {AudioContext} ctx
 * @param {AudioNode} dest
 * @param {StereoPannerNode|null} panner
 * @param {AudioBuffer} noiseBuffer
 * @param {string} kind
 * @param {number} proximity 0..1
 * @param {number} baseVol 計算済み実効ベース音量
 * @param {number} t0 AudioContext再生開始時刻
 * @returns {boolean}
 */
function playFoleyFootstep(ctx, dest, panner, noiseBuffer, kind, proximity, baseVol, t0) {
    if (!ctx || !dest || !noiseBuffer) {
        safeDisconnectAll([panner]);
        return false;
    }

    const r = FOLEY_SOUND_RECIPES.footstep;
    const prox = clamp(proximity, 0, 1);

    try {
        if (kind === ENTITY_KIND.HUMAN) {
            // 左右足（L/R）の微妙な音色・ピッチ交互差（機械的な連打感を排除）
            humanStepParity ^= 1;
            const lrPitch = humanStepParity === 0 ? 1.06 : 0.94;
            const lrAccent = humanStepParity === 0 ? 1.0 : 0.88;
            const vol = baseVol * lrAccent;

            // 距離に応じた廊下こもりローパス（遠いほどこもり、近づくほど輪郭が明瞭に）
            const distLp = ctx.createBiquadFilter();
            distLp.type = 'lowpass';
            distLp.frequency.setValueAtTime(r.humanDistLpBaseHz + prox * r.humanDistLpSpanHz, t0);
            distLp.connect(dest);

            // レイヤー1：硬質床の低い踏み込み響き（最長終了ノードで distLp ＆ panner を確実に解放）
            const floorSrc = ctx.createBufferSource();
            floorSrc.buffer = noiseBuffer;
            const floorFilter = ctx.createBiquadFilter();
            floorFilter.type = 'bandpass';
            floorFilter.frequency.setValueAtTime(
                (r.humanFloorMinHz + Math.random() * r.humanFloorSpanHz) * lrPitch,
                t0
            );
            floorFilter.Q.value = r.humanFloorQ;

            const floorGain = ctx.createGain();
            floorGain.gain.setValueAtTime(safeExpVal(vol * 0.92), t0);
            floorGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.humanFloorDur);

            floorSrc.connect(floorFilter);
            floorFilter.connect(floorGain);
            floorGain.connect(distLp);
            floorSrc.onended = () => safeDisconnectAll([floorSrc, floorFilter, floorGain, distLp, panner]);
            floorSrc.start(t0);
            floorSrc.stop(t0 + r.humanFloorDur + 0.015);

            // レイヤー2：靴のヒール着地ボディ（短い低音パンチ 195→88Hz）
            const heelOsc = ctx.createOscillator();
            const heelGain = ctx.createGain();
            heelOsc.type = 'triangle';
            heelOsc.frequency.setValueAtTime(r.humanHeelStartHz * lrPitch, t0);
            heelOsc.frequency.exponentialRampToValueAtTime(r.humanHeelEndHz * lrPitch, t0 + r.humanHeelDur);

            heelGain.gain.setValueAtTime(safeExpVal(vol * 0.62), t0);
            heelGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.humanHeelDur);

            heelOsc.connect(heelGain);
            heelGain.connect(distLp);
            heelOsc.onended = () => safeDisconnectAll([heelOsc, heelGain]);
            heelOsc.start(t0);
            heelOsc.stop(t0 + r.humanHeelDur + 0.012);

            // レイヤー3：中近距離（prox > 0.25）の乾いた靴底擦れ
            if (prox > 0.25) {
                const scuffSrc = ctx.createBufferSource();
                scuffSrc.buffer = noiseBuffer;
                const scuffFilter = ctx.createBiquadFilter();
                scuffFilter.type = 'bandpass';
                scuffFilter.frequency.setValueAtTime(r.humanScuffHz * lrPitch, t0);
                scuffFilter.Q.value = r.humanScuffQ;

                const scuffGain = ctx.createGain();
                const scuffVol = vol * 0.42 * clamp((prox - 0.25) / 0.75, 0.15, 1.0);
                scuffGain.gain.setValueAtTime(safeExpVal(scuffVol), t0);
                scuffGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.humanScuffDur);

                scuffSrc.connect(scuffFilter);
                scuffFilter.connect(scuffGain);
                scuffGain.connect(distLp);
                scuffSrc.onended = () => safeDisconnectAll([scuffSrc, scuffFilter, scuffGain]);
                scuffSrc.start(t0);
                scuffSrc.stop(t0 + r.humanScuffDur + 0.012);
            }
            return true;
        }

        if (kind === ENTITY_KIND.CRAWLER || kind === ENTITY_KIND.CEILING) {
            // 四つん這い・天井這いの素早い爪擦過＋乾いた打点
            const sSrc = ctx.createBufferSource();
            sSrc.buffer = noiseBuffer;
            const sFilter = ctx.createBiquadFilter();
            sFilter.type = 'bandpass';
            sFilter.frequency.setValueAtTime(r.crawlerScratchHz + Math.random() * r.crawlerScratchRandHz, t0);
            sFilter.Q.value = r.crawlerScratchQ;

            const sGain = ctx.createGain();
            sGain.gain.setValueAtTime(safeExpVal(baseVol * 0.72), t0);
            sGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.crawlerScratchDur);

            sSrc.connect(sFilter);
            sFilter.connect(sGain);
            sGain.connect(dest);
            sSrc.onended = () => safeDisconnectAll([sSrc, sFilter, sGain, panner]);
            sSrc.start(t0);
            sSrc.stop(t0 + r.crawlerScratchDur + 0.015);

            const tapOsc = ctx.createOscillator();
            const tapGain = ctx.createGain();
            tapOsc.type = 'triangle';
            tapOsc.frequency.setValueAtTime(r.crawlerTapStartHz * (0.92 + Math.random() * 0.16), t0);
            tapOsc.frequency.exponentialRampToValueAtTime(r.crawlerTapEndHz, t0 + r.crawlerTapDur);
            tapGain.gain.setValueAtTime(safeExpVal(baseVol * 0.34), t0);
            tapGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.crawlerTapDur);

            tapOsc.connect(tapGain);
            tapGain.connect(dest);
            tapOsc.onended = () => safeDisconnectAll([tapOsc, tapGain]);
            tapOsc.start(t0);
            tapOsc.stop(t0 + r.crawlerTapDur + 0.012);
            return true;
        }

        // 重い歩み（背の高い化け物・変貌後擬態）：実効低音＋倍音補強＋床擦れノイズ
        const bodyOsc = ctx.createOscillator();
        const bodyGain = ctx.createGain();
        bodyOsc.type = 'triangle';
        bodyOsc.frequency.setValueAtTime(r.heavyBodyStartHz * (0.95 + Math.random() * 0.10), t0);
        bodyOsc.frequency.exponentialRampToValueAtTime(r.heavyBodyEndHz, t0 + r.heavyDur);
        bodyGain.gain.setValueAtTime(safeExpVal(baseVol * 1.05), t0);
        bodyGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.heavyDur);
        bodyOsc.connect(bodyGain);
        bodyGain.connect(dest);
        bodyOsc.onended = () => safeDisconnectAll([bodyOsc, bodyGain, panner]);
        bodyOsc.start(t0);
        bodyOsc.stop(t0 + r.heavyDur + 0.02);

        const overOsc = ctx.createOscillator();
        const overLp = ctx.createBiquadFilter();
        const overGain = ctx.createGain();
        overOsc.type = 'triangle';
        overOsc.frequency.setValueAtTime(r.heavyOverStartHz, t0);
        overOsc.frequency.exponentialRampToValueAtTime(r.heavyOverEndHz, t0 + r.heavyDur * 0.68);
        overLp.type = 'lowpass';
        overLp.frequency.setValueAtTime(r.heavyOverLpHz, t0);
        overGain.gain.setValueAtTime(safeExpVal(baseVol * 0.38), t0);
        overGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.heavyDur * 0.72);
        overOsc.connect(overLp);
        overLp.connect(overGain);
        overGain.connect(dest);
        overOsc.onended = () => safeDisconnectAll([overOsc, overLp, overGain]);
        overOsc.start(t0);
        overOsc.stop(t0 + r.heavyDur * 0.78);

        const nSrc = ctx.createBufferSource();
        nSrc.buffer = noiseBuffer;
        const nFilter = ctx.createBiquadFilter();
        nFilter.type = 'bandpass';
        nFilter.frequency.setValueAtTime(r.heavyFloorHz, t0);
        nFilter.Q.value = r.heavyFloorQ;
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(safeExpVal(baseVol * 0.52), t0);
        nGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.085);
        nSrc.connect(nFilter);
        nFilter.connect(nGain);
        nGain.connect(dest);
        nSrc.onended = () => safeDisconnectAll([nSrc, nFilter, nGain]);
        nSrc.start(t0);
        nSrc.stop(t0 + 0.10);
        return true;
    } catch (_) {
        safeDisconnectAll([panner]);
        return false;
    }
}

/**
 * ============================================================================
 * 2. 重厚な古びた鉄扉開閉音（doorBus / session ライフサイクル完全共有）
 * ============================================================================
 */

/**
 * audio.js が生成した doorBus / nodes / finalizeSession を使って扉開閉音を合成する
 * - 途中キャンセル(15ms上書き停止)・ジャンプスケア即時遮断・自然終了解放を audio.js と完全共有
 * @param {AudioContext} ctx
 * @param {GainNode} doorBus
 * @param {AudioBuffer} noiseBuffer
 * @param {boolean} isOpening
 * @param {number} t0
 * @param {number} scale 0.18..2.0
 * @param {Array<AudioNode>} nodes audio.js の session.nodes 配列（生成ノードをすべて登録）
 * @param {() => void} finalizeSession 最長終了ノードの onended へ接続する完了コールバック
 * @returns {boolean}
 */
function playFoleyDoorSlide(ctx, doorBus, noiseBuffer, isOpening, t0, scale, nodes, finalizeSession) {
    if (!ctx || !doorBus || !noiseBuffer || !Array.isArray(nodes) || typeof finalizeSession !== 'function') {
        return false;
    }

    const r = FOLEY_SOUND_RECIPES.doorSlide;
    const travelDur = isOpening
        ? (scale > 1.0
            ? (r.openBaseStopSec + (scale - 1.0) * r.openSlowExtraRate)
            : (r.openBaseStopSec * scale))
        : (r.closeBaseImpactSec * scale);

    const slideEnd = isOpening
        ? (t0 + travelDur + 0.005)
        : (t0 + travelDur + r.closeSlideStopLeadSec);
    const attackSec = Math.min(0.042, travelDur * 0.28);
    const cutStart = Math.max(t0 + attackSec + 0.002, slideEnd - r.closeSlideCutFadeSec);

    try {
        // --- Layer 1A：重い滑車・ローラーの低い転がりノイズ ---
        const rollerSrc = ctx.createBufferSource();
        rollerSrc.buffer = noiseBuffer;
        const rollerFilter = ctx.createBiquadFilter();
        rollerFilter.type = 'bandpass';
        rollerFilter.frequency.setValueAtTime(isOpening ? r.rollerOpenStartHz : r.rollerCloseStartHz, t0);
        rollerFilter.frequency.linearRampToValueAtTime(isOpening ? r.rollerOpenEndHz : r.rollerCloseEndHz, slideEnd);
        rollerFilter.Q.value = r.rollerQ;

        const rollerPeak = isOpening ? r.rollerOpenGain : r.rollerCloseGain;
        const rollerGain = ctx.createGain();
        rollerGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        rollerGain.gain.linearRampToValueAtTime(rollerPeak, t0 + attackSec);
        rollerGain.gain.linearRampToValueAtTime(rollerPeak * 0.80, cutStart);
        rollerGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, slideEnd);

        rollerSrc.connect(rollerFilter);
        rollerFilter.connect(rollerGain);
        rollerGain.connect(doorBus);
        rollerSrc.onended = () => safeDisconnectAll([rollerSrc, rollerFilter, rollerGain]);
        rollerSrc.start(t0);
        rollerSrc.stop(slideEnd + 0.015);
        nodes.push(rollerSrc, rollerFilter, rollerGain);

        // --- Layer 1B：乾いた金属レールの擦過ノイズ ---
        const railSrc = ctx.createBufferSource();
        railSrc.buffer = noiseBuffer;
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

        // --- Layer 2：古い駆動装置の柔らかな低うなり（のこぎり波ゼロ：sine + triangle + LPF） ---
        const driveOsc1 = ctx.createOscillator();
        const driveOsc2 = ctx.createOscillator();
        const driveLp = ctx.createBiquadFilter();
        const driveGain = ctx.createGain();

        const dStart = isOpening ? r.driveOpenStartHz : r.driveCloseStartHz;
        const dEnd = isOpening ? r.driveOpenEndHz : r.driveCloseEndHz;
        driveOsc1.type = 'sine';
        driveOsc1.frequency.setValueAtTime(dStart, t0);
        driveOsc1.frequency.linearRampToValueAtTime(dEnd, slideEnd);

        driveOsc2.type = 'triangle';
        driveOsc2.frequency.setValueAtTime(dStart * 1.5, t0);
        driveOsc2.frequency.linearRampToValueAtTime(dEnd * 1.5, slideEnd);

        driveLp.type = 'lowpass';
        driveLp.frequency.setValueAtTime(r.driveLowpassHz, t0);

        const drivePeak = isOpening ? r.driveOpenGain : r.driveCloseGain;
        driveGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        driveGain.gain.linearRampToValueAtTime(drivePeak, t0 + attackSec);
        driveGain.gain.linearRampToValueAtTime(drivePeak * 0.72, cutStart);
        driveGain.gain.linearRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, slideEnd);

        driveOsc1.connect(driveLp);
        driveOsc2.connect(driveLp);
        driveLp.connect(driveGain);
        driveGain.connect(doorBus);
        driveOsc1.onended = () => safeDisconnectAll([driveOsc1, driveOsc2, driveLp, driveGain]);
        driveOsc1.start(t0);
        driveOsc2.start(t0);
        driveOsc1.stop(slideEnd + 0.015);
        driveOsc2.stop(slideEnd + 0.015);
        nodes.push(driveOsc1, driveOsc2, driveLp, driveGain);

        if (isOpening) {
            // 開放初動：控えめで乾いた金属ロック解除ノイズ
            const unlockSrc = ctx.createBufferSource();
            unlockSrc.buffer = noiseBuffer;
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

            // 全開ストッパー：控えめな戸袋収束音（最長終了ノードでセッション完全解放）
            const st = t0 + travelDur;
            const stopNoiseSrc = ctx.createBufferSource();
            stopNoiseSrc.buffer = noiseBuffer;
            const stopNoiseFilter = ctx.createBiquadFilter();
            stopNoiseFilter.type = 'bandpass';
            stopNoiseFilter.frequency.setValueAtTime(r.openStopNoiseHz, st);
            stopNoiseFilter.Q.value = 1.2;
            const stopNoiseGain = ctx.createGain();
            stopNoiseGain.gain.setValueAtTime(safeExpVal(r.openStopNoiseGain), st);
            stopNoiseGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + r.openStopNoiseDur);
            stopNoiseSrc.connect(stopNoiseFilter);
            stopNoiseFilter.connect(stopNoiseGain);
            stopNoiseGain.connect(doorBus);
            stopNoiseSrc.onended = () => safeDisconnectAll([stopNoiseSrc, stopNoiseFilter, stopNoiseGain]);
            stopNoiseSrc.start(st);
            stopNoiseSrc.stop(st + r.openStopNoiseDur + 0.015);
            nodes.push(stopNoiseSrc, stopNoiseFilter, stopNoiseGain);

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
            return true;
        }

        // --- Layer 3：閉鎖完了瞬間の鈍い鉄扉衝突「ドッ…」（物理閉鎖と完全同期） ---
        const it = t0 + travelDur;

        // 実効低音ボディ（最長終了ノード：it + 0.225s → ここでセッション完全解放）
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

        // iPhone スピーカー向け低域倍音補強
        const overOsc = ctx.createOscillator();
        const overLp = ctx.createBiquadFilter();
        const overGain = ctx.createGain();
        overOsc.type = 'triangle';
        overOsc.frequency.setValueAtTime(r.impactOverStartHz, it);
        overOsc.frequency.exponentialRampToValueAtTime(r.impactOverEndHz, it + r.impactOverDur);
        overLp.type = 'lowpass';
        overLp.frequency.setValueAtTime(r.impactOverLpHz, it);
        overGain.gain.setValueAtTime(safeExpVal(r.impactOverGain), it);
        overGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, it + r.impactOverDur);
        overOsc.connect(overLp);
        overLp.connect(overGain);
        overGain.connect(doorBus);
        overOsc.onended = () => safeDisconnectAll([overOsc, overLp, overGain]);
        overOsc.start(it);
        overOsc.stop(it + r.impactOverDur + 0.02);
        nodes.push(overOsc, overLp, overGain);

        // ゴムパッキン圧着の重い打撃ノイズ
        const thudSrc = ctx.createBufferSource();
        thudSrc.buffer = noiseBuffer;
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

        // 密閉鉄箱の短い胴鳴り共鳴
        const boxSrc = ctx.createBufferSource();
        boxSrc.buffer = noiseBuffer;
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

        // --- Layer 4：+56ms 後の渋く乾いた金属噛み合いノイズのみ（電子三角波ゼロ） ---
        const lt = it + r.latchOffsetSec;

        const latchHighSrc = ctx.createBufferSource();
        latchHighSrc.buffer = noiseBuffer;
        const latchHighFilter = ctx.createBiquadFilter();
        latchHighFilter.type = 'bandpass';
        latchHighFilter.frequency.setValueAtTime(r.latchHighStartHz, lt);
        latchHighFilter.frequency.exponentialRampToValueAtTime(r.latchHighEndHz, lt + r.latchHighDur);
        latchHighFilter.Q.value = r.latchHighQ;
        const latchHighGain = ctx.createGain();
        latchHighGain.gain.setValueAtTime(safeExpVal(r.latchHighGain), lt);
        latchHighGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, lt + r.latchHighDur);
        latchHighSrc.connect(latchHighFilter);
        latchHighFilter.connect(latchHighGain);
        latchHighGain.connect(doorBus);
        latchHighSrc.onended = () => safeDisconnectAll([latchHighSrc, latchHighFilter, latchHighGain]);
        latchHighSrc.start(lt);
        latchHighSrc.stop(lt + r.latchHighDur + 0.015);
        nodes.push(latchHighSrc, latchHighFilter, latchHighGain);

        const latchLowSrc = ctx.createBufferSource();
        latchLowSrc.buffer = noiseBuffer;
        const latchLowFilter = ctx.createBiquadFilter();
        latchLowFilter.type = 'bandpass';
        latchLowFilter.frequency.setValueAtTime(r.latchLowHz, lt);
        latchLowFilter.Q.value = r.latchLowQ;
        const latchLowGain = ctx.createGain();
        latchLowGain.gain.setValueAtTime(safeExpVal(r.latchLowGain), lt);
        latchLowGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, lt + r.latchLowDur);
        latchLowSrc.connect(latchLowFilter);
        latchLowFilter.connect(latchLowGain);
        latchLowGain.connect(doorBus);
        latchLowSrc.onended = () => safeDisconnectAll([latchLowSrc, latchLowFilter, latchLowGain]);
        latchLowSrc.start(lt);
        latchLowSrc.stop(lt + r.latchLowDur + 0.015);
        nodes.push(latchLowSrc, latchLowFilter, latchLowGain);

        return true;
    } catch (_) {
        return false;
    }
}

/**
 * ============================================================================
 * 3. 暗シャフト降下移動音（ブザー感撤廃・{ nodes, mainGain } 返却契約）
 * ============================================================================
 */

/**
 * のこぎり波を使わず、暗いシャフトを降りる低い風圧ノイズ主役＋遠くの巻上機の柔らかなうなりを構築する
 * ※返却された { nodes, mainGain } は audio.js が 100% ライフサイクル管理（停止・離脱・復帰）する
 * @param {AudioContext} ctx
 * @param {GainNode} loopBus
 * @param {AudioBuffer|null} noiseBuffer
 * @param {number} t0
 * @returns {{ nodes: Array<AudioNode>, mainGain: GainNode }|null}
 */
function buildFoleyElevatorHum(ctx, loopBus, noiseBuffer, t0) {
    if (!ctx || !loopBus) return null;
    const r = FOLEY_SOUND_RECIPES.elevatorHum;
    const activeNodes = [];

    try {
        // 補助レイヤー：遠くの巻上機の柔らかな低うなり（sine 68Hz + triangle 102Hz → 165Hz LPF）
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const motorLp = ctx.createBiquadFilter();
        const motorGain = ctx.createGain();

        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(r.motorSineHz, t0);
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(r.motorTriHz, t0);

        motorLp.type = 'lowpass';
        motorLp.frequency.setValueAtTime(r.motorLpHz, t0);
        motorLp.Q.value = 0.8;

        motorGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        motorGain.gain.linearRampToValueAtTime(r.motorGain, t0 + r.fadeInSec);

        osc1.connect(motorLp);
        osc2.connect(motorLp);
        motorLp.connect(motorGain);
        motorGain.connect(loopBus);

        osc1.start(t0);
        osc2.start(t0);
        activeNodes.push(osc1, osc2, motorLp, motorGain);

        let mainGain = motorGain;

        // 主役レイヤー：暗いシャフト内を降りる重厚な風圧＆ガイドレール共鳴（iPhoneスピーカー帯域対応）
        if (noiseBuffer) {
            const windSrc = ctx.createBufferSource();
            windSrc.buffer = noiseBuffer;
            windSrc.loop = true;

            const windLp = ctx.createBiquadFilter();
            windLp.type = 'lowpass';
            windLp.frequency.setValueAtTime(r.windLpHz, t0);
            windLp.Q.value = 0.9;

            const windGain = ctx.createGain();
            windGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            windGain.gain.linearRampToValueAtTime(r.windLpGain, t0 + r.fadeInSec);

            const shaftBp = ctx.createBiquadFilter();
            shaftBp.type = 'bandpass';
            shaftBp.frequency.setValueAtTime(r.shaftBandHz, t0);
            shaftBp.Q.value = r.shaftBandQ;

            const shaftGain = ctx.createGain();
            shaftGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            shaftGain.gain.linearRampToValueAtTime(r.shaftBandGain, t0 + r.fadeInSec);

            windSrc.connect(windLp);
            windSrc.connect(shaftBp);
            windLp.connect(windGain);
            shaftBp.connect(shaftGain);
            windGain.connect(loopBus);
            shaftGain.connect(loopBus);
            windSrc.start(t0);

            activeNodes.push(windSrc, windLp, windGain, shaftBp, shaftGain);
            mainGain = windGain;
        }

        return { nodes: activeNodes, mainGain };
    } catch (_) {
        for (let i = 0; i < activeNodes.length; i++) {
            const n = activeNodes[i];
            if (n && typeof n.stop === 'function') {
                try { n.stop(); } catch (__) {}
            }
        }
        safeDisconnectAll(activeNodes);
        return null;
    }
}

/**
 * ============================================================================
 * 4. 古びた深夜ビルの低め到着ベル（A5: 880Hz + 881.8Hz 微細うなり）
 * ============================================================================
 */

/**
 * 寂れた古びた高層ビルの到着ベル音を合成する
 * @param {AudioContext} ctx
 * @param {GainNode} sfxBus
 * @param {number} t0
 * @returns {boolean}
 */
function playFoleyDing(ctx, sfxBus, t0) {
    if (!ctx || !sfxBus) return false;
    const r = FOLEY_SOUND_RECIPES.ding;
    const partials = r.partials;

    try {
        for (let i = 0; i < partials.length; i++) {
            const p = partials[i];
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(p.hz, t0);

            gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            gain.gain.linearRampToValueAtTime(p.gain, t0 + r.attackSec);
            gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + p.dur);

            osc.connect(gain);
            gain.connect(sfxBus);
            osc.onended = () => safeDisconnectAll([osc, gain]);
            osc.start(t0);
            osc.stop(t0 + p.dur + 0.03);
        }
        return true;
    } catch (_) {
        return false;
    }
}

/**
 * ============================================================================
 * 5. 2D擬態変貌音（SFレーザー感撤廃・2連骨軋みクラック＋低不協和うなり）
 * ============================================================================
 */

/**
 * リアル擬態と同格のホラー質感を持つ2D擬態（mimic / spiralMimic）変貌音を合成する
 * @param {AudioContext} ctx
 * @param {GainNode} sfxBus
 * @param {AudioBuffer|null} noiseBuffer
 * @param {number} t0
 * @returns {boolean}
 */
function playFoleyTransformHorror(ctx, sfxBus, noiseBuffer, t0) {
    if (!ctx || !sfxBus) return false;
    const r = FOLEY_SOUND_RECIPES.transformHorror;

    try {
        // 0.00s 低音ボディ（triangle 142 → 50Hz / gain 0.20 / 0.18s・プチッ音防止3ms立上がり）
        const bodyOsc = ctx.createOscillator();
        const bodyGain = ctx.createGain();
        bodyOsc.type = 'triangle';
        bodyOsc.frequency.setValueAtTime(142, t0);
        bodyOsc.frequency.exponentialRampToValueAtTime(50, t0 + 0.18);
        bodyGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        bodyGain.gain.linearRampToValueAtTime(safeExpVal(0.20), t0 + 0.003);
        bodyGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.18);
        bodyOsc.connect(bodyGain);
        bodyGain.connect(sfxBus);
        bodyOsc.onended = () => safeDisconnectAll([bodyOsc, bodyGain]);
        bodyOsc.start(t0);
        bodyOsc.stop(t0 + 0.20);

        // レイヤー1：鋭く乾いた2連の骨・首折れクラック（0ms / +78ms：至近距離変貌の即座反応性を確保）
        if (noiseBuffer) {
            const c1 = ctx.createBufferSource();
            c1.buffer = noiseBuffer;
            const f1 = ctx.createBiquadFilter();
            f1.type = 'bandpass';
            f1.frequency.setValueAtTime(r.crack1Hz, t0);
            f1.Q.value = r.crack1Q;
            const g1 = ctx.createGain();
            g1.gain.setValueAtTime(safeExpVal(r.crack1Gain), t0);
            g1.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.crack1Dur);
            c1.connect(f1);
            f1.connect(g1);
            g1.connect(sfxBus);
            c1.onended = () => safeDisconnectAll([c1, f1, g1]);
            c1.start(t0);
            c1.stop(t0 + r.crack1Dur + 0.015);

            const t2 = t0 + r.crack2DelaySec;
            const c2 = ctx.createBufferSource();
            c2.buffer = noiseBuffer;
            const f2 = ctx.createBiquadFilter();
            f2.type = 'bandpass';
            f2.frequency.setValueAtTime(r.crack2Hz, t2);
            f2.Q.value = r.crack2Q;
            const g2 = ctx.createGain();
            g2.gain.setValueAtTime(safeExpVal(r.crack2Gain), t2);
            g2.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t2 + r.crack2Dur);
            c2.connect(f2);
            f2.connect(g2);
            g2.connect(sfxBus);
            c2.onended = () => safeDisconnectAll([c2, f2, g2]);
            c2.start(t2);
            c2.stop(t2 + r.crack2Dur + 0.015);

            // レイヤー3：湿った筋・皮膚の擦過ノイズ
            const flSrc = ctx.createBufferSource();
            flSrc.buffer = noiseBuffer;
            const flFilter = ctx.createBiquadFilter();
            flFilter.type = 'bandpass';
            flFilter.frequency.setValueAtTime(r.fleshStartHz, t0 + 0.02);
            flFilter.frequency.exponentialRampToValueAtTime(r.fleshEndHz, t0 + 0.02 + r.fleshDur);
            flFilter.Q.value = r.fleshQ;
            const flGain = ctx.createGain();
            flGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.02);
            flGain.gain.linearRampToValueAtTime(safeExpVal(r.fleshGain), t0 + 0.055);
            flGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.02 + r.fleshDur);
            flSrc.connect(flFilter);
            flFilter.connect(flGain);
            flGain.connect(sfxBus);
            flSrc.onended = () => safeDisconnectAll([flSrc, flFilter, flGain]);
            flSrc.start(t0 + 0.02);
            flSrc.stop(t0 + 0.04 + r.fleshDur);
        }

        // レイヤー2：重く沈み込む不協和うなり（LPF 760 → 260Hz：SFレーザー感ゼロ）
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(r.drone1StartHz, t0);
        osc1.frequency.exponentialRampToValueAtTime(r.drone1EndHz, t0 + r.droneDur);

        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(r.drone2StartHz, t0);
        osc2.frequency.exponentialRampToValueAtTime(r.drone2EndHz, t0 + r.droneDur);

        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(r.droneLpStartHz, t0);
        lp.frequency.exponentialRampToValueAtTime(r.droneLpEndHz, t0 + r.droneDur);
        lp.Q.value = 1.4;

        gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        gain.gain.linearRampToValueAtTime(safeExpVal(r.droneGain), t0 + 0.032);
        gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.droneDur);

        osc1.connect(lp);
        osc2.connect(lp);
        lp.connect(gain);
        gain.connect(sfxBus);

        let cleaned = false;
        const cleanup = () => {
            if (cleaned) return;
            cleaned = true;
            safeDisconnectAll([osc1, osc2, lp, gain]);
        };
        osc1.onended = cleanup;
        osc1.start(t0);
        osc2.start(t0);
        osc1.stop(t0 + r.droneDur + 0.03);
        osc2.stop(t0 + r.droneDur + 0.03);

        return true;
    } catch (_) {
        return false;
    }
}

/**
 * ============================================================================
 * 6. 強化ガラス手のひら人間ノック音（電子ポコン撤廃・リアル2連打）
 * ============================================================================
 */

/**
 * 締め出された人間が厚い強化ガラスを手のひら・拳で切なく叩くリアルな2連ノック音を合成する
 * @param {AudioContext} ctx
 * @param {AudioNode} dest
 * @param {StereoPannerNode|null} panner
 * @param {AudioBuffer|null} noiseBuffer
 * @param {number} t0
 * @returns {boolean}
 */
function playFoleyHumanGlassKnock(ctx, dest, panner, noiseBuffer, t0) {
    if (!ctx || !dest) {
        safeDisconnectAll([panner]);
        return false;
    }

    const r = FOLEY_SOUND_RECIPES.humanGlassKnock;
    const delays = r.delays;

    try {
        for (let i = 0; i < delays.length; i++) {
            const kt = t0 + delays[i];
            const isLast = (i === delays.length - 1);
            const pitchMod = (i === 0) ? 1.0 : 0.96;
            const accent = (i === 0) ? 1.0 : 0.88;

            // 厚い強化ガラス面の低い共鳴ボディ（2打目終了時に panner を確実に解放）
            const bodyOsc = ctx.createOscillator();
            const bodyLp = ctx.createBiquadFilter();
            const bodyGain = ctx.createGain();
            bodyOsc.type = 'triangle';
            bodyOsc.frequency.setValueAtTime(r.bodyStartHz * pitchMod, kt);
            bodyOsc.frequency.exponentialRampToValueAtTime(r.bodyEndHz * pitchMod, kt + r.bodyDur);

            bodyLp.type = 'lowpass';
            bodyLp.frequency.setValueAtTime(r.bodyLpHz, kt);

            bodyGain.gain.setValueAtTime(safeExpVal(r.bodyGain * accent), kt);
            bodyGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, kt + r.bodyDur);

            bodyOsc.connect(bodyLp);
            bodyLp.connect(bodyGain);
            bodyGain.connect(dest);
            bodyOsc.onended = () => safeDisconnectAll(isLast ? [bodyOsc, bodyLp, bodyGain, panner] : [bodyOsc, bodyLp, bodyGain]);
            bodyOsc.start(kt);
            bodyOsc.stop(kt + r.bodyDur + 0.02);

            if (noiseBuffer) {
                // 手のひらがガラスに当たる乾いた中域打撃
                const palmSrc = ctx.createBufferSource();
                palmSrc.buffer = noiseBuffer;
                const palmFilter = ctx.createBiquadFilter();
                palmFilter.type = 'bandpass';
                palmFilter.frequency.setValueAtTime(r.palmHz * pitchMod, kt);
                palmFilter.Q.value = r.palmQ;

                const palmGain = ctx.createGain();
                palmGain.gain.setValueAtTime(safeExpVal(r.palmGain * accent), kt);
                palmGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, kt + r.palmDur);

                palmSrc.connect(palmFilter);
                palmFilter.connect(palmGain);
                palmGain.connect(dest);
                palmSrc.onended = () => safeDisconnectAll([palmSrc, palmFilter, palmGain]);
                palmSrc.start(kt);
                palmSrc.stop(kt + r.palmDur + 0.015);

                // 皮膚・関節がガラス面を叩く極短アタック
                const atkSrc = ctx.createBufferSource();
                atkSrc.buffer = noiseBuffer;
                const atkFilter = ctx.createBiquadFilter();
                atkFilter.type = 'bandpass';
                atkFilter.frequency.setValueAtTime(r.skinAttackHz * pitchMod, kt);
                atkFilter.Q.value = r.skinAttackQ;

                const atkGain = ctx.createGain();
                atkGain.gain.setValueAtTime(safeExpVal(r.skinAttackGain * accent), kt);
                atkGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, kt + r.skinAttackDur);

                atkSrc.connect(atkFilter);
                atkFilter.connect(atkGain);
                atkGain.connect(dest);
                atkSrc.onended = () => safeDisconnectAll([atkSrc, atkFilter, atkGain]);
                atkSrc.start(kt);
                atkSrc.stop(kt + r.skinAttackDur + 0.012);
            }
        }
        return true;
    } catch (_) {
        safeDisconnectAll([panner]);
        return false;
    }
}

/** audioEngine へ登録するフォーリープロバイダ実体 */
export const audioFoley = Object.freeze({
    playFootstep: playFoleyFootstep,
    playDoorSlide: playFoleyDoorSlide,
    buildElevatorHum: buildFoleyElevatorHum,
    playDing: playFoleyDing,
    playTransformHorror: playFoleyTransformHorror,
    playHumanGlassKnock: playFoleyHumanGlassKnock
});

// ロード完了時に audioEngine へ自己登録（循環参照ゼロ・安全ガード付き）
if (typeof audioEngine.registerFoleyProvider === 'function') {
    audioEngine.registerFoleyProvider(audioFoley);
}