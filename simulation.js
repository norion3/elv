/**
 * simulation.js
 * @version v28.0 (Audio Impact Polish & Clear List Scroll Lock - Phase 6)
 * @changes
 *   - [v28.0] updateEntities() 内の壁破り怪物(REAL_BREAKER)関連の3行のみ更新：破断時シェイクを shakeTime 0.26 → 0.34 / shakeMagnitude 7.5 → 10.0 へ引き上げ（OPEN中の「閉」ボタン操作保護のため triggerViewportShake() は非呼び出し・通常ガラス激突 11 未満の階層を維持）、および上壁破り着地時 playDropThud() の proximity 下限を 0.30 → 0.55 へ補正（DROP_LURKER およびその他すべての進行・判定・音響ロジックは完全無変更）
 *   - [v27.0] (Lower Floor Polish, RealBreaker Speed & Mimic Timing - Phase 3)
 *            - 壁破り怪物(REAL_BREAKER)の速度引き上げ(speed: 0.40 → 0.50)へ位相同期・軌道補正する3定数のみ更新：横ドア合流係数 laneMergeRate を 5.5 → 6.5、歩行アニメ角速度 phaseRate を 11.6 → 13.5（4.297歩/秒・足音との誤差0.07%）、足音テンポ stepRate を 9.2 → 8.6（4.30歩/秒・1歩0.233s）（その他すべての進行・判定・音響ロジックは完全無変更）
 *   - [v25.0] (Dual Blackout Floors, Real Duo & Deep Floor Polish - Phase 3)
 *            - 案B採用により照明・電灯制御は現行 SEQUENTIAL_OUT のまま完全無変更とし、全23停車階化(FLOOR_NUMBERS拡張)に伴い移動中鉄索軋み音 shouldPlayCableGroanThisMove の発火条件を floorDiff >= 3 → floorDiff >= 2 へ同期（2階差移動 0.84s でも到着ベル 80ms 前に軋み音完了・節目 idx 5/9/14/18 の4回鳴動を完全維持／その他すべての進行・判定・音響ロジックは完全無変更）
 *   - [v24.0] (RealBreaker Rush Speed & Phase-Synced Motion - Phase 4)
 *            - 壁破り怪物(REAL_BREAKER)の猛突進リバランスとして、BREAKER_DOOR_STUN_SEC を 0.32 → 0.14、BREAKER_UPPER_FALL_SEC を 0.36 → 0.30 へ短縮
 *            - REAL_BREAKER の横ドア合流係数を 3.2 → 5.5 へ引き上げ、ドア粉砕直後に廊下中央寄りへ勢いよく飛び出す軌道へ補正
 *            - REAL_BREAKER の phaseRate を 8.5 → 11.6（足音と100%位相同期）、stepRate を 6.2 → 9.2（3.68歩/秒の重量級連続足音）へ更新（その他すべての進行・判定・音響ロジックは完全無変更）
 *   - [v22.0] (Wall-Breaker Monster, Unbiased Random & Audio Polish - Phase 8)
 *            - 5体目のリアル怪物(ENTITY_KIND.REAL_BREAKER)専用の出現分岐を SIDE_DOOR_CONFIG 分岐より前に配置して横ドア軋み音の誤爆を完全防止し、横ドア瞬間全開・audioExtra.playWallBreach() 発火・生々しい建物振動シェイク(time:0.26 / mag:7.5)を実装
 *            - REAL_BREAKER の破壊出現ステートマシン(breaching：横ドア粉砕 0.32s 踏み込み / 上壁ぶち破り 0.36s 重力落下→着地 audioExtra.playDropThud → chase 猛追)、重い巨体歩幅(stepRate: 6.2)、isBreathCloseKind() 連携、hitGlass 時強制着地＆強シェイク(14)、および専用ジャンプスケア JUMPSCARE_STYLE.REAL_WALL_CRUSH(0.95s 無音カット同期・shakeMagnitude: 16)を追加
 *            - 2体同時 BANG 時の2回目自動激突連打をフロア全体最大1回(sc.multiBangExtraFired)へ整理し、左右揃い踏みの迫力を保ちつつ4連発の騒がしさを解消（単体 BANG・人間ノック・その他全ロジックは完全無変更）
 *   - [v20.0] (Ambush Audio, Shoulder Chase Visibility & Blackout Silence Polish - Phase 4)
 *            - 乗り遅れ暗転中(directorPacing.isAmbushBlackout(sc))は updateEntities()・updateDoorFeints() を先頭で一括凍結し、暗転中への移動・落下・変貌・予兆音・足音・2体目連打/爪擦れ・ドアバタン音漏れを完全遮断
 *            - updateFloorLamps() は暗転中・無音のタメ区間(isAmbushBlackout / isAmbushSilenceHold)のみ SEQUENTIAL_OUT / PASS_OUT の新規球切れを抑止しつつ、末尾の setLampHumLevel() を毎フレーム実行して暗転時の蛍光灯ハム完全無音化＆明転時自動復帰を保証
 *            - updateEntities() にて directorPacing.isAmbushCueMuted(sc)(0.25s〜)で化け物固有予兆音4種を抑止して余韻の無音タメ浸食を根絶し、directorPacing.isAmbushSilenceHold(sc)(0.70s〜0.95s)で足音を抑止して 250ms の完全静寂のタメを 100% 保護（その他の進行・判定・音響ロジックは完全無変更）
 *   - [v18.0] (Horror Pacing, Foley Audio & Left-Behind Ambush - Phase 5)
 *            - 新規演出ディレクターモジュール(director_pacing.js)を Promise.all へ並列ロードし、従来の POST_CLOSE 終了判定(shouldFinishPostClose)・閉鎖後接近速度＆追撃クランプ(getPostCloseEffectiveSpeed / clampAmbushAttackerDepth)・乗り遅れ演出(prepareLeftBehindAmbush / updateLeftBehindAmbush / shouldSuppressHumanSecondKnock)・到着初動静寂(shouldSuppressArrivalFootstep)をすべて directorPacing へ委譲（既存ロジック整理によりファイル肥大化を防止）
 *            - computeLampHumLevel() へ worldState.lightIntensity <= 0.05 時の即時 0 返却ガードを追加し、乗り遅れ暗転中の蛍光灯環境ハム無音化＆明転時自動復帰を updateFloorLamps() と競合ゼロで同期（その他の進行・判定・音響ロジックは完全無変更）
 *   - [v17.0] (Left-Behind Fate, Deep Floor Atmosphere & Chase Variations - Phase 4)
 *            - 乗り遅れ人間の暗転消滅演出を実装：停車・閉鎖観察中(POST_CLOSE / CLOSING)に人間が hitGlassTime >= 0.44s(2回目ノック 0.48s より手前)へ到達した瞬間、0.18s の廊下ブラックアウト(lightIntensity = 0.03)＋audioHorror.playLeftBehindFate() 発火＋外に残った出現済み人間の takenAway = true 化＋明転時の下部文 '……外で何かが起きました' 切替を実行（takenAway 個体の更新・ノックを即スキップし、該当階のみ shouldFinishPostClose() の余韻 0.74s / ハード上限 2.55s を動的確保）
 *            - 深層階環境演出として、30F 以下かつ targetFloor > 1 の MOVING 中に 25% 確率で movingElapsed 0.20s〜0.34s の一瞬照明チカつきを追加し、beginMovingToNextFloor() および arriveAtFloor() 全分岐(1Fクリア含む)での lightIntensity = 1.0 リセットを厳密保証（その他の進行・判定・音響ロジックは完全無変更）
 *   - [v14.0] (Realistic Elevator Door Audio - Phase 3)
 *            - requestCloseDoor() にて clamp(worldState.doorOpen, 0.18, 1.0) を audioEngine.playDoorSlide() の第3引数へ渡し、OPENING 途中キャンセル閉鎖時の映像と「ドスン…ガタン」閉鎖音の完全物理同期を実装
 *            - arriveAtFloor() の1階クリア開放時のみ audioEngine.playDoorSlide(true, 0.08, 1.65) を渡して 0.85s のゆっくり開放へ同期（通常停車階およびその他全ロジックは完全無変更）
 *   - [v13.0] (Mimic Reveal Timing & Tension Rebalance - Phase 3)
 *            - 擬態4種(mimic / spiralMimic / realMimic / realWomanMimic)の至近距離変貌に合わせて、変貌タメ revealTimer を 0.24s(POST_CLOSE中は0s・さらにCLOSING→POST_CLOSE遷移時の残留revealTimerも即0クリアするガードを追加)、変貌後速度 ent.speed を 0.25 → 0.27、変貌時シェイク shakeMagnitude を 5 → 6.5 へ最適化
 *            - 至近距離変貌時の 0ms 音響衝突を防止するため、isBreathCloseKind() から擬態4種を除外し、変貌直後に worldState.heartbeatTimer = Math.max(worldState.heartbeatTimer, 0.24) で心拍音を遅延分離（その他の進行・判定・音響ロジックは完全無変更）
 *   - [v10.0] (Real Woman & Real Woman Mimic Pair - Phase 6)
 *            - isMimicKind() へ ENTITY_KIND.REAL_WOMAN_MIMIC を追加（shouldPlayArrivalChill() の擬態系除外および変貌後 isBreathCloseKind() へ自動連動）し、変貌時は playTransformHorror を鳴らさず audioExtra.playRealWomanMorph(0, pan) を単独再生(0ms重複衝突防止)かつ revealTimer: 0.30s で制御するよう分岐
 *            - updateEntities() の足音マップへ ENTITY_KIND.REAL_WOMAN → ENTITY_KIND.HUMAN を追加(変貌前 REAL_WOMAN_MIMIC と完全同一の靴音へ統一)し、変貌後 ENTITY_KIND.REAL_WOMAN_MIMIC を無音接近(足音除外)へ追加
 *            - triggerJumpscare() へ専用ジャンプスケア JUMPSCARE_STYLE.REAL_WOMAN_SMILE(0.96s無音カット同期・shakeTime: 0.96 / shakeMagnitude: 11)のシェイク強度連携を追加
 *   - [v9.0] (Plan 1: Horror Audio & Balance Polish - Phase 4)
 *            - playGlassScratch() の発火対象を窓に手・体を近づける3種(ENTITY_KIND.REAL_MONSTER / ENTITY_KIND.REAL_HOOD / ENTITY_KIND.TALL)限定へ絞り込み(isGlassScratchKind 追加・1周8回→3回)
 *            - playBreathClose() の発火深度を depth <= 0.34 → 0.42 へ調整し、変貌音との衝突を避けつつ至近距離の息遣い発火機会を適正化
 *            - onEntityHitGlass() にて ENTITY_KIND.REAL_MIMIC ガラス激突時のヒビ高さ baseOffsetY を 0.48(顔ど真ん中)へ同期
 *   - [v8.0] (Horror Spot SFX audio_horror.js & Mid #12 Separation - Phase 4)
 *            - 要所ホラー効果音モジュール(audio_horror.js)を import.meta.url クエリ自動伝播(_Q)の Promise.all 並列ロードへ追加し、startNewRun() にてクールダウン＆移動軋みフラグを安全リセット
 *            - 6箇所の厳密ガード付きピンポイント恐怖音発火制御を追加：
 *              ① MOVING 中は floorDiff >= 3 の中盤〜終盤節目階(idx 5/9/14/18)のみ movingElapsed >= 0.14s で audioHorror.playCableGroan を1回発火（到着ベル前 +240ms 余裕で終了）
 *              ② arriveAtFloor() にて擬態系(mimic / spiralMimic / realMimic)を完全除外した危険階(RED_EMERGENCY / BLACKOUT_FLICKER / REAL_HOOD)のみ +0.26s 遅延で audioHorror.playArrivalChill を発火
 *              ③ updateFarKnock() を追加し、対象3階(#4/#7/#19)の静寂タイミングで audioHorror.playFarKnock をステレオ定位発火
 *              ④ updateEntities() にて扉開放中(OPEN / OPENING)かつ口喉系7種(crawler / tall / ceiling / 着地後 dropLurker / 変貌後 mimic・spiralMimic・realMimic)が depth <= 0.34 到達時に1体1回限り audioHorror.playBreathClose を発火
 *              ⑤ updateEntities() にて停車・閉鎖観察中(POST_CLOSE / CLOSING)限定で stare 型化け物の hitGlassTime >= 0.36s 到達時に1体1回限り audioHorror.playGlassScratch を発火
 *              ⑥ updateFloorLamps() にて SEQUENTIAL_OUT 3本目消灯(lampIdx === 1)または PASS_OUT 手前消灯(lampIdx === 0)の +0.06s 後に audioHorror.playSubSilenceDrop を発火
 *   - [v7.0] (Plan A: Real Mimic & Real Human + realHood Polish - Phase 8)
 *            - isMimicKind() へ ENTITY_KIND.REAL_MIMIC を追加し、変貌時は playTransformHorror を鳴らさず audioExtra.playRealMimicMorph(0, pan) を単独再生(0ms重複衝突防止)かつ revealTimer: 0.30s で制御するよう分岐
 *            - onEntityHitGlass() へ REAL_MIMIC ガラス激突時のシェイク強度(shakeTime: 0.44 / shakeMagnitude: 12)を追加
 *            - updateEntities() の足音マップへ ENTITY_KIND.REAL_HUMAN → ENTITY_KIND.HUMAN を追加し、変貌前 REAL_MIMIC と完全同一の靴音へ統一
 *            - triggerJumpscare() へ専用ジャンプスケア JUMPSCARE_STYLE.REAL_JAW_SPLIT(0.94s無音カット同期・shakeTime: 0.94 / shakeMagnitude: 13)を追加し、REAL_HOOD_PEEK の shakeTime を 0.90s → 1.02s へ同期延長
 *   - [v6.0] (Candidate A: Second Real Monster realHood & v5.0 Polish - Phase 7)
 *            - 2体目のリアル怪物(realHood: 布を被った化け物)の無音接近(足音除外)および接近時の布擦れ＆湿った吐息気配音(audioExtra.playClothWhisper)発火制御を updateEntities() へ追加
 *            - triggerJumpscare() へ専用ジャンプスケア JUMPSCARE_STYLE.REAL_HOOD_PEEK(0.90s無音カット同期・shakeTime: 0.90 / shakeMagnitude: 7)のシェイク強度連携を追加
 *            - 実機動画(00:41)で確認されたゲームオーバー裏の下部メッセージ残留対策として、triggerJumpscare() にて worldState.hud.hintText = '化け物が侵入しました…' を更新するよう修正
 *   - [v5.0] (Plan A: Real Icon Monster - Phase 6)
 *            - 1匹だけのリアル怪物(realMonster: 異質な化け物)の無音接近(足音除外)および接近時の監視カメラ低周波気配音(audioExtra.playRealPresence)発火制御を updateEntities() へ追加
 *            - triggerJumpscare() へ専用ジャンプスケア JUMPSCARE_STYLE.REAL_STARE(0.86s無音カット同期・監視カメラ震え shakeTime: 0.86 / shakeMagnitude: 8)のシェイク強度連携を追加
 *   - [v4.0] (New Monsters: Drop Lurker & Sprinter - Phase 7)
 *            - 拡張音響モジュール(audio_extra.js)を import.meta.url クエリ自動伝播(_Q)の Promise.all 並列ロードへ追加
 *            - dropLurker(天井から落ちる化け物)の3段階落下ステートマシン(cling: 天井潜伏＋天井軋み音 → dropping: 重力落下＋床着地衝撃音＆小シェイク → rush: 床這い突進)および hitGlass 到達時の強制着地保証(dropPhase='rush', dropYRatio=1)を実装
 *            - sprinter(疾走する化け物)の高速アニメーション・連続ダッシュ足音(stepRate: 14.5 / audioExtra.playSprintFootstep)・ガラス激突時の強シェイク(shakeMagnitude: 14)を実装
 *            - triggerJumpscare へ新2系統ジャンプスケア(CEILING_DROP / SPEED_BLUR)のシェイク強度連携を追加
 *   - [v3.0] (Real-Device Polish & Central Cache Buster - Phase 6)
 *            - constants.js / world_state.js / audio.js / scenarios.js の参照を import.meta.url クエリ自動伝播(_Q + Promise.all)へ移行し、今後の手動 ?v= 更新を永久に不要化
 *            - onEntityHitGlass() にて glassSide('left'/'right') とガラス窓中央目標レーン(glassTargetLane：通常±0.33 / tall±0.39)を確定保存し、hitGlass 後の滑らかレーン補間により横ワープ防止および描画・ヒビ・ステレオ定位の左右100%一致を実装
 *            - POST_CLOSE 終了判定を「接近個体のガラス到達後 0.70s 観察余韻（ハード上限 1.95s）」のハイブリッド判定へ刷新し、stare/bang 別の閉鎖後接近加速と合わせて到達前発車・無駄待ちを解消
 *            - splitShadow の縦裂け進行度計算を monsters.js(v3.0) に合わせて開始深度 0.82(/0.44) へ同期
 *   - [v2.0] (5-Axis Horror Expansion - Phase 6)
 *            - 全モジュール統一キャッシュバスターに伴い constants.js / world_state.js / audio.js / scenarios.js の参照を ?v=2 へ更新
 *            - 4本蛍光灯の個別制御(updateFloorLamps：allOn / farOut / midDead / sequentialOut / passOut / singleFlicker)および球切れ破裂音・蛍光灯環境ハム音量連動を実装
 *            - 誰も出ない部屋ドアが勝手に開閉するフェイント駆動(updateDoorFeints：ステレオ軋み音＆バタン閉鎖音付き)を実装
 *            - 新化け物3種(hatWoman / spiralMimic / splitShadow)の移動・擬態変貌・顔裂け進行度・固有予兆音(playPopopo / playVoidDrone)および左右ステレオパン連携を実装
 *            - ガラス閉鎖時の挙動を「叩きつけ(bang)」と「静かに見守る(stare：playGlassStare・ヒビ/シェイクなし静止凝視)」へ分岐
 *            - triggerJumpscare にて化け物別の6系統ゲームオーバー音(MONSTER_JUMPSCARE_STYLE)および演出系統別シェイク強度の連携を実装
 *   - [v1.0] (Initial Modular Architecture - Phase 6)
 *            - GRAVITYマスター設計書(v5.2.0)準拠のTier 3ゲーム進行・物理・判定モジュールを新規作成
 *            - 60Hz固定タイムステップ更新(stepSimulation)・仮想時計(simTimeMs)進行・開始待機ガード(isWaitingStart)を実装
 *            - setTimeoutを完全廃止し、ジャンプスケア＆1階脱出クリアの余韻遷移をメインループdt駆動へ統一
 *            - 同時発生主役音のWeb Audioクロック遅延分離・POST_CLOSE突進境界(0.55)整合・GCゼロ集計を実装
 *
 * 責務：ゲーム開始・階移動・到着・扉開閉・照明/電灯個別制御・ドアフェイント・遠方ノック・要所ホラー音連携・エンティティ移動・破壊＆落下＆疾走挙動・擬態変貌・鉄壁防御＆ガラス演出・directorPacing連携・救助/終了判定
 */

