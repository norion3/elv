/**
 * audio_horror.js
 * @version v17.0 (Left-Behind Fate, Deep Floor Atmosphere & Chase Variations - Phase 2)
 * @changes
 *   - [v17.0] 乗り遅れ人間の暗転消滅演出用に、ガラス越しにこもった鈍い衝撃(420Hz LPF)＋遠ざかる掠れ声風ノイズを合成する playLeftBehindFate(delaySec, pan) を追加（高優先スロット・lastKindWallMs＆resetHorrorAudioCooldowns 統合・audioHorror 公開／他の全6音種・クールダウン規約は完全無変更）
 *   - [v9.0] (Plan 1: Horror Audio & Balance Polish - Phase 2)
 *            - 実機動画フィードバック対応として playGlassScratch() の純音サイン波レイヤー(電子音感)を完全撤廃し、二重バンドパスノイズによる乾いたリアルなガラス爪擦れ擦過音へ刷新
 *            - playCableGroan() のフィルタ帯域を 680Hz → 440Hz(filterQ: 3.0 / gain: 0.11) へ調整し、階移動モーター音(175Hz LPF)との周波数分離を改善（その他の音種・クールダウン制御は無変更）
 *   - [v8.0] (Horror Spot SFX audio_horror.js & Mid #12 Separation - Phase 2)
 *            - 基本の静けさを保ったまま要所要所で背筋が凍るピンポイント恐怖効果音を提供する独立モジュールを新規作成
 *            - import.meta.url クエリ自動伝播(_Q + Promise.all)対応により、main.js の APP_VER からキャッシュ統一を自動継承
 *            - 2層優先度クールダウン制御(低優先の環境予兆はグローバル最小間隔 450ms ＋ 個別 1800ms、高優先の瞬間リアクションは個別 1800ms ＋ 同優先 120ms 衝突防止)およびリトライ用リセット関数 resetHorrorAudioCooldowns() を実装
 *            - 控えめ音量上限(0.055〜0.13)で6種の要所恐怖効果音(playCableGroan / playArrivalChill / playFarKnock / playBreathClose / playGlassScratch / playSubSilenceDrop)を実装（audioEngine._getExtraPlayContext() 共用・onended完全解放・循環参照ゼロ）
 *
 * 責務：要所要所でピンポイント発火する控えめ音量の恐怖演出効果音7種のリアルタイム波形合成とクールダウン管理
 *       ※Tier 1拡張モジュールとして constants.js / audio.js のみ参照し、マスターLPF・コンプレッサー・音デフォルトOFF・復帰ハード初期化を100%継承
 */

const _Q = new URL(import.meta.url).search;
const [
    {
        AUDIO_CONFIG
    },
    { audioEngine }
] = await Promise.all([
    import(`./constants.js${_Q}`),
    import(`./audio.js${_Q}`)
]);

/**
 * ============================================================================
 * クールダウン規約 ＆ 音色レシピ集約テーブル（基本うるさくしない控えめ音量設計）
 * ============================================================================
 */
const HORROR_COOLDOWN = Object.freeze({
    /** 低優先（環境予兆）同士・他ホラー音直後の濁り防止最小間隔（ms） */
    GLOBAL_MIN_MS: 450,
    /** 高優先（瞬間リアクション）同士の0ms重なり防止最小間隔（ms） */
    HIGH_PRIORITY_MIN_MS: 120,
    /** 同一音種の連続リトリガー防止クールダウン（ms） */
    PER_KIND_MS: 1800
});

