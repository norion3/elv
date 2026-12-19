/**
 * audio_ambush.js
 * @version v28.0 (Audio Impact Polish & Clear List Scroll Lock - Phase 5)
 * @changes
 *   - [v28.0] AMBUSH_SOUND_RECIPES の数値7箇所のみ補強（blackoutAndFate: bodyGain 0.18 → 0.23 / thudGain 0.16 → 0.20 / gaspF1Gain 0.125 → 0.145 / gaspF2Gain 0.075 → 0.088［終了時刻 0.48s ＆ 240ms漆黒無音は完全維持］、bangBase: bodyGain 0.36 → 0.40 / overGain 0.16 → 0.18 / crackGain 0.28 → 0.30［SPRINTER等の倍率超過防止・その他全関数・全15種リビール音・ディスパッチャは完全無変更］）
 *   - [v22.0] (Wall-Breaker Monster, Unbiased Random & Audio Polish - Phase 3)
 *            - 暗転中 playAmbushBlackoutAndFate() の襲撃開始を +0.07s → +0.12s へ分離（停電スパーク 0.00〜0.085s 後に 35ms の漆黒の間を確保）し、単一フィルタ風音だった dragNoise を「二重フォーマント息詰まり掠れ声(BP 680→420Hz / 1320→820Hz・口塞ぎ急減衰エンベロープ)＋極薄暗闇不協和うなり(76/80.5Hz, LPF 180Hz, gain: 0.055)」へ刷新（0.48s 完全終了 → 以降 240ms の完全漆黒無音の溜めへ接続）
 *            - 既存3種の点灯リビール音へホラー要素を補強：CRAWLER に湿った二重フォーマント獣喉鳴り、SPRINTER に冷たく引き攣る不協和うなり(148/157Hz, LPF 320→170Hz, gain: 0.13)、CEILING に 0.00s 乾いた天井板木質クラック(BP 1180Hz, 45ms)を追加
 *            - 15種目 ENTITY_KIND.REAL_BREAKER 専用のホラー点灯リビール音 playRevealRealBreaker() を追加しディスパッチャへ登録（怪獣咆哮ゼロ：最強ガラス激突 → +45ms コンクリート粉塵3打＋巨体の重く湿った二重フォーマント吐息＋低い鉄骨不協和うなり 74/78.5Hz・凝視終了前に完全減衰／その他11種は完全無変更）
 *   - [v20.0] (Ambush Audio, Shoulder Chase Visibility & Blackout Silence Polish - Phase 2)
 *            - 動画(00:20)で確認された playRevealGhost() の電子音化を根絶するため、純音サイン波(2150Hz)を完全撤廃し、冷たい風切り狭帯域ノイズ(BP 1720→1340Hz, Q: 4.2, gain: 0.095, 65ms緩立上がり)＋低い怨念不協和うなり(102/108.5Hz, LPF 340→175Hz)＋湿った冷気風圧(BP 580→280Hz)の3層へ刷新
 *            - playRevealRealWomanMimic() の2連掠れ笑いノイズを主役へ強調(gain: 0.22 / 0.19)し、背後の不協和うなりを低い擦弦帯域(294/311Hz, LPF 720→280Hz, gain: 0.12)へ補正してシンセ和音感を払拭
 *            - playAmbushBlackoutAndFate() の 0.00s 停電スパーク(gain: 0.26)・遮断ポップ(440→88Hz, gain: 0.19)を強化し、短い電源遮断低ドロップ(115→48Hz, dur: 0.085s, gain: 0.18)を追加（暗闇襲撃音終了 0.455s ＆ 以降 165ms 漆黒無音、およびその他12種・ディスパッチャは完全無変更）
 *   - [v19.0] (Left-Behind Ambush Pacing & Per-Monster Reveal SFX - Phase 2)
 *            - 既存の audio.js / audio_horror.js を肥大化させずに、乗り遅れ暗転演出専用の停電＆暗闇襲撃音および全14種の化け物それぞれの専用点灯リビール効果音を提供する独立モジュールを新規作成
 *            - import.meta.url クエリ自動伝播(_Q + Promise.all)対応により、main.js の APP_VER からキャッシュ統一を自動継承
 *            - audio_horror.js の高優先クールダウン干渉を完全に排除した playAmbushBlackoutAndFate(pan, delaySec)（0.00s 乾いた停電スパーク → +0.07s〜0.455s ガラス越しこもった鈍い衝撃＆遠ざかる掠れ声 → 以降 165ms 漆黒無音へ接続）を実装
 *            - 全14種の化け物すべてに個別プロファイルを割り当てた playAmbushReveal(kind, pan, isBang, delaySec) を実装（BANG 6種はガラス激突 0.00s → 怪物固有音 +45ms 遅延分離、STARE 8種は電子音感ゼロの怪物別固有音・主役ダッキング・ステレオ窓定位・onended完全解放・循環参照ゼロ）
 *
 * 責務：乗り遅れ暗転時の停電＆暗闇襲撃音、および再点灯瞬間の全15種怪物別リビール効果音のリアルタイム波形合成
 *       ※Tier 1拡張モジュールとして constants.js / audio.js のみ参照し、マスターLPF(2750Hz)・コンプレッサー(-14dB)・音デフォルトOFF・5経路自動復旧を100%継承
 */

const _Q = new URL(import.meta.url).search;
const [
    {
        AUDIO_CONFIG,
        ENTITY_KIND
    },
    { audioEngine }
] = await Promise.all([
    import(`./constants.js${_Q}`),
    import(`./audio.js${_Q}`)
]);

/**
 * ============================================================================
 * 乗り遅れ暗転 ＆ 全15種怪物別 点灯リビール音レシピ集約テーブル
 * - すべての帯域を iPhone 内蔵スピーカー可聴域(100Hz〜2400Hz)および
 *   マスターLPF(2750Hz)内へ最適化し、電子音感・耳障りな高音割れを完全排除
 * ============================================================================
 */
export const AMBUSH_SOUND_RECIPES = Object.freeze({
    /** 1. 停電ブラックアウト(0.00s〜0.085s) → 35ms漆黒空白 → 暗闇の襲撃音(+0.12s〜0.48s) → 240ms漆黒無音 */
    blackoutAndFate: Object.freeze({
        sparkStartHz: 1920,
        sparkEndHz: 340,
        sparkQ: 2.1,
        sparkGain: 0.26,
        sparkDur: 0.085,
        popStartHz: 440,
        popEndHz: 88,
        popGain: 0.19,
        popDur: 0.048,
        dropStartHz: 115,
        dropEndHz: 48,
        dropGain: 0.18,
        dropDur: 0.085,

        fateDelaySec: 0.12,
        fateLowpassHz: 420,
        bodyStartHz: 118,
        bodyEndHz: 44,
        bodyGain: 0.23,
        bodyDur: 0.24,
        thudNoiseHz: 280,
        thudQ: 1.5,
        thudGain: 0.20,
        thudDur: 0.15,

        darkDroneHz1: 76,
        darkDroneHz2: 80.5,
        darkDroneLpHz: 180,
        darkDroneGain: 0.055,
        darkDroneDur: 0.34,

        gaspOffsetSec: 0.04,
        gaspF1StartHz: 680,
        gaspF1EndHz: 420,
        gaspF1Q: 3.8,
        gaspF1Gain: 0.145,
        gaspF2StartHz: 1320,
        gaspF2EndHz: 820,
        gaspF2Q: 4.0,
        gaspF2Gain: 0.088,
        gaspDur: 0.32
    }),

    /** 2. BANG型7種 共通ガラス激突ベース(0.00s) → 怪物固有音(+0.045s 遅延分離) */
    bangBase: Object.freeze({
        signatureDelaySec: 0.045,
        bodyStartHz: 134,
        bodyEndHz: 50,
        bodyGain: 0.40,
        bodyDur: 0.30,
        overStartHz: 198,
        overEndHz: 78,
        overLpHz: 580,
        overGain: 0.18,
        overDur: 0.18,
        crackStartHz: 2050,
        crackEndHz: 620,
        crackQ: 2.2,
        crackGain: 0.30,
        crackDur: 0.24
    })
});

/**
 * ============================================================================
 * 1. 暗転突入音：停電スパーク(0.00s) → 35ms空白 → 暗闇の息詰まり襲撃音(+0.12s〜0.48s)
 *    ※audio_horror.js のクールダウンに一切干渉されず 100% 確実に鳴る
 * ============================================================================
 */

/**
 * 廊下停電スパーク「バチッ…ドゥン」の 35ms 後に、ガラス越しにこもった鈍い衝撃＋口を塞がれて途切れる
 * 二重フォーマント息詰まり掠れ声＋極薄暗闇不協和を再生する
 * - 0.48s に全音が減衰し、0.72s の再点灯まで 240ms の完全漆黒・完全無音の溜めを正確に形成する
 * @param {number} [pan=0]
 * @param {number} [delaySec=0]
 */