const _Q = new URL(import.meta.url).search;
const [
    {
        ENTITY_KIND,
        GAME_CONFIG,
        GAME_STATE,
        GLASS_BEHAVIOR,
        JUMPSCARE_STYLE,
        LAMP_DEPTHS,
        LAMP_PATTERN,
        LIGHT_MODE,
        MONSTER_JUMPSCARE_STYLE,
        SIDE_DOOR_CONFIG,
        TIMING,
        clamp
    },
    {
        worldState,
        addGlassImpact,
        clearGlassImpacts,
        enqueueRescueToast,
        requestRedraw,
        resetFloorLamps,
        resetWorldState,
        setScenariosInPlace,
        triggerViewportShake
    },
    { audioEngine },
    { audioExtra },
    { audioHorror },
    { directorPacing },
    { generateRunScenarios }
] = await Promise.all([
    import(`./constants.js${_Q}`),
    import(`./world_state.js${_Q}`),
    import(`./audio.js${_Q}`),
    import(`./audio_extra.js${_Q}`),
    import(`./audio_horror.js${_Q}`),
    import(`./director_pacing.js${_Q}`),
    import(`./scenarios.js${_Q}`)
]);

/** 順次消灯（sequentialOut）の発火スケジュール（奥 index 3 → 2 → 1） */
const SEQUENTIAL_OUT_STEPS = Object.freeze([
    Object.freeze({ time: 0.60, lampIdx: 3 }),
    Object.freeze({ time: 1.30, lampIdx: 2 }),
    Object.freeze({ time: 2.00, lampIdx: 1 })
]);

