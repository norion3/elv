/**
 * scenarios.js
 * @version v27.0 (Lower Floor Polish, RealBreaker Speed & Mimic Timing - Phase 2)
 * @changes
 *   - [v27.0] #2(tall_solo) へ noLowerFloor: true を付与して 25F〜04F の遅い2D即バレ単体怪物を廃止（#13 sprinter_solo は後半の赤非常灯2択の緊張感維持のため残存）
 *   - [v27.0] pickDistinctStyleIndices() を追加し、#20(double_door_escape) と新設 double_door_mimic の両方で服装・役職の双子被り(16.7%)と微小メタ読みを防止
 *   - [v27.0] buildExtraSingleMonsterFloor()（Mode 2/3/6/8）および Mode 5 のインライン SPLIT_SHADOW 単体枠を、double_door_escape と導入100%同一の新心理戦階 buildDoubleDoorMimicFloor()（isDoubleDoor: true / isNoFirst: true / d1: 0.29〜0.34 / gap: 0.32〜0.40s / d2: clamp(d1 + 0.23*(0.5304 - gap), 0.26, 0.39)）へ置換し、annotateTemplateMeta() へ isDoubleDoor 追加＆double_door_mimic を isSurpriseAnchor 登録、scoreUnifiedPool() へ isDoubleDoor 2連続禁止(+100)を追加
 *   - [v27.0] 壁破り怪物(REAL_BREAKER)の speed を全5定義箇所（overtake upperWall / blackout door・upperWall / breaker_event door・upperWall）で 0.40 → 0.50 へ引き上げ（各 delay は据え置き）
 *   - [v27.0] 擬態の変貌タイミングを 60Hz 最悪位相の安全ライン(純粋反応 >= 0.702s)を守りつつ手前へ引き寄せ：pickRevealDepth()（通常75%: 0.30〜0.35 / 遅れ25%: 0.26〜0.29）、フォールバック revealDepth(0.35 → 0.32)、横並び2体(buildRealDuoFloor / buildWomenDuoFloor：d1 0.30〜0.35 / d2 max(0.26, d1 - 0.02..0.045))を更新（overtake_monster('morph') の 0.56 は据え置き）
 *   - [v27.0] smartShuffleUnifiedPool() へ条件付き厳密一様サンプリング buildBoundaryValidCandidate() と 2-opt の noLowerFloor 境界越えスキップ（違反重み +100 → +500）を導入し、局所解による 25F 以下すり抜けを数学的に 0.000% 化
 *   - [v26.0] (Overtake Monsters, Women Duo & Pacing Optimization - Phase 2)
 *            - makeRealSpawn() で opts.forcedStyleIdx を安全に引き継ぐ補正を追加（REAL_HUMAN:0 / REAL_WOMAN:4 は優先固定維持）
 *            - バケモノ追い越し3パターン buildOvertakeMonsterFloor()（3回1セット overtakeBag: ['morph','sprinter','upperWall']／#15 SPLIT_SHADOW 先発統一・左右レーン分離・貫通0%・開けても最速閉鎖でもガラス越し追い越し目撃可・'upperWall'時は #21 安全優先＆blackout_ambush 横ドア自動ペアリングで1ラン壁破り1〜2回制御）を実装
 *            - 既存エンティティの組み合わせだけで構成するリアル女性×2D女性（看護師/学生）横並び3展開 buildWomenDuoFloor()（①両方人間 women_duo_human／②両方怪物 women_duo_monster／③両方人間＋後ろから怪物 women_duo_chase・導入完全同一でメタ読み0%）を実装し、全11編成モード（全モード一律 安全2：化け物2・3大グループ womenDuo 36% / realDuo 28% / trioSwap 36%・同一モード2連続＆同大グループ3連続禁止・Mode 2 real_extra_solo 非MIMIC化）へ拡張
 *            - 重複していた #20(delay_2) を新リッチ安全階 double_door_escape（奥ドア1人目 0.45s → 逆中ドア2人目 1.85s の時間差2人避難・後半OK）へ昇華し、#14 を前半2D擬態単体 mimic_solo（noLowerFloor・isNoFirst・前半3択ブラフ化）へ整理、#3/#9 の50%横ドア派生を左右ドア・クロスチェイスへ進化（#18 ceiling_chase は自然な既存構成を維持・全人間100%床/部屋ドア動線）
 *            - 単純2D単体グループ（human_solo / delay_1 / breaker_event全分岐 / mimic_solo / real_human_solo_a）へ最適境界 25F（idx >= 11 ハード禁止 +100）＋ 29F〜27F ソフト回避（+8）を適用し、さらに scoreUnifiedPool() へ怪物階5連続禁止・人間0人階4連続禁止・後半11階リッチSAFE 2階以上保証を追加（160回探索＋50パス2-opt修復・全23停車階・15人保証・全15種100%遭遇・メタ読み0%完全維持）
 *   - [v25.0] (Dual Blackout Floors, Real Duo & Deep Floor Polish - Phase 2)
 *            - 案B(現行 LAMP_PATTERN.SEQUENTIAL_OUT: 奥3本消灯＆手前1本残し)を維持しつつ、前半 0.00s〜2.62s を完全同一＆左右ドアランダム反転とした「消灯・何も起きない階(blackout_empty)」と「消灯・上壁/脇ドア飛び出し階(blackout_ambush: delay 2.72s, speed 0.40)」の両方を毎プレイ必ず1階ずつ収録する全23停車階構成へ拡張
 *            - SafeStorage 履歴へ2回1セットの blackoutAmbushBag(['door', 'upperWall']) を導入し、同ランで #21(breaker_event)にも REAL_BREAKER が出る場合は横ドア⇔上壁の別パターンへ自動ペアリング（同破壊演出の同ラン重複0%・全15種化け物1周100%遭遇）
 *            - リアルなサラリーマンとリアルなコートの女性が横並びで歩いてきて「2人とも人間(real_duo_human)」または「2人とも化け物(real_duo_monster)」になる buildRealDuoFloor()（レーン ±0.19・歩幅差 0.18s・時間差変貌 0.28〜0.43s・左右50%入替・メタ読み0%）を実装し、全9編成モード（横並び系計46%・W横並び22%・prevMode < 9 連続禁止＋duo/other大グループ3連続偏り防止）へ拡張
 *            - 下層階(16F〜04F: idx >= 15)での無仕掛け2D単体人間を根絶するため、human_solo・real_human_solo_a およびメタ読み防止のため breaker_event 全分岐へ noDeepFloor ハード制約を適用し、22階統一プールの3ゾーン均等分散(序盤7・中盤8・終盤7・blackoutCnt <= 1)へ更新（合計15人保証・パーフェクト可否・到着冷気音5回完全維持）
 *   - [v24.0] (RealBreaker Rush Speed & Phase-Synced Motion - Phase 3)
 *            - 壁破り怪物(REAL_BREAKER)の猛突進リバランスとして、buildEmptyPoltergeistFloor()(#7)および buildBreakerEventFloor()(#21)の REAL_BREAKER 速度を 0.26 → 0.40 へ引き上げ
 *            - buildBreakerEventFloor()(#21: 人間追撃階)の REAL_BREAKER 出現遅延を、最速反射押しでの早閉め罠0%・救助チャイム非衝突・人間乗車後猶予 1.15〜1.26s を満たす横ドア(2.95 → 3.65)・上壁(2.90 → 3.65)へ統一同期（#7 の delay: 2.72 およびアンチ偏りシャッフル・バランスバッグ・15人保証は完全無変更）
 *   - [v23.0] (Empty Floor Random Breaker & RealBreaker Horror Face - Phase 4)
 *            - 無人消灯階(empty_poltergeist)の毎回同じ展開を解消するため、SafeStorage('elv_run_history_v22') 履歴へ5回1セット・バランスシャッフルバッグ emptyBreakerBag(['door','upperWall','empty','empty','empty']：偏りゼロの横ドア破り20% / 上壁破り20% / 従来通り無人階60%・袋境界の3連続乱入防止ガード付き)を追加
 *            - buildEmptyPoltergeistFloor() を追加し、乱入時も前半 0.00s〜2.62s を無人階と完全同一(FLICKER＋SEQUENTIAL_OUT＋leftFar 0.55s＋farKnock 1.55s)に揃えたうえで、playSubSilenceDrop 終了＋100ms 静寂後の delay: 2.72s に REAL_BREAKER が壁・扉をぶち破って出現(後半フェイント除去・note 更新)するよう実装
 *            - 同ランで #21(breaker_event)にも REAL_BREAKER が出る場合は横ドア⇔上壁の別パターンへ自動ペアリングし、同破壊演出の同ラン重複0%・合計15人保証・既存14種1周遭遇・8大ハード隣接制約・3ゾーン均等分散を100%維持（その他の全ロジックは完全無変更）
 *   - [v22.0] (Wall-Breaker Monster, Unbiased Random & Audio Polish - Phase 7)
 *            - 既存14種の化け物を1体も削らず合計15人保証を維持するため、#18(ceiling_chase)から人間1人を移譲し、新規22階目 #21(breaker_event：4回1セットのバランス・シャッフルバッグ ['door','upperWall','safe','safe'] ＋袋境界3連続防止ガードにより偏りゼロの厳密 25%/25%/50% で壁・扉ぶち破りリアル怪物 REAL_BREAKER または静かな通常人間階を生成)を追加
 *            - 偏りのない4層アンチ偏りランダムエンジンを実装：全21テンプレートへ一意な安定 slotId を明示刻印し、①8大ハード隣接・端点制約(EMPTYを統合したSAFE系統・CHASE・MIMIC・SOLO_MONSTER・同一化け物 hasSharedMonsterKind・天井系・リアル系全般・quietDelay・赤非常灯の各2連続禁止＋48F安全開幕＋04F⇔02F重複禁止)、②全18通り充足の3ゾーン均等分散、③SafeStorage('elv_run_history_v22')クロスラン履歴による同階再発禁止・サプライズ枠ゾーン移動・最終階3パターン＆6編成モード連続禁止を120回探索＋最大40パス決定論的2-optスワップ修復で実現
 *            - REAL_BREAKER 用の破壊演出初期プロパティ(breachType / breachDepth / breachLane / breachPhase / breachTimer / breachElapsed / breachYRatio / breachStarted)および2体同時BANG連打整理用フラグ(multiBangExtraFired)をシナリオ・エンティティへ追加（全22停車階・15人保証・既存14種1周遭遇・全6編成モード・パーフェクト救助可否を厳密維持）
 *   - [v17.0] (Left-Behind Fate, Deep Floor Atmosphere & Chase Variations - Phase 3)
 *            - 通常単体人間階(#1)へ 30% 確率の無害空きドアフェイント(maybeRandomDoorFeint(0.30))を追加し、「ドアが動いた＝化け物・遅れ人間」の先読みを緩和
 *            - チェイス階(#3 人間＋crawler［横ドア派生時 crawler delay: 1.55］ / #9 看護師＋ghost［横ドア派生時 ghost delay: 1.50］)へ 50% 確率の横ドア出現バリエーションを追加し、早閉め素通り0%＆横並び衝突0%のまま展開の多様性を拡張
 *            - 乗り遅れ暗転消滅演出向けに、全エンティティへ takenAway: false、全シナリオへ leftBehindFateTriggered: false / leftBehindBlackoutTimer: 0 / leftBehindPostTimer: 0 の初期プロパティを追加（全21停車階・15人保証・全14種1周遭遇・全6編成モードは完全無変更）
 *   - [v16.0] (Real Trio Rush & 6-Mode Formation - Phase 2)
 *            - リアル男女ペア4階枠を全6編成モード(Mode 1: 全員人間3人連続[18%] / Mode 2: 人間2→最後だけ擬態[18%] / Mode 3: 人間1→後ろ2体とも擬態[16%] / Mode 4: 全員化け物・擬態3連[16%] / Mode 5: 従来ランダムスワップ[16%] / Mode 6: Wトリオ［全員人間＋全員化け物］[16%])へ拡張する buildRealPairAndTrioFloors() および安全ファクトリ makeRealSpawn() を実装
 *            - 3人連続ラッシュ共通フォーマット(1人目 最奥ドア delay:0.25 speed:0.22 / 2人目 奥 delay:1.45 speed:0.20 / 3人目 奥 delay:3.60 speed:0.20・1人目ドアに応じた交互レーン ±0.10 連動・LIGHT_MODE.NORMAL ＋ ランダム ALL_ON/MID_DEAD)により、メタ読み0%・早閉め罠0%・左右窓100%分離・全6モード共通の安全階7：化け物階14・15人保証・全14種1周遭遇・到着冷気音5回・動的 note 整合を完全維持
 *   - [v13.0] (Mimic Reveal Timing & Tension Rebalance - Phase 2)
 *            - 擬態4種(mimic / spiralMimic / realMimic / realWomanMimic)の変貌タイミングを至近距離へ引き寄せるため、pickRevealDepth() を2段階黄金分布(通常75%: 0.33〜0.41 / ギリギリ遅れ変貌25%: 0.28〜0.32)へ刷新し、音OFF環境でも理不尽死0%と極上の緊張感を両立
 *            - エンティティ生成部のフォールバック revealDepth を 0.52 → 0.35 へ同期（その他のロジック・シャッフル・15人保証は完全無変更）
 *   - [v12.0] (Unified Randomization, Sprinter Face & Female Hair/Coat Separation - Phase 5)
 *            - 序盤・中盤・終盤の階数帯固定を完全撤廃し、48F〜04Fの全20テンプレートを1つの統一プールへ統合してスマートシャッフル(smartShuffleUnifiedPool：1階目4種除外［sprinter / dropLurker / 無人階 / realMonster］・04F非常灯回避・無人/遅れ＆リアル男女＆赤非常灯の2連続禁止・60回リトライ＋決定論的フォールバック)を実装
 *            - 旧固定枠(tall / crawlerチェイス / ceiling)へ安全な照明・電灯バリエーションを追加（RED_EMERGENCY 3階・BLACKOUT_FLICKER 1階・REAL_HOOD 1階の総数および到着冷気音5回を完全保全）
 *            - 最終階(02F)の固定1パターンを廃止し、3パターンのクライマックス(①ghost左＋crawler右 / ②splitShadow左＋dropLurker右［delay:2.75］ / ③hatWoman左［delay:2.05］＋sprinter右［delay:3.15］)から毎プレイランダム選出する buildFinalStage() を実装（合計15人生存者保証・全14種1周遭遇厳守）
 *            - 2D女性キャラの髪と服の同化を解消するため、HUMAN_STYLES の「コートの女性」(coat: #a49686 / shirt: #f2ede6 / hair: #1e1714)および「学生」(coat: #425678 / shirt: #eff3f8 / hair: #151519)のカラーを完全分離
 *   - [v11.0] (Plan B: Dynamic Randomization & Visual Polish - Phase 4)
 *            - リアル男女ペアの「単体階 ⇔ 2人組階」毎プレイ50%ランダムスワップ(swapMale / swapFemale・全4パターン・15人保証厳守)およびスワップ結果に連動したクリア画面用 note の動的生成を実装し、構成によるメタ読みを完全封鎖
 *            - 擬態4種(mimic / spiralMimic / realMimic / realWomanMimic)の変貌深度 revealDepth を安全範囲(0.48〜0.58)で毎プレイランダム決定する pickRevealDepth() を追加
 *            - 序盤1階目(48F)のみ固定のまま序盤2〜4階(tall / crawlerチェイス / 遅れ人間)をシャッフル化し、リトライ時の冒頭マンネリを解消
 *            - 中盤化け物階の照明・電灯パターンを安全範囲内でバリエーション化(BLACKOUT_FLICKER / RED_EMERGENCY 特権および到着冷気音5回を完全保全)し、対象通常階(tall / realHood / ghost / spiralMimic / mimic / ceiling・farKnock階＆リアル男女4階除外)へ40%確率ドアフェイント(maybeRandomDoorFeint)を追加
 *   - [v10.0] (Real Woman & Real Woman Mimic Pair - Phase 5)
 *            - isHuman 判定へ ENTITY_KIND.REAL_WOMAN を追加し、本物のリアル女性の正常救助および全21停車階・合計15人生存者保証を担保
 *            - 中盤#6を「1人目 横ドア2D人間(leftMid/rightMid, delay: 0.45, speed: 0.23) → 2人目 奥の本物リアル女性(ENTITY_KIND.REAL_WOMAN, source: 'far', delay: 0.90, speed: 0.20, lane: 0.0, forcedStyleIdx: 4［コートの女性］)」へ分離配置（照明: LIGHT_MODE.NORMAL ＋ ランダム ALL_ON/MID_DEAD）
 *            - 中盤プールへリアル女性擬態(ENTITY_KIND.REAL_WOMAN_MIMIC: 女性に化けた異質な化け物／LIGHT_MODE.NORMAL ＋ ランダム ALL_ON/MID_DEAD・source: 'far'・delay: 0.25・speed: 0.19・lane: 0.0・revealDepth: 0.54)専用階を＋1階純増追加し、既存13種の化け物を1体も削らず全21停車階で全14種と遭遇できる構成へ拡張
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
 * 責務：停車フロア構成・生存者＆化け物の出現タイミング・速度・ドア割り当て・電灯パターン・ドアフェイント・遠方ノック定義・偏りのない4層ランダム生成・一般人外見パターンの管理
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
    SafeStorage,
    TIMING,
    clamp
} = await import(`./constants.js${_Q}`);

/** クロスラン履歴・アンチ偏りシャッフルバッグ保存キー（SafeStorage 経由・例外完全防護） */
const RUN_HISTORY_STORAGE_KEY = 'elv_run_history_v22';

