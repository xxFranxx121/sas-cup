/**
 * SAS CUP 2026 · Receptor de inscripciones y Prode oficial (2 Etapas)
 * -------------------------------------------------------------------
 * - Inscripciones: guarda cada equipo en "Inscripciones" y archivos en Drive.
 * - Prode: guarda pronósticos inmutables en "Prode_Etapa1" y "Prode_Etapa2",
 *   lee los marcadores oficiales de "Resultados" y calcula el ranking en el servidor.
 *
 * Cómo actualizarlo: ver GUIA.md en esta misma carpeta.
 */

// Mail que recibe un aviso por cada inscripción nueva (opcional).
const NOTIFY_EMAIL = "";

// Cierres oficiales (hora Argentina UTC-3) verificados con el reloj del servidor de Google.
const STAGE1_CLOSE_ISO = "2026-12-26T17:45:00-03:00";
const STAGE2_CLOSE_ISO = "2026-12-27T17:45:00-03:00";

const SHEET_NAME = "Inscripciones";
const RESULTS_SHEET_NAME = "Resultados";
const STAGE1_SHEET_NAME = "Prode_Etapa1";
const STAGE2_SHEET_NAME = "Prode_Etapa2";
const PRODE_CACHE_KEY = "sascup_prode_v3";

// Seguridad del Prode: límite de intentos fallidos de PIN por @Instagram y etapa,
// y caracteres iniciales que Sheets podría interpretar como fórmula.
const PRODE_LOOKUP_MAX_FAILS = 5;
const PRODE_LOOKUP_FAIL_WINDOW_SEC = 15 * 60;
const PRODE_NAME_INVALID_START = /^[=+\-]/;

const BRACKET_PAIRS = {
  qf1: ["hermas", "atlas"],
  qf2: ["chanar", "philadelphia"],
  qf3: ["falta-envido", "el-clan"],
  qf4: ["la-roma", "cacn"],
};

const TEAM_LABELS = {
  hermas: "Hermas FC",
  atlas: "Atlas FC",
  chanar: "Semanal Chañar",
  philadelphia: "Philadelphia FC",
  "falta-envido": "Falta Envido FC",
  "el-clan": "El Clan SDE",
  "la-roma": "La Roma FC",
  cacn: "CACN",
};

const RESULTS_HEADERS = [
  "Clave",
  "Fase",
  "Equipo A",
  "Goles A",
  "Goles B",
  "Equipo B",
  "Penales (Equipo A / Equipo B)",
  "Estado",
];

const RESULTS_TEMPLATE = [
  ["qf1", "Cuartos 1 (Oro/Plata)", "hermas", "", "", "atlas", "", "Pendiente"],
  ["qf2", "Cuartos 2 (Oro/Plata)", "chanar", "", "", "philadelphia", "", "Pendiente"],
  ["qf3", "Cuartos 3 (Oro/Plata)", "falta-envido", "", "", "el-clan", "", "Pendiente"],
  ["qf4", "Cuartos 4 (Oro/Plata)", "la-roma", "", "", "cacn", "", "Pendiente"],
  ["sf1", "Semi 1 Copa Oro", "", "", "", "", "", "Pendiente"],
  ["sf2", "Semi 2 Copa Oro", "", "", "", "", "", "Pendiente"],
  ["final", "Gran Final Copa Oro", "", "", "", "", "", "Pendiente"],
  ["sp1", "Semi 1 Copa Plata", "", "", "", "", "", "Pendiente"],
  ["sp2", "Semi 2 Copa Plata", "", "", "", "", "", "Pendiente"],
  ["finalPlata", "Gran Final Copa Plata", "", "", "", "", "", "Pendiente"],
];

const STAGE1_HEADERS = [
  "Codigo",
  "Fecha",
  "Instagram",
  "Nombre",
  "PinHash",
  "QF1",
  "QF2",
  "QF3",
  "QF4",
];

const STAGE2_HEADERS = [
  "Codigo",
  "Fecha",
  "Instagram",
  "Nombre",
  "PinHash",
  "SF1",
  "SF2",
  "FinalOro",
  "SP1",
  "SP2",
  "FinalPlata",
];

const HEADERS = [
  "Fecha",
  "Equipo",
  "Instagram",
  "Delegado",
  "WhatsApp",
  "Logo",
  "Foto del equipo",
  "Comprobante seña",
  "Carpeta",
  "Estado seña",
];

const MAX_FILE_BYTES = 12 * 1024 * 1024;
const ALLOWED_TYPES = /^(image\/[a-z0-9.+-]+|application\/pdf|application\/octet-stream)$/i;

/**
 * PASO 1: ejecutá esta función para inicializar las hojas de Inscripciones y Prode.
 * Es seguro ejecutarla más de una vez (no borra datos existentes).
 */
function setup() {
  const props = PropertiesService.getScriptProperties();

  let ss;
  const savedSheetId = props.getProperty("SHEET_ID");
  if (savedSheetId) {
    ss = SpreadsheetApp.openById(savedSheetId);
  } else {
    ss = SpreadsheetApp.create("Inscripciones SAS CUP 2026");
    props.setProperty("SHEET_ID", ss.getId());
  }

  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.getSheets()[0];
    sheet.setName(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet
      .getRange(1, 1, 1, HEADERS.length)
      .setFontWeight("bold")
      .setBackground("#0b1a3a")
      .setFontColor("#ffffff");
    sheet.setFrozenRows(1);
    sheet.setColumnWidths(1, HEADERS.length, 170);

    const rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(["Pendiente", "Verificada", "Rechazada"], true)
      .build();
    sheet.getRange(2, HEADERS.length, 500, 1).setDataValidation(rule);
  }

  getOrCreateResultsSheet_(ss);
  const s1Sheet = getOrCreateProdeSheet_(ss, STAGE1_SHEET_NAME, STAGE1_HEADERS);
  const s2Sheet = getOrCreateProdeSheet_(ss, STAGE2_SHEET_NAME, STAGE2_HEADERS);
  repairDateFormattedPicks_(s1Sheet, STAGE1_HEADERS.length, 6);
  repairDateFormattedPicks_(s2Sheet, STAGE2_HEADERS.length, 6);
  invalidateProdeCache_();

  let folderId = props.getProperty("FOLDER_ID");
  if (!folderId) {
    const folder = DriveApp.createFolder("Inscripciones SAS CUP 2026");
    folderId = folder.getId();
    props.setProperty("FOLDER_ID", folderId);
  }

  Logger.log("✅ Listo");
  Logger.log("Planilla: " + ss.getUrl());
  Logger.log("Carpeta:  " + DriveApp.getFolderById(folderId).getUrl());
}