/** REAL_BREAKER の破壊出現所要時間（横ドア破り踏み込み / 上壁ぶち破り重力落下） */
const BREAKER_DOOR_STUN_SEC = 0.14;
const BREAKER_UPPER_FALL_SEC = 0.30;

/** 蛍光灯環境ハムの前回送信レベル（不要なAudioParam連続スケジュール防止用） */
let lastSentLampHumLevel = -1;

/** 移動中の鉄索軋み音（floorDiff >= 2 の節目階のみ1回発火）管理フラグ */
let shouldPlayCableGroanThisMove = false;
let cableGroanPlayedThisMove = false;

/** 30F以下移動中の一瞬照明チカつき演出フラグ（1Fクリア移動は完全除外） */
let shouldFlickerThisMove = false;

/**
 * 擬態系（人間に化けて近づく化け物）かどうかを判定する
 * @param {string} kind
 * @returns {boolean}
 */
function isMimicKind(kind) {
    return (
        kind === ENTITY_KIND.MIMIC ||
        kind === ENTITY_KIND.SPIRAL_MIMIC ||
        kind === ENTITY_KIND.REAL_MIMIC ||
        kind === ENTITY_KIND.REAL_WOMAN_MIMIC
    );
}

/**
 * 到着時の冷気残響音（playArrivalChill）を鳴らすべき危険フロアかを判定する
 * - 擬態系（mimic / spiralMimic / realMimic / realWomanMimic）が含まれる階は心理戦ネタバレ防止のため完全除外
 * - 視覚的に異常が確定している非常灯・暗闇点滅・布フード単体階のみ対象
 * @param {object|null} scenario
 * @returns {boolean}
 */
function shouldPlayArrivalChill(scenario) {
    if (!scenario) return false;
    const entities = scenario.entities;
    let hasRealHood = false;

    if (Array.isArray(entities)) {
        for (let i = 0; i < entities.length; i++) {
            const k = entities[i].kind;
            if (isMimicKind(k)) return false;
            if (k === ENTITY_KIND.REAL_HOOD) hasRealHood = true;
        }
    }

    return (
        hasRealHood ||
        scenario.lightMode === LIGHT_MODE.RED_EMERGENCY ||
        scenario.lightMode === LIGHT_MODE.BLACKOUT_FLICKER
    );
}

/**
 * 至近距離1回限り息遣い音（playBreathClose）の対象エンティティかを判定する
 * - 口・喉があり接近息遣いが映える系統（固有音4種および至近距離変貌音を持つ擬態4種とは重複させない）
 * @param {object} ent
 * @returns {boolean}
 */
function isBreathCloseKind(ent) {
    if (!ent || !ent.isMonster) return false;
    const k = ent.kind;
    if (k === ENTITY_KIND.CRAWLER || k === ENTITY_KIND.TALL || k === ENTITY_KIND.CEILING) {
        return true;
    }
    if (k === ENTITY_KIND.DROP_LURKER) {
        return ent.dropPhase === 'rush';
    }
    if (k === ENTITY_KIND.REAL_BREAKER) {
        return ent.breachPhase === 'chase';
    }
    return false;
}

/**
 * ガラス越し見守り時の爪擦れ音（playGlassScratch）の対象エンティティかを判定する
 * - 窓に手・体を近づける3種（realMonster / realHood / tall）のみに限定（1周3回）
 * @param {string} kind
 * @returns {boolean}
 */
function isGlassScratchKind(kind) {
    return (
        kind === ENTITY_KIND.REAL_MONSTER ||
        kind === ENTITY_KIND.REAL_HOOD ||
        kind === ENTITY_KIND.TALL
    );
}