/**
 * 一般人の外見・役職バリエーション（リプレイごとの視覚的変化用・2D女性の髪×服カラー完全分離済み）
 */
export const HUMAN_STYLES = Object.freeze([
    Object.freeze({ role: '会社員', coat: '#323a45', shirt: '#d6dce2', skin: '#e5c2a8', hair: '#1d1b1a', hairType: 'short' }),
    Object.freeze({ role: '看護師', coat: '#d5dde5', shirt: '#eef4fa', skin: '#ebd0bc', hair: '#2a221f', hairType: 'bun' }),
    Object.freeze({ role: '学生', coat: '#425678', shirt: '#eff3f8', skin: '#e8c7ae', hair: '#151519', hairType: 'bob' }),
    Object.freeze({ role: '作業員', coat: '#4b5548', shirt: '#d4b86a', skin: '#d8b094', hair: '#24201e', hairType: 'short' }),
    Object.freeze({ role: 'コートの女性', coat: '#a49686', shirt: '#f2ede6', skin: '#edd0bc', hair: '#1e1714', hairType: 'long' }),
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
 * 全11編成モードの相対重み（直前モード除外＆3大グループ3連続防止後に再正規化）
 * - Mode 0..5  (計 36%)：3連ラッシュ＆スワップ系 ('trioSwap'：各 6%)
 * - Mode 6..8  (計 28%)：リアル男女横並び系 ('realDuo'：W横並び 14% / 横並び人間 7% / 横並び化け物 7%)
 * - Mode 9..10 (計 36%)：リアル女性×2D女性 横並び系 ('womenDuo'：各 18%)
 */
const REAL_MODE_WEIGHTS = Object.freeze([
    0.06, 0.06, 0.06, 0.06, 0.06, 0.06,
    0.14, 0.07, 0.07,
    0.18, 0.18
]);

/** #21(breaker_event)の4回1セット・バランスシャッフルバッグ原型（厳密 25%/25%/50%） */
const BREAKER_BAG_TEMPLATE = Object.freeze(['door', 'upperWall', 'safe', 'safe']);

/** 消灯飛び出し階(blackout_ambush)の2回1セット・バランスシャッフルバッグ原型（厳密 50%/50%） */
const BLACKOUT_AMBUSH_BAG_TEMPLATE = Object.freeze(['door', 'upperWall']);

/** バケモノ追い越し階(overtake_monster)の3回1セット・バランスシャッフルバッグ原型（厳密 33.3%×3） */
const OVERTAKE_BAG_TEMPLATE = Object.freeze(['morph', 'sprinter', 'upperWall']);

/** 22階統一プールの3ゾーン境界（序盤 0..6 [7階] / 中盤 7..14 [8階] / 下層 15..21 [7階: 16F〜04F]） */
const ZONE_BOUNDS = Object.freeze([
    Object.freeze([0, 7]),
    Object.freeze([7, 15]),
    Object.freeze([15, 22])
]);

/** 最適境界 25F ライン（idx 11..21 = 25F〜04F ハード禁止 ／ idx 9..10 = 29F〜27F ソフト回避） */
const LOWER_FLOOR_START_IDX = 11;
const SOFT_LOWER_START_IDX = 9;

/**
 * インデックス(0..21)から所属ゾーン(0:序盤 / 1:中盤 / 2:下層)を返す
 * @param {number} idx
 * @returns {number}
 */
function getZoneIndex(idx) {
    if (idx < 7) return 0;
    if (idx < 15) return 1;
    return 2;
}

/**
 * 編成モードインデックスから3大グループ('womenDuo' | 'realDuo' | 'trioSwap')を返す
 * @param {number} modeIdx
 * @returns {'womenDuo'|'realDuo'|'trioSwap'}
 */
function getModeGroup(modeIdx) {
    if (modeIdx >= 9) return 'womenDuo';
    if (modeIdx >= 6) return 'realDuo';
    return 'trioSwap';
}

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
 * クロスラン履歴を SafeStorage から安全に読み込む（破損・制限時はデフォルト値へ安全フォールバック）
 * @returns {{
 *   prevMode: number,
 *   lastModeGroup: string,
 *   modeGroupStreak: number,
 *   prevFinalPattern: number,
 *   prevSlotIndex: Record<string, number>,
 *   breakerBag: string[],
 *   lastBreakerGroup: string,
 *   breakerStreak: number,
 *   blackoutAmbushBag: string[],
 *   overtakeBag: string[]
 * }}
 */
function loadRunHistory() {
    const fallback = {
        prevMode: -1,
        lastModeGroup: '',
        modeGroupStreak: 0,
        prevFinalPattern: -1,
        prevSlotIndex: Object.create(null),
        breakerBag: [],
        lastBreakerGroup: '',
        breakerStreak: 0,
        blackoutAmbushBag: [],
        overtakeBag: []
    };

    try {
        const raw = SafeStorage.get(RUN_HISTORY_STORAGE_KEY, null);
        if (!raw || typeof raw !== 'string') return fallback;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return fallback;

        if (Number.isInteger(parsed.prevMode) && parsed.prevMode >= 0 && parsed.prevMode < REAL_MODE_WEIGHTS.length) {
            fallback.prevMode = parsed.prevMode;
        }
        if (
            parsed.lastModeGroup === 'womenDuo' ||
            parsed.lastModeGroup === 'realDuo' ||
            parsed.lastModeGroup === 'trioSwap'
        ) {
            fallback.lastModeGroup = parsed.lastModeGroup;
        }
        if (Number.isInteger(parsed.modeGroupStreak) && parsed.modeGroupStreak >= 0 && parsed.modeGroupStreak <= 10) {
            fallback.modeGroupStreak = parsed.modeGroupStreak;
        }
        if (Number.isInteger(parsed.prevFinalPattern) && parsed.prevFinalPattern >= 0 && parsed.prevFinalPattern < 3) {
            fallback.prevFinalPattern = parsed.prevFinalPattern;
        }
        if (parsed.prevSlotIndex && typeof parsed.prevSlotIndex === 'object') {
            const keys = Object.keys(parsed.prevSlotIndex);
            for (let i = 0; i < keys.length; i++) {
                const k = keys[i];
                const v = parsed.prevSlotIndex[k];
                if (Number.isInteger(v) && v >= 0 && v < 30) {
                    fallback.prevSlotIndex[k] = v;
                }
            }
        }
        if (Array.isArray(parsed.breakerBag)) {
            for (let i = 0; i < parsed.breakerBag.length && fallback.breakerBag.length < 8; i++) {
                const item = parsed.breakerBag[i];
                if (item === 'door' || item === 'upperWall' || item === 'safe') {
                    fallback.breakerBag.push(item);
                }
            }
        }
        if (parsed.lastBreakerGroup === 'breaker' || parsed.lastBreakerGroup === 'safe') {
            fallback.lastBreakerGroup = parsed.lastBreakerGroup;
        }
        if (Number.isInteger(parsed.breakerStreak) && parsed.breakerStreak >= 0 && parsed.breakerStreak <= 10) {
            fallback.breakerStreak = parsed.breakerStreak;
        }
        if (Array.isArray(parsed.blackoutAmbushBag)) {
            for (let i = 0; i < parsed.blackoutAmbushBag.length; i++) {
                const item = parsed.blackoutAmbushBag[i];
                if (item === 'door' || item === 'upperWall') {
                    fallback.blackoutAmbushBag.push(item);
                }
            }
        }
        if (Array.isArray(parsed.overtakeBag)) {
            for (let i = 0; i < parsed.overtakeBag.length; i++) {
                const item = parsed.overtakeBag[i];
                if (item === 'morph' || item === 'sprinter' || item === 'upperWall') {
                    fallback.overtakeBag.push(item);
                }
            }
        }
    } catch (_) {
        // 破損JSONやストレージ制限時はデフォルト値で安全継続
    }

    return fallback;
}

/**
 * クロスラン履歴を SafeStorage へ安全保存する
 * @param {object} history
 */
function saveRunHistory(history) {
    try {
        SafeStorage.set(RUN_HISTORY_STORAGE_KEY, JSON.stringify({
            prevMode: history.prevMode,
            lastModeGroup: history.lastModeGroup,
            modeGroupStreak: history.modeGroupStreak,
            prevFinalPattern: history.prevFinalPattern,
            prevSlotIndex: history.prevSlotIndex,
            breakerBag: history.breakerBag,
            lastBreakerGroup: history.lastBreakerGroup,
            breakerStreak: history.breakerStreak,
            blackoutAmbushBag: history.blackoutAmbushBag,
            overtakeBag: history.overtakeBag
        }));
    } catch (_) {
        // 保存失敗時もゲーム進行へ影響ゼロ
    }
}

/**
 * 4回1セット・バランスシャッフルバッグから #21(breaker_event) の展開を取り出す
 * - 厳密に 横ドア破り 25% / 上壁破り 25% / 静かな人間階 50% を維持
 * - 袋境界でも同じグループ(breaker / safe)が3連続にならないよう先頭スワップで保護
 * - preferSafe=true（同ランで上壁追い越しを引いた場合）は壁破り3回過多を防ぐためバッグ内の 'safe' を優先消費（残なければ新バッグを連結して 'safe' を消費し長期確率を厳密維持）
 * @param {object} history
 * @param {boolean} [preferSafe=false]
 * @returns {'door'|'upperWall'|'safe'}
 */
function drawBreakerBagOutcome(history, preferSafe = false) {
    if (!Array.isArray(history.breakerBag) || history.breakerBag.length === 0) {
        const fresh = shuffleCopy(BREAKER_BAG_TEMPLATE);
        // 直前2ラン連続で同じグループ(breaker / safe)だった場合、新バッグ先頭を別グループへスワップ
        if (history.breakerStreak >= 2 && history.lastBreakerGroup) {
            const firstGroup = (fresh[0] === 'safe') ? 'safe' : 'breaker';
            if (firstGroup === history.lastBreakerGroup) {
                for (let i = 1; i < fresh.length; i++) {
                    const g = (fresh[i] === 'safe') ? 'safe' : 'breaker';
                    if (g !== history.lastBreakerGroup) {
                        const tmp = fresh[0];
                        fresh[0] = fresh[i];
                        fresh[i] = tmp;
                        break;
                    }
                }
            }
        }
        history.breakerBag = fresh;
    }

    let outcome;
    if (preferSafe) {
        let safeIdx = history.breakerBag.indexOf('safe');
        if (safeIdx === -1 && history.breakerBag.length <= 4) {
            const extraBag = shuffleCopy(BREAKER_BAG_TEMPLATE);
            for (let i = 0; i < extraBag.length; i++) {
                history.breakerBag.push(extraBag[i]);
            }
            safeIdx = history.breakerBag.indexOf('safe');
        }
        if (safeIdx !== -1) {
            outcome = history.breakerBag.splice(safeIdx, 1)[0];
        } else {
            outcome = 'safe';
        }
    } else {
        outcome = history.breakerBag.shift() || 'safe';
    }

    const curGroup = (outcome === 'safe') ? 'safe' : 'breaker';
    if (curGroup === history.lastBreakerGroup) {
        history.breakerStreak = (history.breakerStreak || 0) + 1;
    } else {
        history.lastBreakerGroup = curGroup;
        history.breakerStreak = 1;
    }
    return outcome;
}

/**
 * 2回1セット・バランスシャッフルバッグから消灯飛び出し階(blackout_ambush)の破壊パターンを取り出す
 * - 厳密に 横ドア破り 50% / 上壁破り 50% を偏りなく交互傾向で消化
 * @param {object} history
 * @returns {'door'|'upperWall'}
 */
function drawBlackoutAmbushOutcome(history) {
    if (!Array.isArray(history.blackoutAmbushBag) || history.blackoutAmbushBag.length === 0) {
        history.blackoutAmbushBag = shuffleCopy(BLACKOUT_AMBUSH_BAG_TEMPLATE);
    }
    return history.blackoutAmbushBag.shift() || 'door';
}

/**
 * 3回1セット・バランスシャッフルバッグからバケモノ追い越し階(overtake_monster)のパターンを取り出す
 * - 厳密に 途中変化追い越し(morph) / 全速力追い越し(sprinter) / 上壁破り追い越し(upperWall) 各 33.3%
 * @param {object} history
 * @returns {'morph'|'sprinter'|'upperWall'}
 */
function drawOvertakeBagOutcome(history) {
    if (!Array.isArray(history.overtakeBag) || history.overtakeBag.length === 0) {
        history.overtakeBag = shuffleCopy(OVERTAKE_BAG_TEMPLATE);
    }
    return history.overtakeBag.shift() || 'morph';
}

/**
 * 擬態4種の変貌深度を2段階黄金分布で毎プレイランダムに決定する
 * - 通常枠(75%)：0.30 〜 0.35（程よく手前・高緊張のスリル）
 * - ギリギリ遅れ変貌枠(25%)：0.26 〜 0.29（目の前でのドッキリ豹変）
 * - 最遅 0.26 の最悪カクカク位相でも扉防御・iOS遅延込みで純粋反応 >= 0.702s（理不尽死 0%）を厳密保証
 * @returns {number}
 */
function pickRevealDepth() {
    if (Math.random() < 0.25) {
        return 0.26 + Math.random() * 0.03;
    }
    return 0.30 + Math.random() * 0.05;
}

/**
 * 対象通常階（farKnock階・リアル男女ペア4階・既存フェイント階を除く）へ
 * 指定確率(デフォルト40%)で安全な空きドアチラ開きフェイントを1件生成する
 * ※buildSafeDoorFeints() により実出現ドアとの衝突は物理的に排除される
 * @param {number} [prob=0.40]
 * @returns {Array<object>|undefined}
 */
function maybeRandomDoorFeint(prob = 0.40) {
    if (Math.random() >= prob) return undefined;
    return [
        {
            door: pickRandom(SIDE_DOOR_DRAW_ORDER),
            startTime: 0.42 + Math.random() * 0.35,
            holdSec: 0.28 + Math.random() * 0.12,
            peakOpen: 0.48 + Math.random() * 0.16,
            slam: true
        }
    ];
}

/**
 * 一般人スタイルをランダムに1種返す
 * @returns {object}
 */
function pickRandomHumanStyle() {
    return HUMAN_STYLES[(Math.random() * HUMAN_STYLES.length) | 0];
}

/**
 * HUMAN_STYLES から必ず異なる2つのインデックスをランダムに返す（時間差2人階の服装双子被り防止）
 * @returns {[number, number]}
 */
function pickDistinctStyleIndices() {
    const len = HUMAN_STYLES.length;
    const first = (Math.random() * len) | 0;
    const second = (first + 1 + ((Math.random() * (len - 1)) | 0)) % len;
    return [first, second];
}

/**
 * 人間3種判定ヘルパー
 * @param {string} kind
 * @returns {boolean}
 */
function isHumanKind(kind) {
    return (
        kind === ENTITY_KIND.HUMAN ||
        kind === ENTITY_KIND.REAL_HUMAN ||
        kind === ENTITY_KIND.REAL_WOMAN
    );
}

/**
 * 擬態4種判定ヘルパー
 * @param {string} kind
 * @returns {boolean}
 */
function isMimicEntityKind(kind) {
    return (
        kind === ENTITY_KIND.MIMIC ||
        kind === ENTITY_KIND.SPIRAL_MIMIC ||
        kind === ENTITY_KIND.REAL_MIMIC ||
        kind === ENTITY_KIND.REAL_WOMAN_MIMIC
    );
}

/**
 * リアル系全7種判定ヘルパー（男女本物・男女擬態・フード・怪物・壁破り）
 * @param {string} kind
 * @returns {boolean}
 */
function isRealAnyKind(kind) {
    return (
        kind === ENTITY_KIND.REAL_HUMAN ||
        kind === ENTITY_KIND.REAL_WOMAN ||
        kind === ENTITY_KIND.REAL_MIMIC ||
        kind === ENTITY_KIND.REAL_WOMAN_MIMIC ||
        kind === ENTITY_KIND.REAL_HOOD ||
        kind === ENTITY_KIND.REAL_MONSTER ||
        kind === ENTITY_KIND.REAL_BREAKER
    );
}

/**
 * リアル男女・擬態系スポーンを安全生成するファクトリ
 * - REAL_HUMAN は必ず forcedStyleIdx: 0(会社員)、REAL_WOMAN は必ず forcedStyleIdx: 4(コートの女性) を自動刻印
 * - その他種別で opts.forcedStyleIdx が指定された場合は安全に引き継ぐ（2D女性ペアの看護師/学生保証）
 * - 擬態4種(MIMIC / SPIRAL_MIMIC / REAL_MIMIC / REAL_WOMAN_MIMIC)は opts.revealDepth 指定時はそれを採用し、未指定時は pickRevealDepth() を自動刻印
 * @param {string} kind
 * @param {{ source?: string, delay?: number, speed?: number, lane?: number, revealDepth?: number, forcedStyleIdx?: number }} [opts]
 * @returns {object}
 */
function makeRealSpawn(kind, opts = {}) {
    const sp = {
        kind,
        source: opts.source || 'far',
        delay: Number.isFinite(opts.delay) ? opts.delay : 0.25,
        speed: Number.isFinite(opts.speed) ? opts.speed : 0.20
    };
    if (Number.isFinite(opts.lane)) {
        sp.lane = opts.lane;
    }
    if (kind === ENTITY_KIND.REAL_HUMAN) {
        sp.forcedStyleIdx = 0;
    } else if (kind === ENTITY_KIND.REAL_WOMAN) {
        sp.forcedStyleIdx = 4;
    } else if (
        Number.isInteger(opts.forcedStyleIdx) &&
        opts.forcedStyleIdx >= 0 &&
        opts.forcedStyleIdx < HUMAN_STYLES.length
    ) {
        sp.forcedStyleIdx = opts.forcedStyleIdx;
    }
    if (isMimicEntityKind(kind)) {
        sp.revealDepth = Number.isFinite(opts.revealDepth) ? opts.revealDepth : pickRevealDepth();
    }
    return sp;
}

/**
 * リアル男女 横並びペア（2人とも人間 / 2人とも化け物）フロアテンプレートを生成する
 * - レーン ±0.19（顔重なりゼロ・閉鎖時100%左右窓分離）・左右50%入替・歩幅差 0.18s（delay: 0.22 / 0.40, speed: 0.20）
 * - 人間時・化け物時で照明・電灯・位置・速度・靴音を完全統一（メタ読み0%）
 * - 2人とも化け物時は時間差変貌（+0.280〜0.405s 分離）で 0ms 変貌音衝突ゼロ・純粋反応 >= 0.835s を厳密保証
 * @param {string} slotId
 * @param {boolean} isMonsterPair
 * @param {string} note
 * @returns {object}
 */
function buildRealDuoFloor(slotId, isMonsterPair, note) {
    const maleFirst = Math.random() < 0.5;
    const firstLeft = Math.random() < 0.5;
    const lane1 = firstLeft ? -0.19 : 0.19;
    const lane2 = -lane1;

    if (!isMonsterPair) {
        const k1 = maleFirst ? ENTITY_KIND.REAL_HUMAN : ENTITY_KIND.REAL_WOMAN;
        const k2 = maleFirst ? ENTITY_KIND.REAL_WOMAN : ENTITY_KIND.REAL_HUMAN;
        return {
            slotId,
            lightMode: LIGHT_MODE.NORMAL,
            lampPattern: pickRandom([LAMP_PATTERN.ALL_ON, LAMP_PATTERN.MID_DEAD]),
            note,
            spawns: [
                makeRealSpawn(k1, { source: 'far', delay: 0.22, speed: 0.20, lane: lane1 }),
                makeRealSpawn(k2, { source: 'far', delay: 0.40, speed: 0.20, lane: lane2 })
            ]
        };
    }

    const m1 = maleFirst ? ENTITY_KIND.REAL_MIMIC : ENTITY_KIND.REAL_WOMAN_MIMIC;
    const m2 = maleFirst ? ENTITY_KIND.REAL_WOMAN_MIMIC : ENTITY_KIND.REAL_MIMIC;
    const d1 = 0.30 + Math.random() * 0.05;
    const d2 = Math.max(0.26, d1 - (0.02 + Math.random() * 0.025));

    return {
        slotId,
        lightMode: LIGHT_MODE.NORMAL,
        lampPattern: pickRandom([LAMP_PATTERN.ALL_ON, LAMP_PATTERN.MID_DEAD]),
        note,
        spawns: [
            makeRealSpawn(m1, { source: 'far', delay: 0.22, speed: 0.20, lane: lane1, revealDepth: d1 }),
            makeRealSpawn(m2, { source: 'far', delay: 0.40, speed: 0.20, lane: lane2, revealDepth: d2 })
        ]
    };
}

/**
 * リアル女性 × 2D女性（看護師・白衣 / 学生・紺制服）横並び3展開フロアテンプレートを生成する
 * - 3展開すべて導入 0.00s〜3.15s が完全同一（レーン ±0.19・左右50%入替・歩幅差 0.18s・LIGHT_MODE.NORMAL・靴音統一・メタ読み0%）
 * - 'human'  ：2人とも本物の人間（乗車 4.950s / 5.133s・+183ms分離）
 * - 'monster'：2人とも化け物（REAL_WOMAN_MIMIC ＋ 2D女性 MIMIC・時間差変貌 +0.280〜0.405s・左右窓100%分離）
 * - 'chase'  ：2人とも本物の人間 ＋ 2人の間の奥(lane: 0.0)から怪物が追撃（実質猶予 1.385〜1.609s・即閉め100%捕捉）
 * @param {string} slotId
 * @param {'human'|'monster'|'chase'} variant
 * @param {string} note
 * @returns {object}
 */
function buildWomenDuoFloor(slotId, variant, note) {
    const realFirst = Math.random() < 0.5;
    const firstLeft = Math.random() < 0.5;
    const lane1 = firstLeft ? -0.19 : 0.19;
    const lane2 = -lane1;
    const woman2DStyleIdx = pickRandom([1, 2]); // 1: 看護師(白衣) / 2: 学生(紺制服)

    const lightMode = LIGHT_MODE.NORMAL;
    const lampPattern = pickRandom([LAMP_PATTERN.ALL_ON, LAMP_PATTERN.MID_DEAD]);

    if (variant === 'monster') {
        const d1 = 0.30 + Math.random() * 0.05;
        const d2 = Math.max(0.26, d1 - (0.02 + Math.random() * 0.025));
        const sp1 = realFirst
            ? makeRealSpawn(ENTITY_KIND.REAL_WOMAN_MIMIC, { source: 'far', delay: 0.22, speed: 0.20, lane: lane1, revealDepth: d1 })
            : makeRealSpawn(ENTITY_KIND.MIMIC, { source: 'far', delay: 0.22, speed: 0.20, lane: lane1, revealDepth: d1, forcedStyleIdx: woman2DStyleIdx });
        const sp2 = realFirst
            ? makeRealSpawn(ENTITY_KIND.MIMIC, { source: 'far', delay: 0.40, speed: 0.20, lane: lane2, revealDepth: d2, forcedStyleIdx: woman2DStyleIdx })
            : makeRealSpawn(ENTITY_KIND.REAL_WOMAN_MIMIC, { source: 'far', delay: 0.40, speed: 0.20, lane: lane2, revealDepth: d2 });

        return {
            slotId,
            lightMode,
            lampPattern,
            note,
            spawns: [sp1, sp2]
        };
    }

    const h1 = realFirst
        ? makeRealSpawn(ENTITY_KIND.REAL_WOMAN, { source: 'far', delay: 0.22, speed: 0.20, lane: lane1 })
        : makeRealSpawn(ENTITY_KIND.HUMAN, { source: 'far', delay: 0.22, speed: 0.20, lane: lane1, forcedStyleIdx: woman2DStyleIdx });
    const h2 = realFirst
        ? makeRealSpawn(ENTITY_KIND.HUMAN, { source: 'far', delay: 0.40, speed: 0.20, lane: lane2, forcedStyleIdx: woman2DStyleIdx })
        : makeRealSpawn(ENTITY_KIND.REAL_WOMAN, { source: 'far', delay: 0.40, speed: 0.20, lane: lane2 });

    if (variant === 'chase') {
        const chaserSpec = pickRandom([
            { kind: ENTITY_KIND.GHOST,        delay: 2.95, speed: 0.24 },
            { kind: ENTITY_KIND.CRAWLER,      delay: 3.05, speed: 0.25 },
            { kind: ENTITY_KIND.TALL,         delay: 2.85, speed: 0.23 },
            { kind: ENTITY_KIND.SPLIT_SHADOW, delay: 3.10, speed: 0.26 }
        ]);
        return {
            slotId,
            lightMode,
            lampPattern,
            note,
            spawns: [
                h1,
                h2,
                { kind: chaserSpec.kind, source: 'far', delay: chaserSpec.delay, speed: chaserSpec.speed, lane: 0.0 }
            ]
        };
    }

    return {
        slotId,
        lightMode,
        lampPattern,
        note,
        spawns: [h1, h2]
    };
}

/**
 * 2D時間差2人組（Mode 7 階B用：横中ドア2D人間＋奥2D人間）フロアテンプレートを生成する
 * @param {string} slotId
 * @param {string} note
 * @returns {object}
 */
function build2DPairFloor(slotId, note) {
    const firstDoor = pickRandom(['leftMid', 'rightMid']);
    const lane2 = (firstDoor === 'leftMid') ? 0.08 : -0.08;
    return {
        slotId,
        lightMode: LIGHT_MODE.NORMAL,
        lampPattern: pickRandom([LAMP_PATTERN.ALL_ON, LAMP_PATTERN.MID_DEAD]),
        note,
        spawns: [
            { kind: ENTITY_KIND.HUMAN, source: firstDoor, delay: 0.35, speed: 0.23 },
            { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.95, speed: 0.22, lane: lane2 }
        ]
    };
}

/**
 * 3人連続ラッシュ共通フォーマットのフロアテンプレートを生成する
 * - 1人目：最奥ドア(leftFar / rightFar, delay: 0.25, speed: 0.22)
 * - 2人目：廊下奥(far, delay: 1.45, speed: 0.20, 1人目ドアと反対側のレーン ±0.10)
 * - 3人目：廊下奥(far, delay: 3.60, speed: 0.20, 2人目と反対側のレーン ∓0.10)
 * - 全系統で照明・電灯・速度・タイミングを完全統一し、メタ読み0%・早閉め罠0%・左右窓100%分離を保証
 * @param {string} slotId
 * @param {string} kind1
 * @param {string} kind2
 * @param {string} kind3
 * @param {string} note
 * @returns {object}
 */
function buildTrioFloor(slotId, kind1, kind2, kind3, note) {
    const firstDoor = pickRandom(['leftFar', 'rightFar']);
    const lane2 = (firstDoor === 'leftFar') ? 0.10 : -0.10;
    const lane3 = -lane2;

    return {
        slotId,
        lightMode: LIGHT_MODE.NORMAL,
        lampPattern: pickRandom([LAMP_PATTERN.ALL_ON, LAMP_PATTERN.MID_DEAD]),
        note,
        spawns: [
            makeRealSpawn(kind1, { source: firstDoor, delay: 0.25, speed: 0.22 }),
            makeRealSpawn(kind2, { source: 'far', delay: 1.45, speed: 0.20, lane: lane2 }),
            makeRealSpawn(kind3, { source: 'far', delay: 3.60, speed: 0.20, lane: lane3 })
        ]
    };
}

/**
 * 単体リアル男女（または単体2D人間）フロアテンプレートを生成する
 * - 無仕掛けの単体2D人間(ENTITY_KIND.HUMAN)は自動的に noLowerFloor: true を付与（25F以下禁止＋29F〜27Fソフト回避）
 * @param {string} slotId
 * @param {string} kind
 * @param {string} note
 * @returns {object}
 */
function buildSinglePersonFloor(slotId, kind, note) {
    const isMimic = (kind === ENTITY_KIND.REAL_MIMIC || kind === ENTITY_KIND.REAL_WOMAN_MIMIC);
    const tpl = {
        slotId,
        lightMode: LIGHT_MODE.NORMAL,
        lampPattern: pickRandom([LAMP_PATTERN.ALL_ON, LAMP_PATTERN.MID_DEAD]),
        note,
        spawns: [
            makeRealSpawn(kind, {
                source: 'far',
                delay: 0.25,
                speed: isMimic ? 0.19 : 0.20,
                lane: 0.0
            })
        ]
    };
    if (kind === ENTITY_KIND.HUMAN) {
        tpl.noLowerFloor = true;
    }
    return tpl;
}

/**
 * 2人組（横ドア2D人間＋奥リアル男女）フロアテンプレートを生成する
 * @param {string} slotId
 * @param {string} secondKind
 * @param {string} note
 * @returns {object}
 */
function buildPairWithRealFloor(slotId, secondKind, note) {
    const firstDoor = pickRandom(['leftMid', 'rightMid']);
    const isMimic = (secondKind === ENTITY_KIND.REAL_MIMIC || secondKind === ENTITY_KIND.REAL_WOMAN_MIMIC);
    return {
        slotId,
        lightMode: LIGHT_MODE.NORMAL,
        lampPattern: pickRandom([LAMP_PATTERN.ALL_ON, LAMP_PATTERN.MID_DEAD]),
        note,
        spawns: [
            { kind: ENTITY_KIND.HUMAN, source: firstDoor, delay: 0.45, speed: 0.23 },
            makeRealSpawn(secondKind, {
                source: 'far',
                delay: 0.90,
                speed: isMimic ? 0.19 : 0.20,
                lane: 0.0
            })
        ]
    };
}

/**
 * 時間差2人擬態フロアテンプレート（#20 double_door_escape と導入100%完全同一）を生成する
 * - 奥ドア(leftFar/rightFar, delay: 0.45) → 逆側中ドア(rightMid/leftMid, delay: 1.85)、服装は双子被りなし
 * - SPIRAL_MIMIC と MIMIC を50%入替し、1人目変貌(d1: 0.29〜0.34)から +0.32〜0.40s 後に2人目が豹変(0ms音衝突0%・純粋反応 0.802〜0.968s)
 * - 1階目(48F)の初見殺し防止のため isNoFirst: true を付与
 * @returns {object}
 */
function buildDoubleDoorMimicFloor() {
    const door1 = pickRandom(['leftFar', 'rightFar']);
    const door2 = (door1 === 'leftFar') ? 'rightMid' : 'leftMid';
    const spiralFirst = Math.random() < 0.5;
    const kind1 = spiralFirst ? ENTITY_KIND.SPIRAL_MIMIC : ENTITY_KIND.MIMIC;
    const kind2 = spiralFirst ? ENTITY_KIND.MIMIC : ENTITY_KIND.SPIRAL_MIMIC;
    const [styleIdx1, styleIdx2] = pickDistinctStyleIndices();

    const d1 = 0.29 + Math.random() * 0.05;
    const gap = 0.32 + Math.random() * 0.08;
    const d2 = clamp(d1 + 0.23 * (0.5304 - gap), 0.26, 0.39);

    return {
        slotId: 'double_door_mimic',
        isDoubleDoor: true,
        isNoFirst: true,
        lightMode: pickRandom([LIGHT_MODE.NORMAL, LIGHT_MODE.DIM]),
        lampPattern: pickRandom([LAMP_PATTERN.ALL_ON, LAMP_PATTERN.MID_DEAD, LAMP_PATTERN.FAR_OUT]),
        note: '左右の部屋から時間差で迫る人間に化けた2体の化け物',
        spawns: [
            makeRealSpawn(kind1, { source: door1, delay: 0.45, speed: 0.23, revealDepth: d1, forcedStyleIdx: styleIdx1 }),
            makeRealSpawn(kind2, { source: door2, delay: 1.85, speed: 0.23, revealDepth: d2, forcedStyleIdx: styleIdx2 })
        ],
        doorFeints: maybeRandomDoorFeint(0.30)
    };
}

/**
 * 全11編成モード(0..10)から直前ランと異なり、かつ3大グループ('womenDuo'/'realDuo'/'trioSwap')3連続にならないモードを重み付き選出する
 * @param {object} history
 * @returns {number}
 */
function pickRealFormationMode(history) {
    const prevMode = history.prevMode;
    const blockGroup = (history.modeGroupStreak >= 2 && history.lastModeGroup)
        ? history.lastModeGroup
        : '';

    let totalW = 0;
    for (let i = 0; i < REAL_MODE_WEIGHTS.length; i++) {
        if (i === prevMode) continue;
        if (blockGroup && getModeGroup(i) === blockGroup) continue;
        totalW += REAL_MODE_WEIGHTS[i];
    }

    if (totalW > 0) {
        let roll = Math.random() * totalW;
        for (let i = 0; i < REAL_MODE_WEIGHTS.length; i++) {
            if (i === prevMode) continue;
            if (blockGroup && getModeGroup(i) === blockGroup) continue;
            roll -= REAL_MODE_WEIGHTS[i];
            if (roll <= 0) return i;
        }
    }

    // 万一の安全フォールバック
    return prevMode === 9 ? 6 : 9;
}

/**
 * リアル男女＆女性横並び4階枠を全11編成モードから毎プレイ構築する（直前モード2連続禁止＆3大グループ3連続防止）
 * - 全11モード共通：必ず4階・合計人間4人・安全階2：化け物階2・REAL_MIMIC＆REAL_WOMAN_MIMIC必須収録・パーフェクト救助可能・メタ読み0%
 *   Mode 0  ( 6%): 全員人間3人連続
 *   Mode 1  ( 6%): 人間2人→最後だけ擬態
 *   Mode 2  ( 6%): 人間1人→後ろ2体とも擬態（階Dは時間差2人擬態）
 *   Mode 3  ( 6%): 全員化け物（擬態3連）＋ リアル男女2人組×2 ＋ 時間差2人擬態
 *   Mode 4  ( 6%): 従来ランダムスワップ（単体⇔2人組）
 *   Mode 5  ( 6%): Wトリオ（全員人間3連＋全員化け物3連）＋ 2D単体 ＋ 時間差2人擬態
 *   Mode 6  (14%): リアル男女W横並び（両方人間 ＋ 両方化け物）＋ リアル2人組 ＋ 時間差2人擬態
 *   Mode 7  ( 7%): リアル男女横並び（両方人間）＋ 2D時間差2人組 ＋ リアル擬態単体×2
 *   Mode 8  ( 7%): リアル男女横並び（両方化け物）＋ リアル男女2人組×2 ＋ 時間差2人擬態
 *   Mode 9  (18%): 女性横並び（両方人間）＋ 女性横並び（両方化け物）＋ リアル男2人組 ＋ リアル男擬態
 *   Mode 10 (18%): 女性横並び（両方人間＋後ろに怪物）＋ リアル男女横並び（両方化け物）＋ リアル男単体 ＋ リアル女単体
 * @param {object} history
 * @returns {{ modeIdx: number, floors: Array<object> }}
 */
function buildRealPairAndTrioFloors(history) {
    const modeIdx = pickRealFormationMode(history);
    const maleFirst = Math.random() < 0.5;

    // Mode 0: 全員人間3人連続
    if (modeIdx === 0) {
        const k2 = maleFirst ? ENTITY_KIND.REAL_HUMAN : ENTITY_KIND.REAL_WOMAN;
        const k3 = maleFirst ? ENTITY_KIND.REAL_WOMAN : ENTITY_KIND.REAL_HUMAN;
        return {
            modeIdx,
            floors: [
                buildTrioFloor('real_trio_human', ENTITY_KIND.HUMAN, k2, k3, '連続で走ってきた3人の人間'),
                buildSinglePersonFloor('real_human_solo_a', ENTITY_KIND.HUMAN, '廊下の奥から走ってきた人間'),
                buildSinglePersonFloor('real_male_solo', ENTITY_KIND.REAL_MIMIC, '人に化けた異質な化け物'),
                buildSinglePersonFloor('real_female_solo', ENTITY_KIND.REAL_WOMAN_MIMIC, '女性に化けた異質な化け物')
            ]
        };
    }

    // Mode 1: 人間2人→最後だけ化け物（擬態）
    if (modeIdx === 1) {
        const k2Real = maleFirst ? ENTITY_KIND.REAL_HUMAN : ENTITY_KIND.REAL_WOMAN;
        const k3Mimic = maleFirst ? ENTITY_KIND.REAL_WOMAN_MIMIC : ENTITY_KIND.REAL_MIMIC;
        const otherReal = maleFirst ? ENTITY_KIND.REAL_WOMAN : ENTITY_KIND.REAL_HUMAN;
        const otherMimic = maleFirst ? ENTITY_KIND.REAL_MIMIC : ENTITY_KIND.REAL_WOMAN_MIMIC;
        const otherRealSlot = maleFirst ? 'real_female_solo' : 'real_male_solo';
        const otherMimicSlot = maleFirst ? 'real_male_solo' : 'real_female_solo';
        const otherRealNote = maleFirst ? '廊下の奥から来た女性' : '廊下の奥から来た会社員';
        const otherMimicNote = maleFirst ? '人に化けた異質な化け物' : '女性に化けた異質な化け物';
        return {
            modeIdx,
            floors: [
                buildTrioFloor('real_trio_mixed', ENTITY_KIND.HUMAN, k2Real, k3Mimic, '2人の人間と後ろに紛れた化け物'),
                buildSinglePersonFloor(otherRealSlot, otherReal, otherRealNote),
                buildSinglePersonFloor('real_human_solo_a', ENTITY_KIND.HUMAN, '廊下の奥から走ってきた人間'),
                buildSinglePersonFloor(otherMimicSlot, otherMimic, otherMimicNote)
            ]
        };
    }

    // Mode 2: 人間1人→後ろ2体とも化け物（リアル男女擬態2連・階Dは時間差2人擬態）
    if (modeIdx === 2) {
        const m2 = maleFirst ? ENTITY_KIND.REAL_MIMIC : ENTITY_KIND.REAL_WOMAN_MIMIC;
        const m3 = maleFirst ? ENTITY_KIND.REAL_WOMAN_MIMIC : ENTITY_KIND.REAL_MIMIC;
        const pairReal = maleFirst ? ENTITY_KIND.REAL_HUMAN : ENTITY_KIND.REAL_WOMAN;
        const soloReal = maleFirst ? ENTITY_KIND.REAL_WOMAN : ENTITY_KIND.REAL_HUMAN;
        const pairSlot = maleFirst ? 'real_male_pair' : 'real_female_pair';
        const soloSlot = maleFirst ? 'real_female_solo' : 'real_male_solo';
        const pairNote = maleFirst ? '奥の人間と横の部屋から出た人間' : '奥の女性と横の部屋から出た人間';
        const soloNote = maleFirst ? '廊下の奥から来た女性' : '廊下の奥から来た会社員';
        return {
            modeIdx,
            floors: [
                buildTrioFloor('real_trio_mixed', ENTITY_KIND.HUMAN, m2, m3, '人間と後ろから迫る2体の化け物'),
                buildPairWithRealFloor(pairSlot, pairReal, pairNote),
                buildSinglePersonFloor(soloSlot, soloReal, soloNote),
                buildDoubleDoorMimicFloor()
            ]
        };
    }

    // Mode 3: 全員化け物（擬態3連）
    if (modeIdx === 3) {
        const m2 = maleFirst ? ENTITY_KIND.REAL_MIMIC : ENTITY_KIND.REAL_WOMAN_MIMIC;
        const m3 = maleFirst ? ENTITY_KIND.REAL_WOMAN_MIMIC : ENTITY_KIND.REAL_MIMIC;
        return {
            modeIdx,
            floors: [
                buildTrioFloor('real_trio_monster', ENTITY_KIND.MIMIC, m2, m3, '人間に化けて連続で迫る化け物'),
                buildPairWithRealFloor('real_male_pair', ENTITY_KIND.REAL_HUMAN, '奥の人間と横の部屋から出た人間'),
                buildPairWithRealFloor('real_female_pair', ENTITY_KIND.REAL_WOMAN, '奥の女性と横の部屋から出た人間'),
                buildDoubleDoorMimicFloor()
            ]
        };
    }

    // Mode 4: 従来ランダムスワップ（単体階 ⇔ 2人組階・男女独立50%）
    if (modeIdx === 4) {
        const swapMale = Math.random() < 0.5;
        const swapFemale = Math.random() < 0.5;

        const femalePairFloor = swapFemale
            ? buildPairWithRealFloor('real_female_pair', ENTITY_KIND.REAL_WOMAN_MIMIC, '横の部屋から出た人間と女性に化けた化け物')
            : buildPairWithRealFloor('real_female_pair', ENTITY_KIND.REAL_WOMAN, '奥の女性と横の部屋から出た人間');
        const femaleSoloFloor = swapFemale
            ? buildSinglePersonFloor('real_female_solo', ENTITY_KIND.REAL_WOMAN, '廊下の奥から来た女性')
            : buildSinglePersonFloor('real_female_solo', ENTITY_KIND.REAL_WOMAN_MIMIC, '女性に化けた異質な化け物');
        const maleSoloFloor = swapMale
            ? buildSinglePersonFloor('real_male_solo', ENTITY_KIND.REAL_HUMAN, '廊下の奥から来た会社員')
            : buildSinglePersonFloor('real_male_solo', ENTITY_KIND.REAL_MIMIC, '人に化けた異質な化け物');
        const malePairFloor = swapMale
            ? buildPairWithRealFloor('real_male_pair', ENTITY_KIND.REAL_MIMIC, '横の部屋から出た人間と人に化けた化け物')
            : buildPairWithRealFloor('real_male_pair', ENTITY_KIND.REAL_HUMAN, '奥の人間と横の部屋から出た人間');

        return {
            modeIdx,
            floors: [femalePairFloor, maleSoloFloor, malePairFloor, femaleSoloFloor]
        };
    }

    // Mode 5: Wトリオ（全員人間3人連続 ＋ 全員化け物3連が両方登場する激アツ回）
    if (modeIdx === 5) {
        const h2 = maleFirst ? ENTITY_KIND.REAL_HUMAN : ENTITY_KIND.REAL_WOMAN;
        const h3 = maleFirst ? ENTITY_KIND.REAL_WOMAN : ENTITY_KIND.REAL_HUMAN;
        const mMaleFirst = Math.random() < 0.5;
        const m2 = mMaleFirst ? ENTITY_KIND.REAL_MIMIC : ENTITY_KIND.REAL_WOMAN_MIMIC;
        const m3 = mMaleFirst ? ENTITY_KIND.REAL_WOMAN_MIMIC : ENTITY_KIND.REAL_MIMIC;
        return {
            modeIdx,
            floors: [
                buildTrioFloor('real_trio_human', ENTITY_KIND.HUMAN, h2, h3, '連続で走ってきた3人の人間'),
                buildTrioFloor('real_trio_monster', ENTITY_KIND.MIMIC, m2, m3, '人間に化けて連続で迫る化け物'),
                buildSinglePersonFloor('real_human_solo_a', ENTITY_KIND.HUMAN, '廊下の奥から走ってきた人間'),
                buildDoubleDoorMimicFloor()
            ]
        };
    }

    // Mode 6: リアル男女W横並び（両方人間 ＋ 両方化け物）
    if (modeIdx === 6) {
        const pairReal = maleFirst ? ENTITY_KIND.REAL_HUMAN : ENTITY_KIND.REAL_WOMAN;
        const pairSlot = maleFirst ? 'real_male_pair' : 'real_female_pair';
        const pairNote = maleFirst ? '奥の人間と横の部屋から出た人間' : '奥の女性と横の部屋から出た人間';
        return {
            modeIdx,
            floors: [
                buildRealDuoFloor('real_duo_human', false, '並んで歩いてきた2人の人間'),
                buildRealDuoFloor('real_duo_monster', true, '並んで迫る人間に化けた2体の化け物'),
                buildPairWithRealFloor(pairSlot, pairReal, pairNote),
                buildDoubleDoorMimicFloor()
            ]
        };
    }

    // Mode 7: リアル男女横並び（両方人間）＋ 2D時間差2人組 ＋ リアル擬態単体×2
    if (modeIdx === 7) {
        return {
            modeIdx,
            floors: [
                buildRealDuoFloor('real_duo_human', false, '並んで歩いてきた2人の人間'),
                build2DPairFloor('real_2d_pair', '時間差で走ってきた2人の人間'),
                buildSinglePersonFloor('real_male_solo', ENTITY_KIND.REAL_MIMIC, '人に化けた異質な化け物'),
                buildSinglePersonFloor('real_female_solo', ENTITY_KIND.REAL_WOMAN_MIMIC, '女性に化けた異質な化け物')
            ]
        };
    }

    // Mode 8: リアル男女横並び（両方化け物）＋ リアル男女2人組×2 ＋ 時間差2人擬態
    if (modeIdx === 8) {
        return {
            modeIdx,
            floors: [
                buildRealDuoFloor('real_duo_monster', true, '並んで迫る人間に化けた2体の化け物'),
                buildPairWithRealFloor('real_male_pair', ENTITY_KIND.REAL_HUMAN, '奥の人間と横の部屋から出た人間'),
                buildPairWithRealFloor('real_female_pair', ENTITY_KIND.REAL_WOMAN, '奥の女性と横の部屋から出た人間'),
                buildDoubleDoorMimicFloor()
            ]
        };
    }

    // Mode 9: 女性横並び（両方人間）＋ 女性横並び（両方化け物）＋ リアル男2人組 ＋ リアル男擬態（安全2：化け物2）
    if (modeIdx === 9) {
        return {
            modeIdx,
            floors: [
                buildWomenDuoFloor('women_duo_human', 'human', '並んで歩いてきた2人の女性'),
                buildWomenDuoFloor('women_duo_monster', 'monster', '並んで迫る女性に化けた2体の化け物'),
                buildPairWithRealFloor('real_male_pair', ENTITY_KIND.REAL_HUMAN, '奥の人間と横の部屋から出た人間'),
                buildSinglePersonFloor('real_male_solo', ENTITY_KIND.REAL_MIMIC, '人に化けた異質な化け物')
            ]
        };
    }

    // Mode 10: 女性横並び（両方人間＋後ろに怪物）＋ リアル男女横並び（両方化け物）＋ リアル男単体 ＋ リアル女単体（安全2：化け物2）
    return {
        modeIdx,
        floors: [
            buildWomenDuoFloor('women_duo_chase', 'chase', '並んで逃げ込んできた2人の女性と背後の化け物'),
            buildRealDuoFloor('real_duo_monster', true, '並んで迫る人間に化けた2体の化け物'),
            buildSinglePersonFloor('real_male_solo', ENTITY_KIND.REAL_HUMAN, '廊下の奥から来た会社員'),
            buildSinglePersonFloor('real_female_solo', ENTITY_KIND.REAL_WOMAN, '廊下の奥から来た女性')
        ]
    };
}

/**
 * バケモノ追い越し3パターン（#15 SPLIT_SHADOW 先発統一・左右レーン分離・貫通0%）を構築する
 * - 'morph'    ：奥ドア SPLIT_SHADOW(0.15) のすぐ後ろ(0.560 vs 0.525)で MIMIC が豹変→加速して廊下中央(depth 0.399)で追い越し
 * - 'sprinter' ：中ドア SPLIT_SHADOW(0.17) を後ろから全速力 SPRINTER(0.43) が目の前(depth 0.320)で猛追い越し
 * - 'upperWall'：中ドア SPLIT_SHADOW(0.16) の背後上壁(0.62)を 0.85s に REAL_BREAKER(0.50) が破断落下→廊下中央(depth 0.437)で追い越し
 * @param {'morph'|'sprinter'|'upperWall'} outcome
 * @returns {object}
 */
function buildOvertakeMonsterFloor(outcome) {
    const firstLeft = Math.random() < 0.5;
    const secondLane = firstLeft ? 0.17 : -0.17;
    const lightMode = pickRandom([LIGHT_MODE.DIM, LIGHT_MODE.FLICKER]);
    const lampPattern = pickRandom([LAMP_PATTERN.FAR_OUT, LAMP_PATTERN.MID_DEAD, LAMP_PATTERN.SINGLE_FLICKER]);

    if (outcome === 'morph') {
        const firstDoor = firstLeft ? 'leftFar' : 'rightFar';
        return {
            slotId: 'overtake_monster',
            isOvertakeFloor: true,
            isNoFirst: true,
            lightMode,
            lampPattern,
            note: '迫る化け物を変貌して追い越した化け物',
            spawns: [
                { kind: ENTITY_KIND.SPLIT_SHADOW, source: firstDoor, delay: 0.10, speed: 0.15 },
                makeRealSpawn(ENTITY_KIND.MIMIC, {
                    source: 'far',
                    delay: 0.20,
                    speed: 0.22,
                    lane: secondLane,
                    revealDepth: 0.56
                })
            ]
        };
    }

    if (outcome === 'sprinter') {
        const firstDoor = firstLeft ? 'leftMid' : 'rightMid';
        return {
            slotId: 'overtake_monster',
            isOvertakeFloor: true,
            isNoFirst: true,
            lightMode,
            lampPattern,
            note: '迫る化け物を全速力で追い越した化け物',
            spawns: [
                { kind: ENTITY_KIND.SPLIT_SHADOW, source: firstDoor, delay: 0.25, speed: 0.17 },
                { kind: ENTITY_KIND.SPRINTER, source: 'far', delay: 0.55, speed: 0.43, lane: secondLane }
            ]
        };
    }

    // 'upperWall'：先発は最初から化け物確定の SPLIT_SHADOW（誤認理不尽死 0%・実質猶予 1.20s）
    const firstDoor = firstLeft ? 'leftMid' : 'rightMid';
    return {
        slotId: 'overtake_monster',
        isOvertakeFloor: true,
        isNoFirst: true,
        lightMode,
        lampPattern,
        note: '壁を破って前の化け物を追い越した化け物',
        spawns: [
            { kind: ENTITY_KIND.SPLIT_SHADOW, source: firstDoor, delay: 0.25, speed: 0.16 },
            {
                kind: ENTITY_KIND.REAL_BREAKER,
                source: 'far',
                delay: 0.85,
                speed: 0.50,
                lane: secondLane,
                breachType: 'upperWall',
                breachDepth: 0.62
            }
        ]
    };
}

/**
 * 消灯階2パターン（何も起きない階 / 上壁・脇ドア飛び出し階）を案B(現行 SEQUENTIAL_OUT: 奥3本消灯＆手前1本残し)で構築する
 * - 常に人間0人（合計15人保証を厳密維持）
 * - 前半 0.00s〜2.62s（FLICKER＋SEQUENTIAL_OUT＋左右ランダム反転空きドア 0.55s＋逆側 farKnock 1.55s）は両パターン完全同一（メタ読み0%）
 * - 'empty'：何も起きないまま暗がり＆静寂が続く（後半フェイントを置かないことで 2.72s までのメタ判別を 0% 化）
 * - 'door' / 'upperWall'：playSubSilenceDrop 終了(2.62s)＋100ms 静寂後の delay: 2.72s に REAL_BREAKER が速度 0.50 で壁・扉をぶち破って猛突進
 * @param {'empty'|'door'|'upperWall'} outcome
 * @returns {object}
 */
function buildBlackoutFloor(outcome) {
    const feintDoor = pickRandom(['leftFar', 'rightFar']);
    const knockDoor = OPPOSITE_DOOR_MAP[feintDoor];

    if (outcome === 'door') {
        const breachDoor = pickRandom(['leftMid', 'rightMid']);
        return {
            slotId: 'blackout_ambush',
            isBlackoutFloor: true,
            lightMode: LIGHT_MODE.FLICKER,
            lampPattern: LAMP_PATTERN.SEQUENTIAL_OUT,
            note: '誰もいない階に潜んでいた壁を破る化け物',
            spawns: [
                {
                    kind: ENTITY_KIND.REAL_BREAKER,
                    source: breachDoor,
                    delay: 2.72,
                    speed: 0.50,
                    breachType: 'door',
                    breachDepth: 0.64
                }
            ],
            doorFeints: [
                { door: feintDoor, startTime: 0.55, holdSec: 0.35, peakOpen: 0.65, slam: true }
            ],
            farKnock: { time: 1.55, door: knockDoor }
        };
    }

    if (outcome === 'upperWall') {
        const upperLane = pickRandom([-0.08, 0.08]);
        return {
            slotId: 'blackout_ambush',
            isBlackoutFloor: true,
            lightMode: LIGHT_MODE.FLICKER,
            lampPattern: LAMP_PATTERN.SEQUENTIAL_OUT,
            note: '誰もいない階に潜んでいた壁を破る化け物',
            spawns: [
                {
                    kind: ENTITY_KIND.REAL_BREAKER,
                    source: 'far',
                    delay: 2.72,
                    speed: 0.50,
                    lane: upperLane,
                    breachType: 'upperWall',
                    breachDepth: 0.62
                }
            ],
            doorFeints: [
                { door: feintDoor, startTime: 0.55, holdSec: 0.35, peakOpen: 0.65, slam: true }
            ],
            farKnock: { time: 1.55, door: knockDoor }
        };
    }

    // 'empty'：何も起きない消灯階（前半 0.00〜2.62s は飛び出し階と完全同一・メタ読み0%）
    return {
        slotId: 'blackout_empty',
        isBlackoutFloor: true,
        lightMode: LIGHT_MODE.FLICKER,
        lampPattern: LAMP_PATTERN.SEQUENTIAL_OUT,
        note: '誰もいない階',
        spawns: [],
        doorFeints: [
            { door: feintDoor, startTime: 0.55, holdSec: 0.35, peakOpen: 0.65, slam: true }
        ],
        farKnock: { time: 1.55, door: knockDoor }
    };
}

/**
 * #21(breaker_event)をバランスシャッフルバッグの結果から構築する
 * - 常に人間1人（合計15人保証を厳密維持）
 * - 25F以下2D単体禁止＆メタ読み0%を両立するため、全分岐(door / upperWall / safe)へ noLowerFloor: true を統一適用
 * - 'door'(25%)：横の中ドア(leftMid/rightMid)粉砕突破＋REAL_BREAKER 猛追(delay: 3.65, speed: 0.50)
 * - 'upperWall'(25%)：上壁・天井(depth:0.62)ぶち破り落下＋REAL_BREAKER 猛追(delay: 3.65, speed: 0.50)
 * - 'safe'(50%)：同じ照明・速度・構図のまま何も壊れない静かな通常人間階（メタ読み0%）
 * @param {'door'|'upperWall'|'safe'} outcome
 * @returns {object}
 */
function buildBreakerEventFloor(outcome) {
    const lightMode = pickRandom([LIGHT_MODE.NORMAL, LIGHT_MODE.DIM]);
    const lampPattern = pickRandom([LAMP_PATTERN.ALL_ON, LAMP_PATTERN.MID_DEAD]);

    if (outcome === 'door') {
        const breachDoor = pickRandom(['leftMid', 'rightMid']);
        return {
            slotId: 'breaker_event',
            noLowerFloor: true,
            lightMode,
            lampPattern,
            note: '壁を破る異質な化け物に追われる人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.10, speed: 0.25, lane: 0.0 },
                {
                    kind: ENTITY_KIND.REAL_BREAKER,
                    source: breachDoor,
                    delay: 3.65,
                    speed: 0.50,
                    breachType: 'door',
                    breachDepth: 0.64
                }
            ]
        };
    }

    if (outcome === 'upperWall') {
        const upperLane = pickRandom([-0.08, 0.08]);
        return {
            slotId: 'breaker_event',
            noLowerFloor: true,
            lightMode,
            lampPattern,
            note: '壁を破る異質な化け物に追われる人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.10, speed: 0.25, lane: 0.0 },
                {
                    kind: ENTITY_KIND.REAL_BREAKER,
                    source: 'far',
                    delay: 3.65,
                    speed: 0.50,
                    lane: upperLane,
                    breachType: 'upperWall',
                    breachDepth: 0.62
                }
            ]
        };
    }

    // 'safe'(50%)：全く同じ構図のまま何も壊れない静かな通常人間階
    return {
        slotId: 'breaker_event',
        noLowerFloor: true,
        lightMode,
        lampPattern,
        note: '廊下の奥から走ってきた人間',
        spawns: [
            { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.10, speed: 0.25, lane: 0.0 }
        ],
        doorFeints: maybeRandomDoorFeint(0.30)
    };
}