/** Responde a envíos de inscripción o prode. */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");

    // Honeypot anti-bots
    if (body.website) return json({ ok: true });

    if (body.action === "prode_stage1") {
      return handleProdeStage1_(body, lock);
    }
    if (body.action === "prode_stage2") {
      return handleProdeStage2_(body, lock);
    }
    if (body.action === "prode_lookup") {
      return handleProdeLookup_(body);
    }

    const teamName = clean(body.teamName, 60);
    const delegateName = clean(body.delegateName, 80);
    const whatsapp = clean(body.whatsapp, 20);
    const instagram = clean(body.instagram, 40).replace(/^@+/, "");
    const files = body.files || {};

    if (!teamName || !delegateName || !/^\+549\d{10}$/.test(whatsapp)) {
      return json({ ok: false, error: "Faltan datos obligatorios." });
    }
    if (!files.logo || !files.receipt) {
      return json({ ok: false, error: "Faltan el logo o el comprobante." });
    }

    const props = PropertiesService.getScriptProperties();
    const sheetId = props.getProperty("SHEET_ID");
    const rootId = props.getProperty("FOLDER_ID");
    if (!sheetId || !rootId) {
      return json({ ok: false, error: "El receptor no está configurado (ejecutá setup)." });
    }

    const now = new Date();
    const stamp = Utilities.formatDate(now, "America/Argentina/Buenos_Aires", "yyyy-MM-dd HH.mm");
    const folder = DriveApp.getFolderById(rootId).createFolder(stamp + " · " + teamName);

    const logoUrl = saveFile(folder, files.logo, "Logo - " + teamName);
    const photoUrl = files.photo ? saveFile(folder, files.photo, "Foto - " + teamName) : "";
    const receiptUrl = saveFile(folder, files.receipt, "Comprobante - " + teamName);

    lock.waitLock(20000);
    const sheet = SpreadsheetApp.openById(sheetId).getSheetByName(SHEET_NAME);
    sheet.appendRow([
      now,
      sheetSafeText_(teamName),
      instagram ? "https://instagram.com/" + instagram : "",
      sheetSafeText_(delegateName),
      "https://wa.me/" + whatsapp.replace("+", ""),
      logoUrl,
      photoUrl,
      receiptUrl,
      folder.getUrl(),
      "Pendiente",
    ]);
    SpreadsheetApp.flush();
    lock.releaseLock();

    if (NOTIFY_EMAIL) {
      MailApp.sendEmail({
        to: NOTIFY_EMAIL,
        subject: "🏆 Nueva inscripción SAS CUP 2026: " + teamName,
        htmlBody:
          "<h2>" + escapeHtml(teamName) + "</h2>" +
          "<p><b>Delegado:</b> " + escapeHtml(delegateName) + "<br>" +
          "<b>WhatsApp:</b> <a href='https://wa.me/" + whatsapp.replace("+", "") + "'>" + whatsapp + "</a><br>" +
          (instagram ? "<b>Instagram:</b> @" + escapeHtml(instagram) + "<br>" : "") +
          "<b>Comprobante:</b> <a href='" + receiptUrl + "'>ver</a><br>" +
          "<b>Carpeta:</b> <a href='" + folder.getUrl() + "'>abrir</a></p>",
      });
    }

    return json({ ok: true });
  } catch (err) {
    console.error(err);
    return json({ ok: false, error: "Error interno." });
  } finally {
    try { lock.releaseLock(); } catch (_) { }
  }
}

/** Devuelve estado del prode, resultados oficiales y ranking (?action=prode). */
function doGet(e) {
  const action = e && e.parameter && e.parameter.action;
  if (action === "prode") {
    try {
      return json(getProdeState_());
    } catch (err) {
      console.error(err);
      return json({ ok: false, error: "Error leyendo el prode." });
    }
  }
  return json({ ok: true, service: "SAS CUP 2026" });
}

/* ---------- Hojas del Prode ---------- */
function openWorkbook_() {
  const sheetId = PropertiesService.getScriptProperties().getProperty("SHEET_ID");
  if (!sheetId) throw new Error("Falta SHEET_ID (ejecutá setup).");
  return SpreadsheetApp.openById(sheetId);
}

function getOrCreateResultsSheet_(ss) {
  let sheet = ss.getSheetByName(RESULTS_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(RESULTS_SHEET_NAME);
    sheet.appendRow(RESULTS_HEADERS);
    sheet
      .getRange(1, 1, 1, RESULTS_HEADERS.length)
      .setFontWeight("bold")
      .setBackground("#0b1a3a")
      .setFontColor("#ffffff");
    sheet.setFrozenRows(1);
    sheet.getRange(2, 1, RESULTS_TEMPLATE.length, RESULTS_HEADERS.length).setValues(RESULTS_TEMPLATE);
    sheet.setColumnWidths(1, RESULTS_HEADERS.length, 155);

    const penRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(["Equipo A", "Equipo B"], true)
      .build();
    sheet.getRange(2, 7, RESULTS_TEMPLATE.length, 1).setDataValidation(penRule);

    const stateRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(["Pendiente", "Finalizado"], true)
      .build();
    sheet.getRange(2, 8, RESULTS_TEMPLATE.length, 1).setDataValidation(stateRule);
  }
  return sheet;
}