export const HORROR_SOUND_RECIPES = Object.freeze({
    /** 1. 階移動中の鉄索・シャフトの低い軋み（ギィィ…キィ… / モーター音175Hzから周波数分離） */
    cableGroan: Object.freeze({
        freq1Start: 138,
        freq1End: 96,
        freq2Start: 212,
        freq2End: 154,
        filterStartHz: 680,
        filterEndHz: 440,
        filterQ: 3.0,
        gain: 0.11,
        scrapeHz: 940,
        scrapeQ: 3.2,
        scrapeGain: 0.032,
        dur: 0.62
    }),

    /** 2. 危険フロア到着時の冷気残響（到着ベルから +0.26s 遅延想定・擬態系フロア除外） */
    arrivalChill: Object.freeze({
        windStartHz: 520,
        windEndHz: 230,
        windQ: 2.2,
        windGain: 0.095,
        tone1Hz: 142,
        tone2Hz: 150.5,
        toneFilterHz: 360,
        toneGain: 0.052,
        dur: 0.78
    }),

    /** 3. 廊下の奥／空き部屋からの遠方木製ノック（コン…コン… 2連・強めローパス） */
    farKnock: Object.freeze({
        delays: Object.freeze([0, 0.24]),
        bodyStartHz: 195,
        bodyEndHz: 82,
        bodyGain: 0.11,
        bodyDur: 0.075,
        woodNoiseHz: 380,
        woodNoiseQ: 2.8,
        woodNoiseGain: 0.085,
        woodNoiseDur: 0.055,
        lowpassHz: 460
    }),

    /** 4. 化け物至近距離の1回限り息遣い・低い湿った吐息／唸り（扉開放中・口喉系7種限定） */
    breathClose: Object.freeze({
        formant1StartHz: 760,
        formant1EndHz: 520,
        formant1Q: 3.6,
        formant2StartHz: 1480,
        formant2EndHz: 1020,
        formant2Q: 4.0,
        breathGain: 0.12,
        throatStartHz: 112,
        throatEndHz: 84,
        throatFilterHz: 260,
        throatGain: 0.068,
        dur: 0.46
    }),

    /** 5. ガラス越し見守り時の微かな爪擦れ（ジリッ…サァッ… / 純音ゼロ・二重バンドパスノイズ） */
    glassScratch: Object.freeze({
        band1StartHz: 1480,
        band1EndHz: 1120,
        band1Q: 3.4,
        band1Gain: 0.068,
        band2StartHz: 2280,
        band2EndHz: 1820,
        band2Q: 3.8,
        band2Gain: 0.036,
        dur: 0.21
    }),

    /** 6. 最後球切れ時の静寂沈み込み音（球切れパチッ音の +0.06s 後想定・柔らかなサブベース下降） */
    subSilenceDrop: Object.freeze({
        subStartHz: 92,
        subEndHz: 44,
        subGain: 0.13,
        overStartHz: 138,
        overEndHz: 66,
        overGain: 0.045,
        filterHz: 190,
        dur: 0.56
    }),

    /** 7. 乗り遅れ人間の暗転消滅演出（ガラス越しにこもった鈍い衝撃＋遠ざかる掠れ声風ノイズ） */
    leftBehindFate: Object.freeze({
        lowpassHz: 420,
        bodyStartHz: 115,
        bodyEndHz: 44,
        bodyGain: 0.16,
        bodyDur: 0.24,
        thudNoiseHz: 280,
        thudQ: 1.5,
        thudGain: 0.14,
        thudDur: 0.15,
        dragDelaySec: 0.045,
        dragStartHz: 960,
        dragEndHz: 540,
        dragQ: 3.4,
        dragGain: 0.10,
        dragDur: 0.34
    })
});

/** 2層優先度クールダウン管理用タイムスタンプ（wall time ms） */
let lastAnyHorrorWallMs = -10000;
let lastHighPriorityWallMs = -10000;
const lastKindWallMs = {
    cableGroan: -10000,
    arrivalChill: -10000,
    farKnock: -10000,
    breathClose: -10000,
    glassScratch: -10000,
    subSilenceDrop: -10000,
    leftBehindFate: -10000
};