/**
 * 最終階（02F）のクライマックスを3パターンから選出する（直前パターン2連続禁止）
 * - 全パターン共通：人間1人 ＋ 左窓 stare ＋ 右窓 bang（100%左右分離・フェア猶予 >= 1.56s・15人保証厳守）
 * @param {number} prevFinalPattern
 * @returns {{ patternIdx: number, template: object }}
 */
function buildFinalStage(prevFinalPattern) {
    const candidates = [];
    for (let i = 0; i < 3; i++) {
        if (i !== prevFinalPattern) candidates.push(i);
    }
    const patternIdx = pickRandom(candidates.length > 0 ? candidates : [0, 1, 2]);

    if (patternIdx === 0) {
        // パターン1：最後の人間 ＋ 左窓 ghost(stare) ＋ 右窓 crawler(bang)
        const finalCrawlerDoor = 'rightFar';
        return {
            patternIdx,
            template: {
                slotId: 'final_stage',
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
            }
        };
    }

    if (patternIdx === 1) {
        // パターン2：最後の人間 ＋ 左窓 splitShadow(stare) ＋ 右窓 dropLurker(bang・人間乗車完了と同時着地)
        return {
            patternIdx,
            template: {
                slotId: 'final_stage',
                lightMode: LIGHT_MODE.RED_EMERGENCY,
                lampPattern: LAMP_PATTERN.PASS_OUT,
                note: '最後の人間と迫る化け物',
                spawns: [
                    { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.1, speed: 0.26, lane: 0.0 },
                    { kind: ENTITY_KIND.SPLIT_SHADOW, source: 'far', delay: 2.25, speed: 0.24, lane: -0.18 },
                    { kind: ENTITY_KIND.DROP_LURKER, source: 'far', delay: 2.75, speed: TIMING.DROP_RUSH_SPEED, lane: 0.16 }
                ],
                doorFeints: [
                    { door: pickRandom(['leftFar', 'rightFar']), startTime: 1.35, holdSec: 0.30, peakOpen: 0.58, slam: true }
                ]
            }
        };
    }

    // パターン3：最後の人間 ＋ 左窓 hatWoman(stare) ＋ 右窓 sprinter(bang・高速追撃)
    return {
        patternIdx,
        template: {
            slotId: 'final_stage',
            lightMode: LIGHT_MODE.RED_EMERGENCY,
            lampPattern: LAMP_PATTERN.PASS_OUT,
            note: '最後の人間と迫る化け物',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.1, speed: 0.26, lane: 0.0 },
                { kind: ENTITY_KIND.HAT_WOMAN, source: 'far', delay: 2.05, speed: 0.22, lane: -0.18 },
                { kind: ENTITY_KIND.SPRINTER, source: 'far', delay: 3.15, speed: 0.40, lane: 0.16 }
            ],
            doorFeints: [
                { door: pickRandom(['leftFar', 'rightFar']), startTime: 1.35, holdSec: 0.30, peakOpen: 0.58, slam: true }
            ]
        }
    };
}

