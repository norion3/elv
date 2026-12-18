/**
 * render_scene.js
 * @version v21.0 (Full-Screen Ambush Blackout & Reveal Flash - Phase 3)
 * @changes
 *   - [v21.0] renderScene() の drawElevatorDoorsAndFrame() 直後(drawVignette() の手前)へ、停車中の乗り遅れ暗転中(sc.leftBehindFateTriggered && sc.leftBehindBlackoutTimer > 0)に金属扉・ガラス反射・網入り格子・外側枠ごと全画面を完全漆黒化する停電ブラックアウト(rgba(1,2,3,0.97))を追加
 *   - [v21.0] 暗転明けの再点灯直後 0.07s 間(sc.leftBehindRevealLightTimer > 0.21)のみ蛍光灯復帰フラッシュ(通常階: rgba(210,228,236,0.16*ratio) / 赤色非常灯階: rgba(220,90,85,0.14*ratio))を全画面へ乗せて減衰させ、漆黒→パッと再点灯の明暗コントラストを強化（安全階・通常防御階・その他の全描画は完全無変更）
 *   - [v20.0] (Ambush Audio, Shoulder Chase Visibility & Blackout Silence Polish - Phase 5)
 *            - drawSingleDoorWithGlass() にて停車中(MOVING / CLEAR 以外)かつ worldState.lightIntensity <= 0.05 の完全暗転中のみ glassImpactPool の描画透明度へ 0.10 倍(ctx.globalAlpha = 0.10・try-finally で確実復元・GCゼロ)を適用し、動画(00:12 / 00:19)で確認された暗転中の白い曇り円浮きを完全解消（明転時は即座に 1.00 へ自然復帰・その他の描画は完全無変更）
 *   - [v17.0] (Left-Behind Fate, Deep Floor Atmosphere & Chase Variations - Phase 5)
 *            - 乗り遅れ暗転消滅演出に対応し、drawEntities() にて ent.takenAway === true の個体を描画スキップするよう更新
 *            - 停車中かつ worldState.lightIntensity <= 0.05 の完全暗転中は、廊下＆エンティティ描画直後(扉・ガラスの手前)へ rgba(2,3,5,0.94) の暗転カバーを適用し、天井蛍光灯だけ浮く見た目崩壊を防止
 *            - 深層階環境演出として、1Fクリアを除く currentDisplayFloor <= 17 の周辺ビネットを最大 +0.06(0.72 → 0.78) 深化し、MOVING 中の worldState.lightIntensity < 0.8 時にエレベーター内フレーム＆窓へ一瞬のチカつき暗減衰を反映（その他の投影・廊下・ドア・ヒビ・省電力スキップ処理は完全無変更）
 *   - [v3.0] (Real-Device Polish & Central Cache Buster - Phase 7)
 *            - constants.js / world_state.js / monsters.js の参照を import.meta.url クエリ自動伝播(_Q + Promise.all)へ移行し、今後の手動 ?v= 更新を永久に不要化
 *            - drawEntities におけるガラス窓張り付き時の旧来レーン強制クランプ(±0.14〜±0.26)を撤廃し、simulation.js(v3.0) で確定・滑らか補間された ent.lane(通常±0.33 / tall±0.39)をそのまま投影描画することでガラス窓での半分見切れを完全解消
 *   - [v2.0] (5-Axis Horror Expansion - Phase 7)
 *            - 全モジュール統一キャッシュバスターに伴い constants.js / world_state.js / monsters.js の参照を ?v=2 へ更新
 *            - LAMP_DEPTHS を constants.js 共通定数へ統合し、worldState.lampStates[4] による4本蛍光灯の個別点灯・消灯管描画を実装
 *            - 天井・床・左右壁の多段階グラデーションおよび左右6枚部屋ドアへ4本蛍光灯の局所明暗を反映（消灯区画のリアルな暗転）
 *            - drawEntities へ sampleLampLightAtDepth(ent.depth) を導入し、消灯区画から光の下へ浮かび上がる明暗通過表現（最低視認性保証付き）を実装
 *            - monsters.js(v2.0) の新化け物3種および6系統ゲームオーバー演出描画と連携
 *   - [v1.0] (Initial Modular Architecture - Phase 7)
 *            - GRAVITYマスター設計書(v5.2.0)準拠のTier 4 Canvas 2Dメインレンダラーを新規作成
 *            - 透視廊下・左右6枚部屋ドア・降下シャフト・1階脱出ロビー・強化ガラス窓付き扉＆ヒビ演出を実装
 *            - ctx.shadowBlur完全禁止、arcToベース角丸パス(旧iOS互換)、1px量子化フォントMapキャッシュを実装
 *            - workBuffersによる投影・Zソート再利用(GCゼロ＆強参照解放)、try-finally保護、静止省電力スキップを実装
 *
 * 責務：worldStateおよびmonsters.jsを用いたCanvas 2Dシーン全体の高効率・安全描画
 */

const _Q = new URL(import.meta.url).search;
const [
    {
        ENTITY_KIND,
        GAME_STATE,
        LAMP_DEPTHS,
        LIGHT_MODE,
        SIDE_DOOR_CONFIG,
        SIDE_DOOR_DRAW_ORDER,
        clamp,
        lerp
    },
    {
        worldState,
        workBuffers,
        clearVisibleEntitiesBuffer,
        sampleLampLightAtDepth
    },
    {
        drawEntity,
        drawJumpscare
    }
] = await Promise.all([
    import(`./constants.js${_Q}`),
    import(`./world_state.js${_Q}`),
    import(`./monsters.js${_Q}`)
]);