function getOrCreateProdeSheet_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    sheet
      .getRange(1, 1, 1, headers.length)
      .setFontWeight("bold")
      .setBackground("#0b1a3a")
      .setFontColor("#ffffff");
    sheet.setFrozenRows(1);
    sheet.setColumnWidths(1, headers.length, 145);
    sheet.getRange(2, 6, 999, headers.length - 5).setNumberFormat("@");
  } else if (sheet.getLastRow() <= 1) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
    sheet.getRange(2, 6, 999, headers.length - 5).setNumberFormat("@");
  }
  return sheet;
}

/** Convierte celdas que Sheets haya interpretado como fecha (ej: 4-2 -> 4 de feb) a texto plano. */
function repairDateFormattedPicks_(sheet, totalCols, pickStartCol) {
  if (!sheet) return;
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  const pickColsCount = totalCols - pickStartCol + 1;
  const range = sheet.getRange(2, pickStartCol, lastRow - 1, pickColsCount);
  const vals = range.getValues();
  const disps = range.getDisplayValues();
  let hasDates = false;
  const nextVals = vals.map((row, ri) =>
    row.map((cell, ci) => {
      const disp = String(disps[ri][ci] || "").trim();
      if (cell instanceof Date) {
        hasDates = true;
        return disp;
      }
      return cell === null || cell === undefined ? "" : String(cell);
    })
  );
  range.setNumberFormat("@");
  if (hasDates) {
    range.setValues(nextVals);
  }
}

function writeProdeRow_(sheet, rowNumber, rowValues, pickStartCol) {
  const pickColsCount = rowValues.length - pickStartCol + 1;
  sheet.getRange(rowNumber, pickStartCol, 1, pickColsCount).setNumberFormat("@");
  sheet.getRange(rowNumber, 1, 1, rowValues.length).setValues([rowValues]);
}

/* ---------- Validación y parseo de marcadores ---------- */
function parseScorePick_(pick, teamA, teamB) {
  if (!pick || typeof pick !== "object") return null;
  const a = Number(pick.a);
  const b = Number(pick.b);
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 || a > 20 || b > 20) {
    return null;
  }
  let pen = "";
  if (a === b) {
    const rawPen = clean(pick.pen, 32);
    if (rawPen !== teamA && rawPen !== teamB) return null;
    pen = rawPen;
  }
  const winner = a > b ? teamA : b > a ? teamB : pen;
  return { a, b, pen, winner };
}

function serializePick_(parsed) {
  return parsed.a + "-" + parsed.b + (parsed.pen ? " (pen: " + parsed.pen + ")" : "");
}

function deserializePick_(raw, teamA, teamB) {
  const m = String(raw || "").trim().match(/^(\d+)\s*-\s*(\d+)(?:\s*\(pen:\s*([a-z0-9-]+)\s*\))?$/i);
  if (!m) return null;
  const a = parseInt(m[1], 10);
  const b = parseInt(m[2], 10);
  const pen = m[3] || "";
  const winner = a > b ? teamA : b > a ? teamB : pen;
  return { a, b, pen, winner };
}

function normalizeInstagramKey_(raw) {
  let v = clean(raw, 60).toLowerCase();
  v = v.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "");
  v = v.split(/[/?#]/)[0].replace(/^@+/, "");
  if (!/^[a-z0-9._]{1,30}$/.test(v)) return "";
  return "@" + v;
}

function maskInstagram_(ig) {
  const h = String(ig || "").replace(/^@+/, "");
  if (!h) return "";
  if (h.length <= 2) return "@" + h[0] + "*";
  if (h.length <= 5) return "@" + h.slice(0, 2) + "*".repeat(h.length - 2);
  return "@" + h.slice(0, 2) + "*".repeat(Math.min(4, h.length - 4)) + h.slice(-2);
}

function roundToHundred_(counts) {
  const total = counts.reduce((s, n) => s + n, 0);
  if (!total) return counts.map(() => 0);
  const raw = counts.map((n) => (n / total) * 100);
  const floored = raw.map((v) => Math.floor(v));
  let rem = 100 - floored.reduce((s, v) => s + v, 0);
  const order = raw
    .map((v, idx) => ({ idx, frac: v - floored[idx] }))
    .sort((x, y) => y.frac - x.frac);
  for (let i = 0; i < order.length && rem > 0; i++, rem--) {
    floored[order[i].idx]++;
  }
  return floored;
}

function hashPin_(rawPin) {
  const pin = String(rawPin || "").trim();
  if (!/^\d{4}$/.test(pin)) return "";
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, "sascup26:" + pin);
  return digest
    .map((b) => {
      const v = b < 0 ? b + 256 : b;
      return v.toString(16).padStart(2, "0");
    })
    .join("");
}

function resolveTeamInput_(val, teamA, teamB) {
  const s = String(val || "").trim();
  if (!s) return "";
  const low = s.toLowerCase();
  if (low === "equipo a" || low === "a" || s === teamA || (TEAM_LABELS[teamA] && TEAM_LABELS[teamA].toLowerCase() === low)) {
    return teamA;
  }
  if (low === "equipo b" || low === "b" || s === teamB || (TEAM_LABELS[teamB] && TEAM_LABELS[teamB].toLowerCase() === low)) {
    return teamB;
  }
  return "";
}

