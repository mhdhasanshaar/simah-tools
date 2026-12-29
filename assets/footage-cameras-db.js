/**
 * SIMAH Footage Calculator — Modular Camera Database
 * Reference: SIMAH_Footage_Calculator_Data.md (v1.0, 2026-12-29)
 *
 * Strictly documented modes only. No invented bitrates, no Cartesian products.
 * Compatible with both Browser (window.SIMAH_CAMERA_DB) and Node.js (module.exports).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SIMAH_CAMERA_DB = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const RESOLUTION_DIMS = {
    'SD': { width: 640, height: 480 },
    'HD': { width: 1280, height: 720 },
    'FHD': { width: 1920, height: 1080 },
    'UHD 4K': { width: 3840, height: 2160 },
    'DCI 4K': { width: 4096, height: 2160 },
    'FF 5K 3:2': { width: 4992, height: 3328 },
    'FF 5K 17:9': { width: 4992, height: 2632 },
    'FF 5K 16:9': { width: 4992, height: 2808 },
    'FFc 3.8K 16:9': { width: 3840, height: 2160 },
  };

  function makeRecord(opts) {
    const dims = RESOLUTION_DIMS[opts.resolutionLabel] || { width: opts.width || 0, height: opts.height || 0 };
    return {
      cameraId: opts.cameraId,
      firmwareCondition: opts.firmwareCondition || 'Official / Current',
      videoSystem: opts.videoSystem || 'All',
      recordingMode: opts.recordingMode || 'Normal',
      imagerMode: opts.imagerMode || 'Standard',
      fileFormat: opts.fileFormat,
      codec: opts.codec,
      resolutionLabel: opts.resolutionLabel,
      width: opts.width || dims.width,
      height: opts.height || dims.height,
      captureFps: opts.captureFps,
      playbackFps: opts.playbackFps || opts.captureFps,
      isInterlaced: Boolean(opts.isInterlaced),
      recordSetting: opts.recordSetting,
      bitDepth: opts.bitDepth,
      chroma: opts.chroma,
      quality: opts.quality || 'Standard',
      hdrMode: opts.hdrMode || 'SDR',
      bitrateMbps: opts.bitrateMbps !== undefined ? opts.bitrateMbps : null,
      publishedMBPerMin: opts.publishedMBPerMin !== undefined ? opts.publishedMBPerMin : null,
      referenceCardGB: opts.referenceCardGB !== undefined ? opts.referenceCardGB : null,
      referenceMinutes: opts.referenceMinutes !== undefined ? opts.referenceMinutes : null,
      rateBasis: opts.rateBasis || 'capture_seconds',
      rateKind: opts.rateKind || 'manufacturer_nominal',
      estimatedFileSize: opts.estimatedFileSize !== undefined ? opts.estimatedFileSize : null,
      audioIncluded: opts.audioIncluded !== undefined ? opts.audioIncluded : false,
      compatibility: opts.compatibility || {},
      sourceUrl: opts.sourceUrl || '',
      notes: opts.notes || '',
    };
  }

  function fpsSystem(fps) {
    const f = String(fps);
    if (f.includes('23.98') || f.includes('29.97') || f.includes('59.94') || f.includes('119.88')) return 'NTSC';
    if (f.includes('24.00')) return 'Cinema 24';
    return 'PAL';
  }

  function expandFps(fpsList, builder) {
    return fpsList.map((fps) => builder(fps, fpsSystem(fps)));
  }

  // ---------------------------------------------------------------------------
  // 2. Canon EOS R50 (MP4; video-only bitrates)
  // ---------------------------------------------------------------------------
  const R50_SRC = 'https://cam.start.canon/en/C011/manual/html/UG-11_Reference_0090.html';
  const canonR50Records = [];
  const r50Specs = [
    { res: 'UHD 4K', mode: 'Normal', fps: ['23.98', '25', '29.97'], sdr: [120, 60], hdr: [170, 85], audio: false, basis: 'capture_seconds' },
    { res: 'FHD', mode: 'Normal', fps: ['50', '59.94'], sdr: [60, 35], hdr: [90, 50], audio: false, basis: 'capture_seconds' },
    { res: 'FHD', mode: 'Normal', fps: ['23.98', '25', '29.97'], sdr: [30, 12], hdr: [45, 28], audio: false, basis: 'capture_seconds' },
    { res: 'FHD', mode: 'HFR', fps: ['100', '119.88'], sdr: [120, 70], hdr: [180, 100], audio: false, basis: 'capture_seconds', note: 'HFR بدون صوت ويُحفظ بربع السرعة؛ القيمة مبنية على زمن التسجيل/البطاقة.' },
    { res: 'FHD', mode: 'Time-lapse', fps: ['25', '29.97'], sdrAllI: 90, hdrAllI: 135, audio: false, basis: 'playback_seconds', note: 'Time-lapse يُحسب حسب مدة الملف الناتج.' },
  ];
  r50Specs.forEach((s) => {
    s.fps.forEach((fps) => {
      const sys = fpsSystem(fps);
      if (s.mode === 'Time-lapse') {
        canonR50Records.push(makeRecord({
          cameraId: 'canon-r50', videoSystem: sys, recordingMode: s.mode, fileFormat: 'MP4',
          codec: 'H.264', resolutionLabel: s.res, captureFps: fps, playbackFps: fps,
          recordSetting: 'ALL-I 90 Mbps (SDR)', bitDepth: 8, chroma: '4:2:0',
          quality: 'ALL-I', hdrMode: 'HDR PQ Off (SDR)', bitrateMbps: s.sdrAllI,
          rateBasis: s.basis, rateKind: 'manufacturer_nominal', audioIncluded: false,
          compatibility: { audioAllowed: false, proxyAllowed: false }, sourceUrl: R50_SRC, notes: s.note,
        }));
        canonR50Records.push(makeRecord({
          cameraId: 'canon-r50', videoSystem: sys, recordingMode: s.mode, fileFormat: 'MP4',
          codec: 'H.265/HEVC', resolutionLabel: s.res, captureFps: fps, playbackFps: fps,
          recordSetting: 'ALL-I 135 Mbps (HDR PQ)', bitDepth: 10, chroma: '4:2:2',
          quality: 'ALL-I', hdrMode: 'HDR PQ On (HEVC 10-bit)', bitrateMbps: s.hdrAllI,
          rateBasis: s.basis, rateKind: 'manufacturer_nominal', audioIncluded: false,
          compatibility: { audioAllowed: false, proxyAllowed: false }, sourceUrl: R50_SRC, notes: s.note,
        }));
      } else {
        const quals = ['IPB Standard', 'IPB Light'];
        quals.forEach((q, idx) => {
          const sdrRate = s.sdr[idx];
          const hdrRate = s.hdr[idx];
          const playbackFps = s.mode === 'HFR' ? (fps === '100' ? '25' : '29.97') : fps;
          canonR50Records.push(makeRecord({
            cameraId: 'canon-r50', videoSystem: sys, recordingMode: s.mode, fileFormat: 'MP4',
            codec: 'H.264', resolutionLabel: s.res, captureFps: fps, playbackFps,
            recordSetting: `${q} ${sdrRate} Mbps`, bitDepth: 8, chroma: '4:2:0',
            quality: q, hdrMode: 'HDR PQ Off (SDR)', bitrateMbps: sdrRate,
            rateBasis: s.basis, rateKind: 'manufacturer_nominal', audioIncluded: false,
            compatibility: { audioAllowed: s.mode !== 'HFR', proxyAllowed: false },
            sourceUrl: R50_SRC, notes: s.note || 'قيم معدل البت للفيديو فقط (الصوت والـmetadata غير مشمولين).',
          }));
          canonR50Records.push(makeRecord({
            cameraId: 'canon-r50', videoSystem: sys, recordingMode: s.mode, fileFormat: 'MP4',
            codec: 'H.265/HEVC', resolutionLabel: s.res, captureFps: fps, playbackFps,
            recordSetting: `${q} ${hdrRate} Mbps (HDR PQ)`, bitDepth: 10, chroma: '4:2:2',
            quality: q, hdrMode: 'HDR PQ On (HEVC 10-bit)', bitrateMbps: hdrRate,
            rateBasis: s.basis, rateKind: 'manufacturer_nominal', audioIncluded: false,
            compatibility: { audioAllowed: s.mode !== 'HFR', proxyAllowed: false },
            sourceUrl: R50_SRC, notes: s.note || 'قيم معدل البت للفيديو فقط؛ HDR PQ يحوّل الترميز إلى H.265 10-bit.',
          }));
        });
      }
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Canon EOS 6D & Canon EOS 5D Mark III (MOV / H.264, 8-bit, Published MB/min)
  // ---------------------------------------------------------------------------
  function buildCanon6d5d3(cameraId, src) {
    const out = [];
    const rows = [
      { res: 'FHD', fps: ['23.98', '25', '29.97'], q: 'IPB', mb: 235 },
      { res: 'FHD', fps: ['23.98', '25', '29.97'], q: 'ALL-I', mb: 685 },
      { res: 'HD', fps: ['50', '59.94'], q: 'IPB', mb: 205 },
      { res: 'HD', fps: ['50', '59.94'], q: 'ALL-I', mb: 610 },
      { res: 'SD', fps: ['25', '29.97'], q: 'IPB', mb: 78 },
    ];
    rows.forEach((r) => {
      r.fps.forEach((fps) => {
        out.push(makeRecord({
          cameraId, videoSystem: fpsSystem(fps), recordingMode: 'Normal',
          fileFormat: 'MOV', codec: 'H.264', resolutionLabel: r.res,
          captureFps: fps, playbackFps: fps,
          recordSetting: `${r.q} (${r.mb} MB/min معلن)`, bitDepth: 8, chroma: '4:2:0',
          quality: r.q, hdrMode: 'SDR', bitrateMbps: null, publishedMBPerMin: r.mb,
          rateBasis: 'capture_seconds', rateKind: 'manufacturer_file_size',
          audioIncluded: true,
          compatibility: { audioAllowed: false, proxyAllowed: false, maxClipNote: '29:59 حد المقطع الواحد' },
          sourceUrl: src,
          notes: 'حجم معلن بوحدة MB/min حسب Canon (مفسَّر محافظاً كـ MiB = 1,048,576 بايت). شامل صوت LPCM ضمن MOV.',
        }));
      });
    });
    return out;
  }

  // ---------------------------------------------------------------------------
  // 4. Canon EOS 6D Mark II
  // ---------------------------------------------------------------------------
  const C6D2_SRC = 'https://downloads.canon.com/nw/camera/products/eos/6d-mark-ii/specifications/canon-eos-6d-mark-ii-specifications-chart.pdf';
  const canon6d2Records = [];
  [
    { res: 'FHD', fps: ['50', '59.94'], fmt: 'MP4', codec: 'H.264', q: 'IPB Standard', mbps: 60, mode: 'Normal', hdr: 'SDR' },
    { res: 'FHD', fps: ['23.98', '25', '29.97'], fmt: 'MP4', codec: 'H.264', q: 'IPB Standard', mbps: 30, mode: 'Normal', hdr: 'SDR' },
    { res: 'FHD', fps: ['25', '29.97'], fmt: 'MP4', codec: 'H.264', q: 'IPB Light', mbps: 12, mode: 'Normal', hdr: 'SDR' },
    { res: 'HD', fps: ['50', '59.94'], fmt: 'MP4', codec: 'H.264', q: 'IPB Standard', mbps: 26, mode: 'Normal', hdr: 'SDR' },
    { res: 'HD', fps: ['25', '29.97'], fmt: 'MP4', codec: 'H.264', q: 'IPB Light', mbps: 4, mode: 'Normal', hdr: 'SDR' },
    { res: 'FHD', fps: ['25', '29.97'], fmt: 'MP4', codec: 'H.264', q: 'IPB Standard', mbps: 30, mode: 'Normal', hdr: 'HDR Movie' },
    { res: 'FHD', fps: ['25', '29.97'], fmt: 'MOV', codec: 'H.264', q: 'ALL-I', mbps: 90, mode: 'Time-lapse', hdr: 'SDR' },
    { res: 'UHD 4K', fps: ['25', '29.97'], fmt: 'MOV', codec: 'Motion JPEG', q: 'ALL-I', mbps: 500, mode: 'Time-lapse', hdr: 'SDR', note: 'Time-lapse فقط يدعم 4K في EOS 6D Mark II.' },
  ].forEach((r) => {
    r.fps.forEach((fps) => {
      canon6d2Records.push(makeRecord({
        cameraId: 'canon-6d-mk2', videoSystem: fpsSystem(fps), recordingMode: r.mode,
        fileFormat: r.fmt, codec: r.codec, resolutionLabel: r.res, captureFps: fps, playbackFps: fps,
        recordSetting: `${r.q} ${r.mbps} Mbps`, bitDepth: 8, chroma: '4:2:0',
        quality: r.q, hdrMode: r.hdr, bitrateMbps: r.mbps,
        rateBasis: r.mode === 'Time-lapse' ? 'playback_seconds' : 'capture_seconds',
        rateKind: 'manufacturer_nominal', audioIncluded: false,
        compatibility: { audioAllowed: r.mode !== 'Time-lapse', proxyAllowed: false, maxClipNote: '29:59 حد المقطع العادي' },
        sourceUrl: C6D2_SRC, notes: r.note || 'قيم معدل البت للفيديو فقط.',
      }));
    });
  });

  // ---------------------------------------------------------------------------
  // 5. Canon EOS 5D Mark II (MOV / H.264, 8-bit, Published MB/min)
  // ---------------------------------------------------------------------------
  const C5D2_SRC = 'https://www.usa.canon.com/support/p/eos-5d-mark-ii?tab=technicalspecifications';
  const canon5d2Records = [];
  [
    { res: 'FHD', fps: ['23.98', '25', '29.97'], mb: 330 },
    { res: 'SD', fps: ['25', '29.97'], mb: 165 },
  ].forEach((r) => {
    r.fps.forEach((fps) => {
      canon5d2Records.push(makeRecord({
        cameraId: 'canon-5d-mk2', firmwareCondition: 'Official Firmware (additional FPS)',
        videoSystem: fpsSystem(fps), recordingMode: 'Normal',
        fileFormat: 'MOV', codec: 'H.264', resolutionLabel: r.res, captureFps: fps, playbackFps: fps,
        recordSetting: `MOV H.264 (${r.mb} MB/min معلن)`, bitDepth: 8, chroma: '4:2:0',
        quality: 'Standard', hdrMode: 'SDR', bitrateMbps: null, publishedMBPerMin: r.mb,
        rateBasis: 'capture_seconds', rateKind: 'manufacturer_file_size', audioIncluded: true,
        compatibility: { audioAllowed: false, proxyAllowed: false, maxClipNote: 'قد ينتهي المقطع عند 4GB أو 29:59' },
        sourceUrl: C5D2_SRC,
        notes: 'أحجام ملفات معلنة بوحدة MB/min (مفسَّرة محافظاً كـ MiB = 1,048,576 بايت). شامل الصوت.',
      }));
    });
  });

  // ---------------------------------------------------------------------------
  // 6. Canon EOS 5D Mark IV
  // ---------------------------------------------------------------------------
  const C5D4_SRC = 'https://www.canon.com.au/support/sims-content?cid=1F1BAC9C442A4374A9E8FA4EDAAB962A&pid=bdd75c2ffe444a34b93f83fbac318d8e';
  const canon5d4Records = [];
  [
    { res: 'DCI 4K', fps: ['23.98', '24.00', '25', '29.97'], fmt: 'MOV', codec: 'Motion JPEG', q: 'ALL-I', mbps: 500, mode: 'Normal', hdr: 'SDR' },
    { res: 'FHD', fps: ['50', '59.94'], fmt: 'MOV', codec: 'H.264', q: 'ALL-I', mbps: 180, mode: 'Normal', hdr: 'SDR' },
    { res: 'FHD', fps: ['50', '59.94'], fmt: 'MOV', codec: 'H.264', q: 'IPB', mbps: 60, mode: 'Normal', hdr: 'SDR' },
    { res: 'FHD', fps: ['23.98', '24.00', '25', '29.97'], fmt: 'MOV', codec: 'H.264', q: 'ALL-I', mbps: 90, mode: 'Normal', hdr: 'SDR' },
    { res: 'FHD', fps: ['23.98', '24.00', '25', '29.97'], fmt: 'MOV', codec: 'H.264', q: 'IPB', mbps: 30, mode: 'Normal', hdr: 'SDR' },
    { res: 'FHD', fps: ['50', '59.94'], fmt: 'MP4', codec: 'H.264', q: 'IPB', mbps: 60, mode: 'Normal', hdr: 'SDR' },
    { res: 'FHD', fps: ['23.98', '24.00', '25', '29.97'], fmt: 'MP4', codec: 'H.264', q: 'IPB', mbps: 30, mode: 'Normal', hdr: 'SDR' },
    { res: 'FHD', fps: ['25', '29.97'], fmt: 'MP4', codec: 'H.264', q: 'IPB Light', mbps: 12, mode: 'Normal', hdr: 'SDR' },
    { res: 'HD', fps: ['100', '119.88'], fmt: 'MOV', codec: 'H.264', q: 'ALL-I', mbps: 160, mode: 'HFR', hdr: 'SDR', note: 'HFR يحفظ Slow Motion؛ القيمة مرتبطة باستهلاك البطاقة أثناء التصوير (بدون صوت).' },
    { res: 'FHD', fps: ['25', '29.97'], fmt: 'MOV', codec: 'H.264', q: 'IPB', mbps: 30, mode: 'Normal', hdr: 'HDR Movie' },
    { res: 'FHD', fps: ['25', '29.97'], fmt: 'MP4', codec: 'H.264', q: 'IPB', mbps: 30, mode: 'Normal', hdr: 'HDR Movie' },
  ].forEach((r) => {
    r.fps.forEach((fps) => {
      canon5d4Records.push(makeRecord({
        cameraId: 'canon-5d-mk4', videoSystem: fpsSystem(fps), recordingMode: r.mode,
        fileFormat: r.fmt, codec: r.codec, resolutionLabel: r.res, captureFps: fps, playbackFps: r.mode === 'HFR' ? (fps === '100' ? '25' : '29.97') : fps,
        recordSetting: `${r.q} ${r.mbps} Mbps`, bitDepth: 8, chroma: r.codec === 'Motion JPEG' ? '4:2:2' : '4:2:0',
        quality: r.q, hdrMode: r.hdr, bitrateMbps: r.mbps,
        rateBasis: 'capture_seconds', rateKind: 'manufacturer_nominal', audioIncluded: false,
        compatibility: { audioAllowed: r.mode !== 'HFR', defaultAudioCodec: r.fmt === 'MOV' ? 'PCM' : 'AAC', proxyAllowed: false, maxClipNote: r.mode === 'HFR' ? '7:29 حد HFR' : '29:59 حد المقطع' },
        sourceUrl: C5D4_SRC, notes: r.note || 'قيم Mbps للفيديو فقط. MOV=LPCM، MP4=AAC. Canon Log لا يغيّر الحجم عند ثبات معدل البت.',
      }));
    });
  });

  // ---------------------------------------------------------------------------
  // 7. Sony Alpha A7 III (ILCE-7M3)
  // ---------------------------------------------------------------------------
  const A73_SRC = 'https://helpguide.sony.net/ilc/1720/v1/en/contents/TP0001653155.html';
  const sonyA73Records = [];
  [
    { fmt: 'XAVC S 4K', codec: 'H.264 Long GOP', res: 'UHD 4K', fps: ['23.98', '25', '29.97'], rates: [60, 100], proxy: true },
    { fmt: 'XAVC S HD', codec: 'H.264 Long GOP', res: 'FHD', fps: ['23.98'], rates: [50], proxy: true },
    { fmt: 'XAVC S HD', codec: 'H.264 Long GOP', res: 'FHD', fps: ['25', '29.97'], rates: [16, 50], proxy: true },
    { fmt: 'XAVC S HD', codec: 'H.264 Long GOP', res: 'FHD', fps: ['50', '59.94'], rates: [25, 50], proxy: true },
    { fmt: 'XAVC S HD', codec: 'H.264 Long GOP', res: 'FHD', fps: ['100', '119.88'], rates: [60, 100], proxy: false },
    { fmt: 'AVCHD', codec: 'AVCHD (Interlaced)', res: 'FHD', fps: ['50i', '59.94i'], rates: [17, 24], proxy: false, interlaced: true, note: 'تسجيل متشابك (Interlaced)؛ 17 Mbps متوسط و24 Mbps أقصى.' },
  ].forEach((r) => {
    r.fps.forEach((fps) => {
      r.rates.forEach((mbps) => {
        sonyA73Records.push(makeRecord({
          cameraId: 'sony-a7-iii', videoSystem: fpsSystem(fps), recordingMode: 'Normal',
          fileFormat: r.fmt, codec: r.codec, resolutionLabel: r.res, captureFps: fps, playbackFps: fps,
          isInterlaced: Boolean(r.interlaced),
          recordSetting: `${mbps}M 4:2:0 8-bit`, bitDepth: 8, chroma: '4:2:0',
          quality: r.fmt === 'AVCHD' ? (mbps === 17 ? 'Average' : 'Max (FX)') : `${mbps}M`,
          hdrMode: 'SDR / Log / HLG', bitrateMbps: mbps,
          rateBasis: 'capture_seconds', rateKind: 'manufacturer_nominal', audioIncluded: false,
          compatibility: { audioAllowed: true, proxyAllowed: r.proxy, proxyProfiles: r.proxy ? ['a7iii-720p-9'] : [] },
          sourceUrl: A73_SRC, notes: r.note || 'XAVC S داخلي 8-bit 4:2:0. S-Log2/S-Log3/HLG لا تغيّر معدل البت عند ثبات الإعداد.',
        }));
      });
    });
  });

  // ---------------------------------------------------------------------------
  // 8 & 9. Shared helper for A7 IV & FX3A standard tables
  // ---------------------------------------------------------------------------
  function buildSonyA74Base(cameraId, src) {
    const out = [];
    // XAVC HS 4K (H.265 / HEVC Long GOP / UHD) — NO 25/29.97
    [
      { fps: ['23.98'], opts: [[100, '4:2:2', 10], [100, '4:2:0', 10], [50, '4:2:2', 10], [50, '4:2:0', 10], [30, '4:2:0', 10]] },
      { fps: ['50', '59.94'], opts: [[200, '4:2:2', 10], [150, '4:2:0', 10], [100, '4:2:2', 10], [75, '4:2:0', 10], [45, '4:2:0', 10]] },
    ].forEach((row) => {
      row.fps.forEach((fps) => {
        row.opts.forEach(([mbps, chroma, depth]) => {
          out.push(makeRecord({
            cameraId, videoSystem: fpsSystem(fps), recordingMode: 'Normal',
            fileFormat: 'XAVC HS 4K', codec: 'H.265/HEVC Long GOP', resolutionLabel: 'UHD 4K',
            captureFps: fps, playbackFps: fps,
            recordSetting: `${mbps}M ${chroma.replace(/:/g, '')}-${depth}`,
            bitDepth: depth, chroma, quality: `${mbps}M`, hdrMode: 'SDR / S-Log3 / HLG',
            bitrateMbps: mbps, rateBasis: 'capture_seconds', rateKind: 'manufacturer_nominal',
            audioIncluded: false,
            compatibility: {
              audioAllowed: true,
              proxyAllowed: true,
              proxyProfiles: ['sony-hevc-fhd-16', 'sony-hevc-fhd-9', 'sony-avc-720p-6'],
              cropNote: (cameraId === 'sony-a7-iv' && (fps === '50' || fps === '59.94')) ? 'يتضمن Super 35 crop على A7 IV' : '',
            },
            sourceUrl: src, notes: 'S-Log3 / HLG / S-Cinetone لا تغيّر الحجم عند ثبات الإعداد.',
          }));
        });
      });
    });

    // XAVC S 4K (H.264 Long GOP / UHD)
    [
      { fps: ['23.98'], opts: [[100, '4:2:2', 10], [100, '4:2:0', 8], [60, '4:2:0', 8]] },
      { fps: ['25', '29.97'], opts: [[140, '4:2:2', 10], [100, '4:2:0', 8], [60, '4:2:0', 8]] },
      { fps: ['50', '59.94'], opts: [[200, '4:2:2', 10], [150, '4:2:0', 8]] },
    ].forEach((row) => {
      row.fps.forEach((fps) => {
        row.opts.forEach(([mbps, chroma, depth]) => {
          out.push(makeRecord({
            cameraId, videoSystem: fpsSystem(fps), recordingMode: 'Normal',
            fileFormat: 'XAVC S 4K', codec: 'H.264 Long GOP', resolutionLabel: 'UHD 4K',
            captureFps: fps, playbackFps: fps,
            recordSetting: `${mbps}M ${chroma.replace(/:/g, '')}-${depth}`,
            bitDepth: depth, chroma, quality: `${mbps}M`, hdrMode: 'SDR / S-Log3 / HLG',
            bitrateMbps: mbps, rateBasis: 'capture_seconds', rateKind: 'manufacturer_nominal',
            audioIncluded: false,
            compatibility: {
              audioAllowed: true,
              proxyAllowed: true,
              proxyProfiles: ['sony-hevc-fhd-16', 'sony-hevc-fhd-9', 'sony-avc-720p-6'],
              cropNote: (cameraId === 'sony-a7-iv' && (fps === '50' || fps === '59.94')) ? 'يتضمن Super 35 crop على A7 IV' : '',
            },
            sourceUrl: src,
          }));
        });
      });
    });

    // XAVC S HD (H.264 Long GOP / FHD)
    [
      { fps: ['23.98'], opts: [[50, '4:2:2', 10], [50, '4:2:0', 8]], proxy: true },
      { fps: ['25', '29.97'], opts: [[50, '4:2:2', 10], [50, '4:2:0', 8], [16, '4:2:0', 8]], proxy: true },
      { fps: ['50', '59.94'], opts: [[50, '4:2:2', 10], [50, '4:2:0', 8], [25, '4:2:0', 8]], proxy: true },
      { fps: ['100', '119.88'], opts: [[100, '4:2:0', 8], [60, '4:2:0', 8]], proxy: false },
    ].forEach((row) => {
      row.fps.forEach((fps) => {
        row.opts.forEach(([mbps, chroma, depth]) => {
          out.push(makeRecord({
            cameraId, videoSystem: fpsSystem(fps), recordingMode: 'Normal',
            fileFormat: 'XAVC S HD', codec: 'H.264 Long GOP', resolutionLabel: 'FHD',
            captureFps: fps, playbackFps: fps,
            recordSetting: `${mbps}M ${chroma.replace(/:/g, '')}-${depth}`,
            bitDepth: depth, chroma, quality: `${mbps}M`, hdrMode: 'SDR / S-Log3 / HLG',
            bitrateMbps: mbps, rateBasis: 'capture_seconds', rateKind: 'manufacturer_nominal',
            audioIncluded: false,
            compatibility: {
              audioAllowed: true,
              proxyAllowed: row.proxy,
              proxyProfiles: row.proxy ? ['sony-hevc-fhd-16', 'sony-hevc-fhd-9', 'sony-avc-720p-6'] : [],
            },
            sourceUrl: src,
          }));
        });
      });
    });

    // XAVC S-I 4K & HD (H.264 All-Intra 4:2:2 10-bit)
    [
      ['23.98', 240, 89],
      ['25', 250, 93],
      ['29.97', 300, 111],
      ['50', 500, 185],
      ['59.94', 600, 222],
    ].forEach(([fps, r4k, rhd]) => {
      out.push(makeRecord({
        cameraId, videoSystem: fpsSystem(fps), recordingMode: 'Normal',
        fileFormat: 'XAVC S-I 4K', codec: 'H.264 All-Intra', resolutionLabel: 'UHD 4K',
        captureFps: fps, playbackFps: fps,
        recordSetting: `${r4k}M 422-10`, bitDepth: 10, chroma: '4:2:2', quality: `${r4k}M`,
        hdrMode: 'SDR / S-Log3 / HLG', bitrateMbps: r4k,
        rateBasis: 'capture_seconds', rateKind: 'manufacturer_nominal', audioIncluded: false,
        compatibility: { audioAllowed: true, proxyAllowed: true, proxyProfiles: ['sony-hevc-fhd-16', 'sony-hevc-fhd-9', 'sony-avc-720p-6'] },
        sourceUrl: src,
      }));
      out.push(makeRecord({
        cameraId, videoSystem: fpsSystem(fps), recordingMode: 'Normal',
        fileFormat: 'XAVC S-I HD', codec: 'H.264 All-Intra', resolutionLabel: 'FHD',
        captureFps: fps, playbackFps: fps,
        recordSetting: `${rhd}M 422-10`, bitDepth: 10, chroma: '4:2:2', quality: `${rhd}M`,
        hdrMode: 'SDR / S-Log3 / HLG', bitrateMbps: rhd,
        rateBasis: 'capture_seconds', rateKind: 'manufacturer_nominal', audioIncluded: false,
        compatibility: { audioAllowed: true, proxyAllowed: true, proxyProfiles: ['sony-hevc-fhd-16', 'sony-hevc-fhd-9', 'sony-avc-720p-6'] },
        sourceUrl: src,
      }));
    });

    return out;
  }

  const A74_SRC = 'https://helpguide.sony.net/ilc/2110/v1/en/print.html';
  const sonyA74Records = buildSonyA74Base('sony-a7-iv', A74_SRC);

  const FX3A_SRC = 'https://helpguide.sony.net/ilc/2510/v1/en/contents/0412B_recording_setting.html';
  const sonyFx3aRecords = buildSonyA74Base('sony-fx3a', FX3A_SRC);
  // FX3A additions: 4K 100/119.88 in XAVC HS 4K and XAVC S 4K (no regular proxy)
  ['100', '119.88'].forEach((fps) => {
    [[280, '4:2:2', 10], [200, '4:2:0', 10]].forEach(([mbps, chroma, depth]) => {
      sonyFx3aRecords.push(makeRecord({
        cameraId: 'sony-fx3a', videoSystem: fpsSystem(fps), recordingMode: 'Normal',
        fileFormat: 'XAVC HS 4K', codec: 'H.265/HEVC Long GOP', resolutionLabel: 'UHD 4K',
        captureFps: fps, playbackFps: fps,
        recordSetting: `${mbps}M ${chroma.replace(/:/g, '')}-${depth}`, bitDepth: depth, chroma,
        quality: `${mbps}M`, hdrMode: 'SDR / S-Log3 / HLG', bitrateMbps: mbps,
        rateBasis: 'capture_seconds', rateKind: 'manufacturer_nominal', audioIncluded: false,
        compatibility: { audioAllowed: true, proxyAllowed: false },
        sourceUrl: FX3A_SRC, notes: 'لا يتوفر Proxy عادي عند 100/119.88p.',
      }));
    });
    [[280, '4:2:2', 10], [200, '4:2:0', 8]].forEach(([mbps, chroma, depth]) => {
      sonyFx3aRecords.push(makeRecord({
        cameraId: 'sony-fx3a', videoSystem: fpsSystem(fps), recordingMode: 'Normal',
        fileFormat: 'XAVC S 4K', codec: 'H.264 Long GOP', resolutionLabel: 'UHD 4K',
        captureFps: fps, playbackFps: fps,
        recordSetting: `${mbps}M ${chroma.replace(/:/g, '')}-${depth}`, bitDepth: depth, chroma,
        quality: `${mbps}M`, hdrMode: 'SDR / S-Log3 / HLG', bitrateMbps: mbps,
        rateBasis: 'capture_seconds', rateKind: 'manufacturer_nominal', audioIncluded: false,
        compatibility: { audioAllowed: true, proxyAllowed: false },
        sourceUrl: FX3A_SRC, notes: 'لا يتوفر Proxy عادي عند 100/119.88p.',
      }));
    });
  });
  // FX3A XAVC S-I DCI 4K
  [
    ['23.98', 240], ['24.00', 240], ['25', 250], ['29.97', 300], ['50', 500], ['59.94', 600],
  ].forEach(([fps, mbps]) => {
    sonyFx3aRecords.push(makeRecord({
      cameraId: 'sony-fx3a', videoSystem: fpsSystem(fps), recordingMode: 'Normal',
      fileFormat: 'XAVC S-I DCI 4K', codec: 'H.264 All-Intra', resolutionLabel: 'DCI 4K',
      captureFps: fps, playbackFps: fps,
      recordSetting: `${mbps}M 422-10`, bitDepth: 10, chroma: '4:2:2', quality: `${mbps}M`,
      hdrMode: 'SDR / S-Log3 / HLG', bitrateMbps: mbps,
      rateBasis: 'capture_seconds', rateKind: 'manufacturer_nominal', audioIncluded: false,
      compatibility: { audioAllowed: true, proxyAllowed: true, proxyProfiles: ['sony-hevc-fhd-16', 'sony-hevc-fhd-9', 'sony-avc-720p-6'] },
      sourceUrl: FX3A_SRC, notes: 'Cinema 24.00 متاح في DCI 4K.',
    }));
  });

  // ---------------------------------------------------------------------------
  // 10. Sony FX5 (ILME-FX5) — XAVC + X-OCN RAW (card_time_estimate)
  // ---------------------------------------------------------------------------
  const FX5_SRC = 'https://helpguide.sony.net/ilc/2630/v1/en/contents/clip_recordingplayback_time.html';
  const sonyFx5Records = [];
  const fx5Proxy = ['sony-hevc-fhd-16', 'sony-hevc-fhd-9', 'sony-avc-720p-6'];

  // Compressed XAVC HS-L & S-L
  const fx5CompressedRows = [
    { codec: 'XAVC HS-L 422', res: 'UHD 4K', fps: ['23.98'], q: [100, 50, 50], modes: ['FF 5K 16:9', 'FFc 4.5K 16:9'], depth: 10, chroma: '4:2:2' },
    { codec: 'XAVC HS-L 422', res: 'UHD 4K', fps: ['50', '59.94'], q: [200, 100, 100], modes: ['FF 5K 16:9', 'FFc 4.5K 16:9'], depth: 10, chroma: '4:2:2' },
    { codec: 'XAVC HS-L 422', res: 'UHD 4K', fps: ['100', '119.88'], q: [280, 280, 280], modes: ['FF 5K 16:9', 'FFc 4.5K 16:9'], depth: 10, chroma: '4:2:2' },
    { codec: 'XAVC HS-L 420', res: 'UHD 4K', fps: ['23.98'], q: [100, 50, 30], modes: ['FF 5K 16:9', 'FFc 4.5K 16:9'], depth: 10, chroma: '4:2:0' },
    { codec: 'XAVC HS-L 420', res: 'UHD 4K', fps: ['50', '59.94'], q: [150, 75, 45], modes: ['FF 5K 16:9', 'FFc 4.5K 16:9'], depth: 10, chroma: '4:2:0' },
    { codec: 'XAVC HS-L 420', res: 'UHD 4K', fps: ['100', '119.88'], q: [200, 200, 200], modes: ['FF 5K 16:9', 'FFc 4.5K 16:9'], depth: 10, chroma: '4:2:0' },
    { codec: 'XAVC S-L 422', res: 'UHD 4K', fps: ['23.98'], q: [100, 100, 100], modes: ['FF 5K 16:9', 'FFc 4.5K 16:9'], depth: 10, chroma: '4:2:2' },
    { codec: 'XAVC S-L 422', res: 'UHD 4K', fps: ['25', '29.97'], q: [140, 140, 140], modes: ['FF 5K 16:9', 'FFc 4.5K 16:9'], depth: 10, chroma: '4:2:2' },
    { codec: 'XAVC S-L 422', res: 'UHD 4K', fps: ['50', '59.94'], q: [200, 200, 200], modes: ['FF 5K 16:9', 'FFc 4.5K 16:9'], depth: 10, chroma: '4:2:2' },
    { codec: 'XAVC S-L 422', res: 'UHD 4K', fps: ['100', '119.88'], q: [280, 280, 280], modes: ['FF 5K 16:9', 'FFc 4.5K 16:9'], depth: 10, chroma: '4:2:2' },
    { codec: 'XAVC S-L 420', res: 'UHD 4K', fps: ['23.98', '25', '29.97'], q: [100, 60, 60], modes: ['FF 5K 16:9', 'FFc 4.5K 16:9'], depth: 8, chroma: '4:2:0' },
    { codec: 'XAVC S-L 420', res: 'UHD 4K', fps: ['50', '59.94'], q: [150, 150, 150], modes: ['FF 5K 16:9', 'FFc 4.5K 16:9'], depth: 8, chroma: '4:2:0' },
    { codec: 'XAVC S-L 420', res: 'UHD 4K', fps: ['100', '119.88'], q: [200, 200, 200], modes: ['FF 5K 16:9', 'FFc 4.5K 16:9'], depth: 8, chroma: '4:2:0' },
    { codec: 'XAVC S-L 422', res: 'FHD', fps: ['23.98', '25', '29.97', '50', '59.94'], q: [50, 50, 50], modes: ['FF 5K 16:9', 'S35 3.2K 16:9'], depth: 10, chroma: '4:2:2' },
    { codec: 'XAVC S-L 420', res: 'FHD', fps: ['23.98'], q: [50, 50, 50], modes: ['FF 5K 16:9', 'S35 3.2K 16:9'], depth: 8, chroma: '4:2:0' },
    { codec: 'XAVC S-L 420', res: 'FHD', fps: ['25', '29.97'], q: [50, 16, 16], modes: ['FF 5K 16:9', 'S35 3.2K 16:9'], depth: 8, chroma: '4:2:0' },
    { codec: 'XAVC S-L 420', res: 'FHD', fps: ['50', '59.94'], q: [50, 25, 25], modes: ['FF 5K 16:9', 'S35 3.2K 16:9'], depth: 8, chroma: '4:2:0' },
    { codec: 'XAVC S-L 420', res: 'FHD', fps: ['100', '119.88'], q: [100, 60, 60], modes: ['FF 5K 16:9', 'S35 3.2K 16:9'], depth: 8, chroma: '4:2:0' },
  ];
  const qLabels = ['High', 'Mid', 'Low'];
  fx5CompressedRows.forEach((r) => {
    r.modes.forEach((imagerMode) => {
      r.fps.forEach((fps) => {
        const seen = new Set();
        r.q.forEach((mbps, i) => {
          const ql = qLabels[i];
          const key = `${mbps}`;
          // Keep menu names while avoiding duplicate identical-rate clutter unless helpful
          if (seen.has(key) && i > 0) return;
          seen.add(key);
          const sameRateCount = r.q.filter((x) => x === mbps).length;
          const displayQ = sameRateCount === 3 ? 'High / Mid / Low' : (sameRateCount === 2 && i === 1 ? 'Mid / Low' : ql);
          const isHfr = fps === '100' || fps === '119.88';
          sonyFx5Records.push(makeRecord({
            cameraId: 'sony-fx5', videoSystem: fpsSystem(fps), recordingMode: 'Normal', imagerMode,
            fileFormat: r.codec.startsWith('XAVC HS') ? 'XAVC HS-L' : 'XAVC S-L',
            codec: r.codec, resolutionLabel: r.res, captureFps: fps, playbackFps: fps,
            recordSetting: `${displayQ} (${mbps} Mbps)`, bitDepth: r.depth, chroma: r.chroma,
            quality: displayQ, hdrMode: 'SDR / HLG / S-Log3', bitrateMbps: mbps,
            rateBasis: 'capture_seconds', rateKind: 'manufacturer_nominal', audioIncluded: false,
            compatibility: { audioAllowed: true, proxyAllowed: !isHfr, proxyProfiles: isHfr ? [] : fx5Proxy },
            sourceUrl: FX5_SRC,
          }));
        });
      });
    });
  });

  // FX5 XAVC S-I (4:2:2 10-bit Intra)
  [
    ['23.98', 240, 89, true],
    ['24.00', 240, null, true],
    ['25', 250, 93, true],
    ['29.97', 300, 111, true],
    ['50', 500, 185, true],
    ['59.94', 600, 222, true],
  ].forEach(([fps, r4k, rhd]) => {
    // DCI 4K (FF 5K 17:9 & FFc 4.5K 17:9) — supports 24.00
    ['FF 5K 17:9', 'FFc 4.5K 17:9'].forEach((imagerMode) => {
      sonyFx5Records.push(makeRecord({
        cameraId: 'sony-fx5', videoSystem: fpsSystem(fps), recordingMode: 'Normal', imagerMode,
        fileFormat: 'XAVC S-I DCI 4K', codec: 'XAVC S-I (H.264 Intra)', resolutionLabel: 'DCI 4K',
        captureFps: fps, playbackFps: fps, recordSetting: `${r4k}M 422-10`,
        bitDepth: 10, chroma: '4:2:2', quality: `${r4k}M`, hdrMode: 'SDR / HLG / S-Log3',
        bitrateMbps: r4k, rateBasis: 'capture_seconds', rateKind: 'manufacturer_nominal',
        audioIncluded: false, compatibility: { audioAllowed: true, proxyAllowed: true, proxyProfiles: fx5Proxy },
        sourceUrl: FX5_SRC,
      }));
    });
    // UHD 4K & FHD (no 24.00)
    if (fps !== '24.00') {
      ['FF 5K 16:9', 'FFc 4.5K 16:9'].forEach((imagerMode) => {
        sonyFx5Records.push(makeRecord({
          cameraId: 'sony-fx5', videoSystem: fpsSystem(fps), recordingMode: 'Normal', imagerMode,
          fileFormat: 'XAVC S-I 4K', codec: 'XAVC S-I (H.264 Intra)', resolutionLabel: 'UHD 4K',
          captureFps: fps, playbackFps: fps, recordSetting: `${r4k}M 422-10`,
          bitDepth: 10, chroma: '4:2:2', quality: `${r4k}M`, hdrMode: 'SDR / HLG / S-Log3',
          bitrateMbps: r4k, rateBasis: 'capture_seconds', rateKind: 'manufacturer_nominal',
          audioIncluded: false, compatibility: { audioAllowed: true, proxyAllowed: true, proxyProfiles: fx5Proxy },
          sourceUrl: FX5_SRC,
        }));
      });
      if (rhd !== null) {
        ['FF 5K 16:9', 'S35 3.2K 16:9'].forEach((imagerMode) => {
          sonyFx5Records.push(makeRecord({
            cameraId: 'sony-fx5', videoSystem: fpsSystem(fps), recordingMode: 'Normal', imagerMode,
            fileFormat: 'XAVC S-I HD', codec: 'XAVC S-I (H.264 Intra)', resolutionLabel: 'FHD',
            captureFps: fps, playbackFps: fps, recordSetting: `${rhd}M 422-10`,
            bitDepth: 10, chroma: '4:2:2', quality: `${rhd}M`, hdrMode: 'SDR / HLG / S-Log3',
            bitrateMbps: rhd, rateBasis: 'capture_seconds', rateKind: 'manufacturer_nominal',
            audioIncluded: false, compatibility: { audioAllowed: true, proxyAllowed: true, proxyProfiles: fx5Proxy },
            sourceUrl: FX5_SRC,
          }));
        });
      }
    }
  });

  // FX5 Internal X-OCN RAW (16-bit scene-linear, card_time_estimate on 960GB CFexpress A VPG400)
  const fx5XocnTable = [
    { fps: ['23.98', '24.00'], mins: { 'FF 5K 3:2': [174, 232, 289], 'FF 5K 17:9': [218, 292, 363], 'FF 5K 16:9': [205, 274, 341], 'FFc 3.8K 16:9': [341, 454, 562] } },
    { fps: ['25'], mins: { 'FF 5K 3:2': [167, 223, 278], 'FF 5K 17:9': [210, 280, 348], 'FF 5K 16:9': [197, 263, 327], 'FFc 3.8K 16:9': [328, 436, 540] } },
    { fps: ['29.97'], mins: { 'FF 5K 3:2': [139, 186, 232], 'FF 5K 17:9': [175, 234, 291], 'FF 5K 16:9': [164, 220, 273], 'FFc 3.8K 16:9': [274, 364, 451] } },
    { fps: ['50'], mins: { 'FF 5K 3:2': [83, 112, 139], 'FF 5K 17:9': [105, 141, 175], 'FF 5K 16:9': [99, 132, 164], 'FFc 3.8K 16:9': [165, 219, 272] } },
    { fps: ['59.94'], mins: { 'FF 5K 3:2': [69, 93, 116], 'FF 5K 17:9': [88, 117, 146], 'FF 5K 16:9': [82, 110, 137], 'FFc 3.8K 16:9': [137, 183, 227] } },
  ];
  const xocnLevels = ['LT', 'C1', 'C2'];
  fx5XocnTable.forEach((row) => {
    row.fps.forEach((fps) => {
      Object.entries(row.mins).forEach(([imagerMode, arr]) => {
        arr.forEach((refMinutes, idx) => {
          const level = xocnLevels[idx];
          sonyFx5Records.push(makeRecord({
            cameraId: 'sony-fx5', videoSystem: fpsSystem(fps), recordingMode: 'RAW (Internal)',
            imagerMode, fileFormat: 'X-OCN', codec: `X-OCN ${level}`,
            resolutionLabel: imagerMode, captureFps: fps, playbackFps: fps,
            recordSetting: `X-OCN ${level} (16-bit)`, bitDepth: 16, chroma: 'RAW 16-bit linear',
            quality: level, hdrMode: 'RAW Scene-Linear',
            bitrateMbps: null, referenceCardGB: 960, referenceMinutes: refMinutes,
            rateBasis: 'capture_seconds', rateKind: 'card_time_estimate', audioIncluded: true,
            compatibility: { audioAllowed: false, proxyAllowed: true, proxyProfiles: ['fx5-xocn-avc-9'] },
            sourceUrl: FX5_SRC,
            notes: `تقدير تخطيطي مبني على بطاقة CFexpress Type A VPG400 سعة 960GB (${refMinutes} دقيقة). شامل الصوت ضمن تقدير البطاقة.`,
          }));
        });
      });
    });
  });

  // ---------------------------------------------------------------------------
  // Cameras Catalog
  // ---------------------------------------------------------------------------
  const CAMERAS = [
    {
      id: 'sony-fx5', brand: 'Sony', name: 'Sony FX5 (ILME-FX5)', shortName: 'FX5',
      hasInternalRaw: true, hasExternalRaw: true, supportsProxy: true, supportsSimultaneous: true,
      supportsAudioConfig: true, defaultAudio: { type: 'PCM', channels: 4, sampleRateHz: 48000, bitDepth: 24 },
      sourceUrl: FX5_SRC,
      notes: 'دعم X-OCN RAW داخلي (CFexpress Type A VPG400) وXAVC. بدون أوضاع Firmware مستقبلية غير مؤكدة.',
      records: sonyFx5Records,
    },
    {
      id: 'sony-fx3a', brand: 'Sony', name: 'Sony FX3A (ILME-FX3A)', shortName: 'FX3A',
      hasInternalRaw: false, hasExternalRaw: true, supportsProxy: true, supportsSimultaneous: true,
      supportsAudioConfig: true, defaultAudio: { type: 'PCM', channels: 2, sampleRateHz: 48000, bitDepth: 24 },
      sourceUrl: FX3A_SRC,
      notes: 'الموديل المعتمد FX3A (وليس FX3). يدعم DCI 4K وUHD 120p وإخراج RAW 16-bit عبر HDMI إلى مسجل متوافق.',
      records: sonyFx3aRecords,
    },
    {
      id: 'sony-a7-iv', brand: 'Sony', name: 'Sony Alpha A7 IV (ILCE-7M4)', shortName: 'A7 IV',
      hasInternalRaw: false, hasExternalRaw: false, supportsProxy: true, supportsSimultaneous: true,
      supportsAudioConfig: true, defaultAudio: { type: 'PCM', channels: 2, sampleRateHz: 48000, bitDepth: 24 },
      sourceUrl: A74_SRC,
      notes: 'لا يدعم 4K 100/120p أو RAW داخلي أو إخراج ProRes RAW إلى Atomos. 4K 50/60p بـ Super 35 crop.',
      records: sonyA74Records,
    },
    {
      id: 'sony-a7-iii', brand: 'Sony', name: 'Sony Alpha A7 III (ILCE-7M3)', shortName: 'A7 III',
      hasInternalRaw: false, hasExternalRaw: false, supportsProxy: true, supportsSimultaneous: true,
      supportsAudioConfig: true, defaultAudio: { type: 'PCM', channels: 2, sampleRateHz: 48000, bitDepth: 16 },
      sourceUrl: A73_SRC,
      notes: 'لا يدعم 4K 50/60p أو RAW داخلي. Proxy 720p 9Mbps متاح إلا مع AVCHD أو 100/120p.',
      records: sonyA73Records,
    },
    {
      id: 'canon-r50', brand: 'Canon', name: 'Canon EOS R50', shortName: 'EOS R50',
      hasInternalRaw: false, hasExternalRaw: false, supportsProxy: false, supportsSimultaneous: false,
      supportsAudioConfig: true, defaultAudio: { type: 'AAC', kbps: 256 },
      sourceUrl: R50_SRC,
      notes: 'لا يدعم 4K 50/60p أو RAW داخلي أو Canon Log. تفعيل HDR PQ يحوّل الترميز إلى H.265 10-bit ويزيد الحجم.',
      records: canonR50Records,
    },
    {
      id: 'canon-5d-mk4', brand: 'Canon', name: 'Canon EOS 5D Mark IV', shortName: '5D Mk IV',
      hasInternalRaw: false, hasExternalRaw: false, supportsProxy: false, supportsSimultaneous: false,
      supportsAudioConfig: true, defaultAudio: { type: 'PCM', channels: 2, sampleRateHz: 48000, bitDepth: 16 },
      sourceUrl: C5D4_SRC,
      notes: 'DCI 4K Motion JPEG 500 Mbps. حد المقطع 29:59 وHFR 7:29.',
      records: canon5d4Records,
    },
    {
      id: 'canon-6d-mk2', brand: 'Canon', name: 'Canon EOS 6D Mark II', shortName: '6D Mk II',
      hasInternalRaw: false, hasExternalRaw: false, supportsProxy: false, supportsSimultaneous: false,
      supportsAudioConfig: true, defaultAudio: { type: 'AAC', kbps: 256 },
      sourceUrl: C6D2_SRC,
      notes: '4K متاح في Time-lapse فقط (Motion JPEG 500 Mbps).',
      records: canon6d2Records,
    },
    {
      id: 'canon-5d-mk3', brand: 'Canon', name: 'Canon EOS 5D Mark III', shortName: '5D Mk III',
      hasInternalRaw: false, hasExternalRaw: false, supportsProxy: false, supportsSimultaneous: false,
      supportsAudioConfig: false, defaultAudio: { type: 'NONE' },
      sourceUrl: 'https://www.usa.canon.com/support/p/eos-5d-mark-iii',
      notes: 'قيم Canon معلنة كـ MB/min شاملة صوت LPCM ضمن MOV (حد المقطع 29:59).',
      records: buildCanon6d5d3('canon-5d-mk3', 'https://www.usa.canon.com/support/p/eos-5d-mark-iii'),
    },
    {
      id: 'canon-6d', brand: 'Canon', name: 'Canon EOS 6D', shortName: 'EOS 6D',
      hasInternalRaw: false, hasExternalRaw: false, supportsProxy: false, supportsSimultaneous: false,
      supportsAudioConfig: false, defaultAudio: { type: 'NONE' },
      sourceUrl: 'https://www.usa.canon.com/support/p/eos-6d',
      notes: 'قيم Canon معلنة كـ MB/min شاملة صوت LPCM ضمن MOV (حد المقطع 29:59).',
      records: buildCanon6d5d3('canon-6d', 'https://www.usa.canon.com/support/p/eos-6d'),
    },
    {
      id: 'canon-5d-mk2', brand: 'Canon', name: 'Canon EOS 5D Mark II', shortName: '5D Mk II',
      hasInternalRaw: false, hasExternalRaw: false, supportsProxy: false, supportsSimultaneous: false,
      supportsAudioConfig: false, defaultAudio: { type: 'NONE' },
      sourceUrl: C5D2_SRC,
      notes: 'قيم Canon معلنة كـ MB/min (نسخة مؤرشفة للدليل). حد المقطع قد يتوقف عند 4GB أو 29:59.',
      records: canon5d2Records,
    },
  ];

  const PROXY_PROFILES = {
    'a7iii-720p-9': { id: 'a7iii-720p-9', label: 'XAVC S HD 720p — 9 Mbps', bitrateMbps: 9, resolution: '1280×720', codec: 'H.264' },
    'sony-hevc-fhd-16': { id: 'sony-hevc-fhd-16', label: 'XAVC HS HD FHD — 16 Mbps (4:2:0 10-bit)', bitrateMbps: 16, resolution: '1920×1080', codec: 'H.265' },
    'sony-hevc-fhd-9': { id: 'sony-hevc-fhd-9', label: 'XAVC HS HD FHD — 9 Mbps (4:2:0 10-bit)', bitrateMbps: 9, resolution: '1920×1080', codec: 'H.265' },
    'sony-avc-720p-6': { id: 'sony-avc-720p-6', label: 'XAVC S HD 720p — 6 Mbps (4:2:0 8-bit)', bitrateMbps: 6, resolution: '1280×720', codec: 'H.264' },
    'fx5-xocn-avc-9': { id: 'fx5-xocn-avc-9', label: 'AVC 1920P — 9 Mbps (X-OCN Proxy)', bitrateMbps: 9, resolution: '1920×1080', codec: 'H.264' },
  };

  // Documented Apple ProRes target rates at UHD 3840x2160 (§11)
  const EXTERNAL_PRORES_UHD = [
    { id: 'prores-lt-24', label: 'ProRes 422 LT — UHD 24p (328 Mbps)', codec: 'ProRes 422 LT', fps: 24, bitrateMbps: 328 },
    { id: 'prores-lt-25', label: 'ProRes 422 LT — UHD 25p (342 Mbps)', codec: 'ProRes 422 LT', fps: 25, bitrateMbps: 342 },
    { id: 'prores-lt-30', label: 'ProRes 422 LT — UHD 30p (410 Mbps)', codec: 'ProRes 422 LT', fps: 30, bitrateMbps: 410 },
    { id: 'prores-lt-50', label: 'ProRes 422 LT — UHD 50p (684 Mbps)', codec: 'ProRes 422 LT', fps: 50, bitrateMbps: 684 },
    { id: 'prores-lt-60', label: 'ProRes 422 LT — UHD 60p (821 Mbps)', codec: 'ProRes 422 LT', fps: 60, bitrateMbps: 821 },
    { id: 'prores-422-24', label: 'ProRes 422 — UHD 24p (471 Mbps)', codec: 'ProRes 422', fps: 24, bitrateMbps: 471 },
    { id: 'prores-422-25', label: 'ProRes 422 — UHD 25p (492 Mbps)', codec: 'ProRes 422', fps: 25, bitrateMbps: 492 },
    { id: 'prores-422-30', label: 'ProRes 422 — UHD 30p (589 Mbps)', codec: 'ProRes 422', fps: 30, bitrateMbps: 589 },
    { id: 'prores-422-50', label: 'ProRes 422 — UHD 50p (983 Mbps)', codec: 'ProRes 422', fps: 50, bitrateMbps: 983 },
    { id: 'prores-422-60', label: 'ProRes 422 — UHD 60p (1178 Mbps)', codec: 'ProRes 422', fps: 60, bitrateMbps: 1178 },
    { id: 'prores-hq-24', label: 'ProRes 422 HQ — UHD 24p (707 Mbps)', codec: 'ProRes 422 HQ', fps: 24, bitrateMbps: 707 },
    { id: 'prores-hq-25', label: 'ProRes 422 HQ — UHD 25p (737 Mbps)', codec: 'ProRes 422 HQ', fps: 25, bitrateMbps: 737 },
    { id: 'prores-hq-30', label: 'ProRes 422 HQ — UHD 30p (884 Mbps)', codec: 'ProRes 422 HQ', fps: 30, bitrateMbps: 884 },
    { id: 'prores-hq-50', label: 'ProRes 422 HQ — UHD 50p (1475 Mbps)', codec: 'ProRes 422 HQ', fps: 50, bitrateMbps: 1475 },
    { id: 'prores-hq-60', label: 'ProRes 422 HQ — UHD 60p (1768 Mbps)', codec: 'ProRes 422 HQ', fps: 60, bitrateMbps: 1768 },
  ];

  const CARD_CAPACITIES_GB = [32, 64, 128, 256, 512, 960, 1000, 2000, 4000];

  function getCameraById(id) {
    return CAMERAS.find((c) => c.id === id) || CAMERAS[0];
  }

  return {
    version: '1.0',
    referenceDate: '2026-12-29',
    CAMERAS,
    PROXY_PROFILES,
    EXTERNAL_PRORES_UHD,
    CARD_CAPACITIES_GB,
    getCameraById,
  };
});