/**
 * 2層優先度クールダウンを判定し、再生許可時にタイムスタンプを更新する
 * - 低優先（環境予兆）：個別 1800ms ＆ グローバル 450ms の両方をチェック
 * - 高優先（瞬間リアクション）：個別 1800ms ＆ 高優先同士の 120ms のみチェック（直前の環境予兆に握りつぶされない）
 * @param {'cableGroan'|'arrivalChill'|'farKnock'|'breathClose'|'glassScratch'|'subSilenceDrop'|'leftBehindFate'} kind
 * @param {boolean} isHighPriority
 * @returns {boolean} 再生許可なら true
 */
function acquireHorrorSlot(kind, isHighPriority) {
    const nowWall = performance.now();

    // 同一音種の連続リトリガー防止（1800ms）
    const prevKind = lastKindWallMs[kind];
    if (nowWall - prevKind < HORROR_COOLDOWN.PER_KIND_MS) {
        return false;
    }

    if (isHighPriority) {
        // 高優先リアクション同士の0ms重複のみ抑止し、環境予兆の直後でも確実に鳴らす
        if (nowWall - lastHighPriorityWallMs < HORROR_COOLDOWN.HIGH_PRIORITY_MIN_MS) {
            return false;
        }
        lastHighPriorityWallMs = nowWall;
    } else {
        // 低優先環境予兆は直近450ms以内に他の恐怖音が鳴っていれば抑止して静けさを守る
        if (nowWall - lastAnyHorrorWallMs < HORROR_COOLDOWN.GLOBAL_MIN_MS) {
            return false;
        }
    }

    lastAnyHorrorWallMs = nowWall;
    lastKindWallMs[kind] = nowWall;
    return true;
}

/**
 * セッション開始・リトライ時に全クールダウン時刻を初期化する
 */
export function resetHorrorAudioCooldowns() {
    lastAnyHorrorWallMs = -10000;
    lastHighPriorityWallMs = -10000;
    lastKindWallMs.cableGroan = -10000;
    lastKindWallMs.arrivalChill = -10000;
    lastKindWallMs.farKnock = -10000;
    lastKindWallMs.breathClose = -10000;
    lastKindWallMs.glassScratch = -10000;
    lastKindWallMs.subSilenceDrop = -10000;
    lastKindWallMs.leftBehindFate = -10000;
}

/**
 * ============================================================================
 * 1. 階移動中の鉄索・シャフト軋み音（低優先・環境予兆）
 * ============================================================================
 */

/**
 * エレベーターのワイヤーが重く軋む金属共鳴音（ギィィ…キィ… / 持続 0.62s）
 * @param {number} [delaySec=0]
 * @param {number} [pan=0]
 */