function readOfficialResults_(ss) {
  const sheet = getOrCreateResultsSheet_(ss);
  const rows = sheet.getRange(2, 1, RESULTS_TEMPLATE.length, RESULTS_HEADERS.length).getValues();
  const byKey = {};

  for (let i = 0; i < rows.length; i++) {
    const key = clean(rows[i][0], 20);
    if (!key) continue;
    byKey[key] = {
      rowIndex: i + 2,
      key: key,
      teamA: clean(rows[i][2], 32),
      rawA: rows[i][3],
      rawB: rows[i][4],
      teamB: clean(rows[i][5], 32),
      rawPen: rows[i][6],
      done: clean(rows[i][7], 20).toLowerCase() === "finalizado",
    };
  }

  const parsed = {};
  const parseNode = (key, fallbackA, fallbackB) => {
    const r = byKey[key] || { teamA: fallbackA || "", teamB: fallbackB || "", done: false };
    const teamA = r.teamA || fallbackA || "";
    const teamB = r.teamB || fallbackB || "";
    const a = r.rawA === "" || r.rawA === null || r.rawA === undefined ? null : Number(r.rawA);
    const b = r.rawB === "" || r.rawB === null || r.rawB === undefined ? null : Number(r.rawB);
    const validScores = Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b >= 0;
    let pen = "";
    if (validScores && a === b) {
      pen = resolveTeamInput_(r.rawPen, teamA, teamB);
    }
    const finished = Boolean(r.done && teamA && teamB && validScores && (a !== b || pen));
    const winner = finished ? (a > b ? teamA : b > a ? teamB : pen) : "";
    const loser = finished ? (winner === teamA ? teamB : teamA) : "";
    parsed[key] = { key, teamA, teamB, a: validScores ? a : null, b: validScores ? b : null, pen, finished, winner, loser };
    return parsed[key];
  };

  const qf1 = parseNode("qf1", BRACKET_PAIRS.qf1[0], BRACKET_PAIRS.qf1[1]);
  const qf2 = parseNode("qf2", BRACKET_PAIRS.qf2[0], BRACKET_PAIRS.qf2[1]);
  const qf3 = parseNode("qf3", BRACKET_PAIRS.qf3[0], BRACKET_PAIRS.qf3[1]);
  const qf4 = parseNode("qf4", BRACKET_PAIRS.qf4[0], BRACKET_PAIRS.qf4[1]);

  const sf1 = parseNode("sf1", qf1.winner, qf2.winner);
  const sf2 = parseNode("sf2", qf3.winner, qf4.winner);
  const finalOro = parseNode("final", sf1.winner, sf2.winner);

  const sp1 = parseNode("sp1", qf1.loser, qf2.loser);
  const sp2 = parseNode("sp2", qf3.loser, qf4.loser);
  const finalPlata = parseNode("finalPlata", sp1.winner, sp2.winner);

  // Autocompleta los equipos en la hoja Resultados apenas están definidos los cruces
  ["sf1", "sf2", "final", "sp1", "sp2", "finalPlata"].forEach((k) => {
    const row = byKey[k];
    const node = parsed[k];
    if (row && node.teamA && node.teamB && (!row.teamA || !row.teamB)) {
      sheet.getRange(row.rowIndex, 3).setValue(node.teamA);
      sheet.getRange(row.rowIndex, 6).setValue(node.teamB);
    }
  });

  const allQFsFinished = qf1.finished && qf2.finished && qf3.finished && qf4.finished;
  return { matches: parsed, allQFsFinished };
}

/* ---------- Envíos, edición y recuperación Etapa 1 y Etapa 2 ---------- */
function normalizeNameKey_(raw) {
  return clean(raw, 40)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function findPlayerRowByInstagram_(sheet, igKey) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  const range = sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn());
  const values = range.getValues();
  const displayValues = range.getDisplayValues();
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][2]).trim().toLowerCase() === igKey) {
      return { rowNumber: i + 2, row: values[i], displayRow: displayValues[i] };
    }
  }
  return null;
}

function isNameUsedByOtherPlayer_(sheets, nameKey, ownIgKey) {
  if (!nameKey) return false;
  for (let s = 0; s < sheets.length; s++) {
    const sheet = sheets[s];
    if (!sheet) continue;
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) continue;
    const rows = sheet.getRange(2, 3, lastRow - 1, 2).getValues(); // Col C (Instagram), Col D (Nombre)
    for (let i = 0; i < rows.length; i++) {
      const rowIg = normalizeInstagramKey_(rows[i][0]);
      const rowName = normalizeNameKey_(rows[i][1]);
      if (rowName && rowName === nameKey && rowIg && rowIg !== ownIgKey) {
        return true;
      }
    }
  }
  return false;
}

function prodeNameError_(name) {
  if (!name || name.length < 2) return "Ingresá tu nombre o apodo.";
  if (PRODE_NAME_INVALID_START.test(name)) return "El nombre o apodo no puede empezar con =, + o -.";
  return "";
}

function lookupFailKey_(stage, igKey) {
  return "prode_lookup_fail_" + stage + "_" + encodeURIComponent(igKey);
}

function registerLookupFailure_(cache, key, currentCount) {
  try {
    cache.put(key, String(currentCount + 1), PRODE_LOOKUP_FAIL_WINDOW_SEC);
  } catch (_) { }
}