export function playAmbushBlackoutAndFate(pan = 0, delaySec = 0) {
    const extra = audioEngine._getExtraPlayContext();
    if (!extra) return;

    const { ctx, sfxBus, noiseBuffer, createPanBus, triggerDucking, safeDisconnectAll, safeExpVal } = extra;
    const r = AMBUSH_SOUND_RECIPES.blackoutAndFate;
    const t0 = ctx.currentTime + Math.max(0, delaySec);

    triggerDucking(t0, 0.48);

    try {
        // --- A. 0.00s〜0.085s：廊下照明が落ちる乾いた停電スパーク「バチッ…」＋電源遮断低ドロップ ---
        if (noiseBuffer) {
            const spSrc = ctx.createBufferSource();
            spSrc.buffer = noiseBuffer;
            const spFilter = ctx.createBiquadFilter();
            spFilter.type = 'bandpass';
            spFilter.frequency.setValueAtTime(r.sparkStartHz, t0);
            spFilter.frequency.exponentialRampToValueAtTime(r.sparkEndHz, t0 + r.sparkDur);
            spFilter.Q.value = r.sparkQ;

            const spGain = ctx.createGain();
            spGain.gain.setValueAtTime(safeExpVal(r.sparkGain), t0);
            spGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.sparkDur);

            spSrc.connect(spFilter);
            spFilter.connect(spGain);
            spGain.connect(sfxBus);
            spSrc.onended = () => safeDisconnectAll([spSrc, spFilter, spGain]);
            spSrc.start(t0);
            spSrc.stop(t0 + r.sparkDur + 0.015);
        }

        const popOsc = ctx.createOscillator();
        const popGain = ctx.createGain();
        popOsc.type = 'triangle';
        popOsc.frequency.setValueAtTime(r.popStartHz, t0);
        popOsc.frequency.exponentialRampToValueAtTime(r.popEndHz, t0 + r.popDur);
        popGain.gain.setValueAtTime(safeExpVal(r.popGain), t0);
        popGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.popDur);
        popOsc.connect(popGain);
        popGain.connect(sfxBus);
        popOsc.onended = () => safeDisconnectAll([popOsc, popGain]);
        popOsc.start(t0);
        popOsc.stop(t0 + r.popDur + 0.015);

        // ブレーカー遮断の短い低ドロップ（115 → 48Hz / 0.085s）
        const dropOsc = ctx.createOscillator();
        const dropGain = ctx.createGain();
        dropOsc.type = 'triangle';
        dropOsc.frequency.setValueAtTime(r.dropStartHz, t0);
        dropOsc.frequency.exponentialRampToValueAtTime(r.dropEndHz, t0 + r.dropDur);
        dropGain.gain.setValueAtTime(safeExpVal(r.dropGain), t0);
        dropGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dropDur);
        dropOsc.connect(dropGain);
        dropGain.connect(sfxBus);
        dropOsc.onended = () => safeDisconnectAll([dropOsc, dropGain]);
        dropOsc.start(t0);
        dropOsc.stop(t0 + r.dropDur + 0.015);

        // --- B. +0.12s〜0.48s（35ms空白後）：ガラス越しこもった鈍い衝撃＋極薄暗闇不協和＋息詰まり掠れ声 ---
        const ft = t0 + r.fateDelaySec;
        const { dest, panner } = createPanBus(pan);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(r.fateLowpassHz, ft);
        lp.connect(dest);

        // 鈍い衝撃ボディ（三角波 118 → 44Hz / ft 〜 ft+0.24s）
        const bodyOsc = ctx.createOscillator();
        const bodyGain = ctx.createGain();
        bodyOsc.type = 'triangle';
        bodyOsc.frequency.setValueAtTime(r.bodyStartHz, ft);
        bodyOsc.frequency.exponentialRampToValueAtTime(r.bodyEndHz, ft + r.bodyDur);
        bodyGain.gain.setValueAtTime(safeExpVal(r.bodyGain), ft);
        bodyGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, ft + r.bodyDur);
        bodyOsc.connect(bodyGain);
        bodyGain.connect(lp);
        bodyOsc.onended = () => safeDisconnectAll([bodyOsc, bodyGain, lp]);
        bodyOsc.start(ft);
        bodyOsc.stop(ft + r.bodyDur + 0.02);

        // 暗闇の気配を深める極薄不協和うなり（76 / 80.5Hz, LPF 180Hz, gain: 0.055 / ft 〜 ft+0.34s = t0+0.46s）
        const darkOsc1 = ctx.createOscillator();
        const darkOsc2 = ctx.createOscillator();
        const darkLp = ctx.createBiquadFilter();
        const darkGain = ctx.createGain();
        darkOsc1.type = 'sawtooth';
        darkOsc1.frequency.setValueAtTime(r.darkDroneHz1, ft);
        darkOsc1.frequency.linearRampToValueAtTime(r.darkDroneHz1 * 0.94, ft + r.darkDroneDur);
        darkOsc2.type = 'triangle';
        darkOsc2.frequency.setValueAtTime(r.darkDroneHz2, ft);
        darkOsc2.frequency.linearRampToValueAtTime(r.darkDroneHz2 * 0.95, ft + r.darkDroneDur);
        darkLp.type = 'lowpass';
        darkLp.frequency.setValueAtTime(r.darkDroneLpHz, ft);
        darkGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, ft);
        darkGain.gain.linearRampToValueAtTime(safeExpVal(r.darkDroneGain), ft + 0.06);
        darkGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, ft + r.darkDroneDur);
        darkOsc1.connect(darkLp);
        darkOsc2.connect(darkLp);
        darkLp.connect(darkGain);
        darkGain.connect(dest);
        let darkCleaned = false;
        darkOsc1.onended = () => {
            if (darkCleaned) return;
            darkCleaned = true;
            safeDisconnectAll(
                noiseBuffer
                    ? [darkOsc1, darkOsc2, darkLp, darkGain]
                    : [darkOsc1, darkOsc2, darkLp, darkGain, panner]
            );
        };
        darkOsc1.start(ft);
        darkOsc2.start(ft);
        darkOsc1.stop(ft + r.darkDroneDur + 0.015);
        darkOsc2.stop(ft + r.darkDroneDur + 0.015);

        if (noiseBuffer) {
            // ガラス越しにこもった掴み・転倒ノイズ
            const thudSrc = ctx.createBufferSource();
            thudSrc.buffer = noiseBuffer;
            const thudFilter = ctx.createBiquadFilter();
            thudFilter.type = 'bandpass';
            thudFilter.frequency.setValueAtTime(r.thudNoiseHz, ft);
            thudFilter.Q.value = r.thudQ;

            const thudGain = ctx.createGain();
            thudGain.gain.setValueAtTime(safeExpVal(r.thudGain), ft);
            thudGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, ft + r.thudDur);

            thudSrc.connect(thudFilter);
            thudFilter.connect(thudGain);
            thudGain.connect(lp);
            thudSrc.onended = () => safeDisconnectAll([thudSrc, thudFilter, thudGain]);
            thudSrc.start(ft);
            thudSrc.stop(ft + r.thudDur + 0.015);

            // 口を塞がれて途中でプツッと途切れる二重フォーマント息詰まり掠れ声（終了時刻 t0 + 0.48s・最長ノードで panner 解放）
            const gt = ft + r.gaspOffsetSec;
            const gDur = r.gaspDur;
            const chokeStart = gt + 0.19;
            const gaspSrc = ctx.createBufferSource();
            gaspSrc.buffer = noiseBuffer;

            const f1 = ctx.createBiquadFilter();
            f1.type = 'bandpass';
            f1.frequency.setValueAtTime(r.gaspF1StartHz, gt);
            f1.frequency.exponentialRampToValueAtTime(r.gaspF1EndHz, gt + gDur);
            f1.Q.value = r.gaspF1Q;

            const f2 = ctx.createBiquadFilter();
            f2.type = 'bandpass';
            f2.frequency.setValueAtTime(r.gaspF2StartHz, gt);
            f2.frequency.exponentialRampToValueAtTime(r.gaspF2EndHz, gt + gDur);
            f2.Q.value = r.gaspF2Q;

            const g1 = ctx.createGain();
            g1.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, gt);
            g1.gain.linearRampToValueAtTime(safeExpVal(r.gaspF1Gain), gt + 0.038);
            g1.gain.linearRampToValueAtTime(safeExpVal(r.gaspF1Gain * 0.72), chokeStart);
            g1.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, gt + gDur);

            const g2 = ctx.createGain();
            g2.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, gt);
            g2.gain.linearRampToValueAtTime(safeExpVal(r.gaspF2Gain), gt + 0.032);
            g2.gain.linearRampToValueAtTime(safeExpVal(r.gaspF2Gain * 0.62), chokeStart);
            g2.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, gt + gDur * 0.92);

            gaspSrc.connect(f1);
            gaspSrc.connect(f2);
            f1.connect(g1);
            f2.connect(g2);
            g1.connect(dest);
            g2.connect(dest);
            gaspSrc.onended = () => safeDisconnectAll([gaspSrc, f1, f2, g1, g2, panner]);
            gaspSrc.start(gt);
            gaspSrc.stop(gt + gDur + 0.015);
        }
    } catch (_) {}
}