/**
 * エンティティの横位置 lane(-0.52..0.52) からステレオ定位パン(-0.75..0.75)を算出する
 * @param {number} lane
 * @returns {number}
 */
function calcPanFromLane(lane) {
    return clamp((Number.isFinite(lane) ? lane : 0) * 1.15, -0.75, 0.75);
}

/**
 * 部屋ドアキーからステレオ定位パンを算出する
 * @param {string} doorKey
 * @returns {number}
 */
function calcPanFromDoor(doorKey) {
    const cfg = SIDE_DOOR_CONFIG[doorKey];
    return cfg ? calcPanFromLane(cfg.lane) : 0;
}

/**
 * 現在の4本蛍光灯と全体照明から環境ハムの実効レベル(0..1)を算出する
 * - 暗転演出中(lightIntensity <= 0.05)は即座に 0 を返し完全静寂を作る
 * @returns {number}
 */
function computeLampHumLevel() {
    if (worldState.lightIntensity <= 0.05) return 0;
    const states = worldState.lampStates;
    const avgLamp = (states[0] + states[1] + states[2] + states[3]) * 0.25;
    const baseLight = clamp(worldState.lightIntensity, 0.1, 1.0);
    return clamp(avgLamp * baseLight, 0, 1);
}

/**
 * ガラス到達時の左右窓側('left'|'right')を確定する
 * - 明確な左右レーンがある場合はその側を使用
 * - 中央レーン(約0)の場合は、同フロアで既にガラス到達済みの別個体と反対側を優先しつつ左右分散
 * @param {object} ent
 * @param {object|null} sc
 * @returns {'left'|'right'}
 */
function resolveGlassSide(ent, sc) {
    if (ent.glassSide === 'left' || ent.glassSide === 'right') {
        return ent.glassSide;
    }
    if (ent.lane < -0.015) return 'left';
    if (ent.lane > 0.015) return 'right';

    if (sc && sc.entities) {
        let leftCount = 0;
        let rightCount = 0;
        const entities = sc.entities;
        for (let i = 0; i < entities.length; i++) {
            const other = entities[i];
            if (other === ent || !other.hitGlass) continue;
            if (other.glassSide === 'left') leftCount++;
            else if (other.glassSide === 'right') rightCount++;
        }
        if (leftCount > rightCount) return 'right';
        if (rightCount > leftCount) return 'left';
    }

    return ((((ent.phase * 100) | 0) & 1) === 0) ? 'left' : 'right';
}

/**
 * 新しいプレイ（50階→1階）を開始する
 * - 一元パージ関数(resetWorldState)で全状態・配列・プールを初期化してから開始
 */
export function startNewRun() {
    audioEngine.stopAllLoops();
    audioHorror.resetHorrorAudioCooldowns();
    lastSentLampHumLevel = -1;
    shouldPlayCableGroanThisMove = false;
    cableGroanPlayedThisMove = false;
    shouldFlickerThisMove = false;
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
    // クリック音とスライド音の0ms衝突を避けるため40msクロック遅延分離（現在の扉開度へ物理同期）
    audioEngine.playDoorSlide(false, 0.04, clamp(worldState.doorOpen, 0.18, 1.0));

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
    // 停車階の蛍光灯ハムを確実に停止
    audioEngine.stopLampHum();
    lastSentLampHumLevel = -1;

    // 直前の階の廊下＆張り付いた怪異を、降下開始時にガラス越しに上へ流し去るため退避
    worldState.prevScenario = worldState.currentScenario;
    worldState.scenarioIdx++;
    worldState.state = GAME_STATE.MOVING;
    worldState.stateTimer = 0;
    worldState.movingElapsed = 0;
    worldState.shaftScrollY = 0;
    worldState.floorMoveAccum = 0;
    worldState.doorOpen = 0;
    worldState.lightIntensity = 1.0;
    worldState.isStaticRest = false;

    const hasNextScenario = worldState.scenarioIdx < worldState.scenarios.length;
    const targetFloor = hasNextScenario
        ? worldState.scenarios[worldState.scenarioIdx].floor
        : GAME_CONFIG.GOAL_FLOOR;
    worldState.targetFloor = targetFloor;

    // 2〜3階差移動(総所要 0.84s〜1.12s)の中盤〜終盤節目(4回)のみ移動中ワイヤー軋みを予約（到着ベル前に完全終了）
    const floorDiff = worldState.currentDisplayFloor - targetFloor;
    const idx = worldState.scenarioIdx;
    shouldPlayCableGroanThisMove =
        (floorDiff >= 2) &&
        (idx === 5 || idx === 9 || idx === 14 || idx === 18);
    cableGroanPlayedThisMove = false;

    // 30F以下かつ1F到着移動以外で25%確率の一瞬照明チカつき演出を予約
    shouldFlickerThisMove =
        (worldState.currentDisplayFloor <= 30) &&
        (targetFloor > GAME_CONFIG.GOAL_FLOOR) &&
        (Math.random() < 0.25);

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
    audioEngine.stopLampHum();
    lastSentLampHumLevel = -1;
    shouldPlayCableGroanThisMove = false;
    cableGroanPlayedThisMove = false;
    shouldFlickerThisMove = false;
    worldState.lightIntensity = 1.0;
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

        // 到着ベル→扉スライド(0.85s ゆっくり開放同期)→安堵コードをWeb Audioクロックで分離再生
        audioEngine.playDoorSlide(true, 0.08, 1.65);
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
    resetFloorLamps(scenario.lampPattern);

    worldState.state = GAME_STATE.OPENING;
    worldState.stateTimer = 0;
    worldState.openElapsed = 0;
    worldState.heartbeatTimer = 0;
    clearGlassImpacts();

    // 到着ベル直後に扉スライド音を重ねずに分離再生＆蛍光灯環境ハム開始
    audioEngine.playDoorSlide(true, 0.08);
    if (shouldPlayArrivalChill(scenario)) {
        audioHorror.playArrivalChill(0.26);
    }
    const initialHum = computeLampHumLevel();
    lastSentLampHumLevel = initialHum;
    audioEngine.startLampHum(initialHum);

    worldState.hud.closeBtnEnabled = true;
    worldState.hud.lampMode = 'open';
    worldState.hud.hintText = '人間を乗せて「閉」を押す';
    requestRedraw();
}