/**
 * ============================================================================
 * 偏りのない 4 層アンチ偏りランダムエンジン（メタタグ解析・8大制約＋25F境界＆ペーシング制約・3ゾーン均等・クロスラン回避）
 * ============================================================================
 */

/**
 * テンプレートの属性から制約判定用メタデータを事前計算して付与する（探索ループ内の計算負荷最小化）
 * - primaryType は相互排他4大系統：
 *   'SAFE'（消灯無人階統合済み）／ 'MIMIC' ／ 'CHASE' ／ 'SOLO_MONSTER'
 * @param {object} tpl
 * @returns {object}
 */
function annotateTemplateMeta(tpl) {
    const spawns = tpl.spawns || [];
    const monsterKinds = [];
    let hasHuman = false;
    let hasMimic = false;
    let isRealAny = false;
    let isCeilingGroup = false;
    let hasBreaker = false;
    let isSurpriseAnchor = false;

    for (let i = 0; i < spawns.length; i++) {
        const sp = spawns[i];
        const k = sp.kind;
        if (isHumanKind(k)) {
            hasHuman = true;
        } else {
            if (monsterKinds.indexOf(k) === -1) {
                monsterKinds.push(k);
            }
            if (isMimicEntityKind(k)) hasMimic = true;
        }

        if (isRealAnyKind(k)) isRealAny = true;
        if (
            k === ENTITY_KIND.DROP_LURKER ||
            k === ENTITY_KIND.CEILING ||
            (k === ENTITY_KIND.REAL_BREAKER && sp.breachType === 'upperWall')
        ) {
            isCeilingGroup = true;
        }
        if (k === ENTITY_KIND.REAL_BREAKER) {
            hasBreaker = true;
            isSurpriseAnchor = true;
        }
        if (
            k === ENTITY_KIND.REAL_MONSTER ||
            k === ENTITY_KIND.REAL_HOOD ||
            k === ENTITY_KIND.SPRINTER
        ) {
            isSurpriseAnchor = true;
        }
    }

    const isBlackoutFloor = Boolean(tpl.isBlackoutFloor);
    const isOvertakeFloor = Boolean(tpl.isOvertakeFloor);
    const isNoLowerFloor = Boolean(tpl.noLowerFloor);
    const isDoubleDoor = Boolean(tpl.isDoubleDoor);
    const slotId = tpl.slotId || '';

    if (
        spawns.length === 0 ||
        spawns.length >= 3 ||
        isBlackoutFloor ||
        isOvertakeFloor ||
        slotId === 'real_duo_human' ||
        slotId === 'real_duo_monster' ||
        slotId === 'women_duo_human' ||
        slotId === 'women_duo_monster' ||
        slotId === 'women_duo_chase' ||
        slotId === 'double_door_escape' ||
        slotId === 'double_door_mimic'
    ) {
        isSurpriseAnchor = true;
    }

    let primaryType = 'SAFE';
    if (monsterKinds.length === 0) {
        primaryType = 'SAFE';
    } else if (hasMimic) {
        primaryType = 'MIMIC';
    } else if (hasHuman) {
        primaryType = 'CHASE';
    } else {
        primaryType = 'SOLO_MONSTER';
    }

    const isRedEmergency = (tpl.lightMode === LIGHT_MODE.RED_EMERGENCY);
    const isQuietDelay = (spawns.length === 0 || Boolean(tpl.farKnock) || isBlackoutFloor);
    const isNoFirst = (
        Boolean(tpl.isNoFirst) ||
        spawns.length === 0 ||
        isBlackoutFloor ||
        isOvertakeFloor ||
        isRedEmergency ||
        tpl.lightMode === LIGHT_MODE.BLACKOUT_FLICKER ||
        hasBreaker
    );

    tpl._meta = {
        slotId,
        monsterKinds,
        hasHuman,
        primaryType,
        isRealAny,
        isCeilingGroup,
        isQuietDelay,
        isRedEmergency,
        isBlackoutFloor,
        isNoLowerFloor,
        isDoubleDoor,
        isNoFirst,
        isSurpriseAnchor
    };
    return tpl;
}