/** システム等幅フォントファミリー（外部CDNフォント非依存） */
const MONO_FONT_FAMILY = 'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace';

/** 量子化フォント文字列キャッシュ（設計書 第5章 5.3：毎フレーム文字列結合防止） */
const _monoFontCache = new Map();

/**
 * 1px刻みに量子化した等幅フォント文字列をキャッシュ経由で取得する
 * @param {number} px
 * @returns {string}
 */
function getCachedMonoFont(px) {
    const q = Math.max(7, Math.round(Number.isFinite(px) ? px : 12));
    let fontStr = _monoFontCache.get(q);
    if (!fontStr) {
        fontStr = `bold ${q}px ${MONO_FONT_FAMILY}`;
        if (_monoFontCache.size > 128) {
            _monoFontCache.clear();
        }
        _monoFontCache.set(q, fontStr);
    }
    return fontStr;
}

/**
 * arcToベースの角丸矩形パス生成ヘルパー（旧iOS WebView互換・evenoddくり抜き対応）
 * - counterClockwise = false：独立サブパスとして beginPath() から時計回り生成
 * - counterClockwise = true ：既存パスへ反時計回りの穴（サブパス）を追加
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} r
 * @param {boolean} [counterClockwise=false]
 */
function roundRectArcToPath(ctx, x, y, w, h, r, counterClockwise = false) {
    const radius = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
    const right = x + w;
    const bottom = y + h;

    if (!counterClockwise) {
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.arcTo(right, y, right, bottom, radius);
        ctx.arcTo(right, bottom, x, bottom, radius);
        ctx.arcTo(x, bottom, x, y, radius);
        ctx.arcTo(x, y, right, y, radius);
        ctx.closePath();
    } else {
        // evenodd くり抜き用の逆回り（反時計回り）サブパス
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x, y, x, bottom, radius);
        ctx.arcTo(x, bottom, right, bottom, radius);
        ctx.arcTo(right, bottom, right, y, radius);
        ctx.arcTo(right, y, x, y, radius);
        ctx.closePath();
    }
}

/**
 * 3D的な深度(depth: 1.0=奥, 0.0=入口)を2D画面座標へ透視投影し、workBuffers.projへインプレース格納
 * @param {number} w ビュー幅
 * @param {number} h ビュー高さ
 * @param {number} lane 横位置(-1..1)
 * @param {number} verticalAnchor 1=床基準, -1=天井基準
 * @param {number} depth 0..1
 * @returns {{x:number, y:number, scale:number, floorY:number, ceilY:number, corridorW:number}}
 */
function projectToBuffer(w, h, lane, verticalAnchor, depth) {
    const vpX = w * 0.5;
    const vpY = h * 0.46;

    const clampedD = clamp(depth, 0.02, 1.15);
    const scale = 0.16 / (0.14 + clampedD * 0.86);

    const farW = w * 0.16;
    const farH = h * 0.22;
    const corridorWAtDepth = farW + (w - farW) * scale;
    const floorY = (vpY + farH * 0.5) + (h - (vpY + farH * 0.5)) * scale;
    const ceilY = (vpY - farH * 0.5) * (1 - scale);

    const out = workBuffers.proj;
    out.x = vpX + lane * corridorWAtDepth * 0.72;
    out.y = verticalAnchor >= 0 ? floorY : ceilY;
    out.scale = scale;
    out.floorY = floorY;
    out.ceilY = ceilY;
    out.corridorW = corridorWAtDepth;
    return out;
}

/**
 * 降下中にガラス窓越しに見える暗いエレベーターシャフトを描画
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 */
function drawElevatorShaft(ctx, w, h) {
    ctx.fillStyle = '#07090b';
    ctx.fillRect(0, 0, w, h);

    const beamGap = Math.max(90, h * 0.24);
    const offset = worldState.shaftScrollY % beamGap;

    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;

    for (let y = h + beamGap - offset; y > -beamGap; y -= beamGap) {
        // 横方向の鉄骨ビーム
        ctx.fillStyle = '#11151a';
        ctx.fillRect(0, y, w, 16);
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fillRect(0, y, w, 2);

        // コンクリート壁の継ぎ目
        ctx.beginPath();
        ctx.moveTo(0, y + beamGap * 0.5);
        ctx.lineTo(w, y + beamGap * 0.5);
        ctx.stroke();
    }

    // 縦のガイドレール（左右）
    ctx.fillStyle = '#151920';
    ctx.fillRect(w * 0.22, 0, 8, h);
    ctx.fillRect(w * 0.78 - 8, 0, 8, h);

    // 通過中の階数ステンシル文字（うっすら上へ流れる演出）
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.font = getCachedMonoFont(h * 0.14);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const cycleH = Math.max(1, h * 0.85);
    const stencilY = ((h - (worldState.shaftScrollY % cycleH)) + cycleH) % cycleH;
    const floorNum = worldState.currentDisplayFloor;
    const floorText = (floorNum < 10 ? '0' : '') + floorNum + 'F';
    ctx.fillText(floorText, w * 0.5, stencilY);
}

/**
 * 左右の壁にある部屋のドアを任意の奥行き(t1〜t2)で描画（開閉アニメーション＋部屋番号プレート付き）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {number} farEdgeX
 * @param {number} farT
 * @param {number} farB
 * @param {'left'|'right'} side
 * @param {number} t1
 * @param {number} t2
 * @param {number} openAmount
 * @param {number} li 局所輝度
 * @param {boolean} isRed
 * @param {string} roomNum
 */