export function playCableGroan(delaySec = 0, pan = 0) {
    const extra = audioEngine._getExtraPlayContext();
    if (!extra) return;
    if (!acquireHorrorSlot('cableGroan', false)) return;

    const { ctx, noiseBuffer, createPanBus, getSideGainFactor, safeDisconnectAll, safeExpVal } = extra;
    const r = HORROR_SOUND_RECIPES.cableGroan;
    const t0 = ctx.currentTime + Math.max(0, delaySec);
    const sideFactor = getSideGainFactor(t0);

    try {
        const { dest, panner } = createPanBus(pan);

        // レイヤー1：金属ワイヤーの低い撓み共鳴（鋸歯波＋三角波デチューン＋680→440Hzバンドパス）
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(r.freq1Start, t0);
        osc1.frequency.exponentialRampToValueAtTime(r.freq1End, t0 + r.dur);

        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(r.freq2Start, t0);
        osc2.frequency.exponentialRampToValueAtTime(r.freq2End, t0 + r.dur);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(r.filterStartHz, t0);
        filter.frequency.exponentialRampToValueAtTime(r.filterEndHz, t0 + r.dur);
        filter.Q.value = r.filterQ;

        const peak = safeExpVal(r.gain * sideFactor);
        gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        gain.gain.linearRampToValueAtTime(peak, t0 + 0.12);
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
        osc1.stop(t0 + r.dur + 0.025);
        osc2.stop(t0 + r.dur + 0.025);

        // レイヤー2：シャフト滑車の微弱な擦れノイズ
        if (noiseBuffer) {
            const nSrc = ctx.createBufferSource();
            nSrc.buffer = noiseBuffer;
            const nFilter = ctx.createBiquadFilter();
            nFilter.type = 'bandpass';
            nFilter.frequency.setValueAtTime(r.scrapeHz, t0);
            nFilter.Q.value = r.scrapeQ;

            const nGain = ctx.createGain();
            nGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            nGain.gain.linearRampToValueAtTime(safeExpVal(r.scrapeGain * sideFactor), t0 + 0.14);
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
 * 2. 危険フロア到着時の冷気残響音（低優先・環境予兆）
 * ============================================================================
 */

/**
 * 到着ベルの余韻後に廊下の奥から吹き抜ける冷たいダクト風圧＋極微弱な不協和倍音
 * ※擬態系フロアでは絶対に呼ばないことで心理戦のネタバレをゼロに維持
 * @param {number} [delaySec=0]
 */
export function playArrivalChill(delaySec = 0) {
    const extra = audioEngine._getExtraPlayContext();
    if (!extra) return;
    if (!acquireHorrorSlot('arrivalChill', false)) return;

    const { ctx, sfxBus, noiseBuffer, getSideGainFactor, safeDisconnectAll, safeExpVal } = extra;
    const r = HORROR_SOUND_RECIPES.arrivalChill;
    const t0 = ctx.currentTime + Math.max(0, delaySec);
    const sideFactor = getSideGainFactor(t0);

    try {
        // レイヤー1：冷たい空気が流れ込む低域ダクト風圧ノイズ
        if (noiseBuffer) {
            const wSrc = ctx.createBufferSource();
            wSrc.buffer = noiseBuffer;
            const wFilter = ctx.createBiquadFilter();
            wFilter.type = 'bandpass';
            wFilter.frequency.setValueAtTime(r.windStartHz, t0);
            wFilter.frequency.exponentialRampToValueAtTime(r.windEndHz, t0 + r.dur);
            wFilter.Q.value = r.windQ;

            const wGain = ctx.createGain();
            wGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            wGain.gain.linearRampToValueAtTime(safeExpVal(r.windGain * sideFactor), t0 + 0.16);
            wGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur);

            wSrc.connect(wFilter);
            wFilter.connect(wGain);
            wGain.connect(sfxBus);
            wSrc.onended = () => safeDisconnectAll([wSrc, wFilter, wGain]);
            wSrc.start(t0);
            wSrc.stop(t0 + r.dur + 0.025);
        }

        // レイヤー2：極微弱な冷気不協和うなり（8.5Hzビート）
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(r.tone1Hz, t0);
        osc1.frequency.linearRampToValueAtTime(r.tone1Hz * 0.94, t0 + r.dur);

        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(r.tone2Hz, t0);
        osc2.frequency.linearRampToValueAtTime(r.tone2Hz * 0.95, t0 + r.dur);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(r.toneFilterHz, t0);

        gain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        gain.gain.linearRampToValueAtTime(safeExpVal(r.toneGain * sideFactor), t0 + 0.18);
        gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(sfxBus);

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
    } catch (_) {}
}

/**
 * ============================================================================
 * 3. 廊下の奥／空き部屋からの遠方木製ノック音（低優先・環境予兆）
 * ============================================================================
 */

/**
 * 遠くの閉まった部屋ドアの向こうから小さく2回だけ叩かれる乾いた木製ノック（コン…コン…）
 * @param {number} [delaySec=0]
 * @param {number} [pan=0]
 */
export function playFarKnock(delaySec = 0, pan = 0) {
    const extra = audioEngine._getExtraPlayContext();
    if (!extra) return;
    if (!acquireHorrorSlot('farKnock', false)) return;

    const { ctx, noiseBuffer, createPanBus, getSideGainFactor, safeDisconnectAll, safeExpVal } = extra;
    const r = HORROR_SOUND_RECIPES.farKnock;
    const baseT = ctx.currentTime + Math.max(0, delaySec);
    const sideFactor = getSideGainFactor(baseT);

    try {
        const delays = r.delays;
        for (let i = 0; i < delays.length; i++) {
            const kt = baseT + delays[i];
            const accent = (i === 0) ? 1.0 : 0.84;
            const pitchMod = (i === 0) ? 1.0 : 0.94;
            const { dest, panner } = createPanBus(pan);

            // 遠距離のこもり感を出す共通ローパスフィルタ
            const lp = ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(r.lowpassHz, kt);
            lp.connect(dest);

            // 木扉の共鳴ボディ（三角波）
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(r.bodyStartHz * pitchMod, kt);
            osc.frequency.exponentialRampToValueAtTime(r.bodyEndHz * pitchMod, kt + r.bodyDur);

            gain.gain.setValueAtTime(safeExpVal(r.bodyGain * accent * sideFactor), kt);
            gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, kt + r.bodyDur);

            osc.connect(gain);
            gain.connect(lp);
            osc.onended = () => safeDisconnectAll([osc, gain, lp, panner]);
            osc.start(kt);
            osc.stop(kt + r.bodyDur + 0.02);

            // 指関節が木に当たる短いアタックノイズ
            if (noiseBuffer) {
                const nSrc = ctx.createBufferSource();
                nSrc.buffer = noiseBuffer;
                const nFilter = ctx.createBiquadFilter();
                nFilter.type = 'bandpass';
                nFilter.frequency.setValueAtTime(r.woodNoiseHz * pitchMod, kt);
                nFilter.Q.value = r.woodNoiseQ;

                const nGain = ctx.createGain();
                nGain.gain.setValueAtTime(safeExpVal(r.woodNoiseGain * accent * sideFactor), kt);
                nGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, kt + r.woodNoiseDur);

                nSrc.connect(nFilter);
                nFilter.connect(nGain);
                nGain.connect(lp);
                nSrc.onended = () => safeDisconnectAll([nSrc, nFilter, nGain]);
                nSrc.start(kt);
                nSrc.stop(kt + r.woodNoiseDur + 0.015);
            }
        }
    } catch (_) {}
}