function handleProdeLookup_(body) {
  const stage = Number(body.stage) === 2 ? 2 : 1;
  const igKey = normalizeInstagramKey_(body.instagram);
  const pinHash = hashPin_(body.pin);

  if (!igKey) return json({ ok: false, error: "Ingresá tu usuario de Instagram válido." });
  if (!pinHash) return json({ ok: false, error: "El PIN debe tener exactamente 4 números." });

  // Límite de intentos fallidos por @Instagram y etapa (anti fuerza bruta del PIN).
  const cache = CacheService.getScriptCache();
  const failKey = lookupFailKey_(stage, igKey);
  let failCount = 0;
  try {
    failCount = Number(cache.get(failKey) || 0) || 0;
  } catch (_) { }
  if (failCount >= PRODE_LOOKUP_MAX_FAILS) {
    return json({
      ok: false,
      error: "Demasiados intentos fallidos. Por seguridad, esperá 15 minutos antes de volver a intentar o escribinos por DM a @sascupoficial.",
    });
  }

  const ss = openWorkbook_();
  const sheetName = stage === 2 ? STAGE2_SHEET_NAME : STAGE1_SHEET_NAME;
  const headers = stage === 2 ? STAGE2_HEADERS : STAGE1_HEADERS;
  const sheet = getOrCreateProdeSheet_(ss, sheetName, headers);
  const existing = findPlayerRowByInstagram_(sheet, igKey);

  if (!existing) {
    registerLookupFailure_(cache, failKey, failCount);
    return json({ ok: false, error: "No encontramos un prode con ese Instagram en la Etapa " + stage + "." });
  }
  const storedHash = String(existing.row[4]).trim();
  if (!storedHash) {
    return json({
      ok: false,
      error: "Tu PIN fue reseteado por la organización. Volvé a enviar el formulario para elegir uno nuevo.",
    });
  }
  if (storedHash !== pinHash) {
    registerLookupFailure_(cache, failKey, failCount);
    return json({ ok: false, error: "El PIN de 4 dígitos no coincide con ese Instagram." });
  }
  try {
    cache.remove(failKey);
  } catch (_) { }

  let picks = {};
  const dRow = existing.displayRow || existing.row;
  if (stage === 1) {
    picks = {
      qf1: deserializePick_(dRow[5], BRACKET_PAIRS.qf1[0], BRACKET_PAIRS.qf1[1]),
      qf2: deserializePick_(dRow[6], BRACKET_PAIRS.qf2[0], BRACKET_PAIRS.qf2[1]),
      qf3: deserializePick_(dRow[7], BRACKET_PAIRS.qf3[0], BRACKET_PAIRS.qf3[1]),
      qf4: deserializePick_(dRow[8], BRACKET_PAIRS.qf4[0], BRACKET_PAIRS.qf4[1]),
    };
  } else {
    const official = readOfficialResults_(ss);
    const m = official.matches;
    const sf1 = deserializePick_(dRow[5], m.sf1.teamA, m.sf1.teamB);
    const sf2 = deserializePick_(dRow[6], m.sf2.teamA, m.sf2.teamB);
    const sp1 = deserializePick_(dRow[8], m.sp1.teamA, m.sp1.teamB);
    const sp2 = deserializePick_(dRow[9], m.sp2.teamA, m.sp2.teamB);
    picks = {
      sf1,
      sf2,
      final: sf1 && sf2 ? deserializePick_(dRow[7], sf1.winner, sf2.winner) : null,
      sp1,
      sp2,
      finalPlata: sp1 && sp2 ? deserializePick_(dRow[10], sp1.winner, sp2.winner) : null,
    };
  }

  return json({
    ok: true,
    found: true,
    stage: stage,
    receipt: {
      stage: stage,
      code: clean(existing.row[0], 20),
      submittedAt: existing.row[1] instanceof Date ? existing.row[1].toISOString() : "",
      name: clean(existing.row[3], 40),
      instagram: igKey,
      picks: picks,
    },
  });
}

function handleProdeStage1_(body, lock) {
  const now = new Date();
  if (now.getTime() >= new Date(STAGE1_CLOSE_ISO).getTime()) {
    return json({ ok: false, error: "La Etapa 1 ya cerró (17:45 hs)." });
  }

  const name = clean(body.name, 40);
  const igKey = normalizeInstagramKey_(body.instagram);
  const pinHash = hashPin_(body.pin);
  const picks = body.picks || {};

  const nameError = prodeNameError_(name);
  if (nameError) return json({ ok: false, error: nameError });
  if (!igKey) return json({ ok: false, error: "Ingresá un usuario de Instagram válido." });
  if (!pinHash) return json({ ok: false, error: "Elegí un PIN de 4 números para poder editar." });

  const qf1 = parseScorePick_(picks.qf1, BRACKET_PAIRS.qf1[0], BRACKET_PAIRS.qf1[1]);
  const qf2 = parseScorePick_(picks.qf2, BRACKET_PAIRS.qf2[0], BRACKET_PAIRS.qf2[1]);
  const qf3 = parseScorePick_(picks.qf3, BRACKET_PAIRS.qf3[0], BRACKET_PAIRS.qf3[1]);
  const qf4 = parseScorePick_(picks.qf4, BRACKET_PAIRS.qf4[0], BRACKET_PAIRS.qf4[1]);
  if (!qf1 || !qf2 || !qf3 || !qf4) {
    return json({ ok: false, error: "Completá los 4 marcadores (y desempate por penales si hay empate)." });
  }

  lock.waitLock(15000);
  const ss = openWorkbook_();
  const sheet = getOrCreateProdeSheet_(ss, STAGE1_SHEET_NAME, STAGE1_HEADERS);
  const s2Sheet = getOrCreateProdeSheet_(ss, STAGE2_SHEET_NAME, STAGE2_HEADERS);
  if (isNameUsedByOtherPlayer_([sheet, s2Sheet], normalizeNameKey_(name), igKey)) {
    lock.releaseLock();
    return json({
      ok: false,
      error: "Ese nombre o apodo ya está en uso por otro participante. Elegí otro distinto.",
    });
  }
  const existing = findPlayerRowByInstagram_(sheet, igKey);

  let code;
  let updated = false;
  if (existing) {
    const storedHash = String(existing.row[4]).trim();
    if (storedHash && storedHash !== pinHash) {
      lock.releaseLock();
      return json({
        ok: false,
        error: "Ese @Instagram ya tiene un prode cargado. Ingresá el PIN correcto de 4 dígitos para editarlo (o escribinos por DM a @sascupoficial si lo olvidaste).",
      });
    }
    code = clean(existing.row[0], 20);
    updated = true;
    writeProdeRow_(sheet, existing.rowNumber, [
      code,
      now,
      igKey,
      name,
      pinHash,
      serializePick_(qf1),
      serializePick_(qf2),
      serializePick_(qf3),
      serializePick_(qf4),
    ], 6);
  } else {
    const nextNum = Math.max(1, sheet.getLastRow());
    code = "P1-" + String(nextNum).padStart(3, "0");
    writeProdeRow_(sheet, sheet.getLastRow() + 1, [
      code,
      now,
      igKey,
      name,
      pinHash,
      serializePick_(qf1),
      serializePick_(qf2),
      serializePick_(qf3),
      serializePick_(qf4),
    ], 6);
  }
  SpreadsheetApp.flush();
  invalidateProdeCache_();
  lock.releaseLock();

  const state = getProdeState_();
  state.receipt = {
    stage: 1,
    code: code,
    updated: updated,
    submittedAt: now.toISOString(),
    name: name,
    instagram: igKey,
  };
  return json(state);
}