/**
 * ============================================================================
 * 2. 点灯リビール音ヘルパー：BANG型7種 共通強化ガラス激突ベース(0.00s)
 * ============================================================================
 */

/**
 * BANG 型化け物の点灯瞬間に鳴る強化ガラス激突ベースを合成する（固有音は +45ms で分離）
 * @param {object} extra
 * @param {AudioNode} dest
 * @param {number} t0
 * @param {number} [intensityScale=1.0]
 * @param {number} [bodyStartOverride=0]
 */
function playBangGlassBase(extra, dest, t0, intensityScale = 1.0, bodyStartOverride = 0) {
    const { ctx, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    const b = AMBUSH_SOUND_RECIPES.bangBase;
    const bodyStart = bodyStartOverride > 0 ? bodyStartOverride : b.bodyStartHz;

    // 実効低音ボディ
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(bodyStart, t0);
    bodyOsc.frequency.exponentialRampToValueAtTime(b.bodyEndHz, t0 + b.bodyDur);
    bodyGain.gain.setValueAtTime(safeExpVal(b.bodyGain * intensityScale), t0);
    bodyGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + b.bodyDur);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(dest);
    bodyOsc.onended = () => safeDisconnectAll([bodyOsc, bodyGain]);
    bodyOsc.start(t0);
    bodyOsc.stop(t0 + b.bodyDur + 0.025);

    // iPhone スピーカー向け倍音アタック
    const overOsc = ctx.createOscillator();
    const overLp = ctx.createBiquadFilter();
    const overGain = ctx.createGain();
    overOsc.type = 'square';
    overOsc.frequency.setValueAtTime(b.overStartHz, t0);
    overOsc.frequency.exponentialRampToValueAtTime(b.overEndHz, t0 + b.overDur);
    overLp.type = 'lowpass';
    overLp.frequency.setValueAtTime(b.overLpHz, t0);
    overGain.gain.setValueAtTime(safeExpVal(b.overGain * intensityScale), t0);
    overGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + b.overDur);
    overOsc.connect(overLp);
    overLp.connect(overGain);
    overGain.connect(dest);
    overOsc.onended = () => safeDisconnectAll([overOsc, overLp, overGain]);
    overOsc.start(t0);
    overOsc.stop(t0 + b.overDur + 0.02);

    // 強化ガラスのビリッというヒビ軋みノイズ
    if (noiseBuffer) {
        const cSrc = ctx.createBufferSource();
        cSrc.buffer = noiseBuffer;
        const cFilter = ctx.createBiquadFilter();
        cFilter.type = 'bandpass';
        cFilter.frequency.setValueAtTime(b.crackStartHz, t0);
        cFilter.frequency.exponentialRampToValueAtTime(b.crackEndHz, t0 + b.crackDur);
        cFilter.Q.value = b.crackQ;
        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(safeExpVal(b.crackGain * intensityScale), t0);
        cGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + b.crackDur);
        cSrc.connect(cFilter);
        cFilter.connect(cGain);
        cGain.connect(dest);
        cSrc.onended = () => safeDisconnectAll([cSrc, cFilter, cGain]);
        cSrc.start(t0);
        cSrc.stop(t0 + b.crackDur + 0.02);
    }
}

/**
 * ============================================================================
 * 3. BANG 型 7 種：点灯リビール固有サウンド(+0.045s 分離・最長ノードで panner 解放)
 * ============================================================================
 */

/** 1. CRAWLER：ガラス激突 ＋ 低く湿った獣の喉唸り ＋ 二重フォーマント湿潤喉鳴り */
function playRevealCrawler(extra, dest, panner, t0) {
    const { ctx, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    playBangGlassBase(extra, dest, t0, 1.0);

    const st = t0 + AMBUSH_SOUND_RECIPES.bangBase.signatureDelaySec;
    const dur = 0.56;

    // 獣の低い喉唸り（最長終了ノードで panner 解放）
    const gOsc1 = ctx.createOscillator();
    const gOsc2 = ctx.createOscillator();
    const gLp = ctx.createBiquadFilter();
    const gGain = ctx.createGain();
    gOsc1.type = 'sawtooth';
    gOsc1.frequency.setValueAtTime(115, st);
    gOsc1.frequency.exponentialRampToValueAtTime(74, st + dur);
    gOsc2.type = 'triangle';
    gOsc2.frequency.setValueAtTime(123, st);
    gOsc2.frequency.exponentialRampToValueAtTime(79, st + dur);
    gLp.type = 'lowpass';
    gLp.frequency.setValueAtTime(340, st);
    gLp.frequency.exponentialRampToValueAtTime(185, st + dur);

    gGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st);
    gGain.gain.linearRampToValueAtTime(safeExpVal(0.20), st + 0.055);
    gGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + dur);

    gOsc1.connect(gLp);
    gOsc2.connect(gLp);
    gLp.connect(gGain);
    gGain.connect(dest);
    let cleaned = false;
    gOsc1.onended = () => {
        if (cleaned) return;
        cleaned = true;
        safeDisconnectAll([gOsc1, gOsc2, gLp, gGain, panner]);
    };
    gOsc1.start(st);
    gOsc2.start(st);
    gOsc1.stop(st + dur + 0.025);
    gOsc2.stop(st + dur + 0.025);

    // 湿った二重フォーマント獣喉鳴り・吐息（BP 680→420Hz ＋ 1260→780Hz）
    if (noiseBuffer) {
        const bSrc = ctx.createBufferSource();
        bSrc.buffer = noiseBuffer;
        const f1 = ctx.createBiquadFilter();
        f1.type = 'bandpass';
        f1.frequency.setValueAtTime(680, st);
        f1.frequency.exponentialRampToValueAtTime(420, st + 0.44);
        f1.Q.value = 3.2;
        const f2 = ctx.createBiquadFilter();
        f2.type = 'bandpass';
        f2.frequency.setValueAtTime(1260, st);
        f2.frequency.exponentialRampToValueAtTime(780, st + 0.40);
        f2.Q.value = 3.6;

        const g1 = ctx.createGain();
        g1.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st);
        g1.gain.linearRampToValueAtTime(safeExpVal(0.145), st + 0.05);
        g1.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + 0.44);

        const g2 = ctx.createGain();
        g2.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st);
        g2.gain.linearRampToValueAtTime(safeExpVal(0.085), st + 0.045);
        g2.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + 0.40);

        bSrc.connect(f1);
        bSrc.connect(f2);
        f1.connect(g1);
        f2.connect(g2);
        g1.connect(dest);
        g2.connect(dest);
        bSrc.onended = () => safeDisconnectAll([bSrc, f1, f2, g1, g2]);
        bSrc.start(st);
        bSrc.stop(st + 0.46);
    }
}

/** 2. DROP_LURKER：頭上からの鈍重ボディ衝撃 ＋ 爪でガラスを引っ掻く乾いた擦過ノイズ */
function playRevealDropLurker(extra, dest, panner, t0) {
    const { ctx, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    playBangGlassBase(extra, dest, t0, 1.08, 148);

    const st = t0 + AMBUSH_SOUND_RECIPES.bangBase.signatureDelaySec;
    const dur = 0.52;

    // 鈍重な床＆窓の低域残響（最長ノード）
    const heavyOsc = ctx.createOscillator();
    const heavyGain = ctx.createGain();
    heavyOsc.type = 'triangle';
    heavyOsc.frequency.setValueAtTime(98, st);
    heavyOsc.frequency.exponentialRampToValueAtTime(42, st + dur);
    heavyGain.gain.setValueAtTime(safeExpVal(0.24), st);
    heavyGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + dur);
    heavyOsc.connect(heavyGain);
    heavyGain.connect(dest);
    heavyOsc.onended = () => safeDisconnectAll([heavyOsc, heavyGain, panner]);
    heavyOsc.start(st);
    heavyOsc.stop(st + dur + 0.025);

    // 鋭い爪がガラス表面を引きずる擦過音（二重バンドパスノイズ・純音ゼロ）
    if (noiseBuffer) {
        const sSrc = ctx.createBufferSource();
        sSrc.buffer = noiseBuffer;
        const f1 = ctx.createBiquadFilter();
        f1.type = 'bandpass';
        f1.frequency.setValueAtTime(1650, st + 0.03);
        f1.frequency.exponentialRampToValueAtTime(1060, st + 0.42);
        f1.Q.value = 3.2;
        const f2 = ctx.createBiquadFilter();
        f2.type = 'bandpass';
        f2.frequency.setValueAtTime(2260, st + 0.03);
        f2.frequency.exponentialRampToValueAtTime(1640, st + 0.38);
        f2.Q.value = 3.6;
        const g1 = ctx.createGain();
        const g2 = ctx.createGain();
        g1.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + 0.03);
        g1.gain.linearRampToValueAtTime(safeExpVal(0.15), st + 0.08);
        g1.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + 0.42);
        g2.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + 0.03);
        g2.gain.linearRampToValueAtTime(safeExpVal(0.08), st + 0.07);
        g2.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + 0.38);

        sSrc.connect(f1);
        sSrc.connect(f2);
        f1.connect(g1);
        f2.connect(g2);
        g1.connect(dest);
        g2.connect(dest);
        sSrc.onended = () => safeDisconnectAll([sSrc, f1, f2, g1, g2]);
        sSrc.start(st + 0.03);
        sSrc.stop(st + 0.45);
    }
}