/**
 * 2つのテンプレートが同一の化け物種別(ENTITY_KIND)を共有しているか判定する
 * @param {object} metaA
 * @param {object} metaB
 * @returns {boolean}
 */
function hasSharedMonsterKind(metaA, metaB) {
    const aKinds = metaA.monsterKinds;
    const bKinds = metaB.monsterKinds;
    if (aKinds.length === 0 || bKinds.length === 0) return false;
    for (let i = 0; i < aKinds.length; i++) {
        if (bKinds.indexOf(aKinds[i]) !== -1) {
            return true;
        }
    }
    return false;
}

/**
 * 22階統一プール順列の総合ペナルティスコアを算出する（0 が理想解）
 * - 第1層：8大ハード隣接・端点制約 ＋ isDoubleDoor 2連続禁止 ＋ 怪物5連続禁止 ＋ 人間0人4連続禁止 ＋ 後半リッチSAFE 2階以上保証（違反1件 +100）＋ 25F境界(idx >= 11) noLowerFloor 制約（違反1件 +500）
 * - 第2層：3ゾーン(序盤0..6 / 中盤7..14 / 下層15..21)均等分散＋消灯階別ゾーン分散 blackoutCnt <= 1（範囲外1件 +20）
 * - 第3層：クロスラン履歴（同階再発 +25 ／ サプライズ枠の同ゾーン＆±3階以内 +18）＋ 29F〜27F(idx 9..10) ソフト回避（+8）
 * @param {Array<object>} arr
 * @param {object} finalMeta
 * @param {Record<string, number>} prevSlotIndex
 * @returns {number}
 */