function drawSideDoor(ctx, w, h, farEdgeX, farT, farB, side, t1, t2, openAmount, li, isRed, roomNum) {
    const depthDim = clamp(t1 * 1.35, 0.28, 1.0) * li;

    const edge0 = side === 'left' ? 0 : w;
    const inv1 = 1 - t1;
    const inv2 = 1 - t2;

    const x1 = lerp(edge0, farEdgeX, inv1);
    const x2 = lerp(edge0, farEdgeX, inv2);
    const wallTop1 = lerp(0, farT, inv1);
    const wallTop2 = lerp(0, farT, inv2);
    const bot1 = lerp(h, farB, inv1);
    const bot2 = lerp(h, farB, inv2);
    const top1 = wallTop1 + (bot1 - wallTop1) * 0.14;
    const top2 = wallTop2 + (bot2 - wallTop2) * 0.14;

    // ドア枠の奥の暗闇（開いた時に部屋の奥が黒く覗く）
    ctx.fillStyle = '#020305';
    ctx.beginPath();
    ctx.moveTo(x1, top1);
    ctx.lineTo(x2, top2);
    ctx.lineTo(x2, bot2);
    ctx.lineTo(x1, bot1);
    ctx.closePath();
    ctx.fill();

    // ドア本体（openAmountに応じて内側へ開く）
    const doorCloseRatio = 1 - openAmount * 0.80;
    const dx = lerp(x2, x1, doorCloseRatio);
    const dTop = lerp(top2, top1, doorCloseRatio);
    const dBot = lerp(bot2, bot1, doorCloseRatio);

    ctx.fillStyle = isRed
        ? `rgba(48,18,18,${0.96 * depthDim})`
        : `rgba(40,46,51,${0.96 * depthDim})`;
    ctx.beginPath();
    ctx.moveTo(x2, top2);
    ctx.lineTo(dx, dTop);
    ctx.lineTo(dx, dBot);
    ctx.lineTo(x2, bot2);
    ctx.closePath();
    ctx.fill();

    // ドア上部の小さなすりガラス明かり取り窓
    if (doorCloseRatio > 0.35) {
        const wxA = lerp(x2, dx, 0.22);
        const wxB = lerp(x2, dx, 0.78);
        const wyTopA = lerp(top2, bot2, 0.12);
        const wyBotA = lerp(top2, bot2, 0.34);
        const wyTopB = lerp(dTop, dBot, 0.12);
        const wyBotB = lerp(dTop, dBot, 0.34);

        ctx.fillStyle = isRed
            ? `rgba(90,22,22,${0.35 * depthDim})`
            : `rgba(22,28,32,${0.55 * depthDim})`;
        ctx.beginPath();
        ctx.moveTo(wxA, wyTopA);
        ctx.lineTo(wxB, wyTopB);
        ctx.lineTo(wxB, wyBotB);
        ctx.lineTo(wxA, wyBotA);
        ctx.closePath();
        ctx.fill();
    }

    // ドア枠線
    ctx.strokeStyle = isRed
        ? `rgba(115,40,40,${0.55 * depthDim})`
        : `rgba(88,98,106,${0.52 * depthDim})`;
    ctx.lineWidth = Math.max(1, 1.8 * t1);
    ctx.beginPath();
    ctx.moveTo(x1, bot1);
    ctx.lineTo(x1, top1);
    ctx.lineTo(x2, top2);
    ctx.lineTo(x2, bot2);
    ctx.stroke();

    // ドアノブ
    const knobX = lerp(x2, dx, 0.82);
    const knobY = lerp(dTop, dBot, 0.56);
    ctx.fillStyle = `rgba(185,190,195,${0.7 * depthDim})`;
    ctx.beginPath();
    ctx.arc(knobX, knobY, Math.max(1.2, 3.2 * t1), 0, Math.PI * 2);
    ctx.fill();

    // 部屋番号プレート（手前・中ドアのみうっすら見える）
    if (t1 >= 0.4) {
        const px = (x1 + x2) * 0.5;
        const py = (top1 + top2) * 0.5 - 6 * t1;
        ctx.fillStyle = `rgba(180,190,196,${0.38 * depthDim})`;
        ctx.font = getCachedMonoFont(11 * t1);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(roomNum, px, py);
    }
}

/**
 * 1点透視の不気味なビル廊下を描画（左右6枚の部屋ドア＋4本蛍光灯の局所明暗反映）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {object} sc
 */