function handleProdeStage2_(body, lock) {
  const now = new Date();
  if (now.getTime() >= new Date(STAGE2_CLOSE_ISO).getTime()) {
    return json({ ok: false, error: "La Etapa 2 ya cerró (17:45 hs)." });
  }

  const ss = openWorkbook_();
  const official = readOfficialResults_(ss);
  if (!official.allQFsFinished) {
    return json({ ok: false, error: "La Etapa 2 se habilita cuando terminen los Cuartos de final." });
  }

  const igKey = normalizeInstagramKey_(body.instagram);
  const pinHash = hashPin_(body.pin);
  const rawName = clean(body.name, 40);
  const picks = body.picks || {};

  if (!igKey) return json({ ok: false, error: "Ingresá tu usuario de Instagram válido." });
  if (!pinHash) return json({ ok: false, error: "Ingresá tu PIN de 4 números." });

  const m = official.matches;
  const sf1 = parseScorePick_(picks.sf1, m.sf1.teamA, m.sf1.teamB);
  const sf2 = parseScorePick_(picks.sf2, m.sf2.teamA, m.sf2.teamB);
  const sp1 = parseScorePick_(picks.sp1, m.sp1.teamA, m.sp1.teamB);
  const sp2 = parseScorePick_(picks.sp2, m.sp2.teamA, m.sp2.teamB);
  if (!sf1 || !sf2 || !sp1 || !sp2) {
    return json({ ok: false, error: "Completá las 4 semifinales (y penales si hay empate)." });
  }

  const finalOro = parseScorePick_(picks.final, sf1.winner, sf2.winner);
  const finalPlata = parseScorePick_(picks.finalPlata, sp1.winner, sp2.winner);
  if (!finalOro || !finalPlata) {
    return json({ ok: false, error: "Completá las 2 finales (Oro y Plata) con tus ganadores de Semis." });
  }

  lock.waitLock(15000);
  const s1Sheet = getOrCreateProdeSheet_(ss, STAGE1_SHEET_NAME, STAGE1_HEADERS);
  const s2Sheet = getOrCreateProdeSheet_(ss, STAGE2_SHEET_NAME, STAGE2_HEADERS);

  const existingS1 = findPlayerRowByInstagram_(s1Sheet, igKey);
  const storedS1Hash = existingS1 ? String(existingS1.row[4]).trim() : "";
  if (existingS1 && storedS1Hash && storedS1Hash !== pinHash) {
    lock.releaseLock();
    return json({
      ok: false,
      error: "El PIN no coincide con el que usaste en Cuartos para " + igKey + " (si lo olvidaste, escribinos por DM a @sascupoficial).",
    });
  }

  const existingS2 = findPlayerRowByInstagram_(s2Sheet, igKey);
  const storedS2Hash = existingS2 ? String(existingS2.row[4]).trim() : "";
  if (existingS2 && storedS2Hash && storedS2Hash !== pinHash) {
    lock.releaseLock();
    return json({
      ok: false,
      error: "Ese @Instagram ya tiene Semis y Finales cargadas. Ingresá el PIN correcto de 4 dígitos para editar (o escribinos por DM a @sascupoficial).",
    });
  }

  const name = rawName.length >= 2 ? rawName : (existingS2 ? clean(existingS2.row[3], 40) : (existingS1 ? clean(existingS1.row[3], 40) : ""));
  const nameError = prodeNameError_(name);
  if (nameError) {
    lock.releaseLock();
    return json({ ok: false, error: nameError });
  }
  if (isNameUsedByOtherPlayer_([s1Sheet, s2Sheet], normalizeNameKey_(name), igKey)) {
    lock.releaseLock();
    return json({
      ok: false,
      error: "Ese nombre o apodo ya está en uso por otro participante. Elegí otro distinto.",
    });
  }

  let code;
  let updated = false;
  if (existingS2) {
    code = clean(existingS2.row[0], 20);
    updated = true;
    writeProdeRow_(s2Sheet, existingS2.rowNumber, [
      code,
      now,
      igKey,
      name,
      pinHash,
      serializePick_(sf1),
      serializePick_(sf2),
      serializePick_(finalOro),
      serializePick_(sp1),
      serializePick_(sp2),
      serializePick_(finalPlata),
    ], 6);
  } else {
    const nextNum = Math.max(1, s2Sheet.getLastRow());
    code = "P2-" + String(nextNum).padStart(3, "0");
    writeProdeRow_(s2Sheet, s2Sheet.getLastRow() + 1, [
      code,
      now,
      igKey,
      name,
      pinHash,
      serializePick_(sf1),
      serializePick_(sf2),
      serializePick_(finalOro),
      serializePick_(sp1),
      serializePick_(sp2),
      serializePick_(finalPlata),
    ], 6);
  }
  if (existingS1 && !storedS1Hash) {
    s1Sheet.getRange(existingS1.rowNumber, 5).setValue(pinHash);
  }
  SpreadsheetApp.flush();
  invalidateProdeCache_();
  lock.releaseLock();

  const state = getProdeState_();
  state.receipt = {
    stage: 2,
    code: code,
    updated: updated,
    submittedAt: now.toISOString(),
    name: name,
    instagram: igKey,
  };
  return json(state);
}

/* ---------- Cálculo de puntaje y ranking ---------- */
function scoreStandardMatch_(pred, real) {
  if (!pred || !real || !real.finished) return { points: 0, exact: 0 };
  const predDiff = pred.a - pred.b;
  const realDiff = real.a - real.b;
  const sameOutcome =
    (predDiff > 0 && realDiff > 0) ||
    (predDiff < 0 && realDiff < 0) ||
    (predDiff === 0 && realDiff === 0);

  let points = sameOutcome ? 3 : 0;
  let exact = 0;
  if (pred.a === real.a && pred.b === real.b) {
    points += 2;
    exact = 1;
  }
  if (realDiff === 0 && predDiff === 0 && pred.pen && pred.pen === real.winner) {
    points += 1;
  }
  return { points, exact };
}