function scoreUnifiedPool(arr, finalMeta, prevSlotIndex) {
    const n = arr.length;
    if (n === 0) return 0;

    let score = 0;

    // 1. 端点ハード制約（48F 開幕安全 ＆ 04F⇔02F 連結重複禁止）
    const firstM = arr[0]._meta;
    if (firstM.isNoFirst) score += 100;

    const lastM = arr[n - 1]._meta;
    if (lastM.isRedEmergency) score += 100;
    if (finalMeta) {
        if (hasSharedMonsterKind(lastM, finalMeta)) score += 100;
        if (finalMeta.isCeilingGroup && lastM.isCeilingGroup) score += 100;
    }

    // 25F以下(idx >= 11)への単純2D単体・遅い2D即バレ単体配置を完全禁止(+500) ＆ 29F〜27F(idx 9..10)ソフト回避(+8)
    for (let i = SOFT_LOWER_START_IDX; i < n; i++) {
        if (arr[i]._meta.isNoLowerFloor) {
            score += (i >= LOWER_FLOOR_START_IDX) ? 500 : 8;
        }
    }

    // 2. 隣接ハード制約（全21境界）
    for (let i = 0; i < n - 1; i++) {
        const a = arr[i]._meta;
        const b = arr[i + 1]._meta;
        if (hasSharedMonsterKind(a, b)) score += 100;
        if (a.primaryType === b.primaryType) score += 100;
        if (a.isCeilingGroup && b.isCeilingGroup) score += 100;
        if (a.isRealAny && b.isRealAny) score += 100;
        if (a.isQuietDelay && b.isQuietDelay) score += 100;
        if (a.isRedEmergency && b.isRedEmergency) score += 100;
        if (a.isDoubleDoor && b.isDoubleDoor) score += 100;
    }

    // 3. ペーシング連続禁止（怪物階5連続禁止・人間0人階4連続禁止）＆ 後半11階(25F〜04F)リッチSAFE 2階以上保証
    let monsterStreak = 0;
    let noHumanStreak = 0;
    let lowerSafeCnt = 0;

    for (let i = 0; i < n; i++) {
        const m = arr[i]._meta;
        if (m.primaryType !== 'SAFE') {
            monsterStreak++;
            if (monsterStreak >= 5) score += 100;
        } else {
            monsterStreak = 0;
            if (i >= LOWER_FLOOR_START_IDX) {
                lowerSafeCnt++;
            }
        }

        if (!m.hasHuman) {
            noHumanStreak++;
            if (noHumanStreak >= 4) score += 100;
        } else {
            noHumanStreak = 0;
        }
    }

    if (lowerSafeCnt < 2) {
        score += (2 - lowerSafeCnt) * 100;
    }

    // 4. 3ゾーン均等分散（序盤7・中盤8・下層7：全132通りで100%余裕充足する数理バンド）
    for (let z = 0; z < ZONE_BOUNDS.length; z++) {
        const startIdx = ZONE_BOUNDS[z][0];
        const endIdx = Math.min(n, ZONE_BOUNDS[z][1]);
        let safeCnt = 0;
        let chaseCnt = 0;
        let mimicCnt = 0;
        let soloCnt = 0;
        let realCnt = 0;
        let redCnt = 0;
        let blackoutCnt = 0;

        for (let i = startIdx; i < endIdx; i++) {
            const m = arr[i]._meta;
            if (m.primaryType === 'SAFE') safeCnt++;
            else if (m.primaryType === 'CHASE') chaseCnt++;
            else if (m.primaryType === 'MIMIC') mimicCnt++;
            else soloCnt++;

            if (m.isRealAny) realCnt++;
            if (m.isRedEmergency) redCnt++;
            if (m.isBlackoutFloor) blackoutCnt++;
        }

        if (safeCnt < 1 || safeCnt > 3) score += 20;
        if (chaseCnt < 1 || chaseCnt > 3) score += 20;
        if (mimicCnt > 2) score += 20;
        if (soloCnt < 1 || soloCnt > 3) score += 20;
        if (realCnt < 1 || realCnt > 3) score += 20;
        if (redCnt > 1) score += 20;
        if (blackoutCnt > 1) score += 20;
    }

    // 5. クロスラン履歴ペナルティ（前回と同階再発回避 ＆ サプライズ枠の別ゾーン移動）
    if (prevSlotIndex) {
        for (let i = 0; i < n; i++) {
            const m = arr[i]._meta;
            const prevIdx = prevSlotIndex[m.slotId];
            if (typeof prevIdx !== 'number') continue;

            if (i === prevIdx) {
                score += 25;
            }
            if (m.isSurpriseAnchor) {
                const curZone = getZoneIndex(i);
                const prevZone = getZoneIndex(prevIdx);
                if (curZone === prevZone || Math.abs(i - prevIdx) <= 3) {
                    score += 18;
                }
            }
        }
    }

    return score;
}