function drawHallway(ctx, w, h, sc) {
    if (!sc) return;

    const vpX = w * 0.5;
    const vpY = h * 0.46;

    const farW = w * 0.15;
    const farH = h * 0.21;
    const farL = vpX - farW * 0.5;
    const farR = vpX + farW * 0.5;
    const farT = vpY - farH * 0.5;
    const farB = vpY + farH * 0.5;

    const isRed = (sc.lightMode === LIGHT_MODE.RED_EMERGENCY);
    const li = clamp(worldState.lightIntensity, 0.08, 1.0);
    const lamps = worldState.lampStates;

    // 4区画（手前 l0 → 中手前 l1 → 中奥 l2 → 最奥 l3）の局所輝度
    const l0 = clamp(lamps[0], 0.08, 1.0) * li;
    const l1 = clamp(lamps[1], 0.08, 1.0) * li;
    const l2 = clamp(lamps[2], 0.08, 1.0) * li;
    const l3 = clamp(lamps[3], 0.08, 1.0) * li;
    const lineLi = clamp((l0 + l1) * 0.5, 0.12, 1.0);

    // 1. 奥の暗闇
    ctx.fillStyle = '#040507';
    ctx.fillRect(0, 0, w, h);

    // 2. 天井（4本蛍光灯の区画別明暗を多段階グラデーションへ反映）
    const ceilGrad = ctx.createLinearGradient(0, 0, 0, farT);
    if (isRed) {
        ceilGrad.addColorStop(0, `rgba(55,14,14,${0.88 * l0})`);
        ceilGrad.addColorStop(0.38, `rgba(46,12,12,${0.84 * l1})`);
        ceilGrad.addColorStop(0.72, `rgba(34,9,9,${0.80 * l2})`);
        ceilGrad.addColorStop(1, `rgba(14,5,6,${0.65 + 0.3 * l3})`);
    } else {
        ceilGrad.addColorStop(0, `rgba(38,44,48,${0.96 * l0})`);
        ceilGrad.addColorStop(0.38, `rgba(32,38,42,${0.92 * l1})`);
        ceilGrad.addColorStop(0.72, `rgba(22,26,30,${0.88 * l2})`);
        ceilGrad.addColorStop(1, '#050608');
    }
    ctx.fillStyle = ceilGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(farR, farT);
    ctx.lineTo(farL, farT);
    ctx.closePath();
    ctx.fill();

    // 3. 床（4本蛍光灯の区画別明暗を多段階グラデーションへ反映）
    const floorGrad = ctx.createLinearGradient(0, h, 0, farB);
    if (isRed) {
        floorGrad.addColorStop(0, `rgba(48,16,16,${0.92 * l0})`);
        floorGrad.addColorStop(0.38, `rgba(38,13,13,${0.88 * l1})`);
        floorGrad.addColorStop(0.72, `rgba(22,8,8,${0.85 * l2})`);
        floorGrad.addColorStop(1, '#040507');
    } else {
        floorGrad.addColorStop(0, `rgba(45,48,50,${0.96 * l0})`);
        floorGrad.addColorStop(0.38, `rgba(34,37,40,${0.92 * l1})`);
        floorGrad.addColorStop(0.72, `rgba(20,23,26,${0.90 * l2})`);
        floorGrad.addColorStop(1, '#040507');
    }
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(w, h);
    ctx.lineTo(farR, farB);
    ctx.lineTo(farL, farB);
    ctx.closePath();
    ctx.fill();

    // 床のタイルライン（1パスにまとめてバッチ描画）
    ctx.strokeStyle = isRed ? `rgba(120,30,30,${0.22 * lineLi})` : `rgba(110,125,130,${0.18 * lineLi})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i <= 8; i++) {
        const tPow = Math.pow(i / 9, 1.8);
        const y = farB + (h - farB) * tPow;
        const xL = farL - farL * tPow;
        const xR = farR + (w - farR) * tPow;
        ctx.moveTo(xL, y);
        ctx.lineTo(xR, y);
    }
    ctx.moveTo(vpX, farB);
    ctx.lineTo(vpX, h);
    ctx.stroke();

    // 4. 左右の壁（消えた電灯区画の壁だけが暗く沈む多段階グラデーション）
    const leftWallGrad = ctx.createLinearGradient(0, 0, farL, 0);
    if (isRed) {
        leftWallGrad.addColorStop(0, `rgba(65,18,18,${0.95 * l0})`);
        leftWallGrad.addColorStop(0.38, `rgba(52,15,15,${0.92 * l1})`);
        leftWallGrad.addColorStop(0.72, `rgba(36,11,11,${0.88 * l2})`);
        leftWallGrad.addColorStop(1, '#060709');
    } else {
        leftWallGrad.addColorStop(0, `rgba(56,62,64,${0.95 * l0})`);
        leftWallGrad.addColorStop(0.38, `rgba(44,50,52,${0.92 * l1})`);
        leftWallGrad.addColorStop(0.72, `rgba(28,32,35,${0.88 * l2})`);
        leftWallGrad.addColorStop(1, '#060709');
    }
    ctx.fillStyle = leftWallGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(farL, farT);
    ctx.lineTo(farL, farB);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    const rightWallGrad = ctx.createLinearGradient(w, 0, farR, 0);
    if (isRed) {
        rightWallGrad.addColorStop(0, `rgba(65,18,18,${0.95 * l0})`);
        rightWallGrad.addColorStop(0.38, `rgba(52,15,15,${0.92 * l1})`);
        rightWallGrad.addColorStop(0.72, `rgba(36,11,11,${0.88 * l2})`);
        rightWallGrad.addColorStop(1, '#060709');
    } else {
        rightWallGrad.addColorStop(0, `rgba(56,62,64,${0.95 * l0})`);
        rightWallGrad.addColorStop(0.38, `rgba(44,50,52,${0.92 * l1})`);
        rightWallGrad.addColorStop(0.72, `rgba(28,32,35,${0.88 * l2})`);
        rightWallGrad.addColorStop(1, '#060709');
    }
    ctx.fillStyle = rightWallGrad;
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(farR, farT);
    ctx.lineTo(farR, farB);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // 壁の腰板ライン
    ctx.strokeStyle = isRed ? `rgba(140,35,35,${0.3 * lineLi})` : `rgba(25,30,34,${0.65 * lineLi})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    ctx.lineTo(farL, farT + farH * 0.62);
    ctx.moveTo(w, h * 0.62);
    ctx.lineTo(farR, farT + farH * 0.62);
    ctx.stroke();

    // 5. 左右6枚の部屋ドアを奥から順番に描画（各ドア奥行きの局所輝度を反映）
    for (let i = 0; i < SIDE_DOOR_DRAW_ORDER.length; i++) {
        const key = SIDE_DOOR_DRAW_ORDER[i];
        const cfg = SIDE_DOOR_CONFIG[key];
        const farEdgeX = cfg.side === 'left' ? farL : farR;
        const openVal = sc.doorStates[key] || 0;
        const roomNum = sc.floor + cfg.roomSuffix;
        const doorLi = sampleLampLightAtDepth(cfg.spawnDepth);
        drawSideDoor(ctx, w, h, farEdgeX, farT, farB, cfg.side, cfg.t1, cfg.t2, openVal, doorLi, isRed, roomNum);
    }

    // 6. 天井の蛍光灯（4本個別制御：点灯管は発光＋グロー、消灯・球切れ管は暗い無点灯チューブを描画）
    for (let idx = 0; idx < LAMP_DEPTHS.length; idx++) {
        const d = LAMP_DEPTHS[idx];
        const p = projectToBuffer(w, h, 0, -1, d);
        const lw = Math.max(10, w * 0.14 * p.scale);
        const lh = Math.max(2.5, 7 * p.scale);
        const ly = farT * d + h * 0.04 * (1 - d);

        const lampLevel = clamp(lamps[idx], 0, 1);
        if (lampLevel > 0.05) {
            const lampAlpha = li * lampLevel * (idx === 1 && sc.lightMode === LIGHT_MODE.FLICKER ? 0.65 : 0.95);

            const glow = ctx.createRadialGradient(vpX, ly, 1, vpX, ly, lw * 1.4);
            if (isRed) {
                glow.addColorStop(0, `rgba(255,50,40,${0.42 * lampAlpha})`);
                glow.addColorStop(1, 'rgba(255,0,0,0)');
            } else {
                glow.addColorStop(0, `rgba(205,240,235,${0.32 * lampAlpha})`);
                glow.addColorStop(1, 'rgba(180,220,215,0)');
            }
            ctx.fillStyle = glow;
            ctx.fillRect(vpX - lw * 1.5, ly - lw * 0.8, lw * 3, lw * 1.6);

            ctx.fillStyle = isRed
                ? `rgba(255,90,75,${lampAlpha})`
                : `rgba(225,248,244,${lampAlpha})`;
            ctx.fillRect(vpX - lw * 0.5, ly - lh * 0.5, lw, lh);
        } else {
            // 消灯・球切れした蛍光灯器具（暗い灰色チューブのみを薄く描画）
            ctx.fillStyle = 'rgba(22,26,30,0.72)';
            ctx.fillRect(vpX - lw * 0.5, ly - lh * 0.5, lw, lh);
            ctx.fillStyle = 'rgba(54,60,68,0.28)';
            ctx.fillRect(vpX - lw * 0.45, ly - lh * 0.25, lw * 0.9, Math.max(1, lh * 0.35));
        }
    }

    // 7. 廊下の奥の小さな緑の非常口サイン（奥が消灯していても非常灯としてうっすら光り続ける）
    const exitW = farW * 0.34;
    const exitH = farH * 0.12;
    ctx.fillStyle = `rgba(16,185,129,${0.22 + li * 0.45})`;
    ctx.fillRect(vpX - exitW * 0.5, farT + farH * 0.08, exitW, exitH);
    ctx.fillStyle = `rgba(220,255,240,${0.35 + li * 0.45})`;
    ctx.fillRect(vpX - exitW * 0.25, farT + farH * 0.11, exitW * 0.5, exitH * 0.45);
}