/** 3. SPRINTER：鋭い風圧打撃＋最強ガラス激突「バァン！」＋荒く短い掠れ息＋冷たい不協和うなり */
function playRevealSprinter(extra, dest, panner, t0) {
    const { ctx, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    playBangGlassBase(extra, dest, t0, 1.16, 154);

    const st = t0 + AMBUSH_SOUND_RECIPES.bangBase.signatureDelaySec;
    const punchDur = 0.48;
    const droneDur = 0.54;

    // 衝撃の低い風圧パンチ
    const pOsc = ctx.createOscillator();
    const pGain = ctx.createGain();
    pOsc.type = 'triangle';
    pOsc.frequency.setValueAtTime(132, st);
    pOsc.frequency.exponentialRampToValueAtTime(44, st + punchDur);
    pGain.gain.setValueAtTime(safeExpVal(0.22), st);
    pGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + punchDur);
    pOsc.connect(pGain);
    pGain.connect(dest);
    pOsc.onended = () => safeDisconnectAll([pOsc, pGain]);
    pOsc.start(st);
    pOsc.stop(st + punchDur + 0.02);

    // 疾走直後の荒く短い掠れ息（ハァッ…）
    if (noiseBuffer) {
        const wSrc = ctx.createBufferSource();
        wSrc.buffer = noiseBuffer;
        const wFilter = ctx.createBiquadFilter();
        wFilter.type = 'bandpass';
        wFilter.frequency.setValueAtTime(1520, st + 0.02);
        wFilter.frequency.exponentialRampToValueAtTime(860, st + 0.38);
        wFilter.Q.value = 2.6;
        const wGain = ctx.createGain();
        wGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + 0.02);
        wGain.gain.linearRampToValueAtTime(safeExpVal(0.21), st + 0.06);
        wGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + 0.38);
        wSrc.connect(wFilter);
        wFilter.connect(wGain);
        wGain.connect(dest);
        wSrc.onended = () => safeDisconnectAll([wSrc, wFilter, wGain]);
        wSrc.start(st + 0.02);
        wSrc.stop(st + 0.41);
    }

    // 冷たく引き攣るホラー不協和うなり（148 / 157Hz, LPF 320→170Hz・最長ノードで panner 解放）
    const u1 = ctx.createOscillator();
    const u2 = ctx.createOscillator();
    const uLp = ctx.createBiquadFilter();
    const uGain = ctx.createGain();
    u1.type = 'sawtooth';
    u1.frequency.setValueAtTime(148, st);
    u1.frequency.exponentialRampToValueAtTime(132, st + droneDur);
    u2.type = 'triangle';
    u2.frequency.setValueAtTime(157, st);
    u2.frequency.exponentialRampToValueAtTime(140, st + droneDur);
    uLp.type = 'lowpass';
    uLp.frequency.setValueAtTime(320, st);
    uLp.frequency.exponentialRampToValueAtTime(170, st + droneDur);
    uGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st);
    uGain.gain.linearRampToValueAtTime(safeExpVal(0.13), st + 0.05);
    uGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + droneDur);
    u1.connect(uLp);
    u2.connect(uLp);
    uLp.connect(uGain);
    uGain.connect(dest);
    let cleaned = false;
    u1.onended = () => {
        if (cleaned) return;
        cleaned = true;
        safeDisconnectAll([u1, u2, uLp, uGain, panner]);
    };
    u1.start(st);
    u2.start(st);
    u1.stop(st + droneDur + 0.025);
    u2.stop(st + droneDur + 0.025);
}

/** 4. MIMIC：ガラス激突 ＋ 首がグキッと折れる乾いた2連骨クラック＋低うなり */
function playRevealMimic(extra, dest, panner, t0) {
    const { ctx, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    playBangGlassBase(extra, dest, t0, 1.0);

    const st = t0 + AMBUSH_SOUND_RECIPES.bangBase.signatureDelaySec;
    const dur = 0.56;

    // 2連の乾いた骨クラック（1140Hz → +75ms 820Hz）
    if (noiseBuffer) {
        const c1 = ctx.createBufferSource();
        c1.buffer = noiseBuffer;
        const f1 = ctx.createBiquadFilter();
        f1.type = 'bandpass';
        f1.frequency.setValueAtTime(1140, st);
        f1.Q.value = 2.2;
        const g1 = ctx.createGain();
        g1.gain.setValueAtTime(safeExpVal(0.26), st);
        g1.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + 0.065);
        c1.connect(f1);
        f1.connect(g1);
        g1.connect(dest);
        c1.onended = () => safeDisconnectAll([c1, f1, g1]);
        c1.start(st);
        c1.stop(st + 0.08);

        const t2 = st + 0.075;
        const c2 = ctx.createBufferSource();
        c2.buffer = noiseBuffer;
        const f2 = ctx.createBiquadFilter();
        f2.type = 'bandpass';
        f2.frequency.setValueAtTime(820, t2);
        f2.Q.value = 1.9;
        const g2 = ctx.createGain();
        g2.gain.setValueAtTime(safeExpVal(0.24), t2);
        g2.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t2 + 0.085);
        c2.connect(f2);
        f2.connect(g2);
        g2.connect(dest);
        c2.onended = () => safeDisconnectAll([c2, f2, g2]);
        c2.start(t2);
        c2.stop(t2 + 0.10);
    }

    // 重く沈み込む不協和うなり（最長ノードで panner 解放）
    const d1 = ctx.createOscillator();
    const d2 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const dg = ctx.createGain();
    d1.type = 'sawtooth';
    d1.frequency.setValueAtTime(220, st);
    d1.frequency.exponentialRampToValueAtTime(98, st + dur);
    d2.type = 'triangle';
    d2.frequency.setValueAtTime(234, st);
    d2.frequency.exponentialRampToValueAtTime(104, st + dur);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(640, st);
    lp.frequency.exponentialRampToValueAtTime(220, st + dur);
    dg.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st);
    dg.gain.linearRampToValueAtTime(safeExpVal(0.16), st + 0.045);
    dg.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + dur);

    d1.connect(lp);
    d2.connect(lp);
    lp.connect(dg);
    dg.connect(dest);
    let cleaned = false;
    d1.onended = () => {
        if (cleaned) return;
        cleaned = true;
        safeDisconnectAll([d1, d2, lp, dg, panner]);
    };
    d1.start(st);
    d2.start(st);
    d1.stop(st + dur + 0.025);
    d2.stop(st + dur + 0.025);
}

/** 5. SPIRAL_MIMIC：ガラス激突 ＋ 空間が吸い込まれる下降スパイラル不協和うなり */
function playRevealSpiralMimic(extra, dest, panner, t0) {
    const { ctx, safeDisconnectAll, safeExpVal } = extra;
    playBangGlassBase(extra, dest, t0, 0.98);

    const st = t0 + AMBUSH_SOUND_RECIPES.bangBase.signatureDelaySec;
    const dur = 0.64;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const osc3 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(360, st);
    osc1.frequency.exponentialRampToValueAtTime(84, st + dur);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(382, st);
    osc2.frequency.exponentialRampToValueAtTime(89, st + dur);
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(182, st);
    osc3.frequency.exponentialRampToValueAtTime(52, st + dur);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(820, st);
    lp.frequency.exponentialRampToValueAtTime(210, st + dur);
    lp.Q.value = 1.8;

    gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st);
    gain.gain.linearRampToValueAtTime(safeExpVal(0.18), st + 0.06);
    gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + dur);

    osc1.connect(lp);
    osc2.connect(lp);
    osc3.connect(lp);
    lp.connect(gain);
    gain.connect(dest);

    let cleaned = false;
    osc1.onended = () => {
        if (cleaned) return;
        cleaned = true;
        safeDisconnectAll([osc1, osc2, osc3, lp, gain, panner]);
    };
    osc1.start(st);
    osc2.start(st);
    osc3.start(st);
    osc1.stop(st + dur + 0.025);
    osc2.stop(st + dur + 0.025);
    osc3.stop(st + dur + 0.025);
}