/**
 * noLowerFloor フラグ付きテンプレートが必ず前半11枠(idx 0..10)に収まる
 * 条件付き厳密一様分布の初期順列候補を生成する（バイアスゼロ・O(N)）
 * @param {Array<object>} pool
 * @returns {Array<object>}
 */
function buildBoundaryValidCandidate(pool) {
    const lowerBlocked = [];
    const flexible = [];
    for (let i = 0; i < pool.length; i++) {
        const tpl = pool[i];
        if (tpl && tpl._meta && tpl._meta.isNoLowerFloor) {
            lowerBlocked.push(tpl);
        } else {
            flexible.push(tpl);
        }
    }

    const upperSlots = Math.min(LOWER_FLOOR_START_IDX, pool.length);
    if (lowerBlocked.length > upperSlots) {
        // 万一の超過時は全体シャッフルへ安全フォールバック
        return shuffleCopy(pool);
    }

    const shuffledFlex = shuffleCopy(flexible);
    const fillCount = upperSlots - lowerBlocked.length;
    const upperHalf = lowerBlocked.concat(shuffledFlex.slice(0, fillCount));
    const lowerHalf = shuffledFlex.slice(fillCount);
    return shuffleCopy(upperHalf).concat(lowerHalf);
}

/**
 * 48F〜04Fの全22テンプレートを4層アンチ偏りエンジンでスマートシャッフルする
 * - 条件付き厳密一様サンプリング(buildBoundaryValidCandidate)で160回探索し、理想解(スコア0)を高速探索
 * - 未達時は最良候補へ最大50パスの決定論的2-opt局所スワップ修復を適用（noLowerFloor 境界越えスキップ付き・欠落ゼロ）
 * @param {Array<object>} pool
 * @param {object} finalMeta
 * @param {Record<string, number>} prevSlotIndex
 * @returns {Array<object>}
 */