/**
 * 1階到着時の明るいエントランスロビーと差し込む朝日の描画
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 */
function drawFirstFloorExit(ctx, w, h) {
    const sun = clamp(worldState.arrivalSunlight, 0, 1);

    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, `rgb(${(135 + 100 * sun) | 0},${(185 + 60 * sun) | 0},${(220 + 35 * sun) | 0})`);
    skyGrad.addColorStop(0.55, `rgb(${(235 + 20 * sun) | 0},${(220 + 30 * sun) | 0},${(185 + 50 * sun) | 0})`);
    skyGrad.addColorStop(1, '#3b424c');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 1階ガラス出口から差し込む光
    ctx.fillStyle = 'rgba(255,250,230,0.35)';
    ctx.beginPath();
    ctx.moveTo(w * 0.25, h * 0.15);
    ctx.lineTo(w * 0.75, h * 0.15);
    ctx.lineTo(w * 0.95, h);
    ctx.lineTo(w * 0.05, h);
    ctx.closePath();
    ctx.fill();

    // ロビーの床の反射
    const floorGrad = ctx.createLinearGradient(0, h * 0.62, 0, h);
    floorGrad.addColorStop(0, 'rgba(255,244,214,0.55)');
    floorGrad.addColorStop(1, 'rgba(52,60,72,0.9)');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);

    // 1F EXIT サインボード
    ctx.fillStyle = 'rgba(16,185,129,0.85)';
    ctx.fillRect(w * 0.5 - 34, h * 0.14, 68, 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = getCachedMonoFont(13);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1F EXIT', w * 0.5, h * 0.14 + 11);
}