/**
 * ============================================================================
 * 4. 化け物至近距離の1回限り息遣い・低唸り音（高優先・瞬間リアクション）
 * ============================================================================
 */

/**
 * 扉が開いたまま化け物が目の前へ迫った瞬間の湿った吐息＋低い喉鳴り（1体1回限り）
 * @param {number} [delaySec=0]
 * @param {number} [pan=0]
 */
export function playBreathClose(delaySec = 0, pan = 0) {
    const extra = audioEngine._getExtraPlayContext();
    if (!extra) return;
    if (!acquireHorrorSlot('breathClose', true)) return;

    const { ctx, noiseBuffer, createPanBus, getSideGainFactor, safeDisconnectAll, safeExpVal } = extra;
    const r = HORROR_SOUND_RECIPES.breathClose;
    const t0 = ctx.currentTime + Math.max(0, delaySec);
    const sideFactor = getSideGainFactor(t0);

    try {
        const { dest, panner } = createPanBus(pan);

        // レイヤー1：二重フォーマント（バンドパス2系統）による生々しいかすれ吐息
        if (noiseBuffer) {
            const nSrc = ctx.createBufferSource();
            nSrc.buffer = noiseBuffer;

            const f1 = ctx.createBiquadFilter();
            f1.type = 'bandpass';
            f1.frequency.setValueAtTime(r.formant1StartHz, t0);
            f1.frequency.exponentialRampToValueAtTime(r.formant1EndHz, t0 + r.dur);
            f1.Q.value = r.formant1Q;

            const f2 = ctx.createBiquadFilter();
            f2.type = 'bandpass';
            f2.frequency.setValueAtTime(r.formant2StartHz, t0);
            f2.frequency.exponentialRampToValueAtTime(r.formant2EndHz, t0 + r.dur);
            f2.Q.value = r.formant2Q;

            const g1 = ctx.createGain();
            const g2 = ctx.createGain();
            const peak1 = safeExpVal(r.breathGain * sideFactor);
            const peak2 = safeExpVal(r.breathGain * 0.55 * sideFactor);

            g1.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            g1.gain.linearRampToValueAtTime(peak1, t0 + 0.08);
            g1.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur);

            g2.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
            g2.gain.linearRampToValueAtTime(peak2, t0 + 0.06);
            g2.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur * 0.88);

            nSrc.connect(f1);
            nSrc.connect(f2);
            f1.connect(g1);
            f2.connect(g2);
            g1.connect(dest);
            g2.connect(dest);

            nSrc.onended = () => safeDisconnectAll([nSrc, f1, f2, g1, g2, panner]);
            nSrc.start(t0);
            nSrc.stop(t0 + r.dur + 0.025);
        }

        // レイヤー2：喉の奥から漏れる低い唸り（三角波＋ローパス）
        const tOsc = ctx.createOscillator();
        const tFilter = ctx.createBiquadFilter();
        const tGain = ctx.createGain();

        tOsc.type = 'triangle';
        tOsc.frequency.setValueAtTime(r.throatStartHz, t0);
        tOsc.frequency.exponentialRampToValueAtTime(r.throatEndHz, t0 + r.dur);

        tFilter.type = 'lowpass';
        tFilter.frequency.setValueAtTime(r.throatFilterHz, t0);

        tGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        tGain.gain.linearRampToValueAtTime(safeExpVal(r.throatGain * sideFactor), t0 + 0.07);
        tGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur);

        tOsc.connect(tFilter);
        tFilter.connect(tGain);
        tGain.connect(dest);
        tOsc.onended = () => safeDisconnectAll([tOsc, tFilter, tGain, noiseBuffer ? null : panner]);
        tOsc.start(t0);
        tOsc.stop(t0 + r.dur + 0.025);
    } catch (_) {}
}