/** 6. REAL_MIMIC：重厚ガラス激突 ＋ 顎外れ縦裂け低骨軋み ＋ 監視カメラ静電ザッ音 */
function playRevealRealMimic(extra, dest, panner, t0) {
    const { ctx, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    playBangGlassBase(extra, dest, t0, 1.06, 142);

    const st = t0 + AMBUSH_SOUND_RECIPES.bangBase.signatureDelaySec;
    const dur = 0.62;

    if (noiseBuffer) {
        // 顎外れ骨軋みクラック
        const jSrc = ctx.createBufferSource();
        jSrc.buffer = noiseBuffer;
        const jFilter = ctx.createBiquadFilter();
        jFilter.type = 'bandpass';
        jFilter.frequency.setValueAtTime(960, st);
        jFilter.Q.value = 2.0;
        const jGain = ctx.createGain();
        jGain.gain.setValueAtTime(safeExpVal(0.26), st);
        jGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + 0.09);
        jSrc.connect(jFilter);
        jFilter.connect(jGain);
        jGain.connect(dest);
        jSrc.onended = () => safeDisconnectAll([jSrc, jFilter, jGain]);
        jSrc.start(st);
        jSrc.stop(st + 0.11);

        // 監視カメラの短い静電ザッ音
        const sSrc = ctx.createBufferSource();
        sSrc.buffer = noiseBuffer;
        const sFilter = ctx.createBiquadFilter();
        sFilter.type = 'bandpass';
        sFilter.frequency.setValueAtTime(1850, st + 0.02);
        sFilter.frequency.exponentialRampToValueAtTime(640, st + 0.36);
        sFilter.Q.value = 1.6;
        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + 0.02);
        sGain.gain.linearRampToValueAtTime(safeExpVal(0.18), st + 0.05);
        sGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + 0.36);
        sSrc.connect(sFilter);
        sFilter.connect(sGain);
        sGain.connect(dest);
        sSrc.onended = () => safeDisconnectAll([sSrc, sFilter, sGain]);
        sSrc.start(st + 0.02);
        sSrc.stop(st + 0.39);
    }

    // 歪んだ低不協和ドローン（最長ノードで panner 解放）
    const d1 = ctx.createOscillator();
    const d2 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const dg = ctx.createGain();
    d1.type = 'sawtooth';
    d1.frequency.setValueAtTime(168, st);
    d1.frequency.exponentialRampToValueAtTime(68, st + dur);
    d2.type = 'triangle';
    d2.frequency.setValueAtTime(178, st);
    d2.frequency.exponentialRampToValueAtTime(72, st + dur);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, st);
    lp.frequency.exponentialRampToValueAtTime(210, st + dur);
    dg.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st);
    dg.gain.linearRampToValueAtTime(safeExpVal(0.19), st + 0.045);
    dg.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + dur);
    d1.connect(lp);
    d2.connect(lp);
    lp.connect(dg);
    dg.connect(dest);
    let cleaned = false;
    d1.onended = () => {
        if (cleaned) return;
        cleaned = true;
        safeDisconnectAll([d1, d2, lp, dg, panner]);
    };
    d1.start(st);
    d2.start(st);
    d1.stop(st + dur + 0.025);
    d2.stop(st + dur + 0.025);
}

/** 7. REAL_BREAKER：最強ガラス激突 ＋ コンクリート粉塵3打 ＋ 巨体の重く湿った二重フォーマント吐息 ＋ 低い鉄骨不協和(怪獣咆哮ゼロ) */
function playRevealRealBreaker(extra, dest, panner, t0) {
    const { ctx, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    playBangGlassBase(extra, dest, t0, 1.12, 146);

    const st = t0 + AMBUSH_SOUND_RECIPES.bangBase.signatureDelaySec;
    const dur = 0.60;

    if (noiseBuffer) {
        // パラパラ落ちるコンクリート粉塵・細片（3打）
        const dustDelays = [0.02, 0.10, 0.19];
        const dustHz = [1520, 1180, 880];
        const dustGains = [0.12, 0.10, 0.08];
        for (let i = 0; i < dustDelays.length; i++) {
            const dt = st + dustDelays[i];
            const dSrc = ctx.createBufferSource();
            dSrc.buffer = noiseBuffer;
            const dFilter = ctx.createBiquadFilter();
            dFilter.type = 'bandpass';
            dFilter.frequency.setValueAtTime(dustHz[i], dt);
            dFilter.Q.value = 2.4;
            const dGain = ctx.createGain();
            dGain.gain.setValueAtTime(safeExpVal(dustGains[i]), dt);
            dGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, dt + 0.055);
            dSrc.connect(dFilter);
            dFilter.connect(dGain);
            dGain.connect(dest);
            dSrc.onended = () => safeDisconnectAll([dSrc, dFilter, dGain]);
            dSrc.start(dt);
            dSrc.stop(dt + 0.07);
        }

        // 巨体の重く湿った二重フォーマント掠れ吐息（BP 520→340Hz ＋ 1080→720Hz）
        const bDur = 0.54;
        const bSrc = ctx.createBufferSource();
        bSrc.buffer = noiseBuffer;
        const f1 = ctx.createBiquadFilter();
        f1.type = 'bandpass';
        f1.frequency.setValueAtTime(520, st);
        f1.frequency.exponentialRampToValueAtTime(340, st + bDur);
        f1.Q.value = 3.2;
        const f2 = ctx.createBiquadFilter();
        f2.type = 'bandpass';
        f2.frequency.setValueAtTime(1080, st);
        f2.frequency.exponentialRampToValueAtTime(720, st + bDur * 0.90);
        f2.Q.value = 3.6;
        const g1 = ctx.createGain();
        g1.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st);
        g1.gain.linearRampToValueAtTime(safeExpVal(0.17), st + 0.07);
        g1.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + bDur);
        const g2 = ctx.createGain();
        g2.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st);
        g2.gain.linearRampToValueAtTime(safeExpVal(0.10), st + 0.06);
        g2.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + bDur * 0.90);
        bSrc.connect(f1);
        bSrc.connect(f2);
        f1.connect(g1);
        f2.connect(g2);
        g1.connect(dest);
        g2.connect(dest);
        bSrc.onended = () => safeDisconnectAll([bSrc, f1, f2, g1, g2]);
        bSrc.start(st);
        bSrc.stop(st + bDur + 0.02);
    }

    // 低い鉄骨不協和うなり（74 / 78.5Hz, LPF 230→130Hz・最長ノードで panner 解放）
    const d1 = ctx.createOscillator();
    const d2 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const dg = ctx.createGain();
    d1.type = 'sawtooth';
    d1.frequency.setValueAtTime(74, st);
    d1.frequency.linearRampToValueAtTime(64, st + dur);
    d2.type = 'triangle';
    d2.frequency.setValueAtTime(78.5, st);
    d2.frequency.linearRampToValueAtTime(68, st + dur);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(230, st);
    lp.frequency.exponentialRampToValueAtTime(130, st + dur);
    dg.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st);
    dg.gain.linearRampToValueAtTime(safeExpVal(0.19), st + 0.055);
    dg.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + dur);
    d1.connect(lp);
    d2.connect(lp);
    lp.connect(dg);
    dg.connect(dest);
    let cleaned = false;
    d1.onended = () => {
        if (cleaned) return;
        cleaned = true;
        safeDisconnectAll([d1, d2, lp, dg, panner]);
    };
    d1.start(st);
    d2.start(st);
    d1.stop(st + dur + 0.025);
    d2.stop(st + dur + 0.025);
}

/**
 * ============================================================================
 * 4. STARE 型 8 種：点灯リビール固有サウンド(ヒビなし静寂・電子音感ゼロ)
 * ============================================================================
 */