/**
 * 廊下にいる全エンティティを奥から手前（Zソート）で描画（事前確保バッファ再利用・局所電灯輝度反映）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {object} sc
 */
function drawEntities(ctx, w, h, sc) {
    if (!sc || !sc.entities) return;

    const entities = sc.entities;
    const buf = workBuffers.visibleEntities;
    buf.length = 0;

    // 出現済み＆未乗車＆未消滅(takenAwayでない)の個体だけを再利用配列へ収集
    for (let i = 0; i < entities.length; i++) {
        const e = entities[i];
        if (e.spawned && !e.entered && !e.takenAway) {
            buf.push(e);
        }
    }

    // 挿入ソートで奥(大きいdepth)→手前(小さいdepth)へ並べ替え（配列生成ゼロ）
    for (let i = 1; i < buf.length; i++) {
        const cur = buf[i];
        let j = i - 1;
        while (j >= 0 && buf[j].depth < cur.depth) {
            buf[j + 1] = buf[j];
            j--;
        }
        buf[j + 1] = cur;
    }

    try {
        for (let i = 0; i < buf.length; i++) {
            const ent = buf[i];
            // ガラス窓張り付き時も simulation.js(v3.0) で確定・滑らか補間された ent.lane(通常±0.33 / tall±0.39) をそのまま投影
            const drawLane = ent.lane;

            const anchor = (ent.kind === ENTITY_KIND.CEILING) ? -1 : 1;
            const p = projectToBuffer(w, h, drawLane, anchor, ent.depth);

            // 現在位置(depth)の4本蛍光灯局所輝度から明暗通過を算出（最低視認下限0.22保証）
            const localLight = sampleLampLightAtDepth(ent.depth);
            const baseVis = ent.hitGlass
                ? 0.95
                : clamp((1.15 - ent.depth) * 1.15, 0.24, 1.0);
            const visibility = ent.hitGlass
                ? Math.max(0.58, baseVis * localLight)
                : clamp(baseVis * localLight, 0.22, 1.0);

            drawEntity(ctx, p, ent, visibility, h);
        }
    } finally {
        // 強参照残留防止のため必ずクリア
        clearVisibleEntitiesBuffer();
    }
}

/**
 * 片側ドア（強化ガラス窓＋網入りワイヤー＋ヒビ・衝撃エフェクト＋金属パネルくり抜き）の描画
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} doorX
 * @param {number} winX
 * @param {number} winY
 * @param {number} winW
 * @param {number} winH
 * @param {number} winRadius
 * @param {number} frameTop
 * @param {number} halfInner
 * @param {number} innerH
 * @param {boolean} isLeft
 */
function drawSingleDoorWithGlass(
    ctx,
    doorX,
    winX,
    winY,
    winW,
    winH,
    winRadius,
    frameTop,
    halfInner,
    innerH,
    isLeft
) {
    // 1. 強化ガラス窓の透過・網入り防犯ワイヤー・反射・激突ヒビ
    ctx.save();
    try {
        roundRectArcToPath(ctx, winX, winY, winW, winH, winRadius, false);
        ctx.clip();

        // わずかに青みがかったガラスの色味
        ctx.fillStyle = 'rgba(135,175,185,0.08)';
        ctx.fillRect(winX, winY, winW, winH);

        // 網入り防犯ガラスの極細ワイヤー格子（1パスバッチ描画）
        ctx.strokeStyle = 'rgba(200,220,225,0.065)';
        ctx.lineWidth = 1;
        const gridStep = Math.max(18, (winW / 7) | 0);
        ctx.beginPath();
        for (let gx = winX - winH; gx < winX + winW + winH; gx += gridStep) {
            ctx.moveTo(gx, winY);
            ctx.lineTo(gx + winH, winY + winH);
            ctx.moveTo(gx + winH, winY);
            ctx.lineTo(gx, winY + winH);
        }
        ctx.stroke();

        // 斜めのガラス光沢反射
        const reflGrad = ctx.createLinearGradient(winX, winY, winX + winW, winY + winH * 0.6);
        reflGrad.addColorStop(0, 'rgba(255,255,255,0.11)');
        reflGrad.addColorStop(0.28, 'rgba(255,255,255,0.02)');
        reflGrad.addColorStop(0.5, 'rgba(255,255,255,0.08)');
        reflGrad.addColorStop(0.65, 'rgba(255,255,255,0)');
        reflGrad.addColorStop(1, 'rgba(255,255,255,0.04)');
        ctx.fillStyle = reflGrad;
        ctx.fillRect(winX, winY, winW, winH);

        // ガラス窓へ激突した際のヒビ・曇り・血痕風衝撃エフェクト（事前確保プール参照）
        // ※停車中かつ完全暗転中(lightIntensity <= 0.05)のみ透明度を 0.10 倍へ落とし、白い曇り円浮きを防止
        const isAmbushDark =
            worldState.state !== GAME_STATE.MOVING &&
            worldState.state !== GAME_STATE.CLEAR &&
            worldState.lightIntensity <= 0.05;
        if (isAmbushDark) {
            ctx.globalAlpha = 0.10;
        }

        const sideName = isLeft ? 'left' : 'right';
        const pool = workBuffers.glassImpactPool;
        for (let i = 0; i < pool.length; i++) {
            const imp = pool[i];
            if (!imp.active || imp.side !== sideName) continue;

            const ix = winX + winW * 0.5;
            const iy = frameTop + innerH * imp.offsetY;
            const radius = winW * 0.55;

            const rg = ctx.createRadialGradient(ix, iy, 3, ix, iy, radius);
            if (imp.isMonster) {
                rg.addColorStop(0, 'rgba(180,25,25,0.34)');
                rg.addColorStop(0.45, 'rgba(255,255,255,0.14)');
                rg.addColorStop(1, 'rgba(0,0,0,0)');
            } else {
                rg.addColorStop(0, 'rgba(220,235,240,0.22)');
                rg.addColorStop(1, 'rgba(0,0,0,0)');
            }
            ctx.fillStyle = rg;
            ctx.beginPath();
            ctx.arc(ix, iy, radius, 0, Math.PI * 2);
            ctx.fill();

            // 化け物が激突した場合はクモの巣状のヒビを描画
            if (imp.isMonster) {
                ctx.strokeStyle = 'rgba(235,245,250,0.52)';
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                const baseAngle = imp.seed % 1;
                for (let rIdx = 0; rIdx < 9; rIdx++) {
                    const ang = (rIdx / 9) * Math.PI * 2 + baseAngle;
                    const len = winW * (0.24 + ((rIdx * 17) % 10) * 0.025);
                    ctx.moveTo(ix, iy);
                    ctx.lineTo(ix + Math.cos(ang) * len * 0.55, iy + Math.sin(ang) * len * 0.55);
                    ctx.lineTo(ix + Math.cos(ang + 0.12) * len, iy + Math.sin(ang + 0.12) * len);
                }
                ctx.stroke();
            }
        }
    } finally {
        ctx.restore();
    }

    // 2. 金属ドア本体（ガラス窓部分を evenodd ルールでくり抜く）
    const grad = ctx.createLinearGradient(doorX, 0, doorX + halfInner, 0);
    if (isLeft) {
        grad.addColorStop(0, '#1c2026');
        grad.addColorStop(0.55, '#2b3038');
        grad.addColorStop(0.95, '#1d2128');
        grad.addColorStop(1, '#0c0e11');
    } else {
        grad.addColorStop(0, '#0c0e11');
        grad.addColorStop(0.05, '#1d2128');
        grad.addColorStop(0.45, '#2b3038');
        grad.addColorStop(1, '#1c2026');
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.rect(doorX, frameTop, halfInner, innerH);
    roundRectArcToPath(ctx, winX, winY, winW, winH, winRadius, true);
    ctx.fill('evenodd');

    // 3. ガラス窓の黒いゴムサッシ枠＆金属ベゼル
    ctx.strokeStyle = '#090b0e';
    ctx.lineWidth = 5;
    roundRectArcToPath(ctx, winX, winY, winW, winH, winRadius, false);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 1.2;
    roundRectArcToPath(ctx, winX - 2.5, winY - 2.5, winW + 5, winH + 5, winRadius + 2, false);
    ctx.stroke();

    // 4. 中央合わせ目のゴムパッキン
    ctx.fillStyle = '#07080a';
    if (isLeft) {
        ctx.fillRect(doorX + halfInner - 4, frameTop, 4, innerH);
    } else {
        ctx.fillRect(doorX, frameTop, 4, innerH);
    }
}

/**
 * 強化ガラス窓付きのエレベーター左右両開きドア＆外側金属フレーム描画
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 */
function drawElevatorDoorsAndFrame(ctx, w, h) {
    const frameW = Math.max(14, w * 0.045);
    const frameTop = Math.max(10, h * 0.03);
    const innerW = w - frameW * 2;
    const innerH = h - frameTop;
    const halfInner = innerW * 0.5;

    const doorOpen = clamp(worldState.doorOpen, 0, 1);
    const slideOffset = halfInner * doorOpen;

    const leftDoorX = frameW - slideOffset;
    const rightDoorX = frameW + halfInner + slideOffset;

    const winW = halfInner * 0.56;
    const winH = innerH * 0.68;
    const winY = frameTop + innerH * 0.11;
    const leftWinX = leftDoorX + halfInner * 0.24;
    const rightWinX = rightDoorX + halfInner * 0.20;
    const winRadius = clamp(winW * 0.08, 6, 14);

    // 枠の内側領域にクリップして収納済みドアのはみ出しを防止
    ctx.save();
    try {
        ctx.beginPath();
        ctx.rect(frameW, frameTop, innerW, innerH);
        ctx.clip();

        if (doorOpen < 0.995) {
            drawSingleDoorWithGlass(
                ctx, leftDoorX, leftWinX, winY, winW, winH, winRadius,
                frameTop, halfInner, innerH, true
            );
            drawSingleDoorWithGlass(
                ctx, rightDoorX, rightWinX, winY, winW, winH, winRadius,
                frameTop, halfInner, innerH, false
            );
        }
    } finally {
        ctx.restore();
    }

    // 外側エレベーター金属枠（左右・上）
    ctx.fillStyle = '#121519';
    ctx.fillRect(0, 0, frameW, h);
    ctx.fillRect(w - frameW, 0, frameW, h);
    ctx.fillRect(0, 0, w, frameTop);

    // 内側エッジハイライト
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(frameW, h);
    ctx.lineTo(frameW, frameTop);
    ctx.lineTo(w - frameW, frameTop);
    ctx.lineTo(w - frameW, h);
    ctx.stroke();
}

/**
 * 画面四隅を暗く落とすビネット効果（下層階 currentDisplayFloor <= 17 では最大 +0.06 深化）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 */
function drawVignette(ctx, w, h) {
    const innerR = Math.min(w, h) * 0.28;
    const outerR = Math.max(w, h) * 0.74;
    const deepExtra = (worldState.state !== GAME_STATE.CLEAR && worldState.currentDisplayFloor <= 17)
        ? clamp((18 - worldState.currentDisplayFloor) / 16, 0, 1) * 0.06
        : 0;
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, innerR, w * 0.5, h * 0.5, outerR);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${0.72 + deepExtra})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
}