/**
 * 化け物がエレベーター内へ侵入した瞬間の13系統ジャンプスケア開始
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
    worldState.hud.hintText = '化け物が侵入しました…';

    audioEngine.stopElevatorHum();
    audioEngine.stopLampHum();
    lastSentLampHumLevel = -1;

    const style = MONSTER_JUMPSCARE_STYLE[entity.kind] || JUMPSCARE_STYLE.BITE;
    audioEngine.playJumpscare(0, style);

    // 演出系統に応じた画面シェイク強度（静の恐怖は控えめ、落下・高速・破壊・襲撃系は強振動）
    if (style === JUMPSCARE_STYLE.PALE_SMILE) {
        worldState.shakeTime = 0.25;
        worldState.shakeMagnitude = 4;
    } else if (style === JUMPSCARE_STYLE.BLACKOUT_PEEK) {
        worldState.shakeTime = 0.45;
        worldState.shakeMagnitude = 7;
    } else if (style === JUMPSCARE_STYLE.REAL_STARE) {
        worldState.shakeTime = 0.86;
        worldState.shakeMagnitude = 8;
    } else if (style === JUMPSCARE_STYLE.REAL_HOOD_PEEK) {
        worldState.shakeTime = 1.02;
        worldState.shakeMagnitude = 7;
    } else if (style === JUMPSCARE_STYLE.REAL_JAW_SPLIT) {
        worldState.shakeTime = 0.94;
        worldState.shakeMagnitude = 13;
    } else if (style === JUMPSCARE_STYLE.REAL_WOMAN_SMILE) {
        worldState.shakeTime = 0.96;
        worldState.shakeMagnitude = 11;
    } else if (style === JUMPSCARE_STYLE.REAL_WALL_CRUSH) {
        worldState.shakeTime = 0.95;
        worldState.shakeMagnitude = 16;
    } else if (style === JUMPSCARE_STYLE.CEILING_DROP) {
        worldState.shakeTime = 1.05;
        worldState.shakeMagnitude = 18;
    } else if (style === JUMPSCARE_STYLE.SPEED_BLUR) {
        worldState.shakeTime = 0.78;
        worldState.shakeMagnitude = 16;
    } else {
        worldState.shakeTime = 1.1;
        worldState.shakeMagnitude = 16;
    }
    requestRedraw();
}

/**
 * 扉が完全に閉まりきった瞬間の記録・ガラス激突／見守り余韻の最低待機時間決定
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

    // 毎フレーム/遷移時の配列生成を避け、ループで近接・到達状況を集計
    const entities = sc.entities;
    let alreadyHit = false;
    let hasApproaching = false;

    for (let i = 0; i < entities.length; i++) {
        const ent = entities[i];
        if (ent.takenAway) continue;
        if (ent.hitGlass) {
            alreadyHit = true;
        } else if (
            ent.spawned &&
            !ent.entered &&
            ent.depth < TIMING.POST_CLOSE_APPROACH_DEPTH
        ) {
            hasApproaching = true;
        }
    }

    worldState.state = GAME_STATE.POST_CLOSE;
    worldState.stateTimer = 0;

    if (alreadyHit) {
        worldState.postCloseDuration = TIMING.POST_CLOSE_ALREADY_HIT_SEC;
    } else if (hasApproaching) {
        // 接近中の相手がいる場合は directorPacing のハイブリッド判定へ委譲
        worldState.postCloseDuration = TIMING.POST_CLOSE_MIN_SEC;
    } else {
        worldState.postCloseDuration = TIMING.POST_CLOSE_DEFAULT_SEC;
    }
}

/**
 * 締め出された化け物・人間が強化ガラス窓へ到達した瞬間の演出処理
 * - 左右窓(glassSide)と窓中央目標レーン(glassTargetLane)を確定保存し、描画・ヒビ・ステレオ定位の左右を完全一致させる
 * - bang：ガラスへ叩きつけ（重低音衝撃＋ヒビ＋画面シェイク／sprinter・realBreakerは強シェイク14・realMimicは12）
 * - stare：叩かずにガラス前でピタッと止まり、静かにこちらを見守る（不協和気配音のみ）
 * @param {object} ent
 * @param {object|null} sc
 */
function onEntityHitGlass(ent, sc) {
    const side = resolveGlassSide(ent, sc);
    const absTargetLane = (ent.kind === ENTITY_KIND.TALL) ? 0.39 : 0.33;
    ent.glassSide = side;
    ent.glassTargetLane = (side === 'left') ? -absTargetLane : absTargetLane;

    const pan = calcPanFromLane(ent.glassTargetLane);
    const isStare = ent.isMonster && ent.glassBehavior === GLASS_BEHAVIOR.STARE;

    if (isStare) {
        if (!ent.stareSoundPlayed) {
            ent.stareSoundPlayed = true;
            audioEngine.playGlassStare(0, pan);
        }
        worldState.hud.hintText = '化け物を防ぎました！';
        return;
    }

    audioEngine.playGlassImpact(ent.isMonster, 0, pan);

    let baseOffsetY = 0.44;
    if (ent.kind === ENTITY_KIND.CEILING) {
        baseOffsetY = 0.24;
    } else if (ent.kind === ENTITY_KIND.CRAWLER || ent.kind === ENTITY_KIND.DROP_LURKER) {
        baseOffsetY = 0.66;
    } else if (ent.kind === ENTITY_KIND.REAL_MIMIC) {
        baseOffsetY = 0.48;
    }
    const offsetY = baseOffsetY + (Math.random() - 0.5) * 0.06;
    addGlassImpact(side, ent.isMonster, offsetY, Math.random() * 100);

    if (ent.isMonster) {
        if (ent.kind === ENTITY_KIND.SPRINTER || ent.kind === ENTITY_KIND.REAL_BREAKER) {
            worldState.shakeTime = 0.48;
            worldState.shakeMagnitude = 14;
        } else if (ent.kind === ENTITY_KIND.REAL_MIMIC) {
            worldState.shakeTime = 0.44;
            worldState.shakeMagnitude = 12;
        } else {
            worldState.shakeTime = 0.42;
            worldState.shakeMagnitude = 11;
        }
        triggerViewportShake();
        worldState.hud.hintText = '化け物を防ぎました！';
    } else {
        worldState.shakeTime = 0.16;
        worldState.shakeMagnitude = 3.5;
        worldState.hud.hintText = '人間が外に残りました…';
        // 怪物がいる階のみ背後追撃シーケンスを予約（安全階では何も起こさない）
        directorPacing.prepareLeftBehindAmbush(sc, ent);
    }
}

/**
 * 停車中フロアの全体照明揺らぎを更新（仮想経過時間 openElapsed ベース）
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
 * 4本蛍光灯の個別点灯・球切れ・通過消灯を更新し、蛍光灯環境ハム音量および最後球切れ沈み込み音と同期する
 * @param {object} sc
 */
function updateFloorLamps(sc) {
    const pattern = worldState.lampPattern;
    const states = worldState.lampStates;
    const burned = worldState.lampBurnedOut;
    const t = worldState.openElapsed;
    const canFireBurnout =
        !directorPacing.isAmbushBlackout(sc) &&
        !directorPacing.isAmbushSilenceHold(sc);

    if (pattern === LAMP_PATTERN.MID_DEAD) {
        states[0] = 0.95;
        states[1] = 0.08;
        const flick = Math.sin(t * 29) * Math.sin(t * 11.3);
        states[2] = flick > 0.48 ? 0.14 : 0.88;
        states[3] = 0.85;
    } else if (pattern === LAMP_PATTERN.SINGLE_FLICKER) {
        states[0] = 0.42;
        const flick = Math.sin(t * 34) * Math.sin(t * 15.1);
        states[1] = flick > 0.35 ? 0.12 : 0.96;
        states[2] = 0.32;
        states[3] = 0.22;
    } else if (pattern === LAMP_PATTERN.SEQUENTIAL_OUT) {
        // 奥から順番にパチッ！と球切れ（0.6s → 1.3s → 2.0s・暗転中＆無音タメ区間は新規球切れを抑止）
        if (canFireBurnout) {
            while (worldState.lampSeqFiredCount < SEQUENTIAL_OUT_STEPS.length) {
                const step = SEQUENTIAL_OUT_STEPS[worldState.lampSeqFiredCount];
                if (t >= step.time) {
                    worldState.lampSeqFiredCount++;
                    if (!burned[step.lampIdx]) {
                        burned[step.lampIdx] = true;
                        states[step.lampIdx] = 0;
                        audioEngine.playLampBurnout(0);
                        // 3本目消灯の +0.06s 後に静寂沈み込み音を発火
                        if (step.lampIdx === 1) {
                            audioHorror.playSubSilenceDrop(0.06);
                        }
                    }
                } else {
                    break;
                }
            }
        }
        // 手前の残り1本だけ不安定に微弱揺らぎ
        if (!burned[0]) {
            states[0] = 0.86 + Math.sin(t * 24) * 0.06;
        }
    } else if (pattern === LAMP_PATTERN.PASS_OUT) {
        // 出現済み化け物が各蛍光灯の奥行きを通過した瞬間に真上の蛍光灯が「パチッ！」と切れる（暗転中＆無音タメ区間は抑止）
        if (canFireBurnout) {
            const entities = sc.entities;
            for (let i = 0; i < entities.length; i++) {
                const ent = entities[i];
                if (!ent.spawned || ent.entered || !ent.isMonster) continue;
                for (let lampIdx = 3; lampIdx >= 0; lampIdx--) {
                    if (!burned[lampIdx] && ent.depth <= LAMP_DEPTHS[lampIdx]) {
                        burned[lampIdx] = true;
                        states[lampIdx] = 0;
                        audioEngine.playLampBurnout(0);
                        // 手前（最後）の蛍光灯消灯の +0.06s 後に静寂沈み込み音を発火
                        if (lampIdx === 0) {
                            audioHorror.playSubSilenceDrop(0.06);
                        }
                    }
                }
            }
        }
    }

    // 点灯率に連動した蛍光灯バラスト環境ハムの滑らか更新（全消灯・暗転時は必ず無音へ）
    const nextHum = computeLampHumLevel();
    if (Math.abs(nextHum - lastSentLampHumLevel) >= 0.03) {
        lastSentLampHumLevel = nextHum;
        audioEngine.setLampHumLevel(nextHum);
    }
}