function smartShuffleUnifiedPool(pool, finalMeta, prevSlotIndex) {
    let best = null;
    let bestScore = Infinity;

    for (let attempt = 0; attempt < 160; attempt++) {
        const candidate = buildBoundaryValidCandidate(pool);
        const s = scoreUnifiedPool(candidate, finalMeta, prevSlotIndex);
        if (s === 0) {
            return candidate;
        }
        if (s < bestScore) {
            best = candidate;
            bestScore = s;
        }
    }

    // 決定論的2-opt局所スワップ修復（最大50パス・noLowerFloor 境界越えスワップは完全スキップ）
    const arr = best ? best.slice() : buildBoundaryValidCandidate(pool);
    const n = arr.length;
    let curScore = scoreUnifiedPool(arr, finalMeta, prevSlotIndex);

    for (let pass = 0; pass < 50 && curScore > 0; pass++) {
        let improved = false;
        for (let i = 0; i < n && curScore > 0; i++) {
            for (let j = i + 1; j < n; j++) {
                if (
                    i < LOWER_FLOOR_START_IDX &&
                    j >= LOWER_FLOOR_START_IDX &&
                    arr[i]._meta.isNoLowerFloor
                ) {
                    continue;
                }

                const tmp = arr[i];
                arr[i] = arr[j];
                arr[j] = tmp;

                const nextScore = scoreUnifiedPool(arr, finalMeta, prevSlotIndex);
                if (nextScore < curScore) {
                    curScore = nextScore;
                    improved = true;
                    break;
                }

                // 改善しなければ元へ戻す
                arr[j] = arr[i];
                arr[i] = tmp;
            }
        }
        if (!improved) break;
    }

    return arr;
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
 * 1プレイ分の停車フロアシナリオ群（50階→1階・全23停車階）を生成する
 * - どの編成モード(全11モード)・シャッフル・最終階パターン・追い越し分岐・#21分岐でも必ず合計15人の人間が出現する構成
 *   48F〜04F 統一4層アンチ偏りシャッフル22階：14人 ／ 最終階02F（3パターン連続禁止）：1人
 * - 全15種の化け物すべてと1周100%遭遇 ＋ 消灯2パターン(何も起きない階＆上/脇飛び出し階)＆バケモノ追い越し3パターンを毎プレイ収録
 * - 8大ハード隣接制約＋25F最適境界(noLowerFloor)＋怪物5連続禁止＋人間0人4連続禁止＋後半リッチSAFE 2階以上保証＋3ゾーン分散＋クロスラン履歴回避により、偏り・ワンパターン・怪物連打・同階再発を徹底根絶
 * @returns {Array<object>}
 */
export function generateRunScenarios() {
    // クロスラン履歴とバランスシャッフルバッグを読み込み
    const history = loadRunHistory();

    // 1. 最終階(02F)を先に選出（直前パターン2連続禁止＆04Fとの化け物・天井系重複回避に使用）
    const finalPick = buildFinalStage(history.prevFinalPattern);
    const finalTemplate = annotateTemplateMeta(finalPick.template);

    // 2. リアル男女＆女性横並び4階枠を全11編成モードから構築（直前モード2連続禁止＆3大グループ3連続防止・常に4階・合計人間4人・安全2：化け物2）
    const realPick = buildRealPairAndTrioFloors(history);
    const realFloors = realPick.floors;

    // 3. バケモノ追い越し階(#15: overtake_monster)を3回1セット・バランスバッグから構築（常に人間0人・SPLIT_SHADOW先発）
    const overtakeOutcome = drawOvertakeBagOutcome(history);
    const overtakeFloor = buildOvertakeMonsterFloor(overtakeOutcome);

    // 4. #21(breaker_event)を4回1セット・バランスバッグから構築（常に人間1人・全分岐 noLowerFloor: true）
    //    同ランで上壁追い越し('upperWall')を引いた場合は壁破り3回過多を防ぐため 'safe' を優先消費
    const breakerOutcome = drawBreakerBagOutcome(history, overtakeOutcome === 'upperWall');
    const breakerEventFloor = buildBreakerEventFloor(breakerOutcome);

    // 5. 消灯2パターン（何も起きない階 ＆ 上壁/脇ドア飛び出し階）の両方を毎プレイ必須構築（常に人間0人）
    //    同ランで上壁追い越し('upperWall')または #21 の壁破りが出る場合は横ドア⇔上壁の別パターンへ自動ペアリング
    const rawAmbushOutcome = drawBlackoutAmbushOutcome(history);
    let resolvedAmbushOutcome = rawAmbushOutcome;
    if (overtakeOutcome === 'upperWall') {
        resolvedAmbushOutcome = 'door';
    } else if (breakerOutcome !== 'safe' && rawAmbushOutcome === breakerOutcome) {
        resolvedAmbushOutcome = (breakerOutcome === 'door') ? 'upperWall' : 'door';
    }
    const blackoutEmptyFloor = buildBlackoutFloor('empty');
    const blackoutAmbushFloor = buildBlackoutFloor(resolvedAmbushOutcome);

    // 各階のランダムドア・クロスチェイス・時間差2人避難ドア準備
    const delayDoor1 = pickRandom(['leftFar', 'rightFar']);
    const doubleEscapeDoor1 = pickRandom(['leftFar', 'rightFar']);
    const doubleEscapeDoor2 = (doubleEscapeDoor1 === 'leftFar') ? 'rightMid' : 'leftMid';
    const [doubleEscapeStyle1, doubleEscapeStyle2] = pickDistinctStyleIndices();

    const crawlerChaseFromSide = Math.random() < 0.5;
    const crawlerChaseDoor = pickRandom(['leftMid', 'rightMid']);
    const crawlerCrossFarDoor = (crawlerChaseDoor === 'leftMid') ? 'rightFar' : 'leftFar';

    const ghostChaseFromSide = Math.random() < 0.5;
    const ghostChaseDoor = pickRandom(['leftMid', 'rightMid']);
    const ghostCrossFarDoor = (ghostChaseDoor === 'leftMid') ? 'rightFar' : 'leftFar';

    const hatWomanHumanDoor = pickRandom(['leftMid', 'rightMid']);
    const spiralMimicDoor = pickRandom(['leftFar', 'rightFar']);
    const dropLurkerHumanDoor = pickRandom(['leftMid', 'rightMid']);

    // 48F〜04F 統一シャッフルプール（全22階・合計人間14人・全15種化け物＆消灯2パターン＆追い越し階必須収録）
    const unifiedPool = [
        // 1: 基本の人間1人（30%無害ドアフェイント付き・25F以下禁止＋29F〜27Fソフト回避）
        {
            slotId: 'human_solo',
            noLowerFloor: true,
            lightMode: LIGHT_MODE.NORMAL,
            lampPattern: LAMP_PATTERN.ALL_ON,
            note: '廊下の奥から走ってきた人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.2, speed: 0.22, lane: 0.02 }
            ],
            doorFeints: maybeRandomDoorFeint(0.30)
        },
        // 2: 背の高い化け物（安全な照明＆電灯バリエーション＋確率フェイント・25F以下禁止＋29F〜27Fソフト回避）
        {
            slotId: 'tall_solo',
            noLowerFloor: true,
            lightMode: pickRandom([LIGHT_MODE.FLICKER, LIGHT_MODE.DIM]),
            lampPattern: pickRandom([LAMP_PATTERN.FAR_OUT, LAMP_PATTERN.MID_DEAD, LAMP_PATTERN.SINGLE_FLICKER]),
            note: '背の高い化け物',
            spawns: [
                { kind: ENTITY_KIND.TALL, source: 'far', delay: 0.15, speed: 0.19, lane: -0.04 }
            ],
            doorFeints: maybeRandomDoorFeint()
        },
        // 3: 化け物に追われてくる人間（50%で左右ドア・クロスチェイス派生＋安全な照明＆電灯バリエーション）
        {
            slotId: 'crawler_chase',
            lightMode: pickRandom([LIGHT_MODE.NORMAL, LIGHT_MODE.DIM]),
            lampPattern: pickRandom([LAMP_PATTERN.ALL_ON, LAMP_PATTERN.MID_DEAD, LAMP_PATTERN.FAR_OUT]),
            note: '化け物に追われてきた人間',
            spawns: crawlerChaseFromSide
                ? [
                    { kind: ENTITY_KIND.HUMAN, source: crawlerChaseDoor, delay: 0.25, speed: 0.23 },
                    { kind: ENTITY_KIND.CRAWLER, source: crawlerCrossFarDoor, delay: 1.00, speed: 0.25 }
                ]
                : [
                    { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.1, speed: 0.25, lane: -0.08 },
                    { kind: ENTITY_KIND.CRAWLER, source: 'far', delay: 2.15, speed: 0.25, lane: 0.08 }
                ]
        },
        // 4: 誰もいないと思わせて逆側の空きドアがチラ開き→静寂後の遠方ノック→奥の部屋から遅れて出る人間（25F以下禁止＋29F〜27Fソフト回避）
        {
            slotId: 'delay_1',
            noLowerFloor: true,
            lightMode: LIGHT_MODE.DIM,
            lampPattern: LAMP_PATTERN.ALL_ON,
            note: '奥の部屋から遅れて出た人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: delayDoor1, delay: 1.65, speed: 0.22 }
            ],
            doorFeints: [
                { door: OPPOSITE_DOOR_MAP[delayDoor1], startTime: 0.45, holdSec: 0.35, peakOpen: 0.55, slam: true }
            ],
            farKnock: { time: 1.28, door: delayDoor1 }
        },
        // 5: 2体目のリアル怪物（布を被った化け物／安全な照明＆電灯バリエーション＋確率フェイント）
        {
            slotId: 'real_hood',
            lightMode: pickRandom([LIGHT_MODE.DIM, LIGHT_MODE.FLICKER]),
            lampPattern: pickRandom([LAMP_PATTERN.MID_DEAD, LAMP_PATTERN.FAR_OUT, LAMP_PATTERN.SINGLE_FLICKER]),
            note: '布を被った化け物',
            spawns: [
                { kind: ENTITY_KIND.REAL_HOOD, source: 'far', delay: 0.25, speed: 0.19, lane: 0.0 }
            ],
            doorFeints: maybeRandomDoorFeint()
        },
        // 6: リアル男女＆女性横並び・3人連続ラッシュ枠 #1
        realFloors[0],
        // 7: 消灯階①（何も起きない階・必須収録）
        blackoutEmptyFloor,
        // 8: リアル男女＆女性横並び・3人連続ラッシュ枠 #2
        realFloors[1],
        // 9: 看護師＋背後から赤い服の化け物（50%で左右ドア・クロスチェイス派生＋安全な照明＆電灯バリエーション＋確率フェイント）
        {
            slotId: 'ghost_chase',
            lightMode: pickRandom([LIGHT_MODE.FLICKER, LIGHT_MODE.DIM]),
            lampPattern: pickRandom([LAMP_PATTERN.PASS_OUT, LAMP_PATTERN.FAR_OUT]),
            note: '赤い服の化け物に追われる人間',
            spawns: ghostChaseFromSide
                ? [
                    { kind: ENTITY_KIND.HUMAN, source: ghostChaseDoor, delay: 0.25, speed: 0.23, forcedStyleIdx: 1 },
                    { kind: ENTITY_KIND.GHOST, source: ghostCrossFarDoor, delay: 1.05, speed: 0.24 }
                ]
                : [
                    { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.1, speed: 0.25, lane: 0.05, forcedStyleIdx: 1 },
                    { kind: ENTITY_KIND.GHOST, source: 'far', delay: 2.05, speed: 0.24, lane: -0.05 }
                ],
            doorFeints: maybeRandomDoorFeint()
        },
        // 10: 中ほどの部屋から人間＋奥から白い帽子の化け物（安全な照明＆電灯バリエーション）
        {
            slotId: 'hat_chase',
            lightMode: pickRandom([LIGHT_MODE.NORMAL, LIGHT_MODE.DIM]),
            lampPattern: pickRandom([LAMP_PATTERN.SINGLE_FLICKER, LAMP_PATTERN.MID_DEAD]),
            note: '横の部屋から出た人間と白い帽子の化け物',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: hatWomanHumanDoor, delay: 0.7, speed: 0.23 },
                { kind: ENTITY_KIND.HAT_WOMAN, source: 'far', delay: 1.30, speed: 0.19, lane: 0.0 }
            ],
            doorFeints: [
                { door: OPPOSITE_DOOR_MAP[hatWomanHumanDoor], startTime: 0.35, holdSec: 0.28, peakOpen: 0.48, slam: true }
            ]
        },
        // 11: 奥の部屋から顔が渦の化け物（擬態第2系統・変貌深度ランダム＋安全バリエーション＋確率フェイント）
        {
            slotId: 'spiral_solo',
            lightMode: pickRandom([LIGHT_MODE.DIM, LIGHT_MODE.NORMAL]),
            lampPattern: pickRandom([LAMP_PATTERN.MID_DEAD, LAMP_PATTERN.FAR_OUT, LAMP_PATTERN.ALL_ON]),
            note: '奥の部屋から出た顔が渦の化け物',
            spawns: [
                { kind: ENTITY_KIND.SPIRAL_MIMIC, source: spiralMimicDoor, delay: 0.65, speed: 0.19, revealDepth: pickRevealDepth() }
            ],
            doorFeints: maybeRandomDoorFeint()
        },
        // 12: リアル男女＆女性横並び・3人連続ラッシュ枠 #3
        realFloors[2],
        // 13: 赤色非常灯の中で最奥から猛スピードで疾走する化け物（RED_EMERGENCY維持＋電灯バリエーション）
        {
            slotId: 'sprinter_solo',
            lightMode: LIGHT_MODE.RED_EMERGENCY,
            lampPattern: pickRandom([LAMP_PATTERN.PASS_OUT, LAMP_PATTERN.FAR_OUT, LAMP_PATTERN.SEQUENTIAL_OUT]),
            note: '疾走する化け物',
            spawns: [
                { kind: ENTITY_KIND.SPRINTER, source: 'far', delay: 0.15, speed: 0.43, lane: 0.0 }
            ]
        },
        // 14: 前半2D擬態単体（human_solo / breaker_event と同構図で前半3択心理戦化・48F除外＆25F以下禁止）
        {
            slotId: 'mimic_solo',
            noLowerFloor: true,
            isNoFirst: true,
            lightMode: LIGHT_MODE.NORMAL,
            lampPattern: pickRandom([LAMP_PATTERN.ALL_ON, LAMP_PATTERN.MID_DEAD]),
            note: '人間に化けた化け物',
            spawns: [
                { kind: ENTITY_KIND.MIMIC, source: 'far', delay: 0.20, speed: 0.22, lane: 0.02, revealDepth: pickRevealDepth() }
            ],
            doorFeints: maybeRandomDoorFeint(0.30)
        },
        // 15: バケモノ追い越し階（3回1セットバッグ：途中変化追い越し / 全速力追い越し / 上壁破り追い越し・SPLIT_SHADOW先発統一）
        overtakeFloor,
        // 16: 非常灯フロアで横の部屋から人間1人＋乗車直後に背後へ天井から落ちる化け物（チェイス）
        {
            slotId: 'drop_chase',
            lightMode: LIGHT_MODE.RED_EMERGENCY,
            lampPattern: LAMP_PATTERN.SEQUENTIAL_OUT,
            note: '赤い灯りの中、横の部屋から出た人間と天井の化け物',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: dropLurkerHumanDoor, delay: 0.55, speed: 0.22 },
                { kind: ENTITY_KIND.DROP_LURKER, source: 'far', delay: 2.20, speed: TIMING.DROP_RUSH_SPEED, lane: 0.0 }
            ],
            doorFeints: [
                { door: OPPOSITE_DOOR_MAP[dropLurkerHumanDoor], startTime: 1.45, holdSec: 0.38, peakOpen: 0.64, slam: true }
            ]
        },
        // 17: リアル男女＆女性横並び・3人連続ラッシュ枠 #4
        realFloors[3],
        // 18: 人間1人＋天井の化け物（自然な既存構成を維持・猶予1.583s）
        {
            slotId: 'ceiling_chase',
            lightMode: pickRandom([LIGHT_MODE.FLICKER, LIGHT_MODE.DIM]),
            lampPattern: pickRandom([LAMP_PATTERN.SINGLE_FLICKER, LAMP_PATTERN.FAR_OUT, LAMP_PATTERN.MID_DEAD]),
            note: '人間と天井の化け物',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: 'far', delay: 0.25, speed: 0.24, lane: 0.08 },
                { kind: ENTITY_KIND.CEILING, source: 'far', delay: 2.05, speed: 0.24, lane: 0.0 }
            ],
            doorFeints: maybeRandomDoorFeint()
        },
        // 19: 暗闇点滅の中で最奥から静かに迫る1匹目のリアル怪物（BLACKOUT_FLICKER 特権維持）
        {
            slotId: 'real_monster',
            lightMode: LIGHT_MODE.BLACKOUT_FLICKER,
            lampPattern: LAMP_PATTERN.ALL_ON,
            note: '異質な化け物',
            spawns: [
                { kind: ENTITY_KIND.REAL_MONSTER, source: 'far', delay: 0.25, speed: 0.18, lane: 0.0 }
            ]
        },
        // 20: 左右の部屋から時間差で飛び出す2人の避難階（#14から1人移譲で合計15人厳守・後半OKのリッチ安全階・服装双子被り防止）
        {
            slotId: 'double_door_escape',
            isDoubleDoor: true,
            lightMode: pickRandom([LIGHT_MODE.NORMAL, LIGHT_MODE.DIM]),
            lampPattern: pickRandom([LAMP_PATTERN.ALL_ON, LAMP_PATTERN.MID_DEAD, LAMP_PATTERN.FAR_OUT]),
            note: '左右の部屋から時間差で避難してきた2人の人間',
            spawns: [
                { kind: ENTITY_KIND.HUMAN, source: doubleEscapeDoor1, delay: 0.45, speed: 0.23, forcedStyleIdx: doubleEscapeStyle1 },
                { kind: ENTITY_KIND.HUMAN, source: doubleEscapeDoor2, delay: 1.85, speed: 0.23, forcedStyleIdx: doubleEscapeStyle2 }
            ],
            doorFeints: maybeRandomDoorFeint(0.30)
        },
        // 21: 人間追撃・壁破り枠（バランスバッグで偏りゼロの 横ドア破り25% / 上壁破り25% / 静かな人間階50%・全分岐 noLowerFloor）
        breakerEventFloor,
        // 22: 消灯階②（上壁/脇ドアから壁破り怪物が飛び出す階・必須収録）
        blackoutAmbushFloor
    ];

    for (let i = 0; i < unifiedPool.length; i++) {
        annotateTemplateMeta(unifiedPool[i]);
    }

    const shuffledMain = smartShuffleUnifiedPool(
        unifiedPool,
        finalTemplate._meta,
        history.prevSlotIndex
    );

    // 今回の配置結果をクロスラン履歴へ記録（次回プレイでの同階再発・連続モード・3大グループ偏り回避用）
    const nextSlotIndex = Object.create(null);
    for (let i = 0; i < shuffledMain.length; i++) {
        const sid = shuffledMain[i].slotId;
        if (sid) {
            nextSlotIndex[sid] = i;
        }
    }
    const curModeGroup = getModeGroup(realPick.modeIdx);
    if (curModeGroup === history.lastModeGroup) {
        history.modeGroupStreak = (history.modeGroupStreak || 0) + 1;
    } else {
        history.lastModeGroup = curModeGroup;
        history.modeGroupStreak = 1;
    }
    history.prevMode = realPick.modeIdx;
    history.prevFinalPattern = finalPick.patternIdx;
    history.prevSlotIndex = nextSlotIndex;
    saveRunHistory(history);

    const orderedTemplates = [
        ...shuffledMain,
        finalTemplate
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
            const isHuman = isHumanKind(sp.kind);
            const isMonster = !isHuman;
            const isDropLurker = (sp.kind === ENTITY_KIND.DROP_LURKER);
            const isRealBreaker = (sp.kind === ENTITY_KIND.REAL_BREAKER);
            if (isHuman) totalHumansOnFloor++;

            const style = (typeof sp.forcedStyleIdx === 'number' && HUMAN_STYLES[sp.forcedStyleIdx])
                ? HUMAN_STYLES[sp.forcedStyleIdx]
                : pickRandomHumanStyle();

            const doorCfg = SIDE_DOOR_CONFIG[sp.source] || null;
            let startDepth = doorCfg ? doorCfg.spawnDepth : 1.0;
            if (isDropLurker) {
                startDepth = TIMING.DROP_SPAWN_DEPTH;
            } else if (isRealBreaker && sp.breachType === 'upperWall') {
                startDepth = Number.isFinite(sp.breachDepth) ? sp.breachDepth : 0.62;
            }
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
                revealDepth: Number.isFinite(sp.revealDepth) ? sp.revealDepth : 0.32,
                revealed: false,
                revealTimer: 0,
                dropPhase: isDropLurker ? 'cling' : '',
                dropTimer: 0,
                dropYRatio: isDropLurker ? 0 : 1,
                breachType: isRealBreaker ? (sp.breachType || 'door') : '',
                breachDepth: isRealBreaker
                    ? (Number.isFinite(sp.breachDepth) ? sp.breachDepth : startDepth)
                    : 0,
                breachLane: isRealBreaker
                    ? (Number.isFinite(sp.lane) ? sp.lane : targetLane)
                    : 0,
                breachPhase: isRealBreaker ? 'breaching' : '',
                breachTimer: 0,
                breachElapsed: 0,
                breachYRatio: (isRealBreaker && sp.breachType === 'upperWall') ? 0 : 1,
                breachStarted: false,
                phase: Math.random() * Math.PI * 2,
                stepAccum: 0,
                cueTimer: 0.35 + Math.random() * 0.30,
                splitAmount: 0,
                entered: false,
                takenAway: false,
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
            leftBehindFateTriggered: false,
            leftBehindBlackoutTimer: 0,
            leftBehindPostTimer: 0,
            multiBangExtraFired: false,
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