function scoreFinalMatch_(pred, predTeamA, predTeamB, real) {
  if (!pred || !real || !real.finished) return { points: 0, exact: 0 };
  let points = 0;
  let exact = 0;

  if (pred.winner && pred.winner === real.winner) {
    points += 5; // Campeón acertado (Oro o Plata)
  }

  const sameMatchup =
    (predTeamA === real.teamA && predTeamB === real.teamB) ||
    (predTeamA === real.teamB && predTeamB === real.teamA);

  if (sameMatchup) {
    const oriented = predTeamA === real.teamA ? pred : { a: pred.b, b: pred.a, pen: pred.pen, winner: pred.winner };
    const res = scoreStandardMatch_(oriented, real);
    points += res.points;
    exact += res.exact;
  }
  return { points, exact };
}

function invalidateProdeCache_() {
  try {
    CacheService.getScriptCache().remove(PRODE_CACHE_KEY);
  } catch (_) { }
}

/** Opcional: ejecutala desde el editor si querés refrescar el ranking al instante tras cargar un resultado. */
function limpiarCacheProde() {
  invalidateProdeCache_();
}

function officialResultsFingerprint_(official) {
  const m = official.matches || {};
  const parts = [official.allQFsFinished ? "1" : "0"];
  Object.keys(m)
    .sort()
    .forEach((k) => {
      const x = m[k];
      parts.push([k, x.teamA, x.teamB, x.a, x.b, x.pen, x.finished ? 1 : 0, x.winner].join("|"));
    });
  return parts.join(";");
}

function getProdeState_() {
  const now = new Date();
  const stage1CloseMs = new Date(STAGE1_CLOSE_ISO).getTime();
  const stage2CloseMs = new Date(STAGE2_CLOSE_ISO).getTime();
  const stage1Open = now.getTime() < stage1CloseMs;
  const stage2Closed = now.getTime() >= stage2CloseMs;

  // Los resultados oficiales son solo 10 filas: se leen siempre para poder invalidar
  // la caché apenas el organizador los cambia o se habilitan las semifinales.
  const ss = openWorkbook_();
  const official = readOfficialResults_(ss);
  const m = official.matches;
  const stage2Open = official.allQFsFinished && !stage2Closed;
  const resultsFingerprint = officialResultsFingerprint_(official);

  const cache = CacheService.getScriptCache();
  const cachedStr = cache.get(PRODE_CACHE_KEY);
  if (cachedStr) {
    try {
      const cached = JSON.parse(cachedStr);
      // Reutiliza la caché solo si nada relevante cambió desde que se guardó.
      if (
        cached.stage1Open === stage1Open &&
        cached.stage2Closed === stage2Closed &&
        cached.stage2Open === stage2Open &&
        cached.allQFsFinished === official.allQFsFinished &&
        cached.resultsFingerprint === resultsFingerprint
      ) {
        delete cached.resultsFingerprint;
        cached.serverNow = now.toISOString();
        return cached;
      }
    } catch (_) { }
  }

  const s1Sheet = getOrCreateProdeSheet_(ss, STAGE1_SHEET_NAME, STAGE1_HEADERS);
  const s2Sheet = getOrCreateProdeSheet_(ss, STAGE2_SHEET_NAME, STAGE2_HEADERS);

  const players = {};
  const ensurePlayer = (igKey, name, dateObj) => {
    if (!players[igKey]) {
      players[igKey] = {
        name: name,
        firstTimestamp: dateObj instanceof Date ? dateObj.getTime() : Date.now(),
        submittedAt: dateObj instanceof Date ? dateObj.toISOString() : "",
        code1: "",
        code2: "",
        hasStage1: false,
        hasStage2: false,
        s1: null,
        s2: null,
      };
    } else {
      if (name && !players[igKey].name) players[igKey].name = name;
      if (dateObj instanceof Date && dateObj.getTime() < players[igKey].firstTimestamp) {
        players[igKey].firstTimestamp = dateObj.getTime();
        players[igKey].submittedAt = dateObj.toISOString();
      }
    }
    return players[igKey];
  };

  const s1Range = s1Sheet.getLastRow() >= 2 ? s1Sheet.getRange(2, 1, s1Sheet.getLastRow() - 1, STAGE1_HEADERS.length) : null;
  const s1Rows = s1Range ? s1Range.getValues() : [];
  const s1Disps = s1Range ? s1Range.getDisplayValues() : [];
  for (let i = 0; i < s1Rows.length; i++) {
    const r = s1Rows[i];
    const dr = s1Disps[i] || r;
    const igKey = normalizeInstagramKey_(r[2]);
    if (!igKey) continue;
    const pl = ensurePlayer(igKey, clean(r[3], 40), r[1]);
    pl.hasStage1 = true;
    pl.code1 = clean(r[0], 20);
    pl.s1 = {
      qf1: deserializePick_(dr[5], BRACKET_PAIRS.qf1[0], BRACKET_PAIRS.qf1[1]),
      qf2: deserializePick_(dr[6], BRACKET_PAIRS.qf2[0], BRACKET_PAIRS.qf2[1]),
      qf3: deserializePick_(dr[7], BRACKET_PAIRS.qf3[0], BRACKET_PAIRS.qf3[1]),
      qf4: deserializePick_(dr[8], BRACKET_PAIRS.qf4[0], BRACKET_PAIRS.qf4[1]),
    };
  }

  const s2Range = s2Sheet.getLastRow() >= 2 ? s2Sheet.getRange(2, 1, s2Sheet.getLastRow() - 1, STAGE2_HEADERS.length) : null;
  const s2Rows = s2Range ? s2Range.getValues() : [];
  const s2Disps = s2Range ? s2Range.getDisplayValues() : [];
  for (let i = 0; i < s2Rows.length; i++) {
    const r = s2Rows[i];
    const dr = s2Disps[i] || r;
    const igKey = normalizeInstagramKey_(r[2]);
    if (!igKey) continue;
    const pl = ensurePlayer(igKey, clean(r[3], 40), r[1]);
    pl.hasStage2 = true;
    pl.code2 = clean(r[0], 20);
    const sf1 = deserializePick_(dr[5], m.sf1.teamA, m.sf1.teamB);
    const sf2 = deserializePick_(dr[6], m.sf2.teamA, m.sf2.teamB);
    const sp1 = deserializePick_(dr[8], m.sp1.teamA, m.sp1.teamB);
    const sp2 = deserializePick_(dr[9], m.sp2.teamA, m.sp2.teamB);
    const finalOro = sf1 && sf2 ? deserializePick_(dr[7], sf1.winner, sf2.winner) : null;
    const finalPlata = sp1 && sp2 ? deserializePick_(dr[10], sp1.winner, sp2.winner) : null;
    pl.s2 = { sf1, sf2, final: finalOro, sp1, sp2, finalPlata };
  }

  const leaderboard = Object.keys(players).map((igKey) => {
    const pl = players[igKey];
    let stage1Points = 0;
    let stage2Points = 0;
    let exacts = 0;
    const breakdown = {};

    if (pl.s1) {
      ["qf1", "qf2", "qf3", "qf4"].forEach((k) => {
        const res = scoreStandardMatch_(pl.s1[k], m[k]);
        stage1Points += res.points;
        exacts += res.exact;
        if (m[k].finished) breakdown[k] = res.points;
      });
    }

    if (pl.s2) {
      ["sf1", "sf2", "sp1", "sp2"].forEach((k) => {
        const res = scoreStandardMatch_(pl.s2[k], m[k]);
        stage2Points += res.points;
        exacts += res.exact;
        if (m[k].finished) breakdown[k] = res.points;
      });
      if (pl.s2.sf1 && pl.s2.sf2 && pl.s2.final) {
        const resO = scoreFinalMatch_(pl.s2.final, pl.s2.sf1.winner, pl.s2.sf2.winner, m.final);
        stage2Points += resO.points;
        exacts += resO.exact;
        if (m.final.finished) breakdown.final = resO.points;
      }
      if (pl.s2.sp1 && pl.s2.sp2 && pl.s2.finalPlata) {
        const resP = scoreFinalMatch_(pl.s2.finalPlata, pl.s2.sp1.winner, pl.s2.sp2.winner, m.finalPlata);
        stage2Points += resP.points;
        exacts += resP.exact;
        if (m.finalPlata.finished) breakdown.finalPlata = resP.points;
      }
    }

    return {
      name: pl.name,
      points: stage1Points + stage2Points,
      stage1Points: stage1Points,
      stage2Points: stage2Points,
      exacts: exacts,
      hasStage1: pl.hasStage1,
      hasStage2: pl.hasStage2,
      submittedAt: pl.submittedAt,
      // Auditoría pública: solo expone los pronósticos cuando ya cerró la instancia correspondiente
      stage1Picks: !stage1Open ? pl.s1 : null,
      stage2Picks: stage2Closed ? pl.s2 : null,
      breakdown: !stage1Open ? breakdown : null,
    };
  });

  leaderboard.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.exacts !== a.exacts) return b.exacts - a.exacts;
    return String(a.name || "").localeCompare(String(b.name || ""));
  });

  const rawStats = {};
  const initStat = (k) => {
    if (!rawStats[k]) rawStats[k] = { a: 0, draw: 0, b: 0, total: 0 };
    return rawStats[k];
  };
  const tallyStat = (k, pick) => {
    if (!pick) return;
    const st = initStat(k);
    if (pick.a > pick.b) st.a++;
    else if (pick.b > pick.a) st.b++;
    else st.draw++;
    st.total++;
  };

  Object.keys(players).forEach((igKey) => {
    const pl = players[igKey];
    if (pl.s1) {
      ["qf1", "qf2", "qf3", "qf4"].forEach((k) => tallyStat(k, pl.s1[k]));
    }
    if (pl.s2) {
      ["sf1", "sf2", "sp1", "sp2"].forEach((k) => tallyStat(k, pl.s2[k]));
    }
  });

  // Solo expone porcentajes agregados (sin cantidades absolutas de votos ni total de participantes)
  const matchStats = {};
  Object.keys(rawStats).forEach((k) => {
    const st = rawStats[k];
    const pcts = roundToHundred_([st.a, st.draw, st.b]);
    matchStats[k] = {
      a: pcts[0],
      draw: pcts[1],
      b: pcts[2],
      hasVotes: st.total > 0,
    };
  });

  const payload = {
    ok: true,
    prode: true,
    serverNow: now.toISOString(),
    stage1Close: STAGE1_CLOSE_ISO,
    stage2Close: STAGE2_CLOSE_ISO,
    stage1Open: stage1Open,
    stage2Open: stage2Open,
    stage2Closed: stage2Closed,
    allQFsFinished: official.allQFsFinished,
    results: m,
    matchStats: matchStats,
    leaderboard: leaderboard,
  };

  try {
    cache.put(
      PRODE_CACHE_KEY,
      JSON.stringify(Object.assign({}, payload, { resultsFingerprint: resultsFingerprint })),
      45
    );
  } catch (_) { }

  return payload;
}

/* ---------- Helpers ---------- */
function saveFile(folder, file, baseName) {
  if (!file || !file.data) return "";
  const type = String(file.type || "application/octet-stream");
  if (!ALLOWED_TYPES.test(type)) throw new Error("Tipo de archivo no permitido: " + type);

  const bytes = Utilities.base64Decode(file.data);
  if (bytes.length > MAX_FILE_BYTES) throw new Error("Archivo demasiado grande");

  const ext = (String(file.name || "").match(/\.[a-z0-9]{2,5}$/i) || [""])[0];
  const blob = Utilities.newBlob(bytes, type, baseName + ext);
  return folder.createFile(blob).getUrl();
}

function clean(value, max) {
  return String(value || "").replace(/[\u0000-\u001F]/g, "").trim().slice(0, max);
}

/** Prefija con apóstrofo los textos que Sheets podría evaluar como fórmula (solo para celdas). */
function sheetSafeText_(value) {
  const s = String(value || "");
  return /^[=+\-]/.test(s) ? "'" + s : s;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