/**
 * 静寂・遅れ階に設定された遠方ノックイベント（farKnock）を1回だけ発火する
 * @param {object} sc
 */
function updateFarKnock(sc) {
    const fk = sc.farKnock;
    if (!fk || fk.played) return;
    if (worldState.state === GAME_STATE.POST_CLOSE || worldState.state === GAME_STATE.CLOSING) {
        return;
    }
    if (worldState.openElapsed >= fk.time) {
        fk.played = true;
        audioHorror.playFarKnock(0, calcPanFromDoor(fk.door));
    }
}

/**
 * 誰も出てこない部屋ドアが勝手に開いたり閉まったりするフェイントイベントを更新する
 * @param {object} sc
 * @param {number} dt
 */
function updateDoorFeints(sc, dt) {
    if (directorPacing.isAmbushBlackout(sc)) return;

    const feints = sc.doorFeints;
    if (!feints || feints.length === 0) return;

    const isPostClose = (worldState.state === GAME_STATE.POST_CLOSE);

    for (let i = 0; i < feints.length; i++) {
        const f = feints[i];
        if (f.phase === 'done') continue;

        if (f.phase === 'idle') {
            if (isPostClose) continue;
            if (worldState.openElapsed >= f.startTime) {
                f.phase = 'opening';
                f.timer = 0;
                audioEngine.playSideDoorCreak(0, calcPanFromDoor(f.door));
            }
            continue;
        }

        if (f.phase === 'opening') {
            const cur = sc.doorStates[f.door] || 0;
            const next = Math.min(f.peakOpen, cur + dt * 3.4);
            sc.doorStates[f.door] = next;
            if (next >= f.peakOpen) {
                f.phase = 'holding';
                f.timer = 0;
            }
            continue;
        }

        if (f.phase === 'holding') {
            f.timer += dt;
            if (f.timer >= f.holdSec) {
                f.phase = 'closing';
            }
            continue;
        }

        if (f.phase === 'closing') {
            const cur = sc.doorStates[f.door] || 0;
            const closeSpeed = f.slam ? 7.5 : 3.2;
            const next = Math.max(0, cur - dt * closeSpeed);
            sc.doorStates[f.door] = next;
            if (next <= 0) {
                f.phase = 'done';
                if (f.slam) {
                    audioEngine.playDoorSlam(0, calcPanFromDoor(f.door));
                }
            }
        }
    }
}

/**
 * 現在フロアに配置された全エンティティの移動・破壊・落下・変貌・ドア開閉・固有予兆音・救助/衝突判定を更新
 * @param {object} sc
 * @param {number} dt 固定ステップ秒(1/60)
 */