/** 8. CEILING：0.00s 乾いた天井板木質クラック ＋ 木質軋み共鳴 ＋ 逆さまの顔から漏れる湿った低い吐息 */
function playRevealCeiling(extra, dest, panner, t0) {
    const { ctx, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    const creakDur = 0.42;

    // 0.00s：天井板が軋んで鳴る乾いた木質クラック（BP 1180Hz, 45ms）
    if (noiseBuffer) {
        const crSrc = ctx.createBufferSource();
        crSrc.buffer = noiseBuffer;
        const crFilter = ctx.createBiquadFilter();
        crFilter.type = 'bandpass';
        crFilter.frequency.setValueAtTime(1180, t0);
        crFilter.Q.value = 2.2;
        const crGain = ctx.createGain();
        crGain.gain.setValueAtTime(safeExpVal(0.18), t0);
        crGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.045);
        crSrc.connect(crFilter);
        crFilter.connect(crGain);
        crGain.connect(dest);
        crSrc.onended = () => safeDisconnectAll([crSrc, crFilter, crGain]);
        crSrc.start(t0);
        crSrc.stop(t0 + 0.06);
    }

    // 天井板の木質軋み（ギシッ…）
    const cOsc = ctx.createOscillator();
    const cFilter = ctx.createBiquadFilter();
    const cGain = ctx.createGain();
    cOsc.type = 'sawtooth';
    cOsc.frequency.setValueAtTime(188, t0);
    cOsc.frequency.linearRampToValueAtTime(252, t0 + 0.16);
    cOsc.frequency.exponentialRampToValueAtTime(138, t0 + creakDur);
    cFilter.type = 'bandpass';
    cFilter.frequency.setValueAtTime(760, t0);
    cFilter.Q.value = 3.2;
    cGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
    cGain.gain.linearRampToValueAtTime(safeExpVal(0.17), t0 + 0.04);
    cGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + creakDur);
    cOsc.connect(cFilter);
    cFilter.connect(cGain);
    cGain.connect(dest);
    cOsc.onended = () => safeDisconnectAll([cOsc, cFilter, cGain]);
    cOsc.start(t0);
    cOsc.stop(t0 + creakDur + 0.02);

    // 逆さまの口から漏れる湿った低い吐息＋喉鳴り（+0.06s〜0.68s・最長ノードで panner 解放）
    const bt = t0 + 0.06;
    const bDur = 0.62;

    const tOsc = ctx.createOscillator();
    const tLp = ctx.createBiquadFilter();
    const tGain = ctx.createGain();
    tOsc.type = 'triangle';
    tOsc.frequency.setValueAtTime(116, bt);
    tOsc.frequency.exponentialRampToValueAtTime(78, bt + bDur);
    tLp.type = 'lowpass';
    tLp.frequency.setValueAtTime(250, bt);
    tGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, bt);
    tGain.gain.linearRampToValueAtTime(safeExpVal(0.14), bt + 0.09);
    tGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, bt + bDur);
    tOsc.connect(tLp);
    tLp.connect(tGain);
    tGain.connect(dest);
    tOsc.onended = () => safeDisconnectAll([tOsc, tLp, tGain, panner]);
    tOsc.start(bt);
    tOsc.stop(bt + bDur + 0.025);

    if (noiseBuffer) {
        const bSrc = ctx.createBufferSource();
        bSrc.buffer = noiseBuffer;
        const f1 = ctx.createBiquadFilter();
        f1.type = 'bandpass';
        f1.frequency.setValueAtTime(780, bt);
        f1.frequency.exponentialRampToValueAtTime(490, bt + bDur * 0.9);
        f1.Q.value = 3.6;
        const f2 = ctx.createBiquadFilter();
        f2.type = 'bandpass';
        f2.frequency.setValueAtTime(1420, bt);
        f2.frequency.exponentialRampToValueAtTime(920, bt + bDur * 0.85);
        f2.Q.value = 3.8;
        const g1 = ctx.createGain();
        const g2 = ctx.createGain();
        g1.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, bt);
        g1.gain.linearRampToValueAtTime(safeExpVal(0.16), bt + 0.09);
        g1.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, bt + bDur * 0.92);
        g2.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, bt);
        g2.gain.linearRampToValueAtTime(safeExpVal(0.085), bt + 0.08);
        g2.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, bt + bDur * 0.88);
        bSrc.connect(f1);
        bSrc.connect(f2);
        f1.connect(g1);
        f2.connect(g2);
        g1.connect(dest);
        g2.connect(dest);
        bSrc.onended = () => safeDisconnectAll([bSrc, f1, f2, g1, g2]);
        bSrc.start(bt);
        bSrc.stop(bt + bDur);
    }
}

/** 9. GHOST：低い怨念不協和うなり＋湿った冷気風圧＋冷たい風切り狭帯域ノイズ(純音サイン波撤廃・電子音感ゼロ) */
function playRevealGhost(extra, dest, panner, t0) {
    const { ctx, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    const dur = 0.78;

    // 主役：赤い怨念の低い不協和うなり（最長ノードで panner 解放）
    const d1 = ctx.createOscillator();
    const d2 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const dg = ctx.createGain();
    d1.type = 'sawtooth';
    d1.frequency.setValueAtTime(102, t0);
    d1.frequency.linearRampToValueAtTime(92, t0 + dur);
    d2.type = 'triangle';
    d2.frequency.setValueAtTime(108.5, t0);
    d2.frequency.linearRampToValueAtTime(98, t0 + dur);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, t0);
    lp.frequency.exponentialRampToValueAtTime(175, t0 + dur);
    dg.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
    dg.gain.linearRampToValueAtTime(safeExpVal(0.19), t0 + 0.08);
    dg.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + dur);
    d1.connect(lp);
    d2.connect(lp);
    lp.connect(dg);
    dg.connect(dest);
    let cleaned = false;
    d1.onended = () => {
        if (cleaned) return;
        cleaned = true;
        safeDisconnectAll([d1, d2, lp, dg, panner]);
    };
    d1.start(t0);
    d2.start(t0);
    d1.stop(t0 + dur + 0.03);
    d2.stop(t0 + dur + 0.03);

    if (noiseBuffer) {
        // 湿った冷気風圧ノイズ（BP 580 → 280Hz）
        const wSrc = ctx.createBufferSource();
        wSrc.buffer = noiseBuffer;
        const wFilter = ctx.createBiquadFilter();
        wFilter.type = 'bandpass';
        wFilter.frequency.setValueAtTime(580, t0);
        wFilter.frequency.exponentialRampToValueAtTime(280, t0 + 0.68);
        wFilter.Q.value = 2.4;
        const wGain = ctx.createGain();
        wGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        wGain.gain.linearRampToValueAtTime(safeExpVal(0.125), t0 + 0.10);
        wGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.68);
        wSrc.connect(wFilter);
        wFilter.connect(wGain);
        wGain.connect(dest);
        wSrc.onended = () => safeDisconnectAll([wSrc, wFilter, wGain]);
        wSrc.start(t0);
        wSrc.stop(t0 + 0.71);

        // 冷たい風切り狭帯域ノイズ（純音サイン波撤廃・BP 1720 → 1340Hz, Q: 4.2, 65ms緩立上がり）
        const cSrc = ctx.createBufferSource();
        cSrc.buffer = noiseBuffer;
        const cFilter = ctx.createBiquadFilter();
        cFilter.type = 'bandpass';
        cFilter.frequency.setValueAtTime(1720, t0);
        cFilter.frequency.exponentialRampToValueAtTime(1340, t0 + 0.64);
        cFilter.Q.value = 4.2;
        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        cGain.gain.linearRampToValueAtTime(safeExpVal(0.095), t0 + 0.065);
        cGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.64);
        cSrc.connect(cFilter);
        cFilter.connect(cGain);
        cGain.connect(dest);
        cSrc.onended = () => safeDisconnectAll([cSrc, cFilter, cGain]);
        cSrc.start(t0);
        cSrc.stop(t0 + 0.67);
    }
}

/** 10. TALL：深い極低不協和うなり ＋ 長い指爪がガラスを「ジリッ…」と擦る乾いた音 */
function playRevealTall(extra, dest, panner, t0) {
    const { ctx, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    const dur = 0.80;

    // 深い極低圧迫ドローン（iPhone 可聴性確保のため 2倍音三角波を併用・最長ノードで panner 解放）
    const d1 = ctx.createOscillator();
    const d2 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const dg = ctx.createGain();
    d1.type = 'triangle';
    d1.frequency.setValueAtTime(78, t0);
    d1.frequency.linearRampToValueAtTime(71, t0 + dur);
    d2.type = 'sawtooth';
    d2.frequency.setValueAtTime(83, t0);
    d2.frequency.linearRampToValueAtTime(76, t0 + dur);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(260, t0);
    dg.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
    dg.gain.linearRampToValueAtTime(safeExpVal(0.20), t0 + 0.08);
    dg.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + dur);
    d1.connect(lp);
    d2.connect(lp);
    lp.connect(dg);
    dg.connect(dest);
    let cleaned = false;
    d1.onended = () => {
        if (cleaned) return;
        cleaned = true;
        safeDisconnectAll([d1, d2, lp, dg, panner]);
    };
    d1.start(t0);
    d2.start(t0);
    d1.stop(t0 + dur + 0.03);
    d2.stop(t0 + dur + 0.03);

    // +0.09s：長い指爪がガラス面をかすめる乾いた二重ノイズ擦過音
    if (noiseBuffer) {
        const st = t0 + 0.09;
        const sDur = 0.30;
        const sSrc = ctx.createBufferSource();
        sSrc.buffer = noiseBuffer;
        const f1 = ctx.createBiquadFilter();
        f1.type = 'bandpass';
        f1.frequency.setValueAtTime(1520, st);
        f1.frequency.exponentialRampToValueAtTime(1120, st + sDur);
        f1.Q.value = 3.4;
        const f2 = ctx.createBiquadFilter();
        f2.type = 'bandpass';
        f2.frequency.setValueAtTime(2180, st);
        f2.frequency.exponentialRampToValueAtTime(1720, st + sDur * 0.85);
        f2.Q.value = 3.8;
        const g1 = ctx.createGain();
        const g2 = ctx.createGain();
        g1.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st);
        g1.gain.linearRampToValueAtTime(safeExpVal(0.115), st + 0.04);
        g1.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + sDur);
        g2.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st);
        g2.gain.linearRampToValueAtTime(safeExpVal(0.055), st + 0.03);
        g2.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, st + sDur * 0.88);
        sSrc.connect(f1);
        sSrc.connect(f2);
        f1.connect(g1);
        f2.connect(g2);
        g1.connect(dest);
        g2.connect(dest);
        sSrc.onended = () => safeDisconnectAll([sSrc, f1, f2, g1, g2]);
        sSrc.start(st);
        sSrc.stop(st + sDur + 0.02);
    }
}