/**
 * ============================================================================
 * 5. ガラス越し見守り時の微かな爪擦れ音（高優先・瞬間リアクション）
 * ============================================================================
 */

/**
 * 閉まった強化ガラス窓を爪先・指先でほんの一瞬だけかすめる微細な擦過音（ジリッ…サァッ… / 純音ゼロ・二重バンドパスノイズ）
 * @param {number} [delaySec=0]
 * @param {number} [pan=0]
 */
export function playGlassScratch(delaySec = 0, pan = 0) {
    const extra = audioEngine._getExtraPlayContext();
    if (!extra || !extra.noiseBuffer) return;
    if (!acquireHorrorSlot('glassScratch', true)) return;

    const { ctx, noiseBuffer, createPanBus, safeDisconnectAll, safeExpVal } = extra;
    const r = HORROR_SOUND_RECIPES.glassScratch;
    const t0 = ctx.currentTime + Math.max(0, delaySec);

    try {
        const { dest, panner } = createPanBus(pan);

        // 純音サイン波を使わず、二重バンドパスノイズのみで乾いた爪・指のガラス擦過音を合成
        const nSrc = ctx.createBufferSource();
        nSrc.buffer = noiseBuffer;

        // 帯域1：指先・爪の乾いた擦過ボディ（1480 → 1120Hz）
        const f1 = ctx.createBiquadFilter();
        f1.type = 'bandpass';
        f1.frequency.setValueAtTime(r.band1StartHz, t0);
        f1.frequency.exponentialRampToValueAtTime(r.band1EndHz, t0 + r.dur);
        f1.Q.value = r.band1Q;

        const g1 = ctx.createGain();
        g1.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        g1.gain.linearRampToValueAtTime(safeExpVal(r.band1Gain), t0 + 0.032);
        g1.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur);

        // 帯域2：ガラス表面をかすめる極細高域テクスチャ（2280 → 1820Hz）
        const f2 = ctx.createBiquadFilter();
        f2.type = 'bandpass';
        f2.frequency.setValueAtTime(r.band2StartHz, t0);
        f2.frequency.exponentialRampToValueAtTime(r.band2EndHz, t0 + r.dur * 0.86);
        f2.Q.value = r.band2Q;

        const g2 = ctx.createGain();
        g2.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        g2.gain.linearRampToValueAtTime(safeExpVal(r.band2Gain), t0 + 0.024);
        g2.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur * 0.88);

        nSrc.connect(f1);
        nSrc.connect(f2);
        f1.connect(g1);
        f2.connect(g2);
        g1.connect(dest);
        g2.connect(dest);

        nSrc.onended = () => safeDisconnectAll([nSrc, f1, f2, g1, g2, panner]);
        nSrc.start(t0);
        nSrc.stop(t0 + r.dur + 0.02);
    } catch (_) {}
}