function updateEntities(sc, dt) {
    // 乗り遅れ暗転中(0.72s)は全移動・落下・予兆音・足音・2体目連打＆爪擦れを一括凍結
    if (directorPacing.isAmbushBlackout(sc)) return;

    const entities = sc.entities;
    let closestMonsterDist = 99;
    const isCueMuted = directorPacing.isAmbushCueMuted(sc);
    const isSilenceHold = directorPacing.isAmbushSilenceHold(sc);

    // 2体同時BANG連打整理用：現在ガラス張り付き中のBANG型化け物数をGCゼロ集計
    let bangHitMonsterCount = 0;
    for (let i = 0; i < entities.length; i++) {
        const e = entities[i];
        if (!e.entered && !e.takenAway && e.hitGlass && e.isMonster && e.glassBehavior !== GLASS_BEHAVIOR.STARE) {
            bangHitMonsterCount++;
        }
    }

    // 扉が「閉まりつつある途中(0.42未満)」または「完全閉鎖直後」は鉄壁ガード成立
    const isDoorBlocking =
        (worldState.state === GAME_STATE.POST_CLOSE) ||
        (worldState.state === GAME_STATE.CLOSING && worldState.doorOpen < TIMING.DOOR_BLOCK_OPEN_THRESHOLD);

    for (let i = 0; i < entities.length; i++) {
        const ent = entities[i];
        if (ent.entered || ent.takenAway) continue;

        // すでにガラス窓前へ到達済みの演出更新（横ワープ防止の滑らか窓中央補間＋bang/stare分岐）
        if (ent.hitGlass) {
            ent.hitGlassTime += dt;
            if (ent.glassSide) {
                ent.lane += (ent.glassTargetLane - ent.lane) * Math.min(1, dt * 14);
            }
            if (ent.isMonster && ent.glassBehavior === GLASS_BEHAVIOR.STARE) {
                // 静かに見守る化け物：窓接触3種かつ停車・閉鎖観察中のみ 0.36s 時点で微かなガラス爪擦れを1回だけ発火
                if (
                    !ent.glassScratchPlayed &&
                    ent.hitGlassTime >= 0.36 &&
                    isGlassScratchKind(ent.kind) &&
                    (worldState.state === GAME_STATE.POST_CLOSE || worldState.state === GAME_STATE.CLOSING)
                ) {
                    ent.glassScratchPlayed = true;
                    audioHorror.playGlassScratch(0, calcPanFromLane(ent.glassTargetLane || ent.lane));
                }
                continue;
            }
            ent.phase += dt * (ent.isMonster ? 22 : 12);
            ent.bangAccum += dt;
            // 張り付いた直後にもう一度「ドンッ！」と叩く演出
            // ※背後襲撃の無音のタメ区間は抑止、2体同時BANG時はフロア全体最大1回へ整理（単体BANG・人間ノックは完全不変）
            if (
                ent.bangAccum >= 0.48 &&
                ent.hitGlassTime < 1.1 &&
                !directorPacing.shouldSuppressHumanSecondKnock(sc, ent)
            ) {
                ent.bangAccum = 0;
                if (ent.isMonster && bangHitMonsterCount >= 2) {
                    if (!sc.multiBangExtraFired) {
                        sc.multiBangExtraFired = true;
                        audioEngine.playGlassImpact(true, 0, calcPanFromLane(ent.lane));
                        worldState.shakeTime = 0.22;
                        worldState.shakeMagnitude = 7;
                    }
                } else {
                    audioEngine.playGlassImpact(ent.isMonster, 0, calcPanFromLane(ent.lane));
                    if (ent.isMonster) {
                        sc.multiBangExtraFired = true;
                        worldState.shakeTime = 0.22;
                        worldState.shakeMagnitude = 7;
                    }
                }
            }
            continue;
        }

        // 出現待機チェック（扉が完全に閉まった後の新規出現は抑止）
        if (!ent.spawned) {
            if (worldState.state === GAME_STATE.POST_CLOSE) continue;
            if (worldState.openElapsed >= ent.delay) {
                ent.spawned = true;
                if (ent.kind === ENTITY_KIND.REAL_BREAKER) {
                    // 横ドア軋み音の誤爆を防止する専用破壊出現分岐
                    ent.breachStarted = true;
                    ent.breachPhase = 'breaching';
                    ent.breachTimer = 0;
                    ent.breachElapsed = 0;
                    ent.glitchTimer = 0.25;
                    ent.breachYRatio = (ent.breachType === 'upperWall') ? 0 : 1;
                    if (SIDE_DOOR_CONFIG[ent.source]) {
                        sc.doorStates[ent.source] = 1.0;
                    }
                    const breachPan = SIDE_DOOR_CONFIG[ent.source]
                        ? calcPanFromDoor(ent.source)
                        : calcPanFromLane(ent.lane);
                    audioExtra.playWallBreach(ent.breachType || 'door', breachPan, 0);
                    worldState.shakeTime = Math.max(worldState.shakeTime, 0.34);
                    worldState.shakeMagnitude = Math.max(worldState.shakeMagnitude, 10.0);
                } else if (ent.kind === ENTITY_KIND.DROP_LURKER) {
                    ent.dropPhase = 'cling';
                    ent.dropTimer = 0;
                    ent.dropYRatio = 0;
                    audioExtra.playCeilingCreak(0, calcPanFromLane(ent.lane));
                } else if (SIDE_DOOR_CONFIG[ent.source]) {
                    audioEngine.playSideDoorCreak(0, calcPanFromDoor(ent.source));
                }
            } else {
                continue;
            }
        }

        // REAL_BREAKER の破壊経過時間（飛散破片・粉塵煙の進行用）
        if (ent.kind === ENTITY_KIND.REAL_BREAKER && ent.breachStarted) {
            ent.breachElapsed = (Number.isFinite(ent.breachElapsed) ? ent.breachElapsed : 0) + dt;
        }

        // 左右6枚の部屋ドア開閉アニメーション＆廊下中央寄りへのレーン合流
        if (SIDE_DOOR_CONFIG[ent.source]) {
            const curDoor = sc.doorStates[ent.source] || 0;
            sc.doorStates[ent.source] = Math.min(1, curDoor + dt * 3.8);
            const laneMergeRate = (ent.kind === ENTITY_KIND.REAL_BREAKER) ? 6.5 : 3.2;
            ent.lane += (ent.targetLane - ent.lane) * Math.min(1, dt * laneMergeRate);
        }

        const pan = calcPanFromLane(ent.lane);

        // 天井から落ちる化け物（dropLurker）の3段階落下ステートマシン（cling → dropping → rush）
        if (ent.kind === ENTITY_KIND.DROP_LURKER && ent.dropPhase !== 'rush') {
            ent.dropTimer += dt;

            if (ent.dropPhase === 'cling') {
                ent.phase += dt * 10;
                if (ent.dropTimer >= TIMING.DROP_CLING_SEC) {
                    ent.dropPhase = 'dropping';
                    ent.dropTimer = 0;
                    ent.dropYRatio = 0;
                }
            } else if (ent.dropPhase === 'dropping') {
                const tau = clamp(ent.dropTimer / TIMING.DROP_FALL_SEC, 0, 1);
                ent.dropYRatio = tau * tau;
                ent.phase += dt * 14;
                if (ent.dropTimer >= TIMING.DROP_FALL_SEC) {
                    ent.dropPhase = 'rush';
                    ent.dropTimer = 0;
                    ent.dropYRatio = 1;
                    audioExtra.playDropThud(clamp(1 - ent.depth, 0.25, 1), 0, pan);
                    worldState.shakeTime = Math.max(worldState.shakeTime, 0.18);
                    worldState.shakeMagnitude = Math.max(worldState.shakeMagnitude, 5.5);
                }
            }

            if (ent.depth < closestMonsterDist) {
                closestMonsterDist = ent.depth;
            }
            continue;
        }

        // 壁を破る異質な化け物（realBreaker）の破壊出現ステートマシン（breaching → chase）
        if (ent.kind === ENTITY_KIND.REAL_BREAKER && ent.breachPhase === 'breaching') {
            ent.breachTimer += dt;
            ent.phase += dt * 12;

            if (ent.glitchTimer > 0) {
                ent.glitchTimer = Math.max(0, ent.glitchTimer - dt);
            }

            if (ent.breachType === 'upperWall') {
                const tau = clamp(ent.breachTimer / BREAKER_UPPER_FALL_SEC, 0, 1);
                ent.breachYRatio = tau * tau;
                if (ent.breachTimer >= BREAKER_UPPER_FALL_SEC) {
                    ent.breachPhase = 'chase';
                    ent.breachTimer = 0;
                    ent.breachYRatio = 1;
                    audioExtra.playDropThud(clamp(1 - ent.depth, 0.55, 1), 0, pan);
                    worldState.shakeTime = Math.max(worldState.shakeTime, 0.22);
                    worldState.shakeMagnitude = Math.max(worldState.shakeMagnitude, 6.5);
                }
            } else {
                ent.breachYRatio = 1;
                if (ent.breachTimer >= BREAKER_DOOR_STUN_SEC) {
                    ent.breachPhase = 'chase';
                    ent.breachTimer = 0;
                }
            }

            if (ent.depth < closestMonsterDist) {
                closestMonsterDist = ent.depth;
            }
            continue;
        }

        // 擬態系（mimic / spiralMimic / realMimic / realWomanMimic）が至近距離で正体を現す瞬間
        if (isMimicKind(ent.kind) && !ent.revealed && ent.depth <= ent.revealDepth) {
            ent.revealed = true;
            const isRealMimic = (ent.kind === ENTITY_KIND.REAL_MIMIC);
            const isRealWomanMimic = (ent.kind === ENTITY_KIND.REAL_WOMAN_MIMIC);
            // POST_CLOSE 中は立ち止まらずそのままガラスへ直行させ観察余韻を確保
            ent.revealTimer = (worldState.state === GAME_STATE.POST_CLOSE) ? 0 : 0.24;
            ent.speed = 0.27;
            ent.glitchTimer = 0.35;
            if (worldState.state !== GAME_STATE.POST_CLOSE) {
                if (isRealMimic) {
                    // 0ms重複衝突防止のため REAL_MIMIC は専用変貌音を単独再生
                    audioExtra.playRealMimicMorph(0, pan);
                } else if (isRealWomanMimic) {
                    // 0ms重複衝突防止のため REAL_WOMAN_MIMIC は専用変貌音を単独再生
                    audioExtra.playRealWomanMorph(0, pan);
                } else {
                    audioEngine.playTransformHorror(0);
                    if (ent.kind === ENTITY_KIND.SPIRAL_MIMIC) {
                        audioEngine.playVoidDrone(clamp(1 - ent.depth, 0.2, 1), 0.12, pan);
                    }
                }
                // 変貌音アタックと心拍音の0ms重複衝突を分離
                worldState.heartbeatTimer = Math.max(worldState.heartbeatTimer, 0.24);
                worldState.shakeTime = 0.20;
                worldState.shakeMagnitude = 6.5;
            }
        }

        // 顔が裂ける化け物（splitShadow）の接近に応じた縦裂け進行度（開始深度 0.82 同期）
        if (ent.kind === ENTITY_KIND.SPLIT_SHADOW) {
            ent.splitAmount = clamp((0.82 - ent.depth) / 0.44, 0, 1);
        }

        if (ent.glitchTimer > 0) {
            ent.glitchTimer = Math.max(0, ent.glitchTimer - dt);
        }

        // POST_CLOSE 突入時に残留していた変貌タメは即解除し、ガラス到達・観察余韻を圧迫しない
        if (worldState.state === GAME_STATE.POST_CLOSE && ent.revealTimer > 0) {
            ent.revealTimer = 0;
        }

        // 移動処理
        if (ent.revealTimer > 0) {
            ent.revealTimer = Math.max(0, ent.revealTimer - dt);
        } else {
            let speedMult = 1.0;
            if (
                worldState.state !== GAME_STATE.POST_CLOSE &&
                isMimicKind(ent.kind) &&
                ent.revealed
            ) {
                // カクカクと不気味な歩調（POST_CLOSE 中は窓前到達の滑らかさを優先して減速しない）
                speedMult = ((((worldState.openElapsed * 12) | 0) % 3) === 0) ? 0.55 : 1.22;
            }
            const effectiveSpeed = directorPacing.getPostCloseEffectiveSpeed(
                sc,
                ent,
                ent.speed * speedMult
            );
            ent.depth -= effectiveSpeed * dt;
            directorPacing.clampAmbushAttackerDepth(sc, ent);

            let phaseRate = 8.5;
            if (ent.kind === ENTITY_KIND.SPRINTER) {
                phaseRate = 18;
            } else if (
                ent.kind === ENTITY_KIND.CRAWLER ||
                ent.kind === ENTITY_KIND.CEILING ||
                ent.kind === ENTITY_KIND.DROP_LURKER
            ) {
                phaseRate = 14;
            } else if (ent.kind === ENTITY_KIND.REAL_BREAKER) {
                phaseRate = 13.5;
            }
            ent.phase += dt * phaseRate;
        }

        const proximity = clamp(1 - ent.depth, 0, 1);
        const postCloseAtten = (worldState.state === GAME_STATE.POST_CLOSE) ? 0.5 : 1.0;

        // 至近距離1回限り息遣い音（扉開放中 ＆ 口喉系限定 ＆ depth <= 0.42）
        if (
            !ent.closeCuePlayed &&
            ent.depth <= 0.42 &&
            ent.depth > TIMING.ENTITY_ENTRY_DEPTH &&
            (worldState.state === GAME_STATE.OPEN || worldState.state === GAME_STATE.OPENING) &&
            isBreathCloseKind(ent)
        ) {
            ent.closeCuePlayed = true;
            audioHorror.playBreathClose(0, pan);
        }

        // 化け物固有の予兆サウンド（白い帽子：ポ…ポ…／渦顔・顔裂け：空間歪みうなり／リアル怪物：監視カメラ低周波気配音／布フード：布擦れ＆湿った吐息）
        // ※乗り遅れ襲撃の予兆ミュート区間(0.25s〜)は新規発火を抑止し、余韻が無音のタメへはみ出すのを根絶
        if (!isCueMuted && ent.depth > 0.08 && ent.depth < 0.96) {
            if (ent.kind === ENTITY_KIND.HAT_WOMAN) {
                ent.cueTimer -= dt;
                if (ent.cueTimer <= 0) {
                    audioEngine.playPopopo(proximity * postCloseAtten, 0, pan);
                    ent.cueTimer = 0.72 + Math.random() * 0.28;
                }
            } else if (
                (ent.kind === ENTITY_KIND.SPIRAL_MIMIC && ent.revealed) ||
                (ent.kind === ENTITY_KIND.SPLIT_SHADOW && ent.splitAmount > 0.15)
            ) {
                ent.cueTimer -= dt;
                if (ent.cueTimer <= 0) {
                    audioEngine.playVoidDrone(proximity * postCloseAtten, 0, pan);
                    ent.cueTimer = 0.95 + Math.random() * 0.35;
                }
            } else if (ent.kind === ENTITY_KIND.REAL_MONSTER) {
                ent.cueTimer -= dt;
                if (ent.cueTimer <= 0) {
                    audioExtra.playRealPresence(proximity * postCloseAtten, 0, pan);
                    ent.cueTimer = 0.90 + Math.random() * 0.35;
                }
            } else if (ent.kind === ENTITY_KIND.REAL_HOOD) {
                ent.cueTimer -= dt;
                if (ent.cueTimer <= 0) {
                    audioExtra.playClothWhisper(proximity * postCloseAtten, 0, pan);
                    ent.cueTimer = 0.95 + Math.random() * 0.35;
                }
            }
        }

        // 足音生成（左右ステレオパン付き・到着直後 0.32s 静寂保護・無音のタメ区間 0.70s〜0.95s 抑止・sprinter専用連続ダッシュ足音・realBreaker重量級連続足音・無音系除外）
        let stepRate = 7.5;
        if (ent.kind === ENTITY_KIND.SPRINTER) {
            stepRate = 14.5;
        } else if (ent.kind === ENTITY_KIND.CRAWLER || ent.kind === ENTITY_KIND.DROP_LURKER) {
            stepRate = 13;
        } else if (ent.kind === ENTITY_KIND.REAL_BREAKER) {
            stepRate = 8.6;
        } else if (ent.kind === ENTITY_KIND.HAT_WOMAN) {
            stepRate = 5.5;
        }

        ent.stepAccum += dt * ent.speed * stepRate;
        if (
            !isSilenceHold &&
            !directorPacing.shouldSuppressArrivalFootstep(ent) &&
            ent.stepAccum >= 1.0 &&
            ent.depth > 0.08 &&
            ent.depth < 0.96
        ) {
            ent.stepAccum -= 1.0;
            if (ent.kind === ENTITY_KIND.SPRINTER) {
                audioExtra.playSprintFootstep(proximity * postCloseAtten, 0, pan);
            } else {
                let soundKind = ent.kind;
                if (
                    ent.kind === ENTITY_KIND.REAL_HUMAN ||
                    ent.kind === ENTITY_KIND.REAL_WOMAN ||
                    (isMimicKind(ent.kind) && !ent.revealed)
                ) {
                    soundKind = ENTITY_KIND.HUMAN;
                } else if (ent.kind === ENTITY_KIND.DROP_LURKER) {
                    soundKind = ENTITY_KIND.CRAWLER;
                }
                if (
                    soundKind !== ENTITY_KIND.GHOST &&
                    soundKind !== ENTITY_KIND.SPLIT_SHADOW &&
                    soundKind !== ENTITY_KIND.REAL_MONSTER &&
                    soundKind !== ENTITY_KIND.REAL_HOOD &&
                    soundKind !== ENTITY_KIND.REAL_WOMAN_MIMIC
                ) {
                    audioEngine.playFootstep(soundKind, proximity * postCloseAtten, 0, pan);
                }
            }
        }

        if (ent.isMonster && (!isMimicKind(ent.kind) || ent.revealed)) {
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
                // 鉄壁の扉にブロックされ、強化ガラス窓の外側へ到達（bang=激突 / stare=静見守り）
                ent.depth = TIMING.ENTITY_GLASS_DEPTH;
                ent.hitGlass = true;
                ent.hitGlassTime = 0;
                ent.bangAccum = 0;
                if (ent.kind === ENTITY_KIND.DROP_LURKER) {
                    // 落下未完了でも強制着地状態へ揃え、窓下部張り付きポーズを保証
                    ent.dropPhase = 'rush';
                    ent.dropYRatio = 1;
                } else if (ent.kind === ENTITY_KIND.REAL_BREAKER) {
                    // 破壊・落下未完了でも強制着地＆追撃状態へ揃え、窓激突ポーズを保証
                    ent.breachPhase = 'chase';
                    ent.breachYRatio = 1;
                }
                if (isMimicKind(ent.kind)) {
                    ent.revealed = true;
                } else if (ent.kind === ENTITY_KIND.SPLIT_SHADOW) {
                    ent.splitAmount = 1.0;
                }
                onEntityHitGlass(ent, sc);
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

        // 2〜3階差節目移動時のみ 0.14s 時点で鉄索軋み音を1回発火（持続 0.62s → 0.76s で到着ベル前に完了）
        if (
            shouldPlayCableGroanThisMove &&
            !cableGroanPlayedThisMove &&
            worldState.movingElapsed >= 0.14
        ) {
            cableGroanPlayedThisMove = true;
            const pan = ((worldState.scenarioIdx & 1) === 0) ? -0.25 : 0.25;
            audioHorror.playCableGroan(0, pan);
        }

        // 30F以下移動時(1Fクリア移動除外)の25%確率一瞬チカつき（0.20s〜0.34s）
        if (shouldFlickerThisMove && worldState.movingElapsed >= 0.20 && worldState.movingElapsed < 0.34) {
            const flickPhase = Math.sin(worldState.movingElapsed * 95);
            worldState.lightIntensity = flickPhase > 0 ? 0.32 : 0.72;
        } else {
            worldState.lightIntensity = 1.0;
        }

        const vh = Math.max(300, worldState.viewHeight || 0);
        const scrollSpeed = Math.min(vh * 2.8, vh * (0.9 + worldState.movingElapsed * 4.2));
        worldState.shaftScrollY += scrollSpeed * dt;

        // 直前フロアでガラス前にいた相手がいれば遠ざかる間も経過時間を継続
        const prevSc = worldState.prevScenario;
        if (prevSc && worldState.shaftScrollY < vh * 1.25) {
            const prevEnts = prevSc.entities;
            for (let i = 0; i < prevEnts.length; i++) {
                if (prevEnts[i].hitGlass && !prevEnts[i].takenAway) {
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
        if (directorPacing.shouldFinishPostClose(worldState.currentScenario)) {
            beginMovingToNextFloor();
            return;
        }
    }

    // 5. 現在フロアの照明・4本蛍光灯・部屋ドアフェイント・遠方ノック・全エンティティ・乗り遅れ襲撃演出を更新
    const sc = worldState.currentScenario;
    if (sc) {
        worldState.openElapsed += dt;
        updateLighting(sc);
        updateDoorFeints(sc, dt);
        updateFarKnock(sc);
        updateEntities(sc, dt);
        directorPacing.updateLeftBehindAmbush(sc, dt);
        updateFloorLamps(sc);
    }
}