/** 11. HAT_WOMAN：閉まった強化ガラスの向こうから低くくぐもって響く2連の「ポ…ポ…」＋薄い冷気余韻 */
function playRevealHatWoman(extra, dest, panner, t0) {
    const { ctx, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;

    // 強化ガラス越しのこもり感を作る共通ローパス(520Hz)
    const glassLp = ctx.createBiquadFilter();
    glassLp.type = 'lowpass';
    glassLp.frequency.setValueAtTime(520, t0);
    glassLp.connect(dest);

    const pulseDelays = [0, 0.26];
    const pulseDur = 0.21;

    for (let i = 0; i < pulseDelays.length; i++) {
        const pt = t0 + pulseDelays[i];
        const isLast = (i === pulseDelays.length - 1);
        const pPitch = (i === 0) ? 1.0 : 0.94;
        const pGain = (i === 0) ? 0.26 : 0.22;

        const osc = ctx.createOscillator();
        const over = ctx.createOscillator();
        const bp = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(186 * pPitch, pt);
        osc.frequency.exponentialRampToValueAtTime(160 * pPitch, pt + pulseDur);

        over.type = 'sine';
        over.frequency.setValueAtTime(342 * pPitch, pt);
        over.frequency.exponentialRampToValueAtTime(298 * pPitch, pt + pulseDur);

        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(440, pt);
        bp.Q.value = 2.8;

        gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, pt);
        gain.gain.linearRampToValueAtTime(safeExpVal(pGain), pt + 0.028);
        gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, pt + pulseDur);

        osc.connect(bp);
        over.connect(bp);
        bp.connect(gain);
        gain.connect(glassLp);

        let cleaned = false;
        osc.onended = () => {
            if (cleaned) return;
            cleaned = true;
            safeDisconnectAll(
                isLast && !noiseBuffer
                    ? [osc, over, bp, gain, glassLp, panner]
                    : [osc, over, bp, gain]
            );
        };
        osc.start(pt);
        over.start(pt);
        osc.stop(pt + pulseDur + 0.025);
        over.stop(pt + pulseDur + 0.025);
    }

    // 薄い冷気余韻（最長終了ノード 0.64s で glassLp & panner を解放）
    if (noiseBuffer) {
        const wSrc = ctx.createBufferSource();
        wSrc.buffer = noiseBuffer;
        const wFilter = ctx.createBiquadFilter();
        wFilter.type = 'bandpass';
        wFilter.frequency.setValueAtTime(480, t0);
        wFilter.frequency.exponentialRampToValueAtTime(240, t0 + 0.64);
        wFilter.Q.value = 2.2;
        const wGain = ctx.createGain();
        wGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        wGain.gain.linearRampToValueAtTime(safeExpVal(0.085), t0 + 0.09);
        wGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.64);
        wSrc.connect(wFilter);
        wFilter.connect(wGain);
        wGain.connect(dest);
        wSrc.onended = () => safeDisconnectAll([wSrc, wFilter, wGain, glassLp, panner]);
        wSrc.start(t0);
        wSrc.stop(t0 + 0.67);
    }
}

/** 12. SPLIT_SHADOW：監視カメラの短い砂嵐ノイズ「ザッ…」＋ 空間歪み低うなり */
function playRevealSplitShadow(extra, dest, panner, t0) {
    const { ctx, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    const dur = 0.70;

    // 短い監視カメラ砂嵐ノイズ（ザッ…）
    if (noiseBuffer) {
        const sSrc = ctx.createBufferSource();
        sSrc.buffer = noiseBuffer;
        const sFilter = ctx.createBiquadFilter();
        sFilter.type = 'bandpass';
        sFilter.frequency.setValueAtTime(1820, t0);
        sFilter.frequency.exponentialRampToValueAtTime(560, t0 + 0.24);
        sFilter.Q.value = 1.6;
        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(safeExpVal(0.24), t0);
        sGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.24);
        sSrc.connect(sFilter);
        sFilter.connect(sGain);
        sGain.connect(dest);
        sSrc.onended = () => safeDisconnectAll([sSrc, sFilter, sGain]);
        sSrc.start(t0);
        sSrc.stop(t0 + 0.26);
    }

    // 裂けた顔の奥から漏れる空間歪み低うなり（最長ノードで panner 解放）
    const d1 = ctx.createOscillator();
    const d2 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const dg = ctx.createGain();
    d1.type = 'sawtooth';
    d1.frequency.setValueAtTime(88, t0);
    d1.frequency.linearRampToValueAtTime(76, t0 + dur);
    d2.type = 'triangle';
    d2.frequency.setValueAtTime(93.5, t0);
    d2.frequency.linearRampToValueAtTime(82, t0 + dur);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(310, t0);
    lp.frequency.exponentialRampToValueAtTime(145, t0 + dur);
    dg.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
    dg.gain.linearRampToValueAtTime(safeExpVal(0.19), t0 + 0.06);
    dg.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + dur);
    d1.connect(lp);
    d2.connect(lp);
    lp.connect(dg);
    dg.connect(dest);
    let cleaned = false;
    d1.onended = () => {
        if (cleaned) return;
        cleaned = true;
        safeDisconnectAll([d1, d2, lp, dg, panner]);
    };
    d1.start(t0);
    d2.start(t0);
    d1.stop(t0 + dur + 0.03);
    d2.stop(t0 + dur + 0.03);
}

/** 13. REAL_MONSTER：監視カメラ低周波圧迫ドローン ＋ 5本指ガラス密着擦れ ＋ 極薄静電ノイズ */
function playRevealRealMonster(extra, dest, panner, t0) {
    const { ctx, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    const dur = 0.82;

    // 監視カメラ低周波圧迫ドローン（2倍音微量補強で iPhone スピーカー対応・最長ノードで panner 解放）
    const d1 = ctx.createOscillator();
    const d2 = ctx.createOscillator();
    const d3 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const dg = ctx.createGain();
    d1.type = 'triangle';
    d1.frequency.setValueAtTime(64, t0);
    d1.frequency.linearRampToValueAtTime(59, t0 + dur);
    d2.type = 'sine';
    d2.frequency.setValueAtTime(68.5, t0);
    d2.frequency.linearRampToValueAtTime(63, t0 + dur);
    d3.type = 'triangle';
    d3.frequency.setValueAtTime(128, t0);
    d3.frequency.linearRampToValueAtTime(118, t0 + dur);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(260, t0);
    lp.frequency.exponentialRampToValueAtTime(155, t0 + dur);
    dg.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
    dg.gain.linearRampToValueAtTime(safeExpVal(0.21), t0 + 0.08);
    dg.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + dur);
    d1.connect(lp);
    d2.connect(lp);
    d3.connect(lp);
    lp.connect(dg);
    dg.connect(dest);
    let cleaned = false;
    d1.onended = () => {
        if (cleaned) return;
        cleaned = true;
        safeDisconnectAll([d1, d2, d3, lp, dg, panner]);
    };
    d1.start(t0);
    d2.start(t0);
    d3.start(t0);
    d1.stop(t0 + dur + 0.03);
    d2.stop(t0 + dur + 0.03);
    d3.stop(t0 + dur + 0.03);

    if (noiseBuffer) {
        // 5本指がガラスへ密着する微細擦れ
        const fSrc = ctx.createBufferSource();
        fSrc.buffer = noiseBuffer;
        const fFilter = ctx.createBiquadFilter();
        fFilter.type = 'bandpass';
        fFilter.frequency.setValueAtTime(1360, t0 + 0.04);
        fFilter.frequency.exponentialRampToValueAtTime(980, t0 + 0.34);
        fFilter.Q.value = 3.2;
        const fGain = ctx.createGain();
        fGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.04);
        fGain.gain.linearRampToValueAtTime(safeExpVal(0.095), t0 + 0.09);
        fGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.34);
        fSrc.connect(fFilter);
        fFilter.connect(fGain);
        fGain.connect(dest);
        fSrc.onended = () => safeDisconnectAll([fSrc, fFilter, fGain]);
        fSrc.start(t0 + 0.04);
        fSrc.stop(t0 + 0.36);

        // 極薄監視カメラ静電ノイズ
        const stSrc = ctx.createBufferSource();
        stSrc.buffer = noiseBuffer;
        const stFilter = ctx.createBiquadFilter();
        stFilter.type = 'bandpass';
        stFilter.frequency.setValueAtTime(1900, t0);
        stFilter.Q.value = 2.0;
        const stGain = ctx.createGain();
        stGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        stGain.gain.linearRampToValueAtTime(safeExpVal(0.055), t0 + 0.05);
        stGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.56);
        stSrc.connect(stFilter);
        stFilter.connect(stGain);
        stGain.connect(dest);
        stSrc.onended = () => safeDisconnectAll([stSrc, stFilter, stGain]);
        stSrc.start(t0);
        stSrc.stop(t0 + 0.59);
    }
}