/**
 * ============================================================================
 * 6. 最後球切れ時の静寂沈み込み音（高優先・瞬間リアクション）
 * ============================================================================
 */

/**
 * 最後の灯りが消えて闇へ落ちる瞬間の柔らかなサブベース下降音（92Hz → 44Hz / 球切れ音から +0.06s 想定）
 * @param {number} [delaySec=0]
 */
export function playSubSilenceDrop(delaySec = 0) {
    const extra = audioEngine._getExtraPlayContext();
    if (!extra) return;
    if (!acquireHorrorSlot('subSilenceDrop', true)) return;

    const { ctx, sfxBus, safeDisconnectAll, safeExpVal } = extra;
    const r = HORROR_SOUND_RECIPES.subSilenceDrop;
    const t0 = ctx.currentTime + Math.max(0, delaySec);

    try {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(r.filterHz, t0);
        filter.connect(sfxBus);

        // レイヤー1：空気が抜けるように沈み込む正弦波サブベース
        const subOsc = ctx.createOscillator();
        const subGain = ctx.createGain();
        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(r.subStartHz, t0);
        subOsc.frequency.exponentialRampToValueAtTime(r.subEndHz, t0 + r.dur);

        subGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        subGain.gain.linearRampToValueAtTime(safeExpVal(r.subGain), t0 + 0.05);
        subGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur);

        subOsc.connect(subGain);
        subGain.connect(filter);

        // レイヤー2：iPhoneスピーカーでも沈み込みを感じ取れる微弱倍音（三角波）
        const overOsc = ctx.createOscillator();
        const overGain = ctx.createGain();
        overOsc.type = 'triangle';
        overOsc.frequency.setValueAtTime(r.overStartHz, t0);
        overOsc.frequency.exponentialRampToValueAtTime(r.overEndHz, t0 + r.dur * 0.85);

        overGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0);
        overGain.gain.linearRampToValueAtTime(safeExpVal(r.overGain), t0 + 0.045);
        overGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.dur * 0.9);

        overOsc.connect(overGain);
        overGain.connect(filter);

        let cleaned = false;
        const cleanup = () => {
            if (cleaned) return;
            cleaned = true;
            safeDisconnectAll([subOsc, subGain, overOsc, overGain, filter]);
        };
        subOsc.onended = cleanup;

        subOsc.start(t0);
        overOsc.start(t0);
        subOsc.stop(t0 + r.dur + 0.03);
        overOsc.stop(t0 + r.dur + 0.03);
    } catch (_) {}
}

/**
 * ============================================================================
 * 7. 乗り遅れ人間の暗転消滅演出音（高優先・瞬間リアクション）
 * ============================================================================
 */

/**
 * 閉まった強化ガラスの向こう側でこもって響く鈍い衝撃＋暗闇へ遠ざかる掠れ声風ノイズ
 * @param {number} [delaySec=0]
 * @param {number} [pan=0]
 */
