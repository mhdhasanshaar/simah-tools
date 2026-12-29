/**
 * SIMAH Footage Calculator — Pure Calculation & Compatibility Engine
 * Reference: SIMAH_Footage_Calculator_Data.md (v1.0, 2026-12-29)
 *
 * Compatible with both Browser (window.SIMAH_FOOTAGE_ENGINE) and Node.js (module.exports).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SIMAH_FOOTAGE_ENGINE = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const BYTE_UNITS = {
    GB: 1_000_000_000,
    TB: 1_000_000_000_000,
    GiB: 1_073_741_824,
    TiB: 1_099_511_627_776,
    MiB: 1_048_576,
    MB: 1_000_000,
  };

  function validateNonNegative(val, label) {
    const n = Number(val);
    if (!Number.isFinite(n) || Number.isNaN(n) || n < 0) {
      throw new Error(`Invalid numeric value for ${label || 'input'}: ${val}`);
    }
    return n;
  }

  function safeNonNegative(val, fallback = 0) {
    const n = Number(val);
    if (!Number.isFinite(n) || Number.isNaN(n) || n < 0) return fallback;
    return n;
  }

  // ---------------------------------------------------------------------------
  // Unit Conversions (§12.1)
  // ---------------------------------------------------------------------------
  function bytesFromBitrate(bitrateMbps, seconds) {
    const mbps = validateNonNegative(bitrateMbps, 'bitrateMbps');
    const sec = validateNonNegative(seconds, 'seconds');
    const bytesPerSecond = (mbps * 1_000_000) / 8;
    return bytesPerSecond * sec;
  }

  function gbPerMinute(bitrateMbps) {
    return validateNonNegative(bitrateMbps, 'bitrateMbps') * 0.0075;
  }

  function gbPerHour(bitrateMbps) {
    return validateNonNegative(bitrateMbps, 'bitrateMbps') * 0.45;
  }

  function mbPerSecond(bitrateMbps) {
    return validateNonNegative(bitrateMbps, 'bitrateMbps') / 8;
  }

  function convertBytes(bytes) {
    const b = safeNonNegative(bytes, 0);
    return {
      bytes: b,
      MB: b / BYTE_UNITS.MB,
      MiB: b / BYTE_UNITS.MiB,
      GB: b / BYTE_UNITS.GB,
      TB: b / BYTE_UNITS.TB,
      GiB: b / BYTE_UNITS.GiB,
      TiB: b / BYTE_UNITS.TiB,
    };
  }

  // ---------------------------------------------------------------------------
  // Audio Bitrate (§12.3)
  // ---------------------------------------------------------------------------
  function calcAudioMbps(audioCfg) {
    if (!audioCfg || audioCfg.type === 'NONE' || audioCfg.enabled === false) return 0;
    if (audioCfg.type === 'PCM' || audioCfg.type === 'LPCM') {
      const sampleRate = validateNonNegative(audioCfg.sampleRateHz || 48000, 'sampleRateHz');
      const bitDepth = validateNonNegative(audioCfg.bitDepth || 24, 'bitDepth');
      const channels = validateNonNegative(audioCfg.channels || 2, 'channels');
      return (sampleRate * bitDepth * channels) / 1_000_000;
    }
    if (audioCfg.type === 'AAC') {
      const kbps = validateNonNegative(audioCfg.totalKbps !== undefined ? audioCfg.totalKbps : (audioCfg.kbps || 0), 'totalKbps');
      return kbps / 1000;
    }
    if (audioCfg.type === 'CUSTOM') {
      return validateNonNegative(audioCfg.customMbps || 0, 'customAudioMbps');
    }
    return 0;
  }

  // ---------------------------------------------------------------------------
  // Effective Duration (§12.2)
  // ---------------------------------------------------------------------------
  function calcShootingSecondsFromSchedule(hoursPerDay, dutyCyclePct, days) {
    const h = validateNonNegative(hoursPerDay, 'hoursPerDay');
    const dc = validateNonNegative(dutyCyclePct, 'dutyCyclePct');
    const d = validateNonNegative(days, 'days');
    return h * 3600 * (dc / 100) * d;
  }

  function calcEffectiveSeconds({
    recordingMode = 'Normal',
    shootingSeconds = 0,
    captureFps = 25,
    playbackFps = 25,
    rateBasis = 'capture_seconds',
    intervalSeconds = 1,
    explicitOutputSeconds = null,
  }) {
    const shootSec = validateNonNegative(shootingSeconds, 'shootingSeconds');
    if (shootSec === 0 && (explicitOutputSeconds === null || explicitOutputSeconds === 0)) {
      return { shootingSeconds: 0, playbackSeconds: 0, effectiveSeconds: 0, frames: null };
    }

    const cap = parseFloat(String(captureFps)) || 25;
    const play = parseFloat(String(playbackFps)) || cap;

    if (recordingMode === 'S&Q') {
      const playbackSec = shootSec * (cap / play);
      const effectiveSec = rateBasis === 'playback_seconds' ? playbackSec : shootSec;
      return { shootingSeconds: shootSec, playbackSeconds: playbackSec, effectiveSeconds: effectiveSec, frames: null };
    }

    if (recordingMode === 'Time-lapse') {
      const interval = Math.max(0.1, safeNonNegative(intervalSeconds, 1));
      const frames = explicitOutputSeconds !== null ? null : Math.floor(shootSec / interval);
      const outputSec = explicitOutputSeconds !== null
        ? validateNonNegative(explicitOutputSeconds, 'explicitOutputSeconds')
        : (frames / play);
      const effectiveSec = rateBasis === 'capture_seconds' ? shootSec : outputSec;
      return { shootingSeconds: shootSec, playbackSeconds: outputSec, effectiveSeconds: effectiveSec, frames };
    }

    // Normal or HFR (HFR Canon values are based on capture_seconds; never double-multiply)
    return {
      shootingSeconds: shootSec,
      playbackSeconds: recordingMode === 'HFR' ? shootSec * (cap / play) : shootSec,
      effectiveSeconds: shootSec,
      frames: null,
    };
  }

  // ---------------------------------------------------------------------------
  // Real File Calibration (§12.4)
  // ---------------------------------------------------------------------------
  function calibrateFromFile(fileBytes, durationSeconds) {
    const bytes = validateNonNegative(fileBytes, 'fileBytes');
    const sec = validateNonNegative(durationSeconds, 'durationSeconds');
    if (sec <= 0) throw new Error('Duration must be greater than zero for calibration.');
    const mbps = (bytes * 8) / (sec * 1_000_000);
    return {
      fileBytes: bytes,
      durationSeconds: sec,
      measuredMbps: mbps,
      gbPerMinute: gbPerMinute(mbps),
      gbPerHour: gbPerHour(mbps),
      mbPerSecond: mbPerSecond(mbps),
      rateKind: 'measured',
      audioIncluded: true,
    };
  }

  // ---------------------------------------------------------------------------
  // Single Record / Stream Size Calculation
  // ---------------------------------------------------------------------------
  function calcRecordBytes(record, {
    shootingSeconds = 0,
    customBitrateMbps = null,
    calibratedMbps = null,
    customBasis = null,
    intervalSeconds = 1,
    explicitOutputSeconds = null,
    audioCfg = null,
  } = {}) {
    const shootSec = validateNonNegative(shootingSeconds, 'shootingSeconds');
    const basis = customBasis || (record && record.rateBasis) || 'capture_seconds';
    const mode = (record && record.recordingMode) || 'Normal';
    const timing = calcEffectiveSeconds({
      recordingMode: mode,
      shootingSeconds: shootSec,
      captureFps: record ? record.captureFps : 25,
      playbackFps: record ? record.playbackFps : 25,
      rateBasis: basis,
      intervalSeconds,
      explicitOutputSeconds,
    });

    const effSec = timing.effectiveSeconds;
    let videoBytes = 0;
    let audioBytes = 0;
    let equivalentMbps = 0;
    let rateKind = record ? record.rateKind : 'custom';
    let audioIncluded = record ? Boolean(record.audioIncluded) : false;

    // Priority 1: Calibrated measured bitrate (always includes audio & container)
    if (calibratedMbps !== null && calibratedMbps !== undefined && calibratedMbps !== '') {
      const m = validateNonNegative(calibratedMbps, 'calibratedMbps');
      videoBytes = bytesFromBitrate(m, effSec);
      equivalentMbps = m;
      rateKind = 'measured';
      audioIncluded = true;
    }
    // Priority 2: User custom bitrate override
    else if (customBitrateMbps !== null && customBitrateMbps !== undefined && customBitrateMbps !== '') {
      const m = validateNonNegative(customBitrateMbps, 'customBitrateMbps');
      const aMbps = (audioCfg && audioCfg.enabled && !audioCfg.includedInCustom) ? calcAudioMbps(audioCfg) : 0;
      videoBytes = bytesFromBitrate(m, effSec);
      audioBytes = bytesFromBitrate(aMbps, effSec);
      equivalentMbps = m + aMbps;
      rateKind = 'custom';
      audioIncluded = Boolean(audioCfg && audioCfg.includedInCustom);
    }
    // Priority 3: Card-time estimate (Sony FX5 X-OCN RAW)
    else if (record && record.rateKind === 'card_time_estimate' && record.referenceCardGB && record.referenceMinutes) {
      const captureMinutes = effSec / 60;
      const estimatedGB = (record.referenceCardGB * captureMinutes) / record.referenceMinutes;
      videoBytes = estimatedGB * BYTE_UNITS.GB;
      equivalentMbps = effSec > 0 ? (estimatedGB * 8000) / effSec : ((record.referenceCardGB * 8000) / (record.referenceMinutes * 60));
      rateKind = 'card_time_estimate';
      audioIncluded = true;
    }
    // Priority 4: Canon published MB/min (interpreted conservatively as MiB = 1,048,576 bytes)
    else if (record && record.rateKind === 'manufacturer_file_size' && record.publishedMBPerMin) {
      const minutes = effSec / 60;
      videoBytes = record.publishedMBPerMin * BYTE_UNITS.MiB * minutes;
      equivalentMbps = (record.publishedMBPerMin * BYTE_UNITS.MiB * 8) / (60 * 1_000_000);
      rateKind = 'manufacturer_file_size';
      audioIncluded = Boolean(record.audioIncluded);
    }
    // Priority 5: Standard nominal Mbps
    else if (record && record.bitrateMbps !== null && record.bitrateMbps !== undefined) {
      const vMbps = validateNonNegative(record.bitrateMbps, 'record.bitrateMbps');
      const canAddAudio = !record.audioIncluded && record.compatibility && record.compatibility.audioAllowed !== false && audioCfg && audioCfg.enabled;
      const aMbps = canAddAudio ? calcAudioMbps(audioCfg) : 0;
      videoBytes = bytesFromBitrate(vMbps, effSec);
      audioBytes = bytesFromBitrate(aMbps, effSec);
      equivalentMbps = vMbps + aMbps;
      rateKind = record.rateKind || 'manufacturer_nominal';
      audioIncluded = Boolean(record.audioIncluded);
    }

    const totalBytes = videoBytes + audioBytes;
    const perHourBytes = effSec > 0 ? (totalBytes / effSec) * 3600 : bytesFromBitrate(equivalentMbps, 3600);
    const perMinuteBytes = perHourBytes / 60;

    return {
      videoBytes,
      audioBytes,
      totalBytes,
      equivalentMbps,
      perMinuteBytes,
      perHourBytes,
      mbPerSecond: equivalentMbps / 8,
      rateKind,
      rateBasis: basis,
      audioIncluded,
      timing,
    };
  }

  // ---------------------------------------------------------------------------
  // Compatibility Cascade Filtering (§1 & §13)
  // ---------------------------------------------------------------------------
  function uniqueValues(records, key) {
    const seen = [];
    records.forEach((r) => {
      const v = r[key];
      if (v !== undefined && v !== null && v !== '' && !seen.includes(v)) {
        seen.push(v);
      }
    });
    return seen;
  }

  function getCompatibleOptions(camera, sel = {}) {
    const recs = (camera && camera.records) ? camera.records : [];
    const modes = uniqueValues(recs, 'recordingMode');
    const recordingMode = modes.includes(sel.recordingMode) ? sel.recordingMode : (modes[0] || 'Normal');
    const byMode = recs.filter((r) => r.recordingMode === recordingMode);

    const imagerModes = uniqueValues(byMode, 'imagerMode');
    const imagerMode = imagerModes.includes(sel.imagerMode) ? sel.imagerMode : (imagerModes[0] || 'Standard');
    const byImager = byMode.filter((r) => r.imagerMode === imagerMode);

    const formats = uniqueValues(byImager, 'fileFormat');
    const fileFormat = formats.includes(sel.fileFormat) ? sel.fileFormat : (formats[0] || '');
    const byFormat = byImager.filter((r) => r.fileFormat === fileFormat);

    const resolutions = uniqueValues(byFormat, 'resolutionLabel');
    const resolutionLabel = resolutions.includes(sel.resolutionLabel) ? sel.resolutionLabel : (resolutions[0] || '');
    const byRes = byFormat.filter((r) => r.resolutionLabel === resolutionLabel);

    const fpsOptions = uniqueValues(byRes, 'captureFps');
    const captureFps = fpsOptions.includes(sel.captureFps) ? sel.captureFps : (fpsOptions[0] || '');
    const byFps = byRes.filter((r) => r.captureFps === captureFps);

    const hdrModes = uniqueValues(byFps, 'hdrMode');
    const hdrMode = hdrModes.includes(sel.hdrMode) ? sel.hdrMode : (hdrModes[0] || 'SDR');
    const byHdr = byFps.filter((r) => r.hdrMode === hdrMode);

    const recordSettings = uniqueValues(byHdr, 'recordSetting');
    const recordSetting = recordSettings.includes(sel.recordSetting) ? sel.recordSetting : (recordSettings[0] || '');
    const activeRecord = byHdr.find((r) => r.recordSetting === recordSetting) || byHdr[0] || null;

    return {
      options: {
        modes,
        imagerModes,
        formats,
        resolutions,
        fpsOptions,
        hdrModes,
        recordSettings,
      },
      selection: {
        recordingMode,
        imagerMode,
        fileFormat,
        resolutionLabel,
        captureFps,
        hdrMode,
        recordSetting,
      },
      record: activeRecord,
    };
  }

  // ---------------------------------------------------------------------------
  // Memory Card Estimation (§12.5)
  // ---------------------------------------------------------------------------
  function calcCardEstimate(totalBytes, writeBytesPerSecond, cardCapacityGB, usablePct = 95) {
    const capGB = validateNonNegative(cardCapacityGB, 'cardCapacityGB');
    const pct = Math.min(100, Math.max(1, safeNonNegative(usablePct, 95)));
    const usableBytesPerCard = capGB * BYTE_UNITS.GB * (pct / 100);
    const total = safeNonNegative(totalBytes, 0);
    const wps = safeNonNegative(writeBytesPerSecond, 0);

    const availableSeconds = wps > 0 ? usableBytesPerCard / wps : 0;
    const cardsNeeded = (total > 0 && usableBytesPerCard > 0) ? Math.ceil(total / usableBytesPerCard) : 0;

    return {
      cardCapacityGB: capGB,
      usablePct: pct,
      usableBytesPerCard,
      availableSeconds,
      availableMinutes: availableSeconds / 60,
      cardsNeeded,
    };
  }

  // ---------------------------------------------------------------------------
  // Project Storage Aggregation (§12.5)
  // ---------------------------------------------------------------------------
  function calcProjectTotals({
    streams = [],
    reservePercent = 10,
    backupCount = 0,
    backupScope = 'unique', // 'unique' | 'all'
    workingSpaceGB = 0,
  } = {}) {
    const resPct = validateNonNegative(reservePercent, 'reservePercent');
    const bCount = Math.floor(validateNonNegative(backupCount, 'backupCount'));
    const workBytes = validateNonNegative(workingSpaceGB, 'workingSpaceGB') * BYTE_UNITS.GB;

    let originalInternalBytes = 0;
    let proxyBytes = 0;
    let externalBytes = 0;
    let independentAudioBytes = 0;
    let extraSimultaneousBytes = 0;

    streams.forEach((s) => {
      const count = Math.max(1, Math.floor(safeNonNegative(s.cameraCount, 1)));
      const orig = safeNonNegative(s.originalInternalBytes, 0) * count;
      const prox = safeNonNegative(s.proxyBytes, 0) * count;
      const ext = safeNonNegative(s.externalBytes, 0) * count;
      const aud = safeNonNegative(s.independentAudioBytes, 0) * count;
      const dup = safeNonNegative(s.extraSimultaneousBytes, 0) * count;

      originalInternalBytes += orig;
      proxyBytes += prox;
      externalBytes += ext;
      independentAudioBytes += aud;
      extraSimultaneousBytes += dup;
    });

    const uniqueProjectBytes = originalInternalBytes + proxyBytes + externalBytes + independentAudioBytes;
    const plannedUniqueBytes = uniqueProjectBytes * (1 + resPct / 100);
    const plannedBytes = (uniqueProjectBytes + extraSimultaneousBytes) * (1 + resPct / 100);
    const backupBaseBytes = backupScope === 'all' ? plannedBytes : plannedUniqueBytes;
    const backupBytes = backupBaseBytes * bCount;
    const totalStorageBytes = plannedBytes + backupBytes + workBytes;

    return {
      originalInternalBytes,
      proxyBytes,
      externalBytes,
      independentAudioBytes,
      uniqueProjectBytes,
      extraSimultaneousBytes,
      reservePercent: resPct,
      reserveBytes: plannedBytes - (uniqueProjectBytes + extraSimultaneousBytes),
      plannedUniqueBytes,
      plannedBytes,
      backupCount: bCount,
      backupScope,
      backupBytes,
      workingSpaceBytes: workBytes,
      totalStorageBytes,
    };
  }

  return {
    BYTE_UNITS,
    validateNonNegative,
    safeNonNegative,
    bytesFromBitrate,
    gbPerMinute,
    gbPerHour,
    mbPerSecond,
    convertBytes,
    calcAudioMbps,
    calcShootingSecondsFromSchedule,
    calcEffectiveSeconds,
    calibrateFromFile,
    calcRecordBytes,
    getCompatibleOptions,
    calcCardEstimate,
    calcProjectTotals,
  };
});