/** 14. REAL_HOOD：ボロ布が窓枠へ擦れる低い布擦れ音 ＋ 第三の目で見据える湿った低い掠れ吐息 */
function playRevealRealHood(extra, dest, panner, t0) {
    const { ctx, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    const dur = 0.74;

    if (noiseBuffer) {
        // ボロ布が窓枠へ擦れる低い擦過ノイズ
        const cSrc = ctx.createBufferSource();
        cSrc.buffer = noiseBuffer;
        const cFilter = ctx.createBiquadFilter();
        cFilter.type = 'bandpass';
        cFilter.frequency.setValueAtTime(640, t0);
        cFilter.frequency.exponentialRampToValueAtTime(380, t0 + 0.56);
        cFilter.Q.value = 2.1;
        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        cGain.gain.linearRampToValueAtTime(safeExpVal(0.18), t0 + 0.08);
        cGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + 0.56);
        cSrc.connect(cFilter);
        cFilter.connect(cGain);
        cGain.connect(dest);
        cSrc.onended = () => safeDisconnectAll([cSrc, cFilter, cGain]);
        cSrc.start(t0);
        cSrc.stop(t0 + 0.59);

        // フードの奥から漏れる湿った掠れ吐息
        const bt = t0 + 0.08;
        const bSrc = ctx.createBufferSource();
        bSrc.buffer = noiseBuffer;
        const bFilter = ctx.createBiquadFilter();
        bFilter.type = 'bandpass';
        bFilter.frequency.setValueAtTime(1120, bt);
        bFilter.frequency.exponentialRampToValueAtTime(660, bt + 0.52);
        bFilter.Q.value = 3.4;
        const bGain = ctx.createGain();
        bGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, bt);
        bGain.gain.linearRampToValueAtTime(safeExpVal(0.15), bt + 0.08);
        bGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, bt + 0.52);
        bSrc.connect(bFilter);
        bFilter.connect(bGain);
        bGain.connect(dest);
        bSrc.onended = () => safeDisconnectAll([bSrc, bFilter, bGain]);
        bSrc.start(bt);
        bSrc.stop(bt + 0.55);
    }

    // かすれた低い喉鳴り気配（最長ノードで panner 解放）
    const tOsc = ctx.createOscillator();
    const tLp = ctx.createBiquadFilter();
    const tGain = ctx.createGain();
    tOsc.type = 'triangle';
    tOsc.frequency.setValueAtTime(118, t0);
    tOsc.frequency.exponentialRampToValueAtTime(84, t0 + dur);
    tLp.type = 'lowpass';
    tLp.frequency.setValueAtTime(240, t0);
    tGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
    tGain.gain.linearRampToValueAtTime(safeExpVal(0.14), t0 + 0.09);
    tGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + dur);
    tOsc.connect(tLp);
    tLp.connect(tGain);
    tGain.connect(dest);
    tOsc.onended = () => safeDisconnectAll([tOsc, tLp, tGain, panner]);
    tOsc.start(t0);
    tOsc.stop(t0 + dur + 0.03);
}

/** 15. REAL_WOMAN_MIMIC：主役の2連引き攣った掠れ笑い風吐息 ＋ 低い擦弦帯域の不協和うなり */
function playRevealRealWomanMimic(extra, dest, panner, t0) {
    const { ctx, noiseBuffer, safeDisconnectAll, safeExpVal } = extra;
    const dur = 0.78;

    // 主役：2連の引き攣った掠れ笑い風吐息（ヒッ…フッ…）
    if (noiseBuffer) {
        const laughs = [
            { delay: 0.00, fStart: 1680, fEnd: 1120, gain: 0.22, dur: 0.18 },
            { delay: 0.22, fStart: 1540, fEnd: 960,  gain: 0.19, dur: 0.22 }
        ];
        for (let i = 0; i < laughs.length; i++) {
            const l = laughs[i];
            const lt = t0 + l.delay;
            const lSrc = ctx.createBufferSource();
            lSrc.buffer = noiseBuffer;
            const lFilter = ctx.createBiquadFilter();
            lFilter.type = 'bandpass';
            lFilter.frequency.setValueAtTime(l.fStart, lt);
            lFilter.frequency.exponentialRampToValueAtTime(l.fEnd, lt + l.dur);
            lFilter.Q.value = 3.4;
            const lGain = ctx.createGain();
            lGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, lt);
            lGain.gain.linearRampToValueAtTime(safeExpVal(l.gain), lt + 0.028);
            lGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, lt + l.dur);
            lSrc.connect(lFilter);
            lFilter.connect(lGain);
            lGain.connect(dest);
            lSrc.onended = () => safeDisconnectAll([lSrc, lFilter, lGain]);
            lSrc.start(lt);
            lSrc.stop(lt + l.dur + 0.02);
        }
    }

    // 低い擦弦帯域の不協和うなり（294/311Hz, LPF 720→280Hz, gain: 0.12・最長ノードで panner 解放）
    const s1 = ctx.createOscillator();
    const s2 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const sg = ctx.createGain();
    s1.type = 'sawtooth';
    s1.frequency.setValueAtTime(294, t0);
    s1.frequency.linearRampToValueAtTime(304, t0 + dur);
    s2.type = 'triangle';
    s2.frequency.setValueAtTime(311, t0);
    s2.frequency.linearRampToValueAtTime(290, t0 + dur);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(720, t0);
    lp.frequency.exponentialRampToValueAtTime(280, t0 + dur);
    lp.Q.value = 1.4;
    sg.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
    sg.gain.linearRampToValueAtTime(safeExpVal(0.12), t0 + 0.07);
    sg.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + dur);
    s1.connect(lp);
    s2.connect(lp);
    lp.connect(sg);
    sg.connect(dest);
    let cleaned = false;
    s1.onended = () => {
        if (cleaned) return;
        cleaned = true;
        safeDisconnectAll([s1, s2, lp, sg, panner]);
    };
    s1.start(t0);
    s2.start(t0);
    s1.stop(t0 + dur + 0.03);
    s2.stop(t0 + dur + 0.03);
}

/**
 * ============================================================================
 * 5. 点灯リビール効果音 統合ディスパッチャ（全15種網羅＋安全フォールバック）
 * ============================================================================
 */

/**
 * 暗転からパッと明かりが復帰した瞬間に、目の前に現れた化け物固有の点灯リビール音を再生する
 * @param {string} kind ENTITY_KIND
 * @param {number} [pan=0] 窓側ステレオ定位(-0.75..0.75)
 * @param {boolean} [isBang=false] 未知種フォールバック時の BANG / STARE 判定
 * @param {number} [delaySec=0]
 */
export function playAmbushReveal(kind, pan = 0, isBang = false, delaySec = 0) {
    const extra = audioEngine._getExtraPlayContext();
    if (!extra) return;

    const { ctx, createPanBus, triggerDucking, safeDisconnectAll } = extra;
    const t0 = ctx.currentTime + Math.max(0, delaySec);

    triggerDucking(t0, 0.35);

    let panner = null;
    try {
        const panBus = createPanBus(pan);
        const dest = panBus.dest;
        panner = panBus.panner;

        switch (kind) {
            // BANG 型 7 種
            case ENTITY_KIND.CRAWLER:
                playRevealCrawler(extra, dest, panner, t0);
                return;
            case ENTITY_KIND.DROP_LURKER:
                playRevealDropLurker(extra, dest, panner, t0);
                return;
            case ENTITY_KIND.SPRINTER:
                playRevealSprinter(extra, dest, panner, t0);
                return;
            case ENTITY_KIND.MIMIC:
                playRevealMimic(extra, dest, panner, t0);
                return;
            case ENTITY_KIND.SPIRAL_MIMIC:
                playRevealSpiralMimic(extra, dest, panner, t0);
                return;
            case ENTITY_KIND.REAL_MIMIC:
                playRevealRealMimic(extra, dest, panner, t0);
                return;
            case ENTITY_KIND.REAL_BREAKER:
                playRevealRealBreaker(extra, dest, panner, t0);
                return;

            // STARE 型 8 種
            case ENTITY_KIND.CEILING:
                playRevealCeiling(extra, dest, panner, t0);
                return;
            case ENTITY_KIND.GHOST:
                playRevealGhost(extra, dest, panner, t0);
                return;
            case ENTITY_KIND.TALL:
                playRevealTall(extra, dest, panner, t0);
                return;
            case ENTITY_KIND.HAT_WOMAN:
                playRevealHatWoman(extra, dest, panner, t0);
                return;
            case ENTITY_KIND.SPLIT_SHADOW:
                playRevealSplitShadow(extra, dest, panner, t0);
                return;
            case ENTITY_KIND.REAL_MONSTER:
                playRevealRealMonster(extra, dest, panner, t0);
                return;
            case ENTITY_KIND.REAL_HOOD:
                playRevealRealHood(extra, dest, panner, t0);
                return;
            case ENTITY_KIND.REAL_WOMAN_MIMIC:
                playRevealRealWomanMimic(extra, dest, panner, t0);
                return;

            // 未知種追加時の安全フォールバック
            default:
                if (isBang) {
                    playRevealCrawler(extra, dest, panner, t0);
                } else {
                    playRevealTall(extra, dest, panner, t0);
                }
                return;
        }
    } catch (_) {
        safeDisconnectAll([panner]);
    }
}

/** 乗り遅れ暗転＆怪物別点灯効果音 API まとめオブジェクト（director_pacing.js からの参照用） */
export const audioAmbush = Object.freeze({
    playAmbushBlackoutAndFate,
    playAmbushReveal
});