export function playLeftBehindFate(delaySec = 0, pan = 0) {
    const extra = audioEngine._getExtraPlayContext();
    if (!extra) return;
    if (!acquireHorrorSlot('leftBehindFate', true)) return;

    const { ctx, noiseBuffer, createPanBus, safeDisconnectAll, safeExpVal } = extra;
    const r = HORROR_SOUND_RECIPES.leftBehindFate;
    const t0 = ctx.currentTime + Math.max(0, delaySec);

    try {
        const { dest, panner } = createPanBus(pan);

        // ガラス越しにこもった鈍い衝撃用の共通ローパス（420Hz）
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(r.lowpassHz, t0);
        lp.connect(dest);

        // レイヤー1：ガラス越しに伝わる鈍い衝撃ボディ（三角波 115 → 44Hz）
        const bodyOsc = ctx.createOscillator();
        const bodyGain = ctx.createGain();
        bodyOsc.type = 'triangle';
        bodyOsc.frequency.setValueAtTime(r.bodyStartHz, t0);
        bodyOsc.frequency.exponentialRampToValueAtTime(r.bodyEndHz, t0 + r.bodyDur);

        bodyGain.gain.setValueAtTime(safeExpVal(r.bodyGain), t0);
        bodyGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.bodyDur);

        bodyOsc.connect(bodyGain);
        bodyGain.connect(lp);
        bodyOsc.onended = () => safeDisconnectAll([bodyOsc, bodyGain, lp, noiseBuffer ? null : panner]);
        bodyOsc.start(t0);
        bodyOsc.stop(t0 + r.bodyDur + 0.025);

        if (noiseBuffer) {
            // レイヤー2：こもった転倒・掴み衝撃ノイズ（280Hz バンドパス → 420Hz LPF）
            const thudSrc = ctx.createBufferSource();
            thudSrc.buffer = noiseBuffer;
            const thudFilter = ctx.createBiquadFilter();
            thudFilter.type = 'bandpass';
            thudFilter.frequency.setValueAtTime(r.thudNoiseHz, t0);
            thudFilter.Q.value = r.thudQ;

            const thudGain = ctx.createGain();
            thudGain.gain.setValueAtTime(safeExpVal(r.thudGain), t0);
            thudGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, t0 + r.thudDur);

            thudSrc.connect(thudFilter);
            thudFilter.connect(thudGain);
            thudGain.connect(lp);
            thudSrc.onended = () => safeDisconnectAll([thudSrc, thudFilter, thudGain]);
            thudSrc.start(t0);
            thudSrc.stop(t0 + r.thudDur + 0.02);

            // レイヤー3：暗闇へ引きずられ遠ざかる掠れ声風ノイズ（最長終了ノードで panner を解放）
            const dt = t0 + r.dragDelaySec;
            const dragSrc = ctx.createBufferSource();
            dragSrc.buffer = noiseBuffer;
            const dragFilter = ctx.createBiquadFilter();
            dragFilter.type = 'bandpass';
            dragFilter.frequency.setValueAtTime(r.dragStartHz, dt);
            dragFilter.frequency.exponentialRampToValueAtTime(r.dragEndHz, dt + r.dragDur);
            dragFilter.Q.value = r.dragQ;

            const dragGain = ctx.createGain();
            dragGain.gain.setValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, dt);
            dragGain.gain.linearRampToValueAtTime(safeExpVal(r.dragGain), dt + 0.045);
            dragGain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.MIN_EXP_GAIN, dt + r.dragDur);

            dragSrc.connect(dragFilter);
            dragFilter.connect(dragGain);
            dragGain.connect(dest);
            dragSrc.onended = () => safeDisconnectAll([dragSrc, dragFilter, dragGain, panner]);
            dragSrc.start(dt);
            dragSrc.stop(dt + r.dragDur + 0.025);
        }
    } catch (_) {}
}

/** 要所ホラー効果音APIまとめオブジェクト（simulation.js からの参照用） */
export const audioHorror = Object.freeze({
    resetHorrorAudioCooldowns,
    playCableGroan,
    playArrivalChill,
    playFarKnock,
    playBreathClose,
    playGlassScratch,
    playSubSilenceDrop,
    playLeftBehindFate
});