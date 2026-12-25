/**
 * 一匹狼とハムの8-bit Web通信クエスト (main.js)
 * Pure Vanilla JS / 合字なし / 生LaTeXなし / 防衛的DOM操作
 */
(() => {
    'use strict';

    const PASSCODE = 'HTTPとCookieとルータの経路制御表で世界とつながるガル';
    const sound = window.LegoSoundEngine ? new window.LegoSoundEngine() : null;

    const state = {
        screen: 'title',
        stage: 1,
        score: 0,
        guideOn: true,
        heroMood: 'normal',
        tick: 0,
        s1: { m1: false, m2: false, m3: false },
        s2: { round: 1, round1Done: false, round2Done: false, curNode: 'A', path: ['PC', 'A'], reached: false },
        s3: { t1: false, t2: false, t3: false },
        s4: { answers: {}, order: {}, eliminated: {}, retryOnlyWrong: false, wrongIds: [] },
    };

    // ルータ経路制御表（宛先 NW-3 = Webサーバ）
    const ROUTERS = {
        A: {
            name: 'ルータ A',
            rows: [
                ['NW-1', 'PC（直接）'],
                ['NW-2', 'ルータ B'],
                ['NW-3', 'ルータ D'],
            ],
            choices: [
                { id: 'B', label: 'ルータ B へ転送' },
                { id: 'D', label: 'ルータ D へ転送' },
            ],
            correct: 'D',
        },
        D: {
            name: 'ルータ D',
            rows: [
                ['NW-1', 'ルータ A'],
                ['NW-2', 'ルータ B'],
                ['NW-3', 'ルータ C'],
            ],
            choices: [
                { id: 'A', label: 'ルータ A へ戻す' },
                { id: 'B', label: 'ルータ B へ転送' },
                { id: 'C', label: 'ルータ C へ転送' },
            ],
            correct: 'C',
        },
        C: {
            name: 'ルータ C',
            rows: [
                ['NW-1', 'ルータ D'],
                ['NW-2', 'ルータ B'],
                ['NW-3', 'Webサーバ（直接）'],
            ],
            choices: [
                { id: 'B', label: 'ルータ B へ転送' },
                { id: 'WEB', label: 'Webサーバへ届ける！' },
            ],
            correct: 'WEB',
        },
    };

    // Round 2：ルータD故障時の経路制御表（自律分散・迂回ルート A→B→C→Web）
    const ROUTERS_R2 = {
        A: {
            name: 'ルータ A（D故障検知）',
            rows: [
                ['NW-1', 'PC（直接）'],
                ['NW-2', 'ルータ B'],
                ['NW-3', 'ルータ B（D故障のため迂回！）'],
            ],
            choices: [
                { id: 'B', label: 'ルータ B へ迂回転送' },
                { id: 'D', label: 'ルータ D（故障中・送信不可）' },
            ],
            correct: 'B',
        },
        B: {
            name: 'ルータ B',
            rows: [
                ['NW-1', 'ルータ A'],
                ['NW-2', '社内LAN（直接）'],
                ['NW-3', 'ルータ C'],
            ],
            choices: [
                { id: 'A', label: 'ルータ A へ戻す' },
                { id: 'C', label: 'ルータ C へ転送' },
            ],
            correct: 'C',
        },
        C: {
            name: 'ルータ C',
            rows: [
                ['NW-1', 'ルータ B'],
                ['NW-2', 'ルータ B'],
                ['NW-3', 'Webサーバ（直接）'],
            ],
            choices: [
                { id: 'B', label: 'ルータ B へ戻す' },
                { id: 'WEB', label: 'Webサーバへ届ける！' },
            ],
            correct: 'WEB',
        },
    };

    const QUIZZES = [
        {
            id: 1,
            conceptCard: {"img": "./card_tcp_udp.svg", "title": "📦 1コマ攻略：確実なTCP vs 高速なUDP", "caption": "Web・メールなど欠落NGはTCP、音声通話・配信など低遅延重視はUDP！"},
            tag: 'TCP/IP 4階層とHTTP',
            text: 'WebブラウザとWebサーバの間でHTMLや画像をやり取りするHTTPが属する階層と、データをパケットに分割・順序制御するプロトコルの組合せはどれか。',
            opts: [
                'アプリケーション層 ／ TCP',
                'インターネット層 ／ Ethernet',
                'ネットワークIF層 ／ IPアドレス',
                'トランスポート層 ／ DNSサーバ'
            ],
            ans: 0,
            exp: 'HTTPはアプリケーション層、データの分割・再送確認はトランスポート層のTCP、宛先配送はIPの役割です。'
        },
        {
            id: 2,
            tag: 'GET vs POST・HTTPS',
            text: '会員登録やパスワード送信のように、内容を第三者に見られたくない通信で最も適切な方式はどれか。',
            opts: [
                'HTTP + GET（URL末尾に平文で添付）',
                'HTTPS（TLS暗号化）+ POST送信',
                'HTTP + POST（暗号化なしで直接送信）',
                'Cookieにパスワードを書いてURL送信'
            ],
            ans: 1,
            exp: 'GETはURLに値が残り履歴等から漏洩しやすく、さらにHTTP平文は盗聴されます。HTTPS＋POSTが鉄則です。'
        },
        {
            id: 3,
            tag: 'Cookieとステートレス',
            text: 'HTTPは各通信を独立して扱う（ステートレス）が、ECサイトがページ移動後も「買い物カート」を覚えていられる仕組みはどれか。',
            opts: [
                '識別IDをCookieに保存し毎回送り直す',
                'LANケーブル内に商品一覧をずっと保存する',
                'DNSサーバへカートの中身を毎回登録する',
                '404エラーを出して前回ページを自動復元'
            ],
            ans: 0,
            exp: '初回応答の Set-Cookie で識別IDをブラウザに保存し、次回リクエストで Cookie を送ることで状態を維持します。'
        },
        {
            id: 4,
            tag: 'ルータ経路制御表（2025共テ模試型）',
            text: '図と経路制御表のとおり、PCからルータAに送られた「宛先 NW-3（Webサーバ）」のパケットがたどる正しい転送経路はどれか。',
            opts: [
                'ルータA → ルータB → Webサーバ',
                'ルータA → ルータD → ルータC → Webサーバ',
                'ルータA → ルータC → ルータD → Webサーバ',
                'ルータA → ルータB → ルータC → Webサーバ'
            ],
            ans: 1,
            exp: '表より A(NW-3)→D、D(NW-3)→C、C(NW-3)→Webサーバ の順に中継されます。'
        },
        {
            id: 5,
            tag: 'ネットワーク機器の役割',
            text: '自宅の有線LANルータのポートが埋まっていてPCを1台増やしたいとき、追加すべき機器と、Wi-Fi接続に使う機器の組合せはどれか。',
            opts: [
                '増設：スイッチングハブ ／ 無線：AP',
                '増設：アクセスポイント ／ 無線：DNS',
                '増設：Webサーバ機器 ／ 無線：LAN線',
                '増設：DHCPサーバ機 ／ 無線：MAC値'
            ],
            ans: 0,
            exp: '有線の分岐・ポート増設＝スイッチングハブ、無線LAN接続＝アクセスポイント(AP)、異なるNW接続＝ルータです。'
        },
        {
            id: 6,
            tag: 'HTTPステータスコード分類',
            text: 'HTTP応答のステータスコード「200 / 301 / 404 / 500」のうち、「Webサーバ側のプログラム障害」と「ページが見つからない（4xx）」の正しい組合せはどれか。',
            opts: [
                'サーバ障害：500 ／ ページ不在：404',
                'サーバ障害：200 ／ ページ不在：301',
                'サーバ障害：404 ／ ページ不在：500',
                'サーバ障害：301 ／ ページ不在：200'
            ],
            ans: 0,
            exp: '2xx＝成功、3xx＝転送、4xx＝クライアント側エラー（404不在）、5xx＝サーバ側エラー（500内部障害）。'
        }
    ];

    const toraModal = window.LegoUI ? window.LegoUI.createToraModal({
        modalId: 'modal-tora',
        title: '📘 虎の巻：HTTP・Cookie・ルータ・ステータスコード',
        soundEngine: sound,
        tabs: [
            {
                label: '1. HTTP/Cookie',
                html: `<div class="lego-concept-card" style="margin-top:0;margin-bottom:8px;"><img src="./card_public_key.svg" alt="🔐 1コマ攻略：HTTPSは公開鍵で鍵交換＋暗号通信！" loading="lazy"><div class="lego-concept-meta"><h5>🔐 1コマ攻略：HTTPSは公開鍵で鍵交換＋暗号通信！</h5><p>盗聴・改ざん・なりすましを防ぐため、Webは標準ポート443のHTTPSを使うよ。</p></div></div><svg viewBox="0 0 520 118" role="img" aria-label="HTTP通信とCookieのシーケンス図" style="width:100%;max-width:520px;height:auto;display:block;margin:4px auto 8px;background:#0B1224;border-radius:8px;">
                    <rect x="18" y="8" width="96" height="24" rx="5" fill="#1E3A8A" stroke="#22D3EE" stroke-width="1.5"/><text x="66" y="24" font-size="11" font-weight="900" fill="#FFF" text-anchor="middle">ブラウザ</text>
                    <rect x="406" y="8" width="96" height="24" rx="5" fill="#064E3B" stroke="#22C55E" stroke-width="1.5"/><text x="454" y="24" font-size="11" font-weight="900" fill="#FFF" text-anchor="middle">Webサーバ</text>
                    <line x1="66" y1="34" x2="66" y2="112" stroke="#64748B" stroke-width="1.5"/><line x1="454" y1="34" x2="454" y2="112" stroke="#64748B" stroke-width="1.5"/>
                    <line x1="70" y1="50" x2="444" y2="50" stroke="#38BDF8" stroke-width="2"/><polygon points="442,46 452,50 442,54" fill="#38BDF8"/>
                    <text x="260" y="45" font-size="10" font-weight="800" fill="#7DD3FC" text-anchor="middle">GET /items (取得) ・ HTTPS+POST (暗号化送信)</text>
                    <line x1="448" y1="76" x2="74" y2="76" stroke="#FACC15" stroke-width="2"/><polygon points="76,72 66,76 76,80" fill="#FACC15"/>
                    <text x="260" y="71" font-size="10" font-weight="800" fill="#FEF08A" text-anchor="middle">200 OK ＋ Set-Cookie: sid=WOLF99</text>
                    <line x1="70" y1="102" x2="444" y2="102" stroke="#22C55E" stroke-width="2"/><polygon points="442,98 452,102 442,106" fill="#22C55E"/>
                    <text x="260" y="97" font-size="10" font-weight="800" fill="#86EFAC" text-anchor="middle">次回: Cookie: sid=WOLF99 を自動送信して記憶維持！</text>
                </svg><ul><li><strong>Cookie</strong>：各通信が独立（ステートレス）なHTTPでカート・ログインを覚える仕組み。</li></ul>`
            },
            {
                label: '2. ルータ＆機器',
                html: `<svg viewBox="0 0 520 88" role="img" aria-label="自宅LAN機器構成図" style="width:100%;max-width:520px;height:auto;display:block;margin:4px auto 8px;background:#0B1224;border-radius:8px;">
                    <rect x="14" y="24" width="84" height="40" rx="6" fill="#1E293B" stroke="#38BDF8" stroke-width="1.5"/><text x="56" y="48" font-size="11" font-weight="900" fill="#FFF" text-anchor="middle">PC×3台</text>
                    <line x1="98" y1="44" x2="136" y2="44" stroke="#FACC15" stroke-width="2"/>
                    <rect x="136" y="20" width="112" height="48" rx="6" fill="#0A145A" stroke="#FACC15" stroke-width="1.8"/><text x="192" y="40" font-size="10.5" font-weight="900" fill="#FEF08A" text-anchor="middle">スイッチングハブ</text><text x="192" y="56" font-size="9.5" fill="#BAE6FD" text-anchor="middle">有線ポート増設</text>
                    <line x1="248" y1="44" x2="286" y2="44" stroke="#22D3EE" stroke-width="2"/>
                    <rect x="286" y="20" width="96" height="48" rx="6" fill="#064E3B" stroke="#22C55E" stroke-width="1.8"/><text x="334" y="40" font-size="11" font-weight="900" fill="#86EFAC" text-anchor="middle">ルータ</text><text x="334" y="56" font-size="9.5" fill="#E2E8F0" text-anchor="middle">経路制御表で中継</text>
                    <line x1="382" y1="44" x2="416" y2="44" stroke="#EC4899" stroke-width="2" stroke-dasharray="4 3"/>
                    <rect x="416" y="20" width="90" height="48" rx="6" fill="#4A044E" stroke="#EC4899" stroke-width="1.8"/><text x="461" y="40" font-size="11" font-weight="900" fill="#F9A8D4" text-anchor="middle">AP</text><text x="461" y="56" font-size="9.5" fill="#FFF" text-anchor="middle">Wi-Fi無線接続</text>
                </svg>
                <table style="width:100%;border-collapse:collapse;font-size:0.78rem;">
                    <tr><th style="border:1px solid #475569;padding:4px;background:#1E293B;color:#FDE68A;">機器</th><th style="border:1px solid #475569;padding:4px;background:#1E293B;color:#FDE68A;">役割</th></tr>
                    <tr><td style="border:1px solid #475569;padding:4px;text-align:center;"><strong>ルータ</strong></td><td style="border:1px solid #475569;padding:4px;">異なるLAN同士を結び、障害時は迂回経路を選択</td></tr>
                    <tr><td style="border:1px solid #475569;padding:4px;text-align:center;"><strong>スイッチングハブ</strong></td><td style="border:1px solid #475569;padding:4px;">有線LANの差し込み口（ポート）を増設</td></tr>
                    <tr><td style="border:1px solid #475569;padding:4px;text-align:center;"><strong>AP</strong></td><td style="border:1px solid #475569;padding:4px;">スマホ等をWi-Fi（無線）でLANへ接続</td></tr>
                </table>`
            },
            {
                label: '3. ステータス',
                html: `<svg viewBox="0 0 520 84" role="img" aria-label="HTTPステータスコード4色分類" style="width:100%;max-width:520px;height:auto;display:block;margin:4px auto 8px;background:#0B1224;border-radius:8px;">
                    <rect x="10" y="12" width="118" height="60" rx="8" fill="#052E16" stroke="#22C55E" stroke-width="1.8"/><text x="69" y="37" font-size="14" font-weight="900" fill="#86EFAC" text-anchor="middle">2xx 成功</text><text x="69" y="56" font-size="10.5" fill="#E2E8F0" text-anchor="middle">200 OK</text>
                    <rect x="137" y="12" width="118" height="60" rx="8" fill="#172554" stroke="#38BDF8" stroke-width="1.8"/><text x="196" y="37" font-size="14" font-weight="900" fill="#7DD3FC" text-anchor="middle">3xx 転送</text><text x="196" y="56" font-size="10.5" fill="#E2E8F0" text-anchor="middle">301 Moved</text>
                    <rect x="264" y="12" width="118" height="60" rx="8" fill="#713F12" stroke="#FACC15" stroke-width="1.8"/><text x="323" y="37" font-size="14" font-weight="900" fill="#FEF08A" text-anchor="middle">4xx 利用者側</text><text x="323" y="56" font-size="10.5" fill="#E2E8F0" text-anchor="middle">404 Not Found</text>
                    <rect x="391" y="12" width="119" height="60" rx="8" fill="#450A0A" stroke="#EF4444" stroke-width="1.8"/><text x="450" y="37" font-size="14" font-weight="900" fill="#FCA5A5" text-anchor="middle">5xx サーバ側</text><text x="450" y="56" font-size="10.5" fill="#E2E8F0" text-anchor="middle">500 Error</text>
                </svg><ul><li><strong>4xx</strong>＝URL誤り・ページ不在などクライアント起因。</li><li><strong>5xx</strong>＝プログラム障害・過負荷などWebサーバ起因。</li></ul>`
            }
        ]
    }) : null;

    function playSe(fn) {
        if (sound && typeof sound[fn] === 'function') sound[fn]();
    }

    function setHero(mood, msg, banner) {
        state.heroMood = mood;
        const mMap = { normal: '😐 通常索敵', doya: '✨ ドヤ到達', kyomu: '💧 虚無エラー', sleep: '💤 爆睡中' };
        const mEl = document.getElementById('hero-mood-label');
        const msgEl = document.getElementById('hero-msg');
        const bEl = document.getElementById('map-banner');
        if (mEl) mEl.textContent = mMap[mood] || '😐 通常';
        if (msgEl && msg) msgEl.textContent = msg;
        if (bEl && banner) bEl.textContent = banner;
        drawHero();
    }

    function getCleared() {
        const s1 = state.s1.m1 && state.s1.m2 && state.s1.m3;
        const s2 = state.s2.round1Done || state.s2.round2Done || state.s2.reached;
        const s3 = state.s3.t1 && state.s3.t2 && state.s3.t3;
        const qOk = QUIZZES.filter(q => state.s4.answers[q.id] === q.ans).length;
        const s4 = qOk === QUIZZES.length;
        return {
            s1, s2, s3, s4, qOk,
            s1Cnt: [state.s1.m1, state.s1.m2, state.s1.m3].filter(Boolean).length,
            s3Cnt: [state.s3.t1, state.s3.t2, state.s3.t3].filter(Boolean).length,
            cnt: [s1, s2, s3, s4].filter(Boolean).length,
        };
    }

    function updateHud() {
        const c = getCleared();
        if (document.getElementById('hud-quest')) document.getElementById('hud-quest').textContent = `${c.cnt} / 4`;
        if (document.getElementById('hud-stage')) document.getElementById('hud-stage').textContent = state.screen === 'title' ? 'PRE' : (state.screen === 'clear' ? 'FIN' : `S${state.stage}`);
        if (document.getElementById('hud-score')) document.getElementById('hud-score').textContent = String(state.score).padStart(4, '0');
        const eq = [];
        if (state.s1.m1) eq.push('GET');
        if (state.s1.m2) eq.push('TLS');
        if (state.s1.m3) eq.push('🍪');
        if (document.getElementById('hud-equip')) document.getElementById('hud-equip').textContent = eq.length ? eq.join('+') : 'なし';

        document.getElementById('eq-get')?.classList.toggle('on', state.s1.m1);
        document.getElementById('eq-tls')?.classList.toggle('on', state.s1.m2);
        document.getElementById('eq-cookie')?.classList.toggle('on', state.s1.m3);

        const setPill = (pid, cid, ok, okT, waitT) => {
            const p = document.getElementById(pid);
            const ch = document.getElementById(cid);
            if (p) { p.textContent = ok ? okT : waitT; p.classList.toggle('done', ok); }
            if (ch) ch.textContent = ok ? '✓' : '';
        };
        setPill('pill-s1', 'chk-s1', c.s1, '3 / 3 ✓', `${c.s1Cnt} / 3`);
        setPill('pill-s2', 'chk-s2', c.s2, state.s2.round2Done ? '迂回制覇 ✓' : '到達 ✓', state.s2.round === 2 ? '迂回中…' : '未到達');
        setPill('pill-s3', 'chk-s3', c.s3, '3 / 3 ✓', `${c.s3Cnt} / 3`);
        setPill('pill-s4', 'chk-s4', c.s4, `${c.qOk}/6 満点✓`, `${c.qOk}/6 正解`);
        updateGuides();
    }

    // ===== 動的STEPナビガイド =====
    function clearPulses() { document.querySelectorAll('.guide-pulse').forEach(e => e.classList.remove('guide-pulse')); }
    function pulseId(id) { const el = document.getElementById(id); if (el && state.guideOn) el.classList.add('guide-pulse'); }
    function setGuide(s, step, text, done) {
        const bar = document.getElementById(`guide-s${s}`);
        const sEl = document.getElementById(`guide-step-${s}`);
        const tEl = document.getElementById(`guide-text-${s}`);
        if (bar) bar.style.display = state.guideOn ? 'block' : 'none';
        if (sEl) { sEl.textContent = step; sEl.classList.toggle('is-done', Boolean(done)); }
        if (tEl) tEl.textContent = text;
    }

    function updateGuides() {
        clearPulses();
        const tb = document.getElementById('btn-guide-toggle');
        if (tb) { tb.textContent = state.guideOn ? '🧭 ガイド: ON' : '🧭 ガイド: OFF'; tb.classList.toggle('is-guide-on', state.guideOn); }

        // S1
        if (!state.s1.m1) {
            setGuide(1, 'STEP 1 / 3', '👉 任務①「商品一覧ページを取得」に合う装備を選ぼう！', false);
            if (state.stage === 1) pulseId('s1-card-1');
        } else if (!state.s1.m2) {
            setGuide(1, 'STEP 2 / 3', '👉 任務②「パスワードを安全に送信」に合う装備を選ぼう！', false);
            if (state.stage === 1) pulseId('s1-card-2');
        } else if (!state.s1.m3) {
            setGuide(1, 'STEP 3 / 3', '👉 任務③「買い物カートの記憶」に合う装備を選ぼう！', false);
            if (state.stage === 1) pulseId('s1-card-3');
        } else {
            setGuide(1, 'COMPLETE ✓', '🎉 STAGE 1 クリア！「▶ STAGE 2（ルータ迷宮）へ」進もう！', true);
            if (state.stage === 1) pulseId('btn-next-s2');
        }

        // S2
        if (!state.s2.reached) {
            const hop = state.s2.curNode === 'A' ? '1 / 3' : ((state.s2.curNode === 'D' || state.s2.curNode === 'B') ? '2 / 3' : '3 / 3');
            const rLbl = state.s2.round === 2 ? '【迂回R2】' : '';
            setGuide(2, `${rLbl}STEP ${hop}`, `👉 ルータ${state.s2.curNode}の表で「宛先 NW-3」の行を見て、次の中継先をタップしよう！`, false);
            if (state.stage === 2) pulseId('router-choices');
        } else if (state.s2.round === 1 && !state.s2.round2Done) {
            setGuide(2, 'R1 CLEAR ✓', '🚨 次の挑戦！「Round 2：ルータD故障！迂回ルートへ挑む！」か STAGE 3 へ進もう！', true);
            if (state.stage === 2) pulseId('btn-s2-round2');
        } else {
            setGuide(2, 'COMPLETE ✓', '🎉 迂回ルートも制覇！「▶ STAGE 3（ステータス＆機器）へ」進もう！', true);
            if (state.stage === 2) pulseId('btn-next-s3');
        }

        // S3
        if (!state.s3.t1) {
            setGuide(3, 'STEP 1 / 3', '👉 トラブル①「404 Not Found」の正しい原因を選ぼう！', false);
            if (state.stage === 3) pulseId('s3-card-1');
        } else if (!state.s3.t2) {
            setGuide(3, 'STEP 2 / 3', '👉 トラブル②「500 Internal Server Error」の原因を選ぼう！', false);
            if (state.stage === 3) pulseId('s3-card-2');
        } else if (!state.s3.t3) {
            setGuide(3, 'STEP 3 / 3', '👉 トラブル③「有線LANポート増設機器」を選ぼう！', false);
            if (state.stage === 3) pulseId('s3-card-3');
        } else {
            setGuide(3, 'COMPLETE ✓', '🎉 STAGE 3 クリア！「▶ STAGE 4（実戦演習）へ」挑戦しよう！', true);
            if (state.stage === 3) pulseId('btn-next-s4');
        }
    }

    function toggleGuide() { playSe('playClick'); state.guideOn = !state.guideOn; updateGuides(); }
    function toggleHint(s) {
        playSe('playClick');
        const el = document.getElementById(`hint-body-${s}`);
        if (!el) return;
        el.style.display = (el.style.display === 'none' || !el.style.display) ? 'block' : 'none';
    }

    // ===== Canvas描画 =====
    function drawHero() {
        const cv = document.getElementById('hero-canvas');
        if (!cv || !window.LegoPixelWorld) return;
        const ctx = cv.getContext('2d');
        ctx.clearRect(0, 0, cv.width, cv.height);
        window.LegoPixelWorld.drawSprite(ctx, 'wolf', 0, 0, 4, state.tick, { mood: state.heroMood });
    }

    function drawMap() {
        const cv = document.getElementById('map-canvas');
        if (!cv || !window.LegoPixelWorld) return;
        const ctx = cv.getContext('2d');
        const W = cv.width, H = cv.height;
        ctx.fillStyle = '#070F24';
        ctx.fillRect(0, 0, W, H);

        // 格子グリッド
        ctx.strokeStyle = 'rgba(34,211,238,0.12)';
        ctx.lineWidth = 1;
        for (let x = 0; x < W; x += 28) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        for (let y = 0; y < H; y += 28) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

        const isR2 = state.s2.round === 2;
        const nodes = {
            PC: { x: 64, y: 100, lbl: 'PC(NW-1)', col: '#38BDF8' },
            A: { x: 174, y: 100, lbl: 'ルータA', col: '#FACC15' },
            B: { x: 288, y: 46, lbl: 'ルータB(NW-2)', col: isR2 ? '#22D3EE' : '#94A3B8' },
            D: { x: 288, y: 138, lbl: isR2 ? 'ルータD(故障)' : 'ルータD', col: isR2 ? '#EF4444' : '#FACC15' },
            C: { x: 398, y: 100, lbl: 'ルータC', col: '#FACC15' },
            WEB: { x: 498, y: 100, lbl: 'Web(NW-3)', col: '#22C55E' },
        };
        const edges = [['PC', 'A'], ['A', 'B'], ['A', 'D'], ['B', 'C'], ['D', 'C'], ['C', 'WEB']];
        const path = state.s2.path;
        const isEdgeDone = (a, b) => {
            for (let i = 0; i < path.length - 1; i++) {
                if ((path[i] === a && path[i + 1] === b) || (path[i] === b && path[i + 1] === a)) return true;
            }
            return false;
        };

        edges.forEach(([a, b]) => {
            const isBroken = isR2 && (a === 'D' || b === 'D');
            if (isBroken) {
                ctx.setLineDash([5, 4]);
                ctx.strokeStyle = '#EF4444';
                ctx.lineWidth = 2.5;
            } else {
                ctx.setLineDash([]);
                ctx.strokeStyle = isEdgeDone(a, b) ? '#FACC15' : '#334155';
                ctx.lineWidth = isEdgeDone(a, b) ? 5 : 3;
            }
            ctx.beginPath();
            ctx.moveTo(nodes[a].x, nodes[a].y);
            ctx.lineTo(nodes[b].x, nodes[b].y);
            ctx.stroke();
        });
        ctx.setLineDash([]);

        Object.entries(nodes).forEach(([k, n]) => {
            const isDown = isR2 && k === 'D';
            const active = state.s2.reached ? k === 'WEB' : k === state.s2.curNode;
            ctx.fillStyle = isDown ? '#450A0A' : (active ? '#14532D' : '#0F172A');
            ctx.strokeStyle = isDown ? '#EF4444' : (active ? '#FACC15' : n.col);
            ctx.lineWidth = (active || isDown) ? 3 : 2;
            ctx.beginPath();
            ctx.arc(n.x, n.y, 20, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            if (isDown) {
                ctx.strokeStyle = '#FCA5A5';
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.moveTo(n.x - 9, n.y - 9); ctx.lineTo(n.x + 9, n.y + 9);
                ctx.moveTo(n.x + 9, n.y - 9); ctx.lineTo(n.x - 9, n.y + 9);
                ctx.stroke();
            }
            ctx.fillStyle = isDown ? '#FCA5A5' : '#FFFFFF';
            ctx.font = 'bold 10px Consolas, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(n.lbl, n.x, n.y + 30);
        });
        ctx.textAlign = 'left';

        const curKey = state.s2.reached ? 'WEB' : state.s2.curNode;
        const cur = nodes[curKey];
        window.LegoPixelWorld.drawSprite(ctx, 'wolf', cur.x - 16, cur.y - 18, 2, state.tick, { mood: state.heroMood });
        window.LegoPixelWorld.drawSprite(ctx, 'ham', nodes.WEB.x - 16, nodes.WEB.y - 52, 2, state.tick, { mood: state.s2.reached ? 'doya' : 'sleep' });
        window.LegoPixelWorld.drawSfcFrame(ctx, W, H, 8, 'dungeon');
    }

    // ===== 画面遷移 =====
    function showScreen(id) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        document.getElementById(id)?.classList.add('active');
        state.screen = id.replace('screen-', '');
        window.scrollTo({ top: 0, behavior: 'instant' });
        updateHud();
    }
    function startGame() { playSe('playClick'); showScreen('screen-play'); jumpToStage(state.stage || 1); }
    function startAndJump(st) { playSe('playClick'); showScreen('screen-play'); jumpToStage(st); }
    function jumpToPlay() { playSe('playClick'); showScreen('screen-play'); drawMap(); drawHero(); }
    function restartTitle() { playSe('playClick'); showScreen('screen-title'); }
    function openTora() { if (toraModal) toraModal.open(); }
    function toggleAudio() {
        if (!sound) return;
        const btn = document.getElementById('btn-audio');
        const on = sound.toggleBgm(state.screen === 'title' ? 'title' : 'main', btn);
        if (btn) btn.textContent = on ? '🔊 音声ON' : '🔇 消音';
    }
    function jumpToStage(st) {
        if (state.screen !== 'play') showScreen('screen-play');
        state.stage = st;
        document.querySelectorAll('.st-tab').forEach(b => b.classList.toggle('active', Number(b.dataset.st) === st));
        document.querySelectorAll('.stage-panel').forEach((p, i) => p.classList.toggle('active', i + 1 === st));
        drawMap();
        drawHero();
        updateHud();
    }

    // ===== S1：HTTP装備＆生パケットX線透視 =====
    function updatePacketXray(mode, statusText, content) {
        const box = document.getElementById('packet-xray-box');
        const st = document.getElementById('xray-status');
        const pre = document.getElementById('xray-content');
        if (box) {
            box.classList.remove('is-danger', 'is-safe');
            if (mode === 'danger') box.classList.add('is-danger');
            if (mode === 'safe') box.classList.add('is-safe');
        }
        if (st) st.textContent = statusText;
        if (pre) pre.textContent = content;
    }

    function pickHttp(num, choice) {
        const fb = document.getElementById(`fb-s1-${num}`);
        const mark = document.getElementById(`s1-mark-${num}`);
        const card = document.getElementById(`s1-card-${num}`);
        const okMap = { 1: 'get', 2: 'post_tls', 3: 'cookie' };
        if (choice === okMap[num]) {
            if (!state.s1[`m${num}`]) { state.s1[`m${num}`] = true; state.score += 150; }
            playSe('playSuccess');
            if (mark) mark.textContent = ' ✅';
            if (card) card.classList.add('is-cleared');
            const msgs = {
                1: '⭕ 200 OK！GETリクエストで商品一覧を取得できたガル！',
                2: '⭕ 暗号化成功！HTTPS(TLS)＋POSTでパスワードが守られたガル！',
                3: '⭕ Cookie装着！ページ移動してもカートを記憶できるガル！',
            };
            const xrays = {
                1: ['safe', '200 OK', 'GET /items HTTP/1.1\nHost: wolf-shop.example\n→ HTMLデータ受信成功！'],
                2: ['safe', 'TLS 1.3 暗号化', 'POST /login HTTP/1.1  [HTTPS / TLS 1.3]\nEncrypted Body: 9F A4 7C E1 02 B8 4D 19 ...\n（🔒 盗聴不能・URLにも露出しない！）'],
                3: ['safe', 'STATE KEPT', '初回応答  Set-Cookie: sid=WOLF99\n次回要求  Cookie: sid=WOLF99 を自動添付！\n（ステートレスなHTTPでカートを維持！）'],
            };
            updatePacketXray(xrays[num][0], xrays[num][1], xrays[num][2]);
            if (fb) { fb.className = 'feedback-line ok'; fb.textContent = msgs[num]; }
            setHero('doya', '「装備バッチリだガル！次のミッションもサクッと片付けるガル！」', `HTTP MISSION ${num} CLEAR!`);
        } else {
            playSe('playHarisen');
            const errMsgs = {
                1: '❌ ページを「取得」するときは GET リクエストを使おう！',
                2: '❌ 危険！HTTP+GETだと URL に ?pw=wolf1234 と丸見えで盗聴されるぞ！HTTPS+POSTを選ぼう！',
                3: '❌ LANケーブルを抜くと通信切断！ブラウザ側の記憶は Cookie だ！',
            };
            const xraysNg = {
                1: ['danger', '400 ERROR', 'Cookie: sid=WOLF99\n→ 取得メソッドがありません！まず GET を送ろう！'],
                2: ['danger', '盗聴検知!', 'GET /login?pw=wolf1234 HTTP/1.1\n⚠️ [警告] 平文URLにパスワードが丸見え！履歴にも残る！'],
                3: ['danger', 'LINK DOWN', 'ERR_INTERNET_DISCONNECTED\n→ 物理切断で通信不能！状態維持は Cookie だ！'],
            };
            updatePacketXray(xraysNg[num][0], xraysNg[num][1], xraysNg[num][2]);
            if (fb) { fb.className = 'feedback-line ng'; fb.textContent = errMsgs[num]; }
            setHero('kyomu', '「パケットが丸見え／切断されたニャ…じゃなくてガル…」', 'SECURITY ALERT!');
        }
        updateHud();
    }

    // ===== S2：ルータ経路制御表（Round 1 通常 / Round 2 故障迂回） =====
    function getActiveRouters() {
        return state.s2.round === 2 ? ROUTERS_R2 : ROUTERS;
    }

    function renderRouter() {
        const wrap = document.getElementById('routing-table-wrap');
        const ch = document.getElementById('router-choices');
        const nm = document.getElementById('cur-router-name');
        const pl = document.getElementById('route-path-log');
        if (pl) pl.textContent = `経路: ${state.s2.path.join(' → ')}`;

        if (state.s2.reached) {
            if (nm) nm.textContent = state.s2.round === 2 ? '迂回ルート到達完了！' : 'Webサーバ（NW-3）到着！';
            if (wrap) {
                if (state.s2.round === 1) {
                    wrap.innerHTML = `<div style="padding:10px;text-align:center;color:#86EFAC;font-weight:900;">
                        🎉 PC → ルータA → ルータD → ルータC → Webサーバ 到達完了！
                        <div style="margin-top:8px;"><button type="button" id="btn-s2-round2" class="fc-cmd-btn primary" onclick="startRouterRound2()">🚨 Round 2：ルータD故障！迂回ルートへ挑む！</button></div>
                    </div>`;
                } else {
                    wrap.innerHTML = `<div style="padding:10px;text-align:center;color:#86EFAC;font-weight:900;">
                        🎉 迂回成功！PC → A → B → C → Webサーバ！<br>
                        <small style="color:#BAE6FD;">ルータが壊れても別経路で届く ＝ 自律分散（耐障害性）マスター！</small>
                    </div>`;
                }
            }
            if (ch) { ch.innerHTML = ''; ch.style.display = 'none'; }
            return;
        }
        const info = getActiveRouters()[state.s2.curNode];
        if (!info) return;
        if (nm) nm.textContent = info.name;
        if (wrap) {
            const rowsHtml = info.rows.map(([dst, nxt]) =>
                `<tr class="${dst === 'NW-3' ? 'row-target' : ''}"><td>${dst}${dst === 'NW-3' ? ' (宛先)' : ''}</td><td>${nxt}</td></tr>`
            ).join('');
            wrap.innerHTML = `<table class="data-tbl"><thead><tr><th>宛先ネットワーク</th><th>次ホップ（転送先）</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
        }
        if (ch) {
            ch.style.display = '';
            ch.innerHTML = info.choices.map(c =>
                `<button type="button" class="fc-cmd-btn" onclick="routeNext('${c.id}')">▶ ${c.label}</button>`
            ).join('');
        }
    }

    function routeNext(targetId) {
        const table = getActiveRouters();
        const info = table[state.s2.curNode];
        const fb = document.getElementById('fb-s2');
        if (!info || state.s2.reached) return;
        if (targetId === info.correct) {
            state.s2.path.push(targetId === 'WEB' ? 'Webサーバ' : targetId);
            if (targetId === 'WEB') {
                state.s2.reached = true;
                if (state.s2.round === 1) {
                    if (!state.s2.round1Done) { state.s2.round1Done = true; state.score += 300; }
                    if (fb) { fb.className = 'feedback-line ok'; fb.textContent = '🎉 ゴール！A → D → C → Webサーバ の経路で完全到達！Round 2 の障害迂回にも挑めるぞ！'; }
                    setHero('doya', '「経路制御表を完璧に読み解いたガル！次はルータD故障の迂回テストだガル！」', 'ROUTE R1 COMPLETE!!');
                } else {
                    if (!state.s2.round2Done) { state.s2.round2Done = true; state.score += 200; }
                    if (fb) { fb.className = 'feedback-line ok'; fb.textContent = '🎉 迂回成功！A → B → C → Webサーバ！自律分散ネットワークの耐障害性を体験完了！'; }
                    setHero('doya', '「DがダウンしてもB経由で届けたガル！インターネットの強さの秘密だガル！」', 'ROUND 2 BYPASS CLEAR!!');
                }
                playSe('playFanfare');
            } else {
                state.s2.curNode = targetId;
                state.score += 100;
                playSe('playSuccess');
                if (fb) { fb.className = 'feedback-line ok'; fb.textContent = `⭕ 転送成功！${table[targetId].name} の表で次の宛先(NW-3)を読もう！`; }
                setHero('doya', `「${targetId} へ到着ガル！このまま Webサーバ(NW-3) を目指すガル！」`, `HOP TO ROUTER ${targetId}!`);
            }
        } else {
            playSe('playHarisen');
            if (state.s2.round === 2 && targetId === 'D') {
                if (fb) { fb.className = 'feedback-line ng'; fb.textContent = '❌ ルータDは故障中！経路制御表が「ルータ B」に書き換わっているのを確認しよう！'; }
            } else {
                if (fb) { fb.className = 'feedback-line ng'; fb.textContent = '❌ 別の宛先へ行ってしまう！表の「NW-3（青く強調された行）」を見てね！'; }
            }
            setHero('kyomu', '「迷子パケットになったガル…NW-3 の行を見直すガル！」', 'WRONG HOP!');
        }
        renderRouter();
        drawMap();
        updateHud();
    }

    function startRouterRound2() {
        playSe('playClick');
        state.s2.round = 2;
        state.s2.curNode = 'A';
        state.s2.path = ['PC', 'A'];
        state.s2.reached = false;
        const fb = document.getElementById('fb-s2');
        if (fb) { fb.className = 'feedback-line ng'; fb.textContent = '🚨 緊急障害！ルータDが停止した！経路表の迂回ルートでWebサーバへ届けよう！'; }
        setHero('kyomu', '「ルータDがダウンしたガル！B経由の迂回ルートを探すガル！」', 'ALERT: ROUTER D DOWN!');
        renderRouter();
        drawMap();
        updateHud();
    }

    function resetRouterMaze() {
        playSe('playClick');
        state.s2.round = 1;
        state.s2.curNode = 'A';
        state.s2.path = ['PC', 'A'];
        state.s2.reached = false;
        const fb = document.getElementById('fb-s2');
        if (fb) fb.textContent = '';
        renderRouter();
        drawMap();
        updateHud();
    }

    // ===== S3：ステータスコード＆機器 =====
    function pickTrouble(num, idx) {
        const fb = document.getElementById(`fb-s3-${num}`);
        const mark = document.getElementById(`s3-mark-${num}`);
        const card = document.getElementById(`s3-card-${num}`);
        const ansMap = { 1: 0, 2: 1, 3: 0 };
        if (idx === ansMap[num]) {
            if (!state.s3[`t${num}`]) { state.s3[`t${num}`] = true; state.score += 150; }
            playSe('playSuccess');
            if (mark) mark.textContent = ' ✅';
            if (card) card.classList.add('is-cleared');
            if (fb) { fb.className = 'feedback-line ok'; fb.textContent = '⭕ 撃破！正確な原因・機器を見抜けたガル！'; }
            setHero('doya', `「トラブル${num}解決ガル！エンジニアの鑑だガル！」`, `TROUBLE ${num} FIXED!`);
        } else {
            playSe('playHarisen');
            if (fb) { fb.className = 'feedback-line ng'; fb.textContent = '❌ 4xx=クライアント側 / 5xx=サーバ側 / ポート増設=スイッチングハブ だぞ！'; }
            setHero('kyomu', '「切り分けミスったガル…ヒントを見るガル！」', 'TRY AGAIN!');
        }
        updateHud();
    }

    // ===== S4：共通テスト演習 全6問インラインSVG図表 =====
    function buildQuizVisual(qid) {
        if (qid === 1) {
            return `
                <svg viewBox="0 0 560 128" role="img" aria-label="TCP/IP 4階層スタック図">
                    <rect x="60" y="6" width="440" height="26" rx="5" fill="#1D4ED8" stroke="#FACC15" stroke-width="2"/>
                    <text x="280" y="23" font-size="12" font-weight="900" fill="#FEF08A" text-anchor="middle">アプリケーション層（HTTP / HTTPS / DNS / SMTP）</text>
                    <rect x="60" y="36" width="440" height="26" rx="5" fill="#0F766E" stroke="#22D3EE" stroke-width="1.5"/>
                    <text x="280" y="53" font-size="12" font-weight="900" fill="#FFFFFF" text-anchor="middle">トランスポート層（TCP / UDP）← パケット分割・順序制御</text>
                    <rect x="60" y="66" width="440" height="26" rx="5" fill="#7C2D12" stroke="#FDBA74" stroke-width="1.5"/>
                    <text x="280" y="83" font-size="12" font-weight="900" fill="#FFFFFF" text-anchor="middle">インターネット層（IP）← IPアドレスで宛先へ配送</text>
                    <rect x="60" y="96" width="440" height="26" rx="5" fill="#334155" stroke="#94A3B8" stroke-width="1.5"/>
                    <text x="280" y="113" font-size="12" font-weight="900" fill="#E2E8F0" text-anchor="middle">ネットワークインタフェース層（Ethernet / Wi-Fi）</text>
                </svg>`;
        }
        if (qid === 2) {
            return `
                <svg viewBox="0 0 560 100" role="img" aria-label="平文GETと暗号化HTTPS+POST比較">
                    <rect x="12" y="10" width="256" height="80" rx="8" fill="#450A0A" stroke="#EF4444" stroke-width="2"/>
                    <text x="140" y="32" font-size="12" font-weight="900" fill="#FCA5A5" text-anchor="middle">× HTTP + GET（危険）</text>
                    <text x="140" y="56" font-size="11" font-weight="700" fill="#FFFFFF" text-anchor="middle">/login?pw=wolf1234</text>
                    <text x="140" y="76" font-size="10.5" fill="#FECACA" text-anchor="middle">URL露出＆盗聴される！</text>
                    <rect x="292" y="10" width="256" height="80" rx="8" fill="#052E16" stroke="#22C55E" stroke-width="2"/>
                    <text x="420" y="32" font-size="12" font-weight="900" fill="#86EFAC" text-anchor="middle">○ HTTPS(TLS) + POST</text>
                    <text x="420" y="56" font-size="11" font-weight="700" fill="#FFFFFF" text-anchor="middle">🔒 暗号化ボディ [***]</text>
                    <text x="420" y="76" font-size="10.5" fill="#BBF7D0" text-anchor="middle">URLに出ず盗聴にも強い！</text>
                </svg>`;
        }
        if (qid === 3) {
            return `
                <svg viewBox="0 0 560 112" role="img" aria-label="Cookie 2往復シーケンス図">
                    <rect x="24" y="10" width="110" height="30" rx="6" fill="#1E3A8A" stroke="#22D3EE" stroke-width="2"/>
                    <text x="79" y="29" font-size="12" font-weight="900" fill="#FFFFFF" text-anchor="middle">ブラウザ</text>
                    <rect x="426" y="10" width="110" height="30" rx="6" fill="#064E3B" stroke="#22C55E" stroke-width="2"/>
                    <text x="481" y="29" font-size="12" font-weight="900" fill="#FFFFFF" text-anchor="middle">Webサーバ</text>
                    <line x1="79" y1="42" x2="79" y2="104" stroke="#64748B" stroke-width="2"/>
                    <line x1="481" y1="42" x2="481" y2="104" stroke="#64748B" stroke-width="2"/>
                    <line x1="476" y1="62" x2="88" y2="62" stroke="#FACC15" stroke-width="2.5"/>
                    <polygon points="90,57 80,62 90,67" fill="#FACC15"/>
                    <text x="280" y="56" font-size="11" font-weight="900" fill="#FEF08A" text-anchor="middle">① Set-Cookie: id=WOLF99（保存）</text>
                    <line x1="84" y1="90" x2="472" y2="90" stroke="#22D3EE" stroke-width="2.5"/>
                    <polygon points="470,85 480,90 470,95" fill="#22D3EE"/>
                    <text x="280" y="84" font-size="11" font-weight="900" fill="#BAE6FD" text-anchor="middle">② 次回: Cookie: id=WOLF99 を自動送信！</text>
                </svg>`;
        }
        if (qid === 4) {
            return `
                <svg viewBox="0 0 560 158" role="img" aria-label="PCとルータAからDおよびWebサーバのネットワーク構成図" style="margin-bottom:8px;">
                    <text x="14" y="18" font-size="11.5" font-weight="900" fill="#BAE6FD">ネットワーク構成図（接続関係）</text>
                    <!-- 接続回線（ネタバレ防止のため全回線中立色） -->
                    <line x1="54" y1="84" x2="160" y2="84" stroke="#64748B" stroke-width="2.5"/>
                    <line x1="160" y1="84" x2="280" y2="42" stroke="#64748B" stroke-width="2.5"/>
                    <line x1="160" y1="84" x2="280" y2="124" stroke="#64748B" stroke-width="2.5"/>
                    <line x1="280" y1="42" x2="400" y2="84" stroke="#64748B" stroke-width="2.5"/>
                    <line x1="280" y1="124" x2="400" y2="84" stroke="#64748B" stroke-width="2.5"/>
                    <line x1="400" y1="84" x2="506" y2="84" stroke="#64748B" stroke-width="2.5"/>

                    <!-- PC(NW-1) -->
                    <rect x="20" y="64" width="68" height="40" rx="8" fill="#1E293B" stroke="#38BDF8" stroke-width="2"/>
                    <text x="54" y="81" font-size="12" font-weight="900" fill="#FFFFFF" text-anchor="middle">PC</text>
                    <text x="54" y="96" font-size="10" font-weight="700" fill="#7DD3FC" text-anchor="middle">NW-1</text>

                    <!-- ルータA -->
                    <circle cx="160" cy="84" r="20" fill="#0F172A" stroke="#FACC15" stroke-width="2"/>
                    <text x="160" y="89" font-size="13" font-weight="900" fill="#FEF08A" text-anchor="middle">A</text>

                    <!-- ルータB + NW-2バッジ -->
                    <circle cx="280" cy="42" r="20" fill="#0F172A" stroke="#FACC15" stroke-width="2"/>
                    <text x="280" y="47" font-size="13" font-weight="900" fill="#FEF08A" text-anchor="middle">B</text>
                    <rect x="308" y="31" width="46" height="20" rx="5" fill="#1E293B" stroke="#94A3B8" stroke-width="1.2"/>
                    <text x="331" y="45" font-size="10" font-weight="800" fill="#E2E8F0" text-anchor="middle">NW-2</text>

                    <!-- ルータD -->
                    <circle cx="280" cy="124" r="20" fill="#0F172A" stroke="#FACC15" stroke-width="2"/>
                    <text x="280" y="129" font-size="13" font-weight="900" fill="#FEF08A" text-anchor="middle">D</text>

                    <!-- ルータC -->
                    <circle cx="400" cy="84" r="20" fill="#0F172A" stroke="#FACC15" stroke-width="2"/>
                    <text x="400" y="89" font-size="13" font-weight="900" fill="#FEF08A" text-anchor="middle">C</text>

                    <!-- Webサーバ(NW-3) -->
                    <rect x="472" y="64" width="68" height="40" rx="8" fill="#1E293B" stroke="#22C55E" stroke-width="2"/>
                    <text x="506" y="81" font-size="12" font-weight="900" fill="#FFFFFF" text-anchor="middle">Web</text>
                    <text x="506" y="96" font-size="10" font-weight="700" fill="#86EFAC" text-anchor="middle">NW-3</text>

                    <!-- 補助ラベル -->
                    <text x="280" y="153" font-size="11.5" font-weight="900" fill="#FDE68A" text-anchor="middle">PC(NW-1) → A → [ ? ] → [ ? ] → Webサーバ(NW-3)</text>
                </svg>
                <table class="data-tbl">
                    <thead><tr><th>ルータ</th><th>NW-1</th><th>NW-2</th><th>NW-3(宛先)</th></tr></thead>
                    <tbody>
                        <tr><td><strong>A</strong></td><td>直接</td><td>→ B</td><td>→ D</td></tr>
                        <tr><td><strong>B</strong></td><td>→ A</td><td>直接</td><td>→ C</td></tr>
                        <tr><td><strong>C</strong></td><td>→ D</td><td>→ B</td><td>→ Web</td></tr>
                        <tr><td><strong>D</strong></td><td>→ A</td><td>→ B</td><td>→ C</td></tr>
                    </tbody>
                </table>`;
        }
        if (qid === 5) {
            return `
                <svg viewBox="0 0 560 100" role="img" aria-label="自宅LAN機器構成図">
                    <rect x="14" y="30" width="90" height="40" rx="6" fill="#1E293B" stroke="#38BDF8" stroke-width="2"/>
                    <text x="59" y="54" font-size="11" font-weight="900" fill="#FFF" text-anchor="middle">PC×3台</text>
                    <line x1="104" y1="50" x2="148" y2="50" stroke="#FACC15" stroke-width="2"/>
                    <rect x="148" y="26" width="110" height="48" rx="6" fill="#0A145A" stroke="#FACC15" stroke-width="2"/>
                    <text x="203" y="47" font-size="11" font-weight="900" fill="#FEF08A" text-anchor="middle">有線分岐</text>
                    <text x="203" y="63" font-size="10" fill="#BAE6FD" text-anchor="middle">ポート増設＝？</text>
                    <line x1="258" y1="50" x2="304" y2="50" stroke="#22D3EE" stroke-width="2"/>
                    <rect x="304" y="26" width="106" height="48" rx="6" fill="#064E3B" stroke="#22C55E" stroke-width="2"/>
                    <text x="357" y="47" font-size="11" font-weight="900" fill="#86EFAC" text-anchor="middle">ルータ</text>
                    <text x="357" y="63" font-size="10" fill="#E2E8F0" text-anchor="middle">外部NW接続</text>
                    <line x1="410" y1="50" x2="452" y2="50" stroke="#EC4899" stroke-width="2" stroke-dasharray="4 3"/>
                    <rect x="452" y="26" width="96" height="48" rx="6" fill="#4A044E" stroke="#EC4899" stroke-width="2"/>
                    <text x="500" y="47" font-size="11" font-weight="900" fill="#F9A8D4" text-anchor="middle">Wi-Fi</text>
                    <text x="500" y="63" font-size="10" fill="#FFFFFF" text-anchor="middle">APで無線接続</text>
                </svg>`;
        }
        return `
            <svg viewBox="0 0 560 92" role="img" aria-label="HTTPステータスコード4色分類">
                <rect x="12" y="14" width="128" height="64" rx="8" fill="#052E16" stroke="#22C55E" stroke-width="2"/>
                <text x="76" y="40" font-size="15" font-weight="900" fill="#86EFAC" text-anchor="middle">2xx</text>
                <text x="76" y="62" font-size="11" fill="#E2E8F0" text-anchor="middle">成功 (200 OK)</text>
                <rect x="148" y="14" width="128" height="64" rx="8" fill="#172554" stroke="#38BDF8" stroke-width="2"/>
                <text x="212" y="40" font-size="15" font-weight="900" fill="#7DD3FC" text-anchor="middle">3xx</text>
                <text x="212" y="62" font-size="11" fill="#E2E8F0" text-anchor="middle">転送 (301)</text>
                <rect x="284" y="14" width="128" height="64" rx="8" fill="#713F12" stroke="#FACC15" stroke-width="2"/>
                <text x="348" y="40" font-size="15" font-weight="900" fill="#FEF08A" text-anchor="middle">4xx</text>
                <text x="348" y="62" font-size="11" fill="#E2E8F0" text-anchor="middle">不在等 (404)</text>
                <rect x="420" y="14" width="128" height="64" rx="8" fill="#450A0A" stroke="#EF4444" stroke-width="2"/>
                <text x="484" y="40" font-size="15" font-weight="900" fill="#FCA5A5" text-anchor="middle">5xx</text>
                <text x="484" y="62" font-size="11" fill="#E2E8F0" text-anchor="middle">サーバ障害 (500)</text>
            </svg>`;
    }

    function shuffleArr(arr) {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function initQuizOrder() {
        const slots = (window.LegoUI && typeof window.LegoUI.buildBalancedSlots === 'function')
            ? window.LegoUI.buildBalancedSlots(QUIZZES.length, 4)
            : QUIZZES.map((_, i) => i % 4);
        QUIZZES.forEach((q, idx) => {
            const targetSlot = slots[idx];
            const dummies = shuffleArr([0, 1, 2, 3].filter(i => i !== q.ans));
            const disp = new Array(4);
            disp[targetSlot] = q.ans;
            let d = 0;
            for (let s = 0; s < 4; s++) {
                if (s !== targetSlot) disp[s] = dummies[d++];
            }
            state.s4.order[q.id] = disp;
        });
    }

    function toggleElim(qid, oid) {
        playSe('playClick');
        if (!state.s4.eliminated[qid]) state.s4.eliminated[qid] = new Set();
        const set = state.s4.eliminated[qid];
        if (set.has(oid)) set.delete(oid);
        else set.add(oid);
        renderQuizzes();
    }

    function renderQuizzes() {
        const area = document.getElementById('quiz-area');
        if (!area) return;
        const targets = state.s4.retryOnlyWrong
            ? QUIZZES.filter(q => state.s4.wrongIds.includes(q.id))
            : QUIZZES;

        area.innerHTML = targets.map(q => {
            const picked = state.s4.answers[q.id];
            const answered = typeof picked === 'number';
            const isOk = answered && picked === q.ans;
            const cls = answered ? (isOk ? 'quiz-card q-ok' : 'quiz-card q-ng') : 'quiz-card';
            const order = state.s4.order[q.id] || [0, 1, 2, 3];
            const elimSet = state.s4.eliminated[q.id] || new Set();
            const optsHtml = order.map((origIdx, dispIdx) => {
                let oc = 'quiz-opt';
                if (answered) {
                    if (origIdx === q.ans) oc += ' picked-ok';
                    else if (origIdx === picked && origIdx !== q.ans) oc += ' picked-ng';
                }
                const isElim = elimSet.has(origIdx);
                return `<div class="quiz-opt-row ${isElim ? 'is-eliminated' : ''}">
                    <button type="button" class="${oc}" data-qid="${q.id}" data-oid="${origIdx}">${dispIdx + 1}. ${q.opts[origIdx]}</button>
                    <button type="button" class="quiz-elim-btn ${isElim ? 'active' : ''}" data-qid="${q.id}" data-oid="${origIdx}" title="消去法（斜線を引く）" aria-label="選択肢${dispIdx + 1}を消去">✂️</button>
                </div>`;
            }).join('');
            const expHtml = answered ? `<div class="quiz-exp">${isOk ? '⭕ 正解！ ' : '❌ 不正解： '}${q.exp}</div>` : '';
            return `
                <article class="${cls}">
                    <div class="quiz-head"><span>Q${q.id}. ${q.tag}</span><span>${answered ? (isOk ? 'PASS' : 'MISS') : '未解答'}</span></div>
                    <p class="quiz-text">${q.text}</p>
                    <div class="quiz-visual"><div class="mock-vis-wrap"><div class="mock-vis-cap">📊 問題資料（拡大＆ペン対応）</div><div class="mock-vis-svg-box">${buildQuizVisual(q.id)}</div></div></div>
                    <div class="quiz-opts">${optsHtml}</div>
                    ${expHtml}
                </article>`;
        }).join('');

        area.querySelectorAll('.quiz-opt').forEach(btn => {
            btn.addEventListener('click', () => {
                const qid = Number(btn.dataset.qid);
                const oid = Number(btn.dataset.oid);
                const q = QUIZZES.find(x => x.id === qid);
                if (!q) return;
                const firstTry = typeof state.s4.answers[qid] !== 'number';
                state.s4.answers[qid] = oid;
                if (oid === q.ans) {
                    if (firstTry) state.score += 150;
                    playSe('playSuccess');
                    setHero('doya', `「Q${qid} 正解ガル！共テ本番も無双だガル！」`, `Q${qid} CLEAR!`);
                } else {
                    playSe('playHarisen');
                    setHero('kyomu', `「Q${qid} 引っかかったニャ…図を見て復習ガル！」`, `Q${qid} MISS!`);
                }
                renderQuizzes();
                updateHud();
            });
        });
        area.querySelectorAll('.quiz-elim-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                toggleElim(Number(btn.dataset.qid), Number(btn.dataset.oid));
            });
        });

        const wrongIds = QUIZZES.filter(q => typeof state.s4.answers[q.id] === 'number' && state.s4.answers[q.id] !== q.ans).map(q => q.id);
        state.s4.wrongIds = wrongIds;
        const rb = document.getElementById('btn-retry-wrong');
        if (rb) rb.style.display = wrongIds.length > 0 ? 'inline-block' : 'none';
    }

    function retryWrongQuizzes() {
        playSe('playClick');
        state.s4.retryOnlyWrong = true;
        state.s4.wrongIds.forEach(id => { delete state.s4.answers[id]; });
        renderQuizzes();
    }

    function showClearScreen() {
        playSe('playFanfare');
        const c = getCleared();
        const rank = c.cnt === 4 ? 'SSS' : (c.cnt >= 2 ? 'SS' : 'S');
        if (document.getElementById('clear-rank-badge')) document.getElementById('clear-rank-badge').textContent = `RANK: ${rank}`;
        const grid = document.getElementById('clear-stats-grid');
        if (grid) {
            grid.innerHTML = `
                <div class="cstat-card"><span>突破ステージ</span><strong>${c.cnt} / 4</strong></div>
                <div class="cstat-card"><span>共通テスト演習</span><strong>${c.qOk} / ${QUIZZES.length} 問</strong></div>
                <div class="cstat-card"><span>総合スコア</span><strong>${state.score} pt</strong></div>`;
        }
        if (window.LegoUI && typeof window.LegoUI.mountPasscodeBox === 'function') {
            window.LegoUI.mountPasscodeBox('passcode-slot', PASSCODE, sound, {
                badges: rank === 'SSS' ? ['★', '👑'] : (rank === 'SS' ? ['★'] : []),
                badgeDefs: [
                    { icon: '★', label: '全ステージ制覇', earned: c.cnt === 4 },
                    { icon: '👑', label: '演習満点', earned: c.s4 }
                ],
                skipAutoStamp: true
            });
        }
        showScreen('screen-clear');
    }

    Object.assign(window, {
        startGame, startAndJump, jumpToPlay, jumpToStage, restartTitle,
        toggleAudio, openTora, toggleGuide, toggleHint, pickHttp,
        routeNext, startRouterRound2, resetRouterMaze, pickTrouble, retryWrongQuizzes, showClearScreen
    });

    document.querySelectorAll('.mood-chip').forEach(btn => {
        btn.addEventListener('click', () => {
            playSe('playClick');
            setHero(btn.dataset.mood || 'normal');
        });
    });

    initQuizOrder();
    renderRouter();
    renderQuizzes();
    drawHero();
    drawMap();
    updateHud();

    setInterval(() => {
        state.tick = (state.tick + 1) % 2;
        if (state.screen === 'play') {
            drawHero();
            drawMap();
        }
    }, 480);
})();
