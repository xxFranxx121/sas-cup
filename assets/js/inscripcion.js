/* =========================================================
   SAS CUP 2026 · Prode Oficial en 2 Etapas
   ========================================================= */

/**
 * URL del Web App de Google Apps Script (ver apps-script/GUIA.md y README.md).
 */
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzpG1IKNWIgEg7Xt-I8GF4b8ot2vWr0R9HR450YP8H1yVKuhzR4hy6qYbSBDURpb40K/exec";

/* ---------- Helpers ---------- */
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

const toastEl = $("#toast");

let toastTimer;
function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-visible"), 2200);
}

function setError(inputId, msg) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const field = input.closest(".field");
    const slot = $(`[data-error-for="${inputId}"]`);
    if (field) field.classList.toggle("is-invalid", Boolean(msg));
    if (slot) slot.textContent = msg || "";
}

function trackEvent(name, params = {}) {
    if (typeof window.gtag === "function") window.gtag("event", name, params);
}

/* ---------- Normalización ---------- */
function normalizeInstagram(value) {
    let v = value.trim();
    if (!v) return "";
    v = v.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "");
    v = v.split(/[/?#]/)[0];
    return v.replace(/^@+/, "");
}

/* ---------- Cuenta regresiva al torneo ---------- */
function initCountdown() {
    const root = $("#countdown");
    if (!root) return;

    const target = new Date(root.dataset.target).getTime();
    const grid = $("#countdown-grid");
    const live = $("#countdown-live");
    const daysEl = $("#cd-days");
    const hoursEl = $("#cd-hours");
    const minsEl = $("#cd-mins");
    const secsEl = $("#cd-secs");
    const pad = (n) => String(n).padStart(2, "0");

    let timer;
    const render = () => {
        const diff = target - Date.now();
        if (diff <= 0) {
            if (grid) grid.hidden = true;
            if (live) live.hidden = false;
            clearInterval(timer);
            return;
        }
        const totalSecs = Math.floor(diff / 1000);
        const days = Math.floor(totalSecs / 86400);
        const hours = Math.floor((totalSecs % 86400) / 3600);
        const mins = Math.floor((totalSecs % 3600) / 60);
        const secs = totalSecs % 60;

        daysEl.textContent = String(days);
        hoursEl.textContent = pad(hours);
        minsEl.textContent = pad(mins);
        secsEl.textContent = pad(secs);
    };

    render();
    timer = setInterval(render, 1000);
}
initCountdown();

/* ---------- Medición de enlaces de contacto ---------- */
$("#btn-launch-instagram")?.addEventListener("click", () => trackEvent("click_social", { channel: "instagram_launch" }));
$("#btn-go-vote")?.addEventListener("click", () => trackEvent("click_navigation", { target: "bracket_vote" }));

/* ---------- Prode Oficial en 2 Etapas ---------- */
function initProde() {
    const section = $("#votacion");
    if (!section) return;

    const TEAMS = {
        hermas: { name: "Hermas FC", img: "assets/img/2026/equipos/hermas.png" },
        atlas: { name: "Atlas FC", img: "assets/img/2026/equipos/atlas.png" },
        chanar: { name: "Semanal Chañar", img: "assets/img/2026/equipos/chanar-league.png" },
        philadelphia: { name: "Philadelphia FC", img: "assets/img/2026/equipos/philadelphia.png" },
        "falta-envido": { name: "Falta Envido FC", img: "assets/img/2026/equipos/falta-envido.png" },
        "el-clan": { name: "El Clan SDE", img: "assets/img/2026/equipos/el-clan.png" },
        "la-roma": { name: "La Roma FC", img: "assets/img/2026/equipos/asr.png" },
        cacn: { name: "CACN", img: "assets/img/2026/equipos/cacn.png" },
    };

    const QF_MATCHES = [
        { key: "qf3", label: "Cuartos · Sáb 18:00 hs", a: "falta-envido", b: "el-clan" },
        { key: "qf4", label: "Cuartos · Sáb 18:50 hs", a: "la-roma", b: "cacn" },
        { key: "qf2", label: "Cuartos · Sáb 19:40 hs", a: "chanar", b: "philadelphia" },
        { key: "qf1", label: "Cuartos · Sáb 20:30 hs", a: "hermas", b: "atlas" },
    ];

    const MATCH_LABELS = {
        qf3: "Cuartos · 18:00 hs",
        qf4: "Cuartos · 18:50 hs",
        qf2: "Cuartos · 19:40 hs",
        qf1: "Cuartos · 20:30 hs",
        sf1: "Semi 2 Oro",
        sf2: "Semi 1 Oro",
        final: "Gran Final Copa Oro",
        sp1: "Semi 2 Plata",
        sp2: "Semi 1 Plata",
        finalPlata: "Final Copa Plata",
    };

    const STORAGE_KEY = "sascup2026_prode_v2";
    const STAGE1_CLOSE_DEFAULT = "2026-12-26T17:45:00-03:00";
    const STAGE2_CLOSE_DEFAULT = "2026-12-27T17:45:00-03:00";

    const tabs = $$("[data-prode-tab]");
    const panels = {
        stage1: $("#panel-stage1"),
        stage2: $("#panel-stage2"),
        ranking: $("#panel-ranking"),
    };
    const pillStage1 = $("#pill-stage1");
    const pillStage2 = $("#pill-stage2");

    const s1Banner = $("#s1-banner");
    const s1Recover = $("#s1-recover");
    const s1ToggleRecover = $("#s1-toggle-recover");
    const s1RecBtn = $("#s1-rec-btn");
    const s1RecErr = $("#s1-rec-error");
    const s1Receipt = $("#s1-receipt");
    const s1Form = $("#s1-form");
    const s1MatchesEl = $("#s1-matches");
    const s1Alert = $("#s1-alert");
    const s1SubmitBtn = $("#btn-submit-s1");
    const s1CancelEditBtn = $("#s1-cancel-edit");

    const s2Locked = $("#s2-locked");
    const s2LockedTitle = $("#s2-locked-title");
    const s2LockedLead = $("#s2-locked-lead");
    const s2LockedDeadline = $("#s2-locked-deadline");
    const s2LockedProgressWrap = $("#s2-locked-progress-wrap");
    const s2LockedProgress = $("#s2-locked-progress");
    const s2LockedProgressLabel = $("#s2-locked-progress-label");
    const s2LockedProgressFill = $("#s2-locked-progress-fill");
    const s2LockedCups = $("#s2-locked-cups");
    const s2LockedCta = $("#s2-locked-cta");
    const s2Recover = $("#s2-recover");
    const s2ToggleRecover = $("#s2-toggle-recover");
    const s2RecBtn = $("#s2-rec-btn");
    const s2RecErr = $("#s2-rec-error");
    const s2Receipt = $("#s2-receipt");
    const s2Form = $("#s2-form");
    const s2GoldEl = $("#s2-gold-matches");
    const s2SilverEl = $("#s2-silver-matches");
    const s2Alert = $("#s2-alert");
    const s2SubmitBtn = $("#btn-submit-s2");
    const s2CancelEditBtn = $("#s2-cancel-edit");

    const rankingSearch = $("#ranking-search");
    const rankingRefresh = $("#btn-refresh-ranking");
    const rankingAuditNote = $("#ranking-audit-note");
    const rankingEmpty = $("#ranking-empty");
    const rankingList = $("#ranking-list");
    const rankingMe = $("#ranking-me");
    const rankingMeName = $("#ranking-me-name");
    const rankingMeStats = $("#ranking-me-stats");
    const rankingMePos = $("#ranking-me-pos");

    let editingStage1 = false;
    let editingStage2 = false;
    let userPickedTab = false;
    let initialTabApplied = false;

    const maskIg = (ig) => {
        const h = String(ig || "").replace(/^@+/, "");
        if (!h) return "";
        if (h.length <= 2) return "@" + h[0] + "*";
        if (h.length <= 5) return "@" + h.slice(0, 2) + "*".repeat(h.length - 2);
        return "@" + h.slice(0, 2) + "*".repeat(Math.min(4, h.length - 4)) + h.slice(-2);
    };

    const isValidIg = (ig) => /^[a-z0-9._]{1,30}$/.test(ig);
    const isValidPin = (pin) => /^\d{4}$/.test(pin);
    // Evita nombres que Sheets pueda interpretar como fórmula (ver sanitización en Code.gs).
    const INVALID_NAME_START = /^[=+\-]/;
    const prodeNameError = (name) => {
        if (name.length < 2) return "Ingresá tu nombre o apodo.";
        if (INVALID_NAME_START.test(name)) return "El nombre o apodo no puede empezar con =, + o -.";
        return "";
    };

    $$(".pin-input").forEach((el) => {
        el.addEventListener("input", () => {
            el.value = el.value.replace(/\D/g, "").slice(0, 4);
        });
    });

    let local = { player: null, stage1: null, stage2: null };
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
        if (saved && typeof saved === "object") {
            local = {
                player: saved.player || null,
                stage1: saved.stage1 || null,
                stage2: saved.stage2 || null,
            };
        }
    } catch (_) { }

    const saveLocal = () => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(local));
        } catch (_) { }
    };

    let serverState = {
        prode: false,
        stage1Open: Date.now() < new Date(STAGE1_CLOSE_DEFAULT).getTime(),
        stage2Open: false,
        stage2Closed: Date.now() >= new Date(STAGE2_CLOSE_DEFAULT).getTime(),
        results: {},
        leaderboard: [],
    };
    // loading: todavía no respondió el servidor · ready: hay estado · error: falló la primera carga
    let prodeStateStatus = "loading";

    const s1Picks = { qf1: { a: "0", b: "0", pen: "" }, qf2: { a: "0", b: "0", pen: "" }, qf3: { a: "0", b: "0", pen: "" }, qf4: { a: "0", b: "0", pen: "" } };
    const s2Picks = {
        sf1: { a: "0", b: "0", pen: "" },
        sf2: { a: "0", b: "0", pen: "" },
        final: { a: "0", b: "0", pen: "" },
        sp1: { a: "0", b: "0", pen: "" },
        sp2: { a: "0", b: "0", pen: "" },
        finalPlata: { a: "0", b: "0", pen: "" },
    };

    const showBoxAlert = (box, msg) => {
        if (!box) return;
        box.textContent = msg;
        box.hidden = !msg;
    };

    const fmtDate = (iso) => {
        if (!iso) return "";
        try {
            return new Intl.DateTimeFormat("es-AR", {
                day: "2-digit",
                month: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
            }).format(new Date(iso)) + " hs";
        } catch (_) {
            return "";
        }
    };

    const parsePickWinner = (pick, teamA, teamB) => {
        if (!pick || pick.a === "" || pick.b === "") return "";
        const a = Number(pick.a);
        const b = Number(pick.b);
        if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) return "";
        if (a > b) return teamA || "";
        if (b > a) return teamB || "";
        return pick.pen === teamA || pick.pen === teamB ? pick.pen : "";
    };

    const isPickComplete = (pick, teamA, teamB) => {
        if (!teamA || !teamB || !pick || pick.a === "" || pick.b === "") return false;
        const a = Number(pick.a);
        const b = Number(pick.b);
        if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 || a > 20 || b > 20) return false;
        if (a === b && pick.pen !== teamA && pick.pen !== teamB) return false;
        return true;
    };

    /* ---------- Tabs ---------- */
    const switchTab = (tabName) => {
        tabs.forEach((t) => {
            const active = t.dataset.prodeTab === tabName;
            t.classList.toggle("is-active", active);
            t.setAttribute("aria-selected", active ? "true" : "false");
        });
        Object.entries(panels).forEach(([k, panel]) => {
            if (panel) panel.hidden = k !== tabName;
        });
    };
    tabs.forEach((t) => t.addEventListener("click", () => {
        userPickedTab = true;
        switchTab(t.dataset.prodeTab);
    }));
    s2LockedCta?.addEventListener("click", () => {
        userPickedTab = true;
        switchTab("stage1");
    });

    const bracketTabs = $$("[data-bracket-tab]");
    const setBracketCup = (cup) => {
        if (s2LockedCups) s2LockedCups.dataset.mobileCup = cup;
        bracketTabs.forEach((tab) => {
            const active = tab.dataset.bracketTab === cup;
            tab.classList.toggle("is-active", active);
            tab.setAttribute("aria-pressed", active ? "true" : "false");
        });
    };
    bracketTabs.forEach((tab) => tab.addEventListener("click", () => setBracketCup(tab.dataset.bracketTab)));

    /* ---------- Render tarjeta de marcador ---------- */
    const createTeamSlotEl = (teamId, placeholderText, side, pickObj, onChange, disabled) => {
        const wrap = document.createElement("div");
        wrap.className = "score-team";

        const team = teamId ? TEAMS[teamId] : null;
        if (team) {
            const img = document.createElement("img");
            img.className = "score-team__crest";
            img.src = team.img;
            img.alt = "";
            img.width = 40;
            img.height = 40;
            wrap.appendChild(img);
        } else {
            const emptyCrest = document.createElement("span");
            emptyCrest.className = "score-team__crest score-team__crest--empty";
            emptyCrest.setAttribute("aria-hidden", "true");
            wrap.appendChild(emptyCrest);
        }

        const name = document.createElement("span");
        name.className = team ? "score-team__name" : "score-team__name score-team__name--empty";
        name.textContent = team ? team.name : placeholderText;
        wrap.appendChild(name);

        const stepper = document.createElement("div");
        stepper.className = "score-stepper";

        const minus = document.createElement("button");
        minus.type = "button";
        minus.className = "score-stepper__btn";
        minus.textContent = "−";
        minus.setAttribute("aria-label", `Restar gol a ${team ? team.name : placeholderText}`);

        const input = document.createElement("input");
        input.type = "number";
        input.inputMode = "numeric";
        input.min = "0";
        input.max = "20";
        input.placeholder = "0";
        input.className = "score-stepper__input";
        if (pickObj[side] === "" || pickObj[side] === undefined || pickObj[side] === null) {
            pickObj[side] = "0";
        }
        input.value = pickObj[side];
        input.setAttribute("aria-label", `Goles de ${team ? team.name : placeholderText}`);

        const plus = document.createElement("button");
        plus.type = "button";
        plus.className = "score-stepper__btn";
        plus.textContent = "+";
        plus.setAttribute("aria-label", `Sumar gol a ${team ? team.name : placeholderText}`);

        const ready = Boolean(team) && !disabled;
        minus.disabled = !ready;
        plus.disabled = !ready;
        input.disabled = !ready;

        minus.addEventListener("click", () => {
            const cur = pickObj[side] === "" ? 0 : Number(pickObj[side]);
            const next = Math.max(0, Math.min(20, cur - 1));
            pickObj[side] = String(next);
            input.value = pickObj[side];
            onChange();
        });

        plus.addEventListener("click", () => {
            const cur = pickObj[side] === "" ? 0 : Number(pickObj[side]);
            const next = Math.min(20, Math.max(0, cur + 1));
            pickObj[side] = String(next);
            input.value = pickObj[side];
            onChange();
        });

        input.addEventListener("input", () => {
            const raw = input.value.replace(/\D/g, "");
            if (raw === "") {
                pickObj[side] = "";
            } else {
                const clamped = Math.min(20, Math.max(0, parseInt(raw, 10)));
                pickObj[side] = String(clamped);
                input.value = pickObj[side];
            }
            onChange();
        });

        input.addEventListener("blur", () => {
            if (pickObj[side] === "") {
                pickObj[side] = "0";
                input.value = "0";
                onChange();
            }
        });

        stepper.append(minus, input, plus);
        wrap.appendChild(stepper);
        return wrap;
    };

    const buildScoreCard = ({ matchKey, label, teamA, teamB, phA, phB, pickObj, variant, disabled, onUpdate }) => {
        const card = document.createElement("article");
        card.className = `score-card${variant ? " score-card--" + variant : ""}`;
        card.dataset.scoreMatch = matchKey;

        const head = document.createElement("div");
        head.className = "score-card__head";
        const titleSpan = document.createElement("span");
        titleSpan.textContent = label;
        const officialSpan = document.createElement("small");
        officialSpan.className = "score-card__official";
        const real = serverState.results && serverState.results[matchKey];
        if (real && real.finished) {
            const penTag = real.a === real.b && TEAMS[real.winner] ? ` (pen: ${TEAMS[real.winner].name})` : "";
            officialSpan.textContent = `Final: ${real.a}-${real.b}${penTag}`;
        }
        head.append(titleSpan, officialSpan);
        card.appendChild(head);

        const body = document.createElement("div");
        body.className = "score-card__body";

        const penBox = document.createElement("div");
        penBox.className = "penalty-box";

        const updatePenaltyBox = () => {
            const bothFilled = pickObj.a !== "" && pickObj.b !== "";
            const isDraw = bothFilled && Number(pickObj.a) === Number(pickObj.b) && Boolean(teamA && teamB);
            penBox.hidden = !isDraw;
            if (!isDraw) {
                pickObj.pen = "";
            } else {
                penBox.querySelectorAll(".penalty-btn").forEach((b) => {
                    b.classList.toggle("is-selected", b.dataset.penTeam === pickObj.pen);
                });
            }
        };

        const handleScoreChange = () => {
            updatePenaltyBox();
            if (onUpdate) onUpdate();
        };

        const slotA = createTeamSlotEl(teamA, phA, "a", pickObj, handleScoreChange, disabled);
        const vs = document.createElement("span");
        vs.className = "score-vs";
        vs.textContent = "VS";
        const slotB = createTeamSlotEl(teamB, phB, "b", pickObj, handleScoreChange, disabled);
        body.append(slotA, vs, slotB);
        card.appendChild(body);

        const penLabel = document.createElement("span");
        penLabel.className = "penalty-box__label";
        penLabel.textContent = "Empate en el partido · ¿Quién pasa por penales?";
        const penOpts = document.createElement("div");
        penOpts.className = "penalty-box__opts";

        [teamA, teamB].forEach((tid) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "penalty-btn";
            btn.dataset.penTeam = tid || "";
            btn.textContent = tid && TEAMS[tid] ? TEAMS[tid].name : "Por definir";
            btn.disabled = !tid || disabled;
            btn.addEventListener("click", () => {
                pickObj.pen = tid;
                updatePenaltyBox();
                if (onUpdate) onUpdate();
            });
            penOpts.appendChild(btn);
        });
        penBox.append(penLabel, penOpts);
        updatePenaltyBox();
        card.appendChild(penBox);

        return card;
    };

    /* ---------- Render Recibos ---------- */
    const loadPicksInto = (targetObj, savedPicks) => {
        if (!savedPicks) return;
        Object.keys(targetObj).forEach((k) => {
            const p = savedPicks[k];
            if (p && typeof p === "object") {
                targetObj[k].a = p.a !== undefined && p.a !== null ? String(p.a) : "";
                targetObj[k].b = p.b !== undefined && p.b !== null ? String(p.b) : "";
                targetObj[k].pen = p.pen || "";
            }
        });
    };

    /* ---------- Generador de placa PNG para WhatsApp y chats ---------- */
    const shareImgCache = new Map();
    const loadShareImg = (src) => {
        if (!src) return Promise.resolve(null);
        if (shareImgCache.has(src)) return shareImgCache.get(src);
        const promise = new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = src;
        });
        shareImgCache.set(src, promise);
        return promise;
    };

    const preloadShareAssets = (matchDefs) => {
        loadShareImg("assets/img/2026/logo.png");
        (matchDefs || []).forEach(({ teamA, teamB }) => {
            if (teamA && TEAMS[teamA]?.img) loadShareImg(TEAMS[teamA].img);
            if (teamB && TEAMS[teamB]?.img) loadShareImg(TEAMS[teamB].img);
        });
    };

    const rRectPath = (ctx, x, y, w, h, r) => {
        const rad = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + rad, y);
        ctx.arcTo(x + w, y, x + w, y + h, rad);
        ctx.arcTo(x + w, y + h, x, y + h, rad);
        ctx.arcTo(x, y + h, x, y, rad);
        ctx.arcTo(x, y, x + w, y, rad);
        ctx.closePath();
    };

    const drawContainImg = (ctx, img, cx, cy, maxW, maxH) => {
        if (!img || !img.naturalWidth || !img.naturalHeight) return;
        const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
    };

    const wrapCenterText = (ctx, text, cx, cy, maxWidth, lineHeight) => {
        const words = String(text || "").split(/\s+/);
        const lines = [];
        let cur = "";
        words.forEach((w) => {
            const next = cur ? `${cur} ${w}` : w;
            if (ctx.measureText(next).width <= maxWidth || !cur) {
                cur = next;
            } else {
                lines.push(cur);
                cur = w;
            }
        });
        if (cur) lines.push(cur);
        const shown = lines.slice(0, 2);
        const startY = cy - ((shown.length - 1) * lineHeight) / 2;
        shown.forEach((ln, idx) => ctx.fillText(ln, cx, startY + idx * lineHeight));
    };

    const generateShareCardBlob = async (receipt, matchDefs) => {
        const W = 1080;
        const H = 1350;
        const canvas = document.createElement("canvas");
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas no disponible");

        if (document.fonts && document.fonts.ready) {
            await document.fonts.ready.catch(() => { });
        }

        const logoPromise = loadShareImg("assets/img/2026/logo.png");
        const crestMap = new Map();
        await Promise.all(
            (matchDefs || []).flatMap(({ teamA, teamB }) => [teamA, teamB]).map(async (id) => {
                if (id && TEAMS[id]?.img && !crestMap.has(id)) {
                    crestMap.set(id, await loadShareImg(TEAMS[id].img));
                }
            })
        );
        const logoImg = await logoPromise;

        // Fondo estadio nocturno SAS CUP
        const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
        bgGrad.addColorStop(0, "#05102b");
        bgGrad.addColorStop(0.5, "#071842");
        bgGrad.addColorStop(1, "#030817");
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        const glowCyan = ctx.createRadialGradient(880, 110, 20, 880, 110, 560);
        glowCyan.addColorStop(0, "rgba(34, 211, 238, 0.24)");
        glowCyan.addColorStop(1, "rgba(34, 211, 238, 0)");
        ctx.fillStyle = glowCyan;
        ctx.fillRect(0, 0, W, H);

        const glowGold = ctx.createRadialGradient(180, 130, 10, 180, 130, 440);
        glowGold.addColorStop(0, "rgba(245, 200, 106, 0.16)");
        glowGold.addColorStop(1, "rgba(245, 200, 106, 0)");
        ctx.fillStyle = glowGold;
        ctx.fillRect(0, 0, W, H);

        // Marco exterior
        rRectPath(ctx, 26, 26, W - 52, H - 52, 34);
        ctx.strokeStyle = "rgba(140, 180, 255, 0.22)";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Encabezado con logo SAS CUP
        if (logoImg) {
            drawContainImg(ctx, logoImg, 154, 146, 178, 148);
        }
        const txX = logoImg ? 266 : 64;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#f5c86a";
        ctx.font = '800 20px "Montserrat", system-ui, sans-serif';
        ctx.fillText("PRODE OFICIAL · SAS CUP 2026", txX, 94);

        ctx.fillStyle = "#eaf1ff";
        ctx.font = '900 44px "Montserrat", system-ui, sans-serif';
        ctx.fillText(receipt.stage === 1 ? "MIS CUARTOS DE FINAL" : "MIS SEMIS Y FINALES", txX, 146);

        ctx.fillStyle = "#8fa3c4";
        ctx.font = '600 24px "Inter", system-ui, sans-serif';
        ctx.fillText(
            receipt.stage === 1 ? "Sáb 26/12 · 4 llaves eliminatorias" : "Dom 27/12 · Copa Oro y Copa Plata",
            txX,
            196
        );

        // Pill del jugador (solo nombre visible + código, sin PIN ni @ completo)
        const pillX = 56;
        const pillY = 248;
        const pillW = W - 112;
        const pillH = 74;
        rRectPath(ctx, pillX, pillY, pillW, pillH, 20);
        ctx.fillStyle = "rgba(3, 8, 23, 0.72)";
        ctx.fill();
        ctx.strokeStyle = "rgba(34, 211, 238, 0.34)";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = "#8fa3c4";
        ctx.font = '600 22px "Inter", system-ui, sans-serif';
        const prefixText = "Pronóstico de ";
        const prefixW = ctx.measureText(prefixText).width;
        ctx.fillText(prefixText, pillX + 26, pillY + 37);

        const codeText = "CONFIRMADO";
        ctx.font = '800 22px ui-monospace, SFMono-Regular, Menlo, monospace';
        const codeW = Math.max(136, ctx.measureText(codeText).width + 38);
        const codeX = pillX + pillW - codeW - 18;

        rRectPath(ctx, codeX, pillY + 15, codeW, 44, 22);
        ctx.fillStyle = "#34d399";
        ctx.fill();
        ctx.fillStyle = "#04261a";
        ctx.textAlign = "center";
        ctx.fillText(codeText, codeX + codeW / 2, pillY + 38);

        ctx.textAlign = "left";
        ctx.fillStyle = "#eaf1ff";
        ctx.font = '800 28px "Montserrat", system-ui, sans-serif';
        const nameX = pillX + 26 + prefixW + 4;
        const nameMaxW = Math.max(120, codeX - nameX - 18);
        let playerName = String(receipt.name || "Participante");
        while (ctx.measureText(playerName).width > nameMaxW && playerName.length > 3) {
            playerName = playerName.slice(0, -2) + "…";
        }
        ctx.fillText(playerName, nameX, pillY + 37);

        // Lista de partidos
        const rows = (matchDefs || []).filter(({ key }) => receipt.picks && receipt.picks[key]);
        const listTop = 346;
        const listBottom = 1222;
        const count = Math.max(1, rows.length);
        const gap = count <= 4 ? 22 : 14;
        const cardH = Math.floor((listBottom - listTop - gap * (count - 1)) / count);
        const isCompact = count > 4;

        rows.forEach(({ key, teamA, teamB }, idx) => {
            const p = receipt.picks[key];
            const y = listTop + idx * (cardH + gap);
            const isGold = key === "sf1" || key === "sf2" || key === "final";
            const isSilver = key === "sp1" || key === "sp2" || key === "finalPlata";
            const isFinal = key === "final" || key === "finalPlata";

            rRectPath(ctx, pillX, y, pillW, cardH, 22);
            ctx.fillStyle = isFinal ? "rgba(9, 24, 62, 0.9)" : "rgba(3, 8, 23, 0.78)";
            ctx.fill();
            ctx.strokeStyle = isGold
                ? "rgba(245, 200, 106, 0.42)"
                : isSilver
                    ? "rgba(219, 228, 240, 0.36)"
                    : "rgba(140, 180, 255, 0.22)";
            ctx.lineWidth = isFinal ? 2 : 1.5;
            ctx.stroke();

            // Cabecera del partido
            const headY = y + (isCompact ? 22 : 28);
            ctx.textAlign = "left";
            ctx.fillStyle = isGold ? "#f5c86a" : isSilver ? "#dbe4f0" : "#22d3ee";
            ctx.font = `800 ${isCompact ? 16 : 18}px "Montserrat", system-ui, sans-serif`;
            const headLabel = (MATCH_LABELS[key] || key).toUpperCase();
            ctx.fillText(headLabel, pillX + 24, headY);

            const drawPen = Number(p.a) === Number(p.b) && TEAMS[p.pen];
            if (drawPen) {
                const penStr = `PENALES: ${TEAMS[p.pen].name.toUpperCase()}`;
                ctx.font = `700 ${isCompact ? 14 : 16}px "Inter", system-ui, sans-serif`;
                const pW = ctx.measureText(penStr).width + 24;
                rRectPath(ctx, pillX + pillW - pW - 22, headY - 14, pW, 28, 14);
                ctx.fillStyle = "rgba(245, 200, 106, 0.16)";
                ctx.fill();
                ctx.fillStyle = "#ffe2a3";
                ctx.textAlign = "center";
                ctx.fillText(penStr, pillX + pillW - pW / 2 - 22, headY);
            } else if (isFinal) {
                const winId = parsePickWinner(p, teamA, teamB);
                if (winId && TEAMS[winId]) {
                    const champStr = `CAMPEÓN: ${TEAMS[winId].name.toUpperCase()}`;
                    ctx.textAlign = "right";
                    ctx.fillStyle = key === "final" ? "#ffe2a3" : "#dbe4f0";
                    ctx.font = '800 15px "Montserrat", system-ui, sans-serif';
                    ctx.fillText(champStr, pillX + pillW - 24, headY);
                }
            }

            // Equipos + marcador central
            const rowMidY = y + (isCompact ? cardH * 0.6 : cardH * 0.58);
            const crestSize = isCompact ? 54 : 74;
            const leftCrestX = pillX + 66;
            const rightCrestX = pillX + pillW - 66;
            const scoreW = isCompact ? 156 : 178;
            const scoreH = isCompact ? 56 : 70;
            const scoreX = W / 2 - scoreW / 2;

            drawContainImg(ctx, crestMap.get(teamA), leftCrestX, rowMidY, crestSize, crestSize);
            drawContainImg(ctx, crestMap.get(teamB), rightCrestX, rowMidY, crestSize, crestSize);

            // Marcador central
            rRectPath(ctx, scoreX, rowMidY - scoreH / 2, scoreW, scoreH, 16);
            ctx.fillStyle = "rgba(29, 107, 255, 0.22)";
            ctx.fill();
            ctx.strokeStyle = "rgba(34, 211, 238, 0.48)";
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.textAlign = "center";
            ctx.fillStyle = "#ffffff";
            ctx.font = `900 ${isCompact ? 34 : 42}px "Montserrat", system-ui, sans-serif`;
            ctx.fillText(`${p.a}  -  ${p.b}`, W / 2, rowMidY + 2);

            // Nombres de equipos
            ctx.fillStyle = "#eaf1ff";
            ctx.font = `800 ${isCompact ? 20 : 23}px "Montserrat", system-ui, sans-serif`;
            const nameW = scoreX - (leftCrestX + crestSize / 2) - 24;
            const nameLH = isCompact ? 24 : 28;
            ctx.textAlign = "left";
            wrapCenterText(ctx, TEAMS[teamA]?.name || teamA, leftCrestX + crestSize / 2 + 16, rowMidY, nameW, nameLH);

            ctx.textAlign = "right";
            wrapCenterText(ctx, TEAMS[teamB]?.name || teamB, rightCrestX - crestSize / 2 - 16, rowMidY, nameW, nameLH);
        });

        // Pie de tarjeta
        ctx.strokeStyle = "rgba(140, 180, 255, 0.2)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(56, 1248);
        ctx.lineTo(W - 56, 1248);
        ctx.stroke();

        ctx.textAlign = "left";
        ctx.fillStyle = "#22d3ee";
        ctx.font = '900 28px "Montserrat", system-ui, sans-serif';
        ctx.fillText("sascup.com", 56, 1288);

        ctx.textAlign = "right";
        ctx.fillStyle = "#dbe4f0";
        ctx.font = '700 23px "Inter", system-ui, sans-serif';
        ctx.fillText("¿Me ganás? Armá tu prode gratis", W - 56, 1288);

        return new Promise((resolve, reject) => {
            try {
                canvas.toBlob((blob) => {
                    if (blob) resolve(blob);
                    else reject(new Error("No se pudo generar la imagen."));
                }, "image/png");
            } catch (err) {
                reject(err);
            }
        });
    };

    const shareProdeCard = async (receipt, matchDefs, btn) => {
        const prevLabel = btn.textContent;
        btn.disabled = true;
        btn.textContent = "Generando foto...";
        try {
            const blob = await generateShareCardBlob(receipt, matchDefs);
            const filename = `prode-sas-cup-2026-${receipt.stage === 1 ? "cuartos" : "semis-finales"}.png`;

            if (typeof File !== "undefined" && navigator.share) {
                const file = new File([blob], filename, { type: "image/png" });
                if (navigator.canShare && navigator.canShare({ files: [file] })) {
                    try {
                        await navigator.share({
                            files: [file],
                            title: "Mi Prode · SAS CUP 2026",
                            text: "Así quedó mi Prode de la SAS CUP 2026. ¿Me ganás? 👉 https://sascup.com/#votacion",
                        });
                        trackEvent("prode_share_image", { stage: receipt.stage, method: "native" });
                        return;
                    } catch (err) {
                        if (err && err.name === "AbortError") return;
                    }
                }
            }

            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 4000);
            toast("¡Foto descargada! Ya podés mandarla por WhatsApp.");
            trackEvent("prode_share_image", { stage: receipt.stage, method: "download" });
        } catch (err) {
            toast("Abrí la web desde un servidor (http/https) para generar la foto.");
        } finally {
            btn.disabled = false;
            btn.textContent = prevLabel;
        }
    };

    const renderReceipt = (box, receipt, matchDefs, canEdit, onEditClick) => {
        if (!box || !receipt) return;
        box.replaceChildren();
        preloadShareAssets(matchDefs);

        const top = document.createElement("div");
        top.className = "prode-receipt__top";
        const title = document.createElement("strong");
        title.className = "prode-receipt__title";
        const stageLabel = receipt.stage === 1 ? "Cuartos de final" : "Semifinales y finales";
        title.textContent = receipt.updated
            ? `¡${stageLabel} actualizados!`
            : `¡${stageLabel} enviados!`;
        const code = document.createElement("span");
        code.className = "prode-receipt__code";
        code.textContent = "Confirmado ✓";
        top.append(title, code);

        const meta = document.createElement("p");
        meta.className = "prode-receipt__meta";
        meta.textContent = `${receipt.name}${receipt.instagram ? " · " + receipt.instagram : ""} · ${fmtDate(receipt.submittedAt)}`;

        const grid = document.createElement("div");
        grid.className = "prode-receipt__grid";

        matchDefs.forEach(({ key, teamA, teamB }) => {
            const p = receipt.picks && receipt.picks[key];
            if (!p) return;
            const item = document.createElement("div");
            item.className = "prode-receipt__item";
            const label = document.createElement("span");
            label.textContent = `${TEAMS[teamA]?.name || teamA} vs ${TEAMS[teamB]?.name || teamB}`;
            const val = document.createElement("strong");
            const penTxt = Number(p.a) === Number(p.b) && TEAMS[p.pen] ? ` (p: ${TEAMS[p.pen].name})` : "";
            val.textContent = `${p.a} - ${p.b}${penTxt}`;
            item.append(label, val);
            grid.appendChild(item);
        });

        const actions = document.createElement("div");
        actions.className = "prode-receipt__actions";
        const hint = document.createElement("span");
        hint.className = "prode-submit-row__warn";
        hint.textContent = canEdit
            ? "Podés editar tus resultados hasta las 17:45 hs."
            : "Instancia cerrada · ¡Compartí tu prode en el grupo!";

        const btns = document.createElement("div");
        btns.className = "prode-receipt__btns";

        const shareBtn = document.createElement("button");
        shareBtn.type = "button";
        shareBtn.className = "prode-receipt__share";
        shareBtn.textContent = "Compartir mi Prode";
        shareBtn.addEventListener("click", () => shareProdeCard(receipt, matchDefs, shareBtn));
        btns.appendChild(shareBtn);

        if (canEdit && onEditClick) {
            const editBtn = document.createElement("button");
            editBtn.type = "button";
            editBtn.className = "btn-secondary prode-receipt__edit";
            editBtn.textContent = "Editar pronósticos";
            editBtn.addEventListener("click", onEditClick);
            btns.appendChild(editBtn);
        }

        actions.append(hint, btns);
        box.append(top, meta, grid, actions);
        box.hidden = false;
    };

    /* ---------- Render Etapa 1 ---------- */
    const fillStage1Identity = () => {
        if (!local.player) return;
        if ($("#p1-name") && !$("#p1-name").value) $("#p1-name").value = local.player.name || "";
        if ($("#p1-instagram") && !$("#p1-instagram").value) $("#p1-instagram").value = (local.player.instagram || "").replace(/^@/, "");
        if ($("#p1-pin") && !$("#p1-pin").value && local.player.pin) $("#p1-pin").value = local.player.pin;
    };

    const renderStage1 = () => {
        fillStage1Identity();

        if (local.stage1 && !editingStage1) {
            if (s1Form) s1Form.hidden = true;
            if (s1Banner) s1Banner.hidden = true;
            if (s1Recover) s1Recover.hidden = true;
            renderReceipt(
                s1Receipt,
                local.stage1,
                QF_MATCHES.map((m) => ({ key: m.key, teamA: m.a, teamB: m.b })),
                serverState.stage1Open,
                () => {
                    loadPicksInto(s1Picks, local.stage1.picks);
                    if ($("#p1-name")) $("#p1-name").value = local.stage1.name || "";
                    if ($("#p1-instagram")) $("#p1-instagram").value = (local.stage1.instagram || "").replace(/^@/, "");
                    if ($("#p1-pin") && local.player?.pin) $("#p1-pin").value = local.player.pin;
                    editingStage1 = true;
                    renderStage1();
                }
            );
            pillStage1.textContent = serverState.stage1Open ? "Enviada" : "Cerrada";
            pillStage1.className = serverState.stage1Open ? "prode-pill prode-pill--ok" : "prode-pill prode-pill--closed";
            return;
        }

        if (s1Receipt) s1Receipt.hidden = true;
        if (!serverState.stage1Open) {
            editingStage1 = false;
            if (s1Form) s1Form.hidden = true;
            if (s1Recover) s1Recover.hidden = true;
            if (s1Banner) {
                s1Banner.hidden = false;
                s1Banner.textContent = "Cuartos de final cerraron a las 17:45 hs. Revisá el Ranking para ver los pronósticos de todos.";
            }
            pillStage1.textContent = "Cerrada";
            pillStage1.className = "prode-pill prode-pill--closed";
            return;
        }

        pillStage1.textContent = editingStage1 ? "Editando" : "Abierta";
        pillStage1.className = "prode-pill";
        if (s1Banner) s1Banner.hidden = false;
        if (s1Form) s1Form.hidden = false;
        if (s1CancelEditBtn) s1CancelEditBtn.hidden = !editingStage1;
        const lbl1 = s1SubmitBtn?.querySelector(".btn-submit__label");
        if (lbl1) lbl1.textContent = editingStage1 ? "Guardar cambios" : "Enviar Cuartos de final";

        s1MatchesEl.replaceChildren();
        QF_MATCHES.forEach((m) => {
            s1MatchesEl.appendChild(
                buildScoreCard({
                    matchKey: m.key,
                    label: m.label,
                    teamA: m.a,
                    teamB: m.b,
                    phA: "",
                    phB: "",
                    pickObj: s1Picks[m.key],
                    disabled: false,
                })
            );
        });
    };

    /* ---------- Render Etapa 2 ---------- */
    const getStage2Teams = () => {
        const res = serverState.results || {};
        const sf1A = res.sf1?.teamA || "";
        const sf1B = res.sf1?.teamB || "";
        const sf2A = res.sf2?.teamA || "";
        const sf2B = res.sf2?.teamB || "";
        const sp1A = res.sp1?.teamA || "";
        const sp1B = res.sp1?.teamB || "";
        const sp2A = res.sp2?.teamA || "";
        const sp2B = res.sp2?.teamB || "";

        const finOroA = parsePickWinner(s2Picks.sf1, sf1A, sf1B);
        const finOroB = parsePickWinner(s2Picks.sf2, sf2A, sf2B);
        const finPlataA = parsePickWinner(s2Picks.sp1, sp1A, sp1B);
        const finPlataB = parsePickWinner(s2Picks.sp2, sp2A, sp2B);

        return { sf1A, sf1B, sf2A, sf2B, sp1A, sp1B, sp2A, sp2B, finOroA, finOroB, finPlataA, finPlataB };
    };

    const renderStage2MatchesOnly = () => {
        const t = getStage2Teams();
        s2GoldEl.replaceChildren(
            buildScoreCard({
                matchKey: "sf2",
                label: "Semi 1 Copa Oro · Dom 19:00 hs",
                teamA: t.sf2A,
                teamB: t.sf2B,
                phA: "Ganador C3",
                phB: "Ganador C4",
                pickObj: s2Picks.sf2,
                variant: "gold",
                disabled: false,
                onUpdate: renderStage2Finals,
            }),
            buildScoreCard({
                matchKey: "sf1",
                label: "Semi 2 Copa Oro · Dom 19:00 hs",
                teamA: t.sf1A,
                teamB: t.sf1B,
                phA: "Ganador C1",
                phB: "Ganador C2",
                pickObj: s2Picks.sf1,
                variant: "gold",
                disabled: false,
                onUpdate: renderStage2Finals,
            })
        );

        s2SilverEl.replaceChildren(
            buildScoreCard({
                matchKey: "sp2",
                label: "Semi 1 Copa Plata · Dom 18:00 hs",
                teamA: t.sp2A,
                teamB: t.sp2B,
                phA: "2do Cruce 3",
                phB: "2do Cruce 4",
                pickObj: s2Picks.sp2,
                variant: "silver",
                disabled: false,
                onUpdate: renderStage2Finals,
            }),
            buildScoreCard({
                matchKey: "sp1",
                label: "Semi 2 Copa Plata · Dom 18:00 hs",
                teamA: t.sp1A,
                teamB: t.sp1B,
                phA: "2do Cruce 1",
                phB: "2do Cruce 2",
                pickObj: s2Picks.sp1,
                variant: "silver",
                disabled: false,
                onUpdate: renderStage2Finals,
            })
        );

        renderStage2Finals();
    };

    const renderStage2Finals = () => {
        const t = getStage2Teams();
        const prevOro = s2GoldEl.querySelector('[data-score-match="final"]');
        if (prevOro) prevOro.remove();
        if (s2Picks.final.pen && s2Picks.final.pen !== t.finOroA && s2Picks.final.pen !== t.finOroB) {
            s2Picks.final.pen = "";
        }
        s2GoldEl.appendChild(
            buildScoreCard({
                matchKey: "final",
                label: "Gran Final Copa Oro · Dom 21:00 hs",
                teamA: t.finOroA,
                teamB: t.finOroB,
                phA: "Ganador Semi 1 Oro",
                phB: "Ganador Semi 2 Oro",
                pickObj: s2Picks.final,
                variant: "gold",
                disabled: !(t.finOroA && t.finOroB),
            })
        );

        const prevPlata = s2SilverEl.querySelector('[data-score-match="finalPlata"]');
        if (prevPlata) prevPlata.remove();
        if (s2Picks.finalPlata.pen && s2Picks.finalPlata.pen !== t.finPlataA && s2Picks.finalPlata.pen !== t.finPlataB) {
            s2Picks.finalPlata.pen = "";
        }
        s2SilverEl.appendChild(
            buildScoreCard({
                matchKey: "finalPlata",
                label: "Final Copa Plata · Dom 20:00 hs",
                teamA: t.finPlataA,
                teamB: t.finPlataB,
                phA: "Ganador Semi 1 Plata",
                phB: "Ganador Semi 2 Plata",
                pickObj: s2Picks.finalPlata,
                variant: "silver",
                disabled: !(t.finPlataA && t.finPlataB),
            })
        );
    };

    const renderBracketQf = () => {
        const box = $("#s2-bracket-qf");
        if (!box) return;
        ["qf1", "qf2", "qf3", "qf4"].forEach((key) => {
            const match = QF_MATCHES.find((m) => m.key === key);
            if (!match) return;
            const card = document.createElement("div");
            card.className = "bracket-qf";
            card.dataset.qf = key;

            const top = document.createElement("div");
            top.className = "bracket-qf__top";
            const tag = document.createElement("span");
            tag.className = "bracket-qf__tag";
            tag.textContent = key.toUpperCase();
            const time = document.createElement("span");
            time.className = "bracket-qf__time";
            time.textContent = match.label.replace("Cuartos · ", "");
            top.append(tag, time);
            card.appendChild(top);

            [match.a, match.b].forEach((teamId) => {
                const team = TEAMS[teamId];
                if (!team) return;
                const row = document.createElement("span");
                row.className = "bracket-qf__team";
                const img = document.createElement("img");
                img.className = "bracket-qf__crest";
                img.src = team.img;
                img.alt = "";
                img.width = 18;
                img.height = 18;
                img.loading = "lazy";
                const name = document.createElement("span");
                name.textContent = team.name;
                row.append(img, name);
                card.appendChild(row);
            });

            box.appendChild(card);
        });
    };

    const renderLockedCard = (closed) => {
        if (!s2Locked) return;
        s2Locked.hidden = false;
        if (s2LockedTitle) s2LockedTitle.textContent = closed ? "Semifinales y finales cerrados" : "Semifinales y finales";
        if (s2LockedLead) {
            s2LockedLead.textContent = closed
                ? "Cerraron el Dom 27/12 a las 17:45 hs. Seguí la definición en vivo desde la pestaña Ranking."
                : "Se habilita apenas terminen los 4 Cuartos de final, con los cruces reales de Oro y Plata.";
        }
        if (s2LockedDeadline) {
            s2LockedDeadline.textContent = closed ? "Cerrada" : "Cierra Dom 27/12 · 17:45";
            s2LockedDeadline.classList.toggle("is-closed", closed);
        }
        if (s2LockedProgressWrap) s2LockedProgressWrap.hidden = closed;
        if (s2LockedCups) s2LockedCups.hidden = closed;
        if (s2LockedCta) s2LockedCta.hidden = closed;
        if (closed) return;

        const finishedQfs = ["qf1", "qf2", "qf3", "qf4"]
            .filter((k) => serverState.results?.[k]?.finished).length;
        if (s2LockedProgressLabel) s2LockedProgressLabel.textContent = `${finishedQfs}/4`;
        if (s2LockedProgressFill) s2LockedProgressFill.style.width = `${(finishedQfs / 4) * 100}%`;
        if (s2LockedProgress) s2LockedProgress.setAttribute("aria-valuenow", String(finishedQfs));
    };

    const renderStage2 = () => {
        if (local.player) {
            if ($("#p2-instagram") && !$("#p2-instagram").value) $("#p2-instagram").value = (local.player.instagram || "").replace(/^@/, "");
            if ($("#p2-pin") && !$("#p2-pin").value && local.player.pin) $("#p2-pin").value = local.player.pin;
            if ($("#p2-name") && !$("#p2-name").value) $("#p2-name").value = local.player.name || "";
        }

        if (local.stage2 && !editingStage2) {
            if (s2Locked) s2Locked.hidden = true;
            if (s2Form) s2Form.hidden = true;
            if (s2Recover) s2Recover.hidden = true;
            const defs = local.stage2.matchDefs || [];
            renderReceipt(s2Receipt, local.stage2, defs, serverState.stage2Open, () => {
                loadPicksInto(s2Picks, local.stage2.picks);
                if ($("#p2-instagram")) $("#p2-instagram").value = (local.stage2.instagram || "").replace(/^@/, "");
                if ($("#p2-name")) $("#p2-name").value = local.stage2.name || "";
                if ($("#p2-pin") && local.player?.pin) $("#p2-pin").value = local.player.pin;
                editingStage2 = true;
                renderStage2();
            });
            pillStage2.textContent = serverState.stage2Closed ? "Cerrada" : "Enviada";
            pillStage2.className = serverState.stage2Closed ? "prode-pill prode-pill--closed" : "prode-pill prode-pill--ok";
            return;
        }

        if (s2Receipt) s2Receipt.hidden = true;

        if (serverState.stage2Closed) {
            editingStage2 = false;
            if (s2Form) s2Form.hidden = true;
            if (s2Recover) s2Recover.hidden = true;
            renderLockedCard(true);
            pillStage2.textContent = "Cerrada";
            pillStage2.className = "prode-pill prode-pill--closed";
            return;
        }

        if (!serverState.stage2Open) {
            editingStage2 = false;
            if (s2Form) s2Form.hidden = true;
            renderLockedCard(false);
            pillStage2.textContent = "Sáb noche";
            pillStage2.className = "prode-pill";
            return;
        }

        if (s2Locked) s2Locked.hidden = true;
        if (s2Form) s2Form.hidden = false;
        if (s2CancelEditBtn) s2CancelEditBtn.hidden = !editingStage2;
        const lbl2 = s2SubmitBtn?.querySelector(".btn-submit__label");
        if (lbl2) lbl2.textContent = editingStage2 ? "Guardar cambios" : "Enviar Semifinales y finales";
        pillStage2.textContent = editingStage2 ? "Editando" : "Abierta";
        pillStage2.className = "prode-pill prode-pill--ok";
        renderStage2MatchesOnly();
    };

    /* ---------- Render Ranking ---------- */
    const formatPickLine = (pick, teamA, teamB) => {
        if (!pick) return "—";
        const aName = TEAMS[teamA]?.name || teamA || "Eq. A";
        const bName = TEAMS[teamB]?.name || teamB || "Eq. B";
        const penTxt = pick.pen && TEAMS[pick.pen] ? ` (p: ${TEAMS[pick.pen].name})` : "";
        return `${aName} ${pick.a}-${pick.b} ${bName}${penTxt}`;
    };

    const rankBadge = (rank, points) => {
        if (!(Number(points) > 0)) return "–";
        if (rank === 1) return "🥇";
        if (rank === 2) return "🥈";
        if (rank === 3) return "🥉";
        return `#${rank}`;
    };

    const renderRanking = () => {
        const list = [...(serverState.leaderboard || [])];

        // En vista previa local (sin Code.gs actualizado), muestra el envío local del navegador
        if (!serverState.prode && (local.stage1 || local.stage2)) {
            const pInfo = local.player || {};
            list.push({
                name: pInfo.name || "Tu pronóstico",
                points: 0,
                exacts: 0,
                hasStage1: Boolean(local.stage1),
                hasStage2: Boolean(local.stage2),
                submittedAt: local.stage1?.submittedAt || local.stage2?.submittedAt,
                stage1Picks: null,
                stage2Picks: null,
            });
        }

        // Fila propia: el ranking público no expone @Instagram, así que se busca por el
        // nombre visible guardado en este navegador. Si hay homónimos, no se marca nada.
        const myName = String(local.player?.name || local.stage1?.name || local.stage2?.name || "").trim().toLowerCase();
        const myRows = myName
            ? list.filter((pl) => String(pl.name || "").trim().toLowerCase() === myName)
            : [];
        const me = myRows.length === 1 ? myRows[0] : null;
        const myRank = me
            ? list.findIndex((other) => other.points === me.points && other.exacts === me.exacts) + 1
            : 0;

        if (rankingMe) {
            rankingMe.hidden = !me;
            if (me) {
                if (rankingMeName) rankingMeName.textContent = me.name;
                if (rankingMeStats) {
                    rankingMeStats.textContent = `${me.points} pts · ${me.exacts} ${me.exacts === 1 ? "exacto" : "exactos"}`;
                }
                if (rankingMePos) {
                    rankingMePos.textContent = rankBadge(myRank, me.points);
                    rankingMePos.classList.toggle("ranking-me__pos--top", Number(me.points) > 0 && myRank <= 3);
                }
            }
        }

        if (rankingAuditNote) {
            if (serverState.stage1Open) {
                rankingAuditNote.textContent = "Los resultados que eligió cada uno se destapan recién cuando cierre cada instancia";
            } else {
                rankingAuditNote.textContent = "Tocá cualquier participante para ver qué resultados cargó.";
            }
        }

        const q = (rankingSearch?.value || "").trim().toLowerCase();
        const filtered = q
            ? list.filter((pl) => (pl.name || "").toLowerCase().includes(q))
            : list;

        rankingList.replaceChildren();
        if (rankingEmpty) {
            rankingEmpty.hidden = filtered.length > 0;
            if (!filtered.length) {
                rankingEmpty.textContent =
                    q && list.length
                        ? "No encontramos participantes que coincidan con tu búsqueda."
                        : "Todavía no hay participantes cargados. ¡Sé el primero en jugar Cuartos de final!";
            }
        }

        filtered.forEach((pl) => {
            const realRank = list.findIndex((other) => other.points === pl.points && other.exacts === pl.exacts) + 1;
            const hasPoints = Number(pl.points) > 0;
            const isMe = me === pl;
            const medal = rankBadge(realRank, pl.points);
            const li = document.createElement("li");
            li.className = `rank-item${hasPoints && realRank === 1 ? " rank-item--first" : ""}${isMe ? " rank-item--me" : ""}`;

            const canExpand = Boolean(pl.stage1Picks || pl.stage2Picks);
            const rowBtn = document.createElement("button");
            rowBtn.type = "button";
            rowBtn.className = "rank-row";
            rowBtn.disabled = !canExpand;
            rowBtn.setAttribute("aria-expanded", "false");

            const pos = document.createElement("span");
            pos.className = "rank-pos";
            pos.textContent = medal;

            const playerCol = document.createElement("div");
            playerCol.className = "rank-player";
            const top = document.createElement("div");
            top.className = "rank-player__top";
            const pName = document.createElement("span");
            pName.className = "rank-player__name";
            pName.textContent = pl.name;
            top.appendChild(pName);
            if (isMe) {
                const meTag = document.createElement("span");
                meTag.className = "rank-player__me";
                meTag.textContent = "Vos";
                top.appendChild(meTag);
            }

            const sub = document.createElement("div");
            sub.className = "rank-player__sub";
            if (pl.hasStage1) {
                const t1 = document.createElement("span");
                t1.className = "rank-stage-tag";
                t1.textContent = "Cuartos";
                sub.appendChild(t1);
            }
            if (pl.hasStage2) {
                const t2 = document.createElement("span");
                t2.className = "rank-stage-tag";
                t2.textContent = "Semis + Finales";
                sub.appendChild(t2);
            }
            playerCol.append(top, sub);

            const scoreCol = document.createElement("div");
            scoreCol.className = "rank-score";
            const pts = document.createElement("span");
            pts.className = "rank-score__pts";
            pts.textContent = `${pl.points} pts`;
            const ex = document.createElement("span");
            ex.className = "rank-score__exacts";
            ex.textContent = `${pl.exacts} ${pl.exacts === 1 ? "exacto" : "exactos"}`;
            scoreCol.append(pts, ex);

            rowBtn.append(pos, playerCol, scoreCol);
            li.appendChild(rowBtn);

            if (canExpand) {
                const audit = document.createElement("div");
                audit.className = "rank-audit";
                audit.hidden = true;

                const meta = document.createElement("p");
                meta.className = "rank-audit__meta";
                meta.textContent = `Enviado: ${fmtDate(pl.submittedAt)}`;

                const grid = document.createElement("div");
                grid.className = "rank-audit__grid";

                const addAuditCell = (key, line) => {
                    const cell = document.createElement("div");
                    cell.className = "rank-audit__cell";
                    const left = document.createElement("span");
                    left.textContent = `${MATCH_LABELS[key]}: ${line}`;
                    cell.appendChild(left);
                    if (pl.breakdown && typeof pl.breakdown[key] === "number") {
                        const pBadge = document.createElement("span");
                        pBadge.className = "rank-audit__pts";
                        pBadge.textContent = `+${pl.breakdown[key]}`;
                        cell.appendChild(pBadge);
                    }
                    grid.appendChild(cell);
                };

                if (pl.stage1Picks) {
                    QF_MATCHES.forEach((m) => addAuditCell(m.key, formatPickLine(pl.stage1Picks[m.key], m.a, m.b)));
                }
                if (pl.stage2Picks) {
                    const res = serverState.results || {};
                    const s2 = pl.stage2Picks;
                    if (s2.sf1) addAuditCell("sf1", formatPickLine(s2.sf1, res.sf1?.teamA, res.sf1?.teamB));
                    if (s2.sf2) addAuditCell("sf2", formatPickLine(s2.sf2, res.sf2?.teamA, res.sf2?.teamB));
                    if (s2.final && s2.sf1 && s2.sf2) addAuditCell("final", formatPickLine(s2.final, s2.sf1.winner, s2.sf2.winner));
                    if (s2.sp1) addAuditCell("sp1", formatPickLine(s2.sp1, res.sp1?.teamA, res.sp1?.teamB));
                    if (s2.sp2) addAuditCell("sp2", formatPickLine(s2.sp2, res.sp2?.teamA, res.sp2?.teamB));
                    if (s2.finalPlata && s2.sp1 && s2.sp2) addAuditCell("finalPlata", formatPickLine(s2.finalPlata, s2.sp1.winner, s2.sp2.winner));
                }

                audit.append(meta, grid);
                li.appendChild(audit);

                rowBtn.addEventListener("click", () => {
                    const open = audit.hidden;
                    audit.hidden = !open;
                    rowBtn.setAttribute("aria-expanded", open ? "true" : "false");
                });
            }

            rankingList.appendChild(li);
        });
    };

    /* ---------- Recuperación / Cancelar edición ---------- */
    s1ToggleRecover?.addEventListener("click", () => {
        if (s1Recover) s1Recover.hidden = !s1Recover.hidden;
    });
    s2ToggleRecover?.addEventListener("click", () => {
        if (s2Recover) s2Recover.hidden = !s2Recover.hidden;
    });

    s1CancelEditBtn?.addEventListener("click", () => {
        editingStage1 = false;
        showBoxAlert(s1Alert, "");
        renderStage1();
    });
    s2CancelEditBtn?.addEventListener("click", () => {
        editingStage2 = false;
        showBoxAlert(s2Alert, "");
        renderStage2();
    });

    const runRecover = async (stage, igInput, pinInput, btn, errEl) => {
        if (errEl) errEl.textContent = "";
        const ig = normalizeInstagram(igInput.value).toLowerCase();
        const pin = pinInput.value.trim();
        if (!isValidIg(ig)) {
            if (errEl) errEl.textContent = "Ingresá un usuario de Instagram válido.";
            return;
        }
        if (!isValidPin(pin)) {
            if (errEl) errEl.textContent = "El PIN debe tener 4 números.";
            return;
        }
        if (!SCRIPT_URL) {
            if (errEl) errEl.textContent = "Necesitás republicar Code.gs para recuperar desde otro dispositivo.";
            return;
        }

        btn.disabled = true;
        try {
            const res = await fetch(SCRIPT_URL, {
                method: "POST",
                headers: { "Content-Type": "text/plain;charset=utf-8" },
                body: JSON.stringify({ action: "prode_lookup", stage, instagram: ig, pin }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.ok || !data.receipt) {
                throw new Error((data && data.error) || "No pudimos recuperar tu prode.");
            }
            const r = data.receipt;
            local.player = { name: r.name, instagram: r.instagram, pin };
            if (stage === 1) {
                local.stage1 = r;
                loadPicksInto(s1Picks, r.picks);
                if ($("#p1-name")) $("#p1-name").value = r.name || "";
                if ($("#p1-instagram")) $("#p1-instagram").value = (r.instagram || "").replace(/^@/, "");
                if ($("#p1-pin")) $("#p1-pin").value = pin;
                editingStage1 = true;
                if (s1Recover) s1Recover.hidden = true;
            } else {
                const t = getStage2Teams();
                r.matchDefs = [
                    { key: "sf1", teamA: t.sf1A, teamB: t.sf1B },
                    { key: "sf2", teamA: t.sf2A, teamB: t.sf2B },
                    { key: "final", teamA: parsePickWinner(r.picks?.sf1, t.sf1A, t.sf1B), teamB: parsePickWinner(r.picks?.sf2, t.sf2A, t.sf2B) },
                    { key: "sp1", teamA: t.sp1A, teamB: t.sp1B },
                    { key: "sp2", teamA: t.sp2A, teamB: t.sp2B },
                    { key: "finalPlata", teamA: parsePickWinner(r.picks?.sp1, t.sp1A, t.sp1B), teamB: parsePickWinner(r.picks?.sp2, t.sp2A, t.sp2B) },
                ];
                local.stage2 = r;
                loadPicksInto(s2Picks, r.picks);
                if ($("#p2-instagram")) $("#p2-instagram").value = (r.instagram || "").replace(/^@/, "");
                if ($("#p2-name")) $("#p2-name").value = r.name || "";
                if ($("#p2-pin")) $("#p2-pin").value = pin;
                editingStage2 = true;
                if (s2Recover) s2Recover.hidden = true;
            }
            saveLocal();
            renderAll();
            toast("¡Prode cargado! Ya podés editarlo.");
        } catch (err) {
            if (errEl) errEl.textContent = err.message || "No se pudo buscar el prode.";
        } finally {
            btn.disabled = false;
        }
    };

    s1RecBtn?.addEventListener("click", () => runRecover(1, $("#s1-rec-ig"), $("#s1-rec-pin"), s1RecBtn, s1RecErr));
    s2RecBtn?.addEventListener("click", () => runRecover(2, $("#s2-rec-ig"), $("#s2-rec-pin"), s2RecBtn, s2RecErr));

    /* ---------- Envío Etapa 1 ---------- */
    s1Form?.addEventListener("submit", async (e) => {
        e.preventDefault();
        showBoxAlert(s1Alert, "");

        let missing = false;
        QF_MATCHES.forEach((m) => {
            if (!isPickComplete(s1Picks[m.key], m.a, m.b)) missing = true;
        });
        if (missing) {
            showBoxAlert(s1Alert, "Completá los 4 marcadores (y elegí quién pasa por penales si pusiste empate).");
            return;
        }

        const name = $("#p1-name").value.trim();
        const ig = normalizeInstagram($("#p1-instagram").value).toLowerCase();
        const pin = $("#p1-pin").value.trim();
        const nameErr = prodeNameError(name);
        setError("p1-name", nameErr);
        setError("p1-instagram", isValidIg(ig) ? "" : "Ingresá un usuario de Instagram válido.");
        setError("p1-pin", isValidPin(pin) ? "" : "Elegí un PIN de 4 números.");

        if (nameErr || !isValidIg(ig) || !isValidPin(pin)) return;

        if (local.player?.instagram && local.player.instagram !== "@" + ig) {
            setError("p1-instagram", "Este navegador ya registró una jugada. Solo se permite 1 participación por persona.");
            return;
        }

        s1SubmitBtn.disabled = true;
        s1SubmitBtn.classList.add("is-loading");

        try {
            const payloadPicks = {};
            QF_MATCHES.forEach((m) => {
                payloadPicks[m.key] = {
                    a: Number(s1Picks[m.key].a),
                    b: Number(s1Picks[m.key].b),
                    pen: s1Picks[m.key].pen || "",
                };
            });

            let receipt = {
                stage: 1,
                code: local.stage1?.code || "P1-LOCAL",
                updated: Boolean(editingStage1),
                submittedAt: new Date().toISOString(),
                name,
                instagram: "@" + ig,
                picks: payloadPicks,
            };

            if (SCRIPT_URL) {
                const res = await fetch(SCRIPT_URL, {
                    method: "POST",
                    headers: { "Content-Type": "text/plain;charset=utf-8" },
                    body: JSON.stringify({
                        action: "prode_stage1",
                        website: $("#s1-honeypot").value,
                        name,
                        instagram: ig,
                        pin,
                        picks: payloadPicks,
                    }),
                });
                const data = await res.json().catch(() => ({}));
                if (data && data.ok && data.prode) {
                    serverState = data;
                    if (data.receipt) receipt = { ...data.receipt, picks: payloadPicks };
                } else if (data && data.error === "Faltan datos obligatorios.") {
                    console.info("[SAS CUP] Modo vista previa: republicá apps-script/Code.gs para guardar en Sheets.");
                } else if (!res.ok || !data.ok) {
                    throw new Error((data && data.error) || "No se pudieron guardar los Cuartos de final.");
                }
            }

            local.player = { name, instagram: "@" + ig, pin };
            local.stage1 = receipt;
            editingStage1 = false;
            saveLocal();
            trackEvent("prode_stage1_submitted", { updated: receipt.updated ? "yes" : "no" });
            renderAll();
            toast(receipt.updated ? "¡Cuartos de final actualizados!" : "¡Cuartos de final registrados!");
        } catch (err) {
            showBoxAlert(s1Alert, err.message || "Error al enviar. Probá de nuevo.");
        } finally {
            s1SubmitBtn.disabled = false;
            s1SubmitBtn.classList.remove("is-loading");
        }
    });

    /* ---------- Envío Etapa 2 ---------- */
    s2Form?.addEventListener("submit", async (e) => {
        e.preventDefault();
        showBoxAlert(s2Alert, "");

        const t = getStage2Teams();
        const checks = [
            isPickComplete(s2Picks.sf1, t.sf1A, t.sf1B),
            isPickComplete(s2Picks.sf2, t.sf2A, t.sf2B),
            isPickComplete(s2Picks.final, t.finOroA, t.finOroB),
            isPickComplete(s2Picks.sp1, t.sp1A, t.sp1B),
            isPickComplete(s2Picks.sp2, t.sp2A, t.sp2B),
            isPickComplete(s2Picks.finalPlata, t.finPlataA, t.finPlataB),
        ];
        if (checks.some((ok) => !ok)) {
            showBoxAlert(s2Alert, "Completá las 4 semifinales y las 2 finales (Oro y Plata), incluyendo penales si empatan.");
            return;
        }

        const ig = normalizeInstagram($("#p2-instagram").value).toLowerCase();
        const pin = $("#p2-pin").value.trim();
        const name = $("#p2-name").value.trim();
        setError("p2-instagram", isValidIg(ig) ? "" : "Ingresá tu usuario de Instagram válido.");
        setError("p2-pin", isValidPin(pin) ? "" : "Ingresá tu PIN de 4 números.");
        const nameErr = name
            ? (name.length < 2 ? "Ingresá al menos 2 letras o dejá el campo vacío." : prodeNameError(name))
            : "";
        setError("p2-name", nameErr);
        if (!isValidIg(ig) || !isValidPin(pin) || nameErr) return;

        if (local.player?.instagram && local.player.instagram !== "@" + ig) {
            setError("p2-instagram", "Este navegador ya registró una jugada. Usá el mismo @Instagram con el que te anotaste.");
            return;
        }

        s2SubmitBtn.disabled = true;
        s2SubmitBtn.classList.add("is-loading");

        try {
            const payloadPicks = {};
            ["sf1", "sf2", "final", "sp1", "sp2", "finalPlata"].forEach((k) => {
                payloadPicks[k] = {
                    a: Number(s2Picks[k].a),
                    b: Number(s2Picks[k].b),
                    pen: s2Picks[k].pen || "",
                };
            });

            const matchDefs = [
                { key: "sf1", teamA: t.sf1A, teamB: t.sf1B },
                { key: "sf2", teamA: t.sf2A, teamB: t.sf2B },
                { key: "final", teamA: t.finOroA, teamB: t.finOroB },
                { key: "sp1", teamA: t.sp1A, teamB: t.sp1B },
                { key: "sp2", teamA: t.sp2A, teamB: t.sp2B },
                { key: "finalPlata", teamA: t.finPlataA, teamB: t.finPlataB },
            ];

            let receipt = {
                stage: 2,
                code: local.stage2?.code || "P2-LOCAL",
                updated: Boolean(editingStage2),
                submittedAt: new Date().toISOString(),
                name: name || local.player?.name || "Participante",
                instagram: "@" + ig,
                picks: payloadPicks,
                matchDefs,
            };

            if (SCRIPT_URL) {
                const res = await fetch(SCRIPT_URL, {
                    method: "POST",
                    headers: { "Content-Type": "text/plain;charset=utf-8" },
                    body: JSON.stringify({
                        action: "prode_stage2",
                        website: $("#s2-honeypot").value,
                        name,
                        instagram: ig,
                        pin,
                        picks: payloadPicks,
                    }),
                });
                const data = await res.json().catch(() => ({}));
                if (data && data.ok && data.prode) {
                    serverState = data;
                    if (data.receipt) receipt = { ...data.receipt, picks: payloadPicks, matchDefs };
                } else if (!res.ok || !data.ok) {
                    throw new Error((data && data.error) || "No se pudieron guardar Semifinales y finales.");
                }
            }

            local.player = {
                name: receipt.name,
                instagram: "@" + ig,
                pin,
            };
            local.stage2 = receipt;
            editingStage2 = false;
            saveLocal();
            trackEvent("prode_stage2_submitted", { updated: receipt.updated ? "yes" : "no" });
            renderAll();
            toast(receipt.updated ? "¡Semifinales y finales actualizados!" : "¡Semifinales y finales registrados!");
        } catch (err) {
            showBoxAlert(s2Alert, err.message || "Error al enviar. Probá de nuevo.");
        } finally {
            s2SubmitBtn.disabled = false;
            s2SubmitBtn.classList.remove("is-loading");
        }
    });

    /* ---------- Tendencia previa y resultados en Fixture ---------- */
    const getOrientedMatchData = (matchKey, leftTeamId, rightTeamId) => {
        const real = serverState.results?.[matchKey] || null;
        const stats = serverState.matchStats?.[matchKey] || null;
        const reversed = Boolean(
            real &&
            real.teamA &&
            real.teamB &&
            ((leftTeamId && leftTeamId === real.teamB) || (rightTeamId && rightTeamId === real.teamA))
        );

        const pctA = stats ? Number(reversed ? stats.b : stats.a) || 0 : 0;
        const pctDraw = stats ? Number(stats.draw) || 0 : 0;
        const pctB = stats ? Number(reversed ? stats.a : stats.b) || 0 : 0;
        const hasVotes = Boolean(
            stats && (typeof stats.hasVotes === "boolean" ? stats.hasVotes : Number(stats.total) > 0)
        );

        const scoreA = real && real.finished ? (reversed ? real.b : real.a) : null;
        const scoreB = real && real.finished ? (reversed ? real.a : real.b) : null;

        return { real, reversed, pctA, pctDraw, pctB, hasVotes, scoreA, scoreB };
    };

    const renderFixtureTeamSlot = (slotEl, teamId, placeholder, side, real) => {
        if (!slotEl) return;
        const isRight = side === "b";
        const team = teamId ? TEAMS[teamId] : null;
        const isWinner = Boolean(real && real.finished && teamId && real.winner === teamId);
        const isLoser = Boolean(real && real.finished && teamId && real.loser === teamId);

        slotEl.classList.toggle("fixture-team--winner", isWinner);
        slotEl.classList.toggle("fixture-team--loser", isLoser);

        slotEl.replaceChildren();
        const nameSpan = document.createElement("span");
        nameSpan.className = team ? "fixture-team__name" : "fixture-team__name fixture-team__name--empty";
        nameSpan.textContent = team ? team.name : (placeholder || "A definir");

        if (team) {
            const img = document.createElement("img");
            img.className = "fixture-team__crest";
            img.src = team.img;
            img.alt = team.name;
            img.width = 40;
            img.height = 40;
            if (isRight) slotEl.append(img, nameSpan);
            else slotEl.append(nameSpan, img);
        } else {
            slotEl.appendChild(nameSpan);
        }
    };

    const renderFixtureStats = () => {
        const subEl = $("#fixture-consensus-sub");
        const ctaBtn = $("#btn-go-vote");

        if (ctaBtn) {
            ctaBtn.textContent = serverState.stage2Closed ? "Ver Ranking del Prode ↓" : "Jugar al Prode ↓";
        }

        if (subEl) {
            subEl.textContent =
                prodeStateStatus === "loading"
                    ? "Cargando programación y tendencias…"
                    : prodeStateStatus === "error"
                        ? "No se pudieron cargar los resultados"
                        : "¿Qué piensa la gente?";
        }

        $$("[data-fixture-match]").forEach((row) => {
            const matchKey = row.dataset.fixtureMatch;
            if (!matchKey) return;

            const real = serverState.results?.[matchKey] || null;
            const leftTeamId = row.dataset.teamA || real?.teamA || "";
            const rightTeamId = row.dataset.teamB || real?.teamB || "";
            const data = getOrientedMatchData(matchKey, leftTeamId, rightTeamId);

            // Actualiza nombres/escudos dinámicos (para finales A definir y ganadores/perdedores)
            const leftSlot = row.querySelector('[data-fixture-side="a"]');
            const rightSlot = row.querySelector('[data-fixture-side="b"]');
            if (row.dataset.placeholderA || row.dataset.placeholderB || real?.finished) {
                renderFixtureTeamSlot(leftSlot, leftTeamId, row.dataset.placeholderA, "a", real);
                renderFixtureTeamSlot(rightSlot, rightTeamId, row.dataset.placeholderB, "b", real);
            }

            // Centro: marcador oficial si terminó en Excel, o VS si todavía no se jugó
            const centerEl = row.querySelector("[data-fixture-center]");
            const noteEl = row.querySelector("[data-fixture-note]");
            if (centerEl) {
                if (real && real.finished) {
                    centerEl.className = "fixture-row__score";
                    centerEl.textContent = `${data.scoreA} - ${data.scoreB}`;
                } else {
                    centerEl.className = "fixture-row__vs";
                    centerEl.textContent = "VS";
                }
            }
            if (noteEl) {
                if (real && real.finished && real.a === real.b && TEAMS[real.winner]) {
                    noteEl.textContent = `Penales: ${TEAMS[real.winner].name}`;
                    noteEl.hidden = false;
                } else {
                    noteEl.textContent = "";
                    noteEl.hidden = true;
                }
            }

            // Barra de tendencias del Prode (solo en partidos que tienen [data-fixture-stats])
            const box = row.querySelector("[data-fixture-stats]");
            if (!box) return;
            box.replaceChildren();

            if (prodeStateStatus === "loading") {
                const loading = document.createElement("div");
                loading.className = "fixture-consensus__loading";
                loading.setAttribute("role", "status");
                loading.setAttribute("aria-label", "Cargando tendencias");
                for (let i = 0; i < 3; i++) loading.appendChild(document.createElement("span"));
                box.appendChild(loading);
                return;
            }

            if (prodeStateStatus === "error") {
                const err = document.createElement("p");
                err.className = "fixture-consensus__empty";
                err.textContent = "Sin conexión con el servidor · Actualizá la página";
                box.appendChild(err);
                return;
            }

            if (!data.hasVotes) {
                const empty = document.createElement("p");
                empty.className = "fixture-consensus__empty";
                empty.textContent = "Todavía sin pronósticos · Completá el Prode abajo para sumar el tuyo";
                box.appendChild(empty);
                return;
            }

            const bar = document.createElement("div");
            bar.className = "fixture-consensus__bar";

            const addSeg = (pct, cls, label) => {
                if (pct <= 0) return;
                const seg = document.createElement("span");
                seg.className = `fixture-consensus__seg ${cls}`;
                seg.style.width = `${pct}%`;
                seg.title = `${label}: ${pct}%`;
                seg.textContent = `${pct}%`;
                bar.appendChild(seg);
            };
            addSeg(data.pctA, "fixture-consensus__seg--a", TEAMS[leftTeamId]?.name || "Local");
            addSeg(data.pctDraw, "fixture-consensus__seg--draw", "Empate");
            addSeg(data.pctB, "fixture-consensus__seg--b", TEAMS[rightTeamId]?.name || "Visitante");

            box.appendChild(bar);
        });
    };

    /* ---------- Carga de estado desde el servidor ---------- */
    const applyDefaultProdeTab = () => {
        if (initialTabApplied || userPickedTab) return;
        initialTabApplied = true;
        if (serverState.stage2Closed) {
            switchTab("ranking");
        } else if (!serverState.stage1Open && serverState.stage2Open) {
            switchTab("stage2");
        }
    };

    const renderSquadStatuses = () => {
        const res = serverState.results || {};
        const finGold = res.final || {};
        const finSilver = res.finalPlata || {};
        $$("[data-squad-team]").forEach((card) => {
            const teamId = card.dataset.squadTeam;
            const badge = $("[data-squad-stage]", card);
            if (!badge || !teamId) return;

            let label = card.classList.contains("squad-card--gold")
                ? "Semis · Copa Oro"
                : "Semis · Copa Plata";
            let isChamp = false;

            if (finGold.winner && finGold.winner === teamId) {
                label = "Campeón · Copa Oro";
                isChamp = true;
            } else if (finGold.winner && (finGold.teamA === teamId || finGold.teamB === teamId)) {
                label = "Subcampeón · Copa Oro";
            } else if (finGold.teamA === teamId || finGold.teamB === teamId) {
                label = "Finalista · Copa Oro";
            } else if (finSilver.winner && finSilver.winner === teamId) {
                label = "Campeón · Copa Plata";
                isChamp = true;
            } else if (finSilver.winner && (finSilver.teamA === teamId || finSilver.teamB === teamId)) {
                label = "Subcampeón · Copa Plata";
            } else if (finSilver.teamA === teamId || finSilver.teamB === teamId) {
                label = "Finalista · Copa Plata";
            } else if ((res.sf1?.loser === teamId) || (res.sf2?.loser === teamId)) {
                label = "Semifinalista · Oro";
            } else if ((res.sp1?.loser === teamId) || (res.sp2?.loser === teamId)) {
                label = "Semifinalista · Plata";
            }

            badge.textContent = label;
            badge.classList.toggle("squad-card__stage--champ", isChamp);
        });
    };

    const renderAll = () => {
        renderFixtureStats();
        renderSquadStatuses();
        renderStage1();
        renderStage2();
        renderRanking();
        Object.assign(renderSigs, currentStateSigs());
    };

    // Firmas por sección: el auto-refresh solo redibuja lo que cambió (así no se pierde
    // el foco mientras alguien escribe sus marcadores ni se colapsa el ranking).
    const renderSigs = { stats: "", stage1: "", stage2: "", ranking: "" };
    const sigOf = (value) => {
        try {
            return JSON.stringify(value);
        } catch (_) {
            return "";
        }
    };
    const currentStateSigs = () => ({
        stats: sigOf([prodeStateStatus, serverState.matchStats || {}, serverState.results || {}, serverState.stage2Closed]),
        stage1: sigOf([serverState.stage1Open, serverState.results || {}]),
        stage2: sigOf([
            serverState.stage2Open,
            serverState.stage2Closed,
            serverState.stage1Open,
            serverState.results || {},
        ]),
        ranking: sigOf([
            serverState.leaderboard || [],
            serverState.stage1Open,
            serverState.stage2Closed,
            serverState.results || {},
        ]),
    });
    const renderAllIfChanged = () => {
        const sigs = currentStateSigs();
        if (sigs.stats !== renderSigs.stats) {
            renderFixtureStats();
            renderSquadStatuses();
            renderSigs.stats = sigs.stats;
        }
        if (sigs.stage1 !== renderSigs.stage1) {
            renderStage1();
            renderSigs.stage1 = sigs.stage1;
        }
        if (sigs.stage2 !== renderSigs.stage2) {
            renderStage2();
            renderSigs.stage2 = sigs.stage2;
        }
        if (sigs.ranking !== renderSigs.ranking) {
            renderRanking();
            renderSigs.ranking = sigs.ranking;
        }
    };

    let stateFetchInFlight = null;
    /** Descarga el estado público del Prode. Devuelve true si se actualizó. */
    const loadProdeState = async ({ silent = false } = {}) => {
        if (!SCRIPT_URL) {
            prodeStateStatus = "ready";
            if (!silent) renderAll();
            return false;
        }
        if (!stateFetchInFlight) {
            stateFetchInFlight = (async () => {
                try {
                    const res = await fetch(`${SCRIPT_URL}?action=prode`, { cache: "no-store" });
                    const data = await res.json().catch(() => ({}));
                    if (res.ok && data && data.ok && data.prode) {
                        serverState = data;
                        prodeStateStatus = "ready";
                        return true;
                    }
                } catch (_) { }
                if (prodeStateStatus === "loading") prodeStateStatus = "error";
                return false;
            })();
        }
        const pending = stateFetchInFlight;
        const ok = await pending;
        if (stateFetchInFlight === pending) stateFetchInFlight = null;
        if (ok) {
            applyDefaultProdeTab();
            if (silent) renderAllIfChanged();
            else renderAll();
        } else if (!silent && prodeStateStatus === "error") {
            renderAll();
        }
        return ok;
    };

    const AUTO_REFRESH_MS = 45000;
    let autoRefreshTimer = null;
    const startAutoRefresh = () => {
        if (autoRefreshTimer) clearInterval(autoRefreshTimer);
        autoRefreshTimer = setInterval(() => {
            if (document.hidden) return;
            loadProdeState({ silent: true });
        }, AUTO_REFRESH_MS);
        document.addEventListener("visibilitychange", () => {
            if (!document.hidden) loadProdeState({ silent: true });
        });
        window.addEventListener("pagehide", () => {
            if (autoRefreshTimer) clearInterval(autoRefreshTimer);
        });
    };

    rankingSearch?.addEventListener("input", renderRanking);
    rankingRefresh?.addEventListener("click", async () => {
        rankingRefresh.disabled = true;
        const ok = await loadProdeState();
        rankingRefresh.disabled = false;
        toast(ok ? "Tabla actualizada" : "No se pudo actualizar. Revisá tu conexión.");
    });

    renderBracketQf();
    renderAll();
    loadProdeState();
    startAutoRefresh();
}
initProde();