/**
 * Canvas 2D メイン描画エントリ（120Hz描画上限アキュムレータ経由で最大60fps呼び出し）
 * - リザルト／タイトルの完全静止状態では不要な再描画をスキップして省電力化
 * @param {CanvasRenderingContext2D} ctx
 * @returns {boolean} 実際に描画した場合 true
 */
export function renderScene(ctx) {
    if (!ctx) return false;

    const w = worldState.viewWidth;
    const h = worldState.viewHeight;
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
        return false;
    }

    // 完全静止中の省電力スキップ（リサイズ・ステート変更時は needsStaticRedraw = true で1回描画）
    if (worldState.isStaticRest && !worldState.needsStaticRedraw) {
        return false;
    }
    worldState.needsStaticRedraw = false;

    // 毎フレーム論理座標系へDPRスケーリングを厳密同期
    const dpr = worldState.dpr > 0 ? worldState.dpr : 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.save();
    try {
        // 画面シェイク適用
        if (worldState.shakeTime > 0 && worldState.shakeMagnitude > 0) {
            const dx = (Math.random() - 0.5) * worldState.shakeMagnitude * 2;
            const dy = (Math.random() - 0.5) * worldState.shakeMagnitude * 2;
            ctx.translate(dx, dy);
        }

        // 背景クリア
        ctx.fillStyle = '#050608';
        ctx.fillRect(0, 0, w, h);

        const st = worldState.state;
        if (st === GAME_STATE.CLEAR) {
            drawFirstFloorExit(ctx, w, h);
        } else if (st === GAME_STATE.MOVING || st === GAME_STATE.TITLE) {
            // 降下中・タイトル待機中：ガラス越しに暗いシャフトを描画
            drawElevatorShaft(ctx, w, h);
            if (st === GAME_STATE.MOVING && worldState.prevScenario && worldState.shaftScrollY < h * 1.15) {
                ctx.save();
                try {
                    ctx.translate(0, -worldState.shaftScrollY);
                    drawHallway(ctx, w, h, worldState.prevScenario);
                    drawEntities(ctx, w, h, worldState.prevScenario);
                } finally {
                    ctx.restore();
                }
            }
        } else {
            // 停車中（扉が閉まっていてもガラス窓から透けて見えるため常に廊下＆エンティティを描画）
            if (worldState.currentScenario) {
                drawHallway(ctx, w, h, worldState.currentScenario);
                drawEntities(ctx, w, h, worldState.currentScenario);
                // 乗り遅れ暗転演出中(lightIntensity <= 0.05)は天井蛍光灯ごと廊下全体を完全暗転
                if (worldState.lightIntensity <= 0.05) {
                    ctx.fillStyle = 'rgba(2,3,5,0.94)';
                    ctx.fillRect(0, 0, w, h);
                }
            }
        }

        // 強化ガラス窓付きエレベーター左右ドア＆金属フレーム
        drawElevatorDoorsAndFrame(ctx, w, h);

        // 乗り遅れ暗転中：金属扉・ガラス反射・網入り格子・枠ごと全画面完全停電ブラックアウト＆再点灯0.07sフラッシュ
        const sc = worldState.currentScenario;
        if (
            sc &&
            sc.leftBehindFateTriggered &&
            st !== GAME_STATE.MOVING &&
            st !== GAME_STATE.CLEAR &&
            st !== GAME_STATE.TITLE &&
            st !== GAME_STATE.JUMPSCARE
        ) {
            if (sc.leftBehindBlackoutTimer > 0) {
                ctx.fillStyle = 'rgba(1,2,3,0.97)';
                ctx.fillRect(0, 0, w, h);
            } else if (sc.leftBehindRevealLightTimer > 0.21) {
                const flashRatio = clamp((sc.leftBehindRevealLightTimer - 0.21) / 0.07, 0, 1);
                const isRedFlash = (sc.lightMode === LIGHT_MODE.RED_EMERGENCY);
                ctx.fillStyle = isRedFlash
                    ? `rgba(220,90,85,${0.14 * flashRatio})`
                    : `rgba(210,228,236,${0.16 * flashRatio})`;
                ctx.fillRect(0, 0, w, h);
            }
        }

        // 30F以下移動中の一瞬照明チカつきをエレベーター内フレーム＆窓へ反映
        if (st === GAME_STATE.MOVING && worldState.lightIntensity < 0.8) {
            const flickAlpha = clamp((1 - worldState.lightIntensity) * 0.55, 0, 0.42);
            ctx.fillStyle = `rgba(3,5,8,${flickAlpha})`;
            ctx.fillRect(0, 0, w, h);
        }

        // ジャンプスケア描画（最前面・6系統対応）
        if (st === GAME_STATE.JUMPSCARE && worldState.jumpscareEntity) {
            drawJumpscare(ctx, w, h, worldState.jumpscareEntity, worldState.jumpscareTimer);
        }

        // 周辺の暗がり（ビネット効果）
        drawVignette(ctx, w, h);
    } finally {
        ctx.restore();
    }

    return true;
}