/**
 * Email Memo backend
 * - Password check (Script Property: MEMO_PASSWORD)
 * - Saved memo expires 60 minutes after saving
 * - After a successful copy, the frontend can shorten expiry to 5 minutes
 * - Fixed clears at 08:00 and 19:00 Hong Kong time (checked every 15 minutes,
 *   so the clear happens within 15 minutes after those times)
 *
 * One-time setup:
 * 1. Project Settings > Script Properties > add MEMO_PASSWORD
 * 2. Run setupTriggers() once and approve the permissions
 * 3. Deploy > Manage deployments > edit > New version > Deploy
 *    (keep the same web app URL; access: Anyone)
 */

var SHEET_NAME = 'EmailMemo';
var EXPIRY_MINUTES = 60;
var COPY_EXPIRY_MINUTES = 5;
var MAX_TEXT_LENGTH = 45000;
var FIXED_CLEAR_TIMES = [8 * 60, 19 * 60]; // minutes after midnight, Hong Kong time

function doGet() {
  return json_({ ok: false, error: 'method_not_allowed' });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var body = {};
    try {
      body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    } catch (err) {
      return json_({ ok: false, error: 'bad_request' });
    }

    if (!checkPassword_(body.password)) {
      Utilities.sleep(1500);
      return json_({ ok: false, error: 'unauthorized' });
    }

    var sheet = getSheet_();
    cleanupExpired_(sheet);

    if (body.action === 'load') {
      return json_(readMemo_(sheet));
    }

    if (body.action === 'save') {
      var text = String(body.text || '');
      if (text.length > MAX_TEXT_LENGTH) {
        return json_({ ok: false, error: 'too_long', maxLength: MAX_TEXT_LENGTH });
      }
      var now = new Date();
      var expiresAt = new Date(now.getTime() + EXPIRY_MINUTES * 60 * 1000);
      var version = Utilities.getUuid();
      sheet.getRange(2, 1, 1, 4).setValues([[text, expiresAt.toISOString(), now.toISOString(), version]]);
      return json_({
        ok: true,
        text: text,
        expiresAt: expiresAt.toISOString(),
        updatedAt: now.toISOString(),
        version: version
      });
    }

    if (body.action === 'clear') {
      clearMemo_(sheet);
      return json_({ ok: true, text: '', expiresAt: null, version: null });
    }

    if (body.action === 'copyExpire') {
      var current = readMemo_(sheet);
      if (current.ok && current.version && body.version === current.version && current.expiresAt) {
        var sooner = new Date(Date.now() + COPY_EXPIRY_MINUTES * 60 * 1000);
        if (sooner.getTime() < new Date(current.expiresAt).getTime()) {
          sheet.getRange(2, 2).setValue(sooner.toISOString());
          current.expiresAt = sooner.toISOString();
        }
      }
      return json_(current);
    }

    return json_({ ok: false, error: 'unknown_action' });
  } catch (err) {
    return json_({ ok: false, error: 'server_error', message: String(err && err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

/** Run this once from the Apps Script editor. */
function setupTriggers() {
  getSheet_();
  var handlers = ['scheduledCheck'];
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (handlers.indexOf(trigger.getHandlerFunction()) !== -1) {
      ScriptApp.deleteTrigger(trigger);
    }
  });
  ScriptApp.newTrigger('scheduledCheck')
    .timeBased()
    .everyMinutes(15)
    .create();
  Logger.log('Setup done: scheduledCheck runs every 15 minutes.');
}

/** Time-driven trigger: expiry cleanup + fixed 08:00 / 19:00 Hong Kong clears. */
function scheduledCheck() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    var sheet = getSheet_();
    cleanupExpired_(sheet);

    var now = new Date();
    var hkDate = Utilities.formatDate(now, 'Asia/Hong_Kong', 'yyyy-MM-dd');
    var hkTime = Utilities.formatDate(now, 'Asia/Hong_Kong', 'HH:mm').split(':');
    var minutes = Number(hkTime[0]) * 60 + Number(hkTime[1]);
    var props = PropertiesService.getScriptProperties();

    FIXED_CLEAR_TIMES.forEach(function (target) {
      var key = 'LAST_FIXED_CLEAR_' + target;
      if (minutes >= target && minutes < target + 60 && props.getProperty(key) !== hkDate) {
        clearMemo_(sheet);
        props.setProperty(key, hkDate);
      }
    });
  } finally {
    lock.releaseLock();
  }
}

function checkPassword_(password) {
  var expected = PropertiesService.getScriptProperties().getProperty('MEMO_PASSWORD');
  if (!expected) return false;
  return String(password || '') === expected;
}

function getSheet_() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) {
    throw new Error('This script must be bound to the memo Google Sheet (open it from Extensions > Apps Script inside the Sheet).');
  }
  var sheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAME);
  }
  if (sheet.getRange(1, 1).getValue() !== 'text') {
    sheet.getRange(1, 1, 1, 4).setValues([['text', 'expiresAt', 'updatedAt', 'version']]);
  }
  return sheet;
}

function readMemo_(sheet) {
  var values = sheet.getRange(2, 1, 1, 4).getValues()[0];
  return {
    ok: true,
    text: String(values[0] || ''),
    expiresAt: values[1] ? String(values[1]) : null,
    updatedAt: values[2] ? String(values[2]) : null,
    version: values[3] ? String(values[3]) : null
  };
}

function cleanupExpired_(sheet) {
  var expiresAt = sheet.getRange(2, 2).getValue();
  if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
    clearMemo_(sheet);
  }
}

function clearMemo_(sheet) {
  sheet.getRange(2, 1, 1, 4).clearContent();
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
