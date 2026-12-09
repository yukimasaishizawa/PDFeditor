const $ = (selector) => document.querySelector(selector);

const fileInput = $('#fileInput');
const dropZone = $('#dropZone');
const browseButton = $('#browseButton');
const queue = $('#queue');
const toolbar = $('#toolbar');
const conversionPanel = $('#conversionPanel');
const convertButton = $('#convertButton');
const clearButton = $('#clearButton');
const progressCard = $('#progressCard');
const progressFill = $('#progressFill');
const progressPercent = $('#progressPercent');
const progressTitle = $('#progressTitle');
const progressDetail = $('#progressDetail');
const results = $('#results');
const resultList = $('#resultList');
const fileCount = $('#fileCount');
const formatHint = $('#formatHint');
const convertMoreButton = $('#convertMoreButton');
const audioPanel = $('#audioPanel');
const normalizeAudio = $('#normalizeAudio');
const limitAudio = $('#limitAudio');
const limiterThreshold = $('#limiterThreshold');
const thresholdValue = $('#thresholdValue');
const audioNote = $('#audioNote');

const formats = {
  image: [
    ['PNG — lossless', 'png', 'image/png'],
    ['JPEG — compact', 'jpg', 'image/jpeg'],
    ['JPEG — .jpeg extension', 'jpeg', 'image/jpeg'],
    ['WebP — modern', 'webp', 'image/webp'],
  ],
  document: [
    ['TXT — plain text', 'txt', 'text/plain'],
    ['MD — Markdown', 'md', 'text/markdown'],
    ['CSV — comma-separated values', 'csv', 'text/csv'],
    ['PDF — document', 'pdf', 'application/pdf'],
  ],
  movie: [
    ['WebM — video', 'webm', 'video/webm'],
    ['MP4 — video', 'mp4', 'video/mp4'],
    ['MP3 — audio (encoder needed)', 'mp3', 'audio/mpeg'],
    ['WAV — extracted audio', 'wav', 'audio/wav'],
  ],
  music: [
    ['MP3 — audio', 'mp3', 'audio/mpeg'],
    ['WAV — lossless', 'wav', 'audio/wav'],
  ],
  archive: [
    ['ZIP — archive', 'zip', 'application/zip'],
    ['TAR — archive', 'tar', 'application/x-tar'],
  ],
};

const extensionGroups = {
  image: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'heic', 'heif'],
  document: ['pdf', 'docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt', 'txt', 'md'],
  movie: ['mp4', 'mov', 'webm', 'mkv', 'avi'],
  music: ['mp3', 'aac', 'wav'],
  archive: ['zip', '7z', 'rar', 'tar', 'gz'],
};

const allFormats = Object.entries(formats);
let selectedFiles = [];
let convertedResults = [];
const targetMap = new Map();
let pdfJsPromise;
let heicPromise;
let mammothPromise;
let sheetJsPromise;
let jsZipPromise;

const getExtension = (name) => name.split('.').pop().toLowerCase();
const fileKey = (file) => `${file.name}-${file.size}-${file.lastModified}`;

function categoryFor(file) {
  const extension = getExtension(file.name);
  return (
    Object.keys(extensionGroups).find((category) =>
      extensionGroups[category].includes(extension),
    ) || 'document'
  );
}

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  return `${(bytes / 1024 ** index).toFixed(index ? 1 : 0)} ${units[index]}`;
}

function prettyCategory(category) {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

function iconFor(category) {
  return { image: 'IMG', document: 'DOC', movie: 'MOV', music: '♫', archive: 'ZIP' }[
    category
  ];
}

function safeName(name) {
  return name.replace(/[^a-z0-9._-]/gi, '_');
}

function audioEnabled() {
  return normalizeAudio.checked || limitAudio.checked;
}

function audioSettings() {
  return {
    normalize: normalizeAudio.checked,
    limit: limitAudio.checked,
    threshold: Number(limiterThreshold.value),
  };
}

function hasMedia() {
  return selectedFiles.some((file) => ['movie', 'music'].includes(categoryFor(file)));
}

function getFormat(extension) {
  return allFormats
    .flatMap(([, entries]) => entries)
    .find((entry) => entry[1] === extension);
}

function supportedTargetsFor(file) {
  const extension = getExtension(file.name);
  const category = categoryFor(file);
  if (category === 'music') {
    return [
      ['WAV — processed audio', 'wav', 'audio/wav'],
    ];
  }
  if (category === 'movie') {
    return [
      ['WebM — processed movie audio', 'webm', 'video/webm'],
      ['WAV — extracted audio', 'wav', 'audio/wav'],
    ];
  }
  if (extension === 'pdf') {
    return [
      ['JPG — first PDF page', 'jpg', 'image/jpeg'],
      ['JPEG — first PDF page', 'jpeg', 'image/jpeg'],
      ['PNG — first PDF page', 'png', 'image/png'],
    ];
  }
  if (['jpg', 'jpeg', 'png', 'heic', 'heif'].includes(extension)) {
    return [
      ['PDF — single image document', 'pdf', 'application/pdf'],
      ['JPG — converted image', 'jpg', 'image/jpeg'],
      ['JPEG — .jpeg extension', 'jpeg', 'image/jpeg'],
      ['PNG — converted image', 'png', 'image/png'],
    ];
  }
  if (['docx', 'doc', 'pptx', 'ppt'].includes(extension)) {
    return [
      ['PDF — document', 'pdf', 'application/pdf'],
      ['TXT — plain text', 'txt', 'text/plain'],
    ];
  }
  if (['xlsx', 'xls'].includes(extension)) {
    return [
      ['CSV — comma-separated values', 'csv', 'text/csv'],
      ['TXT — plain text', 'txt', 'text/plain'],
      ['PDF — document', 'pdf', 'application/pdf'],
    ];
  }
  if (extension === 'txt' || extension === 'md') {
    return [
      ['PDF — document', 'pdf', 'application/pdf'],
      ['TXT — plain text', 'txt', 'text/plain'],
    ];
  }
  return [];
}

function defaultTargetFor(file) {
  return supportedTargetsFor(file)[0]?.[1] || '';
}

function addFiles(files) {
  const incoming = Array.from(files);
  const existing = new Set(selectedFiles.map(fileKey));

  selectedFiles = [
    ...selectedFiles,
    ...incoming.filter((file) => !existing.has(fileKey(file))),
  ];
  renderQueue();
}

function optionsFor(file) {
  const targets = supportedTargetsFor(file);
  if (!targets.length) {
    return '<option value="">No supported conversion available</option>';
  }
  return targets
    .map(([label, extension]) => `<option value="${extension}">${label}</option>`)
    .join('');
}

function renderQueue() {
  queue.innerHTML = '';
  fileCount.textContent = `${selectedFiles.length} file${selectedFiles.length === 1 ? '' : 's'} selected`;
  toolbar.classList.toggle('hidden', !selectedFiles.length);
  conversionPanel.classList.toggle('hidden', !selectedFiles.length);

  if (!selectedFiles.length) return;

  selectedFiles.forEach((file) => {
    const key = fileKey(file);
    const category = categoryFor(file);
    const item = document.createElement('div');

    item.className = 'queue-item';
    item.innerHTML = `
      <div class="file-thumb">${iconFor(category)}</div>
      <div class="queue-file-copy">
        <div class="queue-name" title="${file.name}">${file.name}</div>
        <div class="queue-meta">${prettyCategory(category)} · ${formatBytes(file.size)}</div>
      </div>
      <label class="file-target-wrap">
        <span>Output format</span>
        <select class="file-target" data-file-key="${key}">
          ${optionsFor(file)}
        </select>
      </label>`;

    queue.appendChild(item);

    const select = item.querySelector('.file-target');
    select.value = targetMap.get(key) || defaultTargetFor(file);
    targetMap.set(key, select.value);
    select.addEventListener('change', (event) => {
      targetMap.set(key, event.target.value);
    });
  });

  formatHint.textContent = 'Supported: PDF, images, Office files, text, music, and movies';
  updateAudioPanel();
}

function updateAudioPanel() {
  const visible = selectedFiles.some((file) => ['movie', 'music'].includes(categoryFor(file)));
  audioPanel.classList.toggle('hidden', !visible);
  audioNote.textContent = visible
    ? 'Audio treatment is applied when a browser-supported audio output is selected.'
    : 'Audio processing is paused while the focused document and image converter is active.';
}

function resetWorkspace() {
  selectedFiles = [];
  convertedResults = [];
  targetMap.clear();
  fileInput.value = '';
  queue.innerHTML = '';
  resultList.innerHTML = '';
  toolbar.classList.add('hidden');
  conversionPanel.classList.add('hidden');
  audioPanel.classList.add('hidden');
  progressCard.classList.add('hidden');
  results.classList.add('hidden');
  normalizeAudio.checked = false;
  limitAudio.checked = false;
}

async function imageConvert(file, format) {
  const sourceFile = await normalizeImageFile(file);
  const image = await new Promise((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = reject;
    element.src = URL.createObjectURL(sourceFile);
  });

  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext('2d').drawImage(image, 0, 0);
  URL.revokeObjectURL(image.src);

  return new Promise((resolve) =>
    canvas.toBlob(resolve, format[2], ['jpg', 'jpeg'].includes(format[1]) ? 0.9 : undefined),
  );
}

function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (pdfJsPromise) return pdfJsPromise;

  pdfJsPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    script.onload = () => {
      if (!window.pdfjsLib) {
        reject(new Error('PDF.js loaded without exposing its browser API.'));
        return;
      }
      window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      resolve(window.pdfjsLib);
    };
    script.onerror = () => reject(new Error('PDF.js could not be loaded. Check your internet connection.'));
    document.head.appendChild(script);
  });

  return pdfJsPromise;
}

async function pdfToJpg(file) {
  const pages = await pdfToImages(file, 'image/jpeg', 0.92);
  return pages[0];
}

async function renderPdfPage(documentProxy, pageNumber, mimeType, quality) {
  const page = await documentProxy.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 2 });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error(`The browser could not export PDF page ${pageNumber} as ${mimeType}.`));
    }, mimeType, quality);
  });
}

async function pdfToImage(file, mimeType, quality) {
  const pages = await pdfToImages(file, mimeType, quality);
  return pages[0];
}

async function pdfToImages(file, mimeType, quality) {
  const pdfjs = await loadPdfJs();
  const documentProxy = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages = [];
  for (let pageNumber = 1; pageNumber <= documentProxy.numPages; pageNumber += 1) {
    pages.push(await renderPdfPage(documentProxy, pageNumber, mimeType, quality));
  }
  return pages;
}

function loadHeicDecoder() {
  if (window.heic2any) return Promise.resolve(window.heic2any);
  if (heicPromise) return heicPromise;

  heicPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/heic2any@0.0.4/dist/heic2any.min.js';
    script.onload = () => {
      if (!window.heic2any) {
        reject(new Error('The HEIC decoder loaded without exposing its browser API.'));
        return;
      }
      resolve(window.heic2any);
    };
    script.onerror = () => reject(new Error('The HEIC decoder could not be loaded. Check your internet connection.'));
    document.head.appendChild(script);
  });

  return heicPromise;
}

function loadScriptOnce(globalName, source, promiseKey) {
  if (window[globalName]) return Promise.resolve(window[globalName]);
  if (promiseKey.value) return promiseKey.value;

  promiseKey.value = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = source;
    script.onload = () => window[globalName]
      ? resolve(window[globalName])
      : reject(new Error(`${globalName} loaded without exposing its browser API.`));
    script.onerror = () => reject(new Error(`${globalName} could not be loaded. Check your internet connection.`));
    document.head.appendChild(script);
  });
  return promiseKey.value;
}

function loadMammoth() {
  return loadScriptOnce(
    'mammoth',
    'https://unpkg.com/mammoth@1.8.0/mammoth.browser.min.js',
    { get value() { return mammothPromise; }, set value(value) { mammothPromise = value; } },
  );
}

function loadSheetJs() {
  return loadScriptOnce(
    'XLSX',
    'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
    { get value() { return sheetJsPromise; }, set value(value) { sheetJsPromise = value; } },
  );
}

function loadJsZip() {
  return loadScriptOnce(
    'JSZip',
    'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
    { get value() { return jsZipPromise; }, set value(value) { jsZipPromise = value; } },
  );
}

async function officeFileToText(file) {
  const extension = getExtension(file.name);
  if (extension === 'docx') {
    const mammoth = await loadMammoth();
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return result.value;
  }
  if (extension === 'pptx') {
    const JSZip = await loadJsZip();
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const slideNames = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const slideTexts = [];
    for (const name of slideNames) {
      const xml = await zip.files[name].async('string');
      const document = new DOMParser().parseFromString(xml, 'application/xml');
      slideTexts.push([...document.getElementsByTagName('a:t')]
        .map((node) => node.textContent)
        .join(' '));
    }
    return slideTexts.join('\n\n');
  }
  if (extension === 'doc' || extension === 'ppt') {
    throw new Error(`Legacy .${extension} files are recognized, but this browser build needs .${extension}x for text extraction.`);
  }
  throw new Error(`Office text extraction is not available for .${extension} files.`);
}

async function spreadsheetToCsv(file) {
  const XLSX = await loadSheetJs();
  const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  return workbook.SheetNames.map((name) => {
    const sheet = XLSX.utils.sheet_to_csv(workbook.Sheets[name]);
    return `--- ${name} ---\n${sheet}`;
  }).join('\n\n');
}

async function sourceFileToText(file) {
  const extension = getExtension(file.name);
  if (extension === 'txt' || extension === 'md') return file.text();
  if (['docx', 'doc', 'pptx', 'ppt'].includes(extension)) return officeFileToText(file);
  if (extension === 'xlsx' || extension === 'xls') return spreadsheetToCsv(file);
  throw new Error(`Text extraction is not available for .${extension} files.`);
}

async function normalizeImageFile(file) {
  const extension = getExtension(file.name);
  if (extension !== 'heic' && extension !== 'heif') return file;

  const heic2any = await loadHeicDecoder();
  const converted = await heic2any({ blob: file, toType: 'image/png' });
  return Array.isArray(converted) ? converted[0] : converted;
}

async function getImageDimensions(file) {
  const sourceFile = await normalizeImageFile(file);
  const image = await new Promise((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('The image dimensions could not be read.'));
    element.src = URL.createObjectURL(sourceFile);
  });
  const dimensions = { width: image.naturalWidth, height: image.naturalHeight };
  URL.revokeObjectURL(image.src);
  return dimensions;
}

function concatUint8Arrays(parts) {
  const totalLength = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(totalLength);
  let offset = 0;
  parts.forEach((part) => {
    output.set(part, offset);
    offset += part.length;
  });
  return output;
}

function asciiBytes(text) {
  return new TextEncoder().encode(text);
}

function pdfTextLiteral(text) {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E\t]/g, '?');
}

function textToPdf(text) {
  const lines = String(text)
    .replace(/\r\n/g, '\n')
    .split('\n')
    .flatMap((line) => line.match(/.{1,95}/g) || ['']);
  const visibleLines = lines.slice(0, 52);
  const content = [
    'BT',
    '/F1 10 Tf',
    '40 760 Td',
    '12 TL',
    ...visibleLines.map((line, index) => `${index ? 'T* ' : ''}(${pdfTextLiteral(line)}) Tj`),
    'ET',
  ].join('\n');
  const objects = [
    asciiBytes('<< /Type /Catalog /Pages 2 0 R >>'),
    asciiBytes('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),
    asciiBytes('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>'),
    asciiBytes('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>'),
    asciiBytes(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`),
  ];
  const header = asciiBytes('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');
  const chunks = [header];
  const offsets = [0];
  let offset = header.length;
  objects.forEach((object, index) => {
    const prefix = asciiBytes(`${index + 1} 0 obj\n`);
    const suffix = asciiBytes('\nendobj\n');
    offsets.push(offset);
    chunks.push(prefix, object, suffix);
    offset += prefix.length + object.length + suffix.length;
  });
  const xrefOffset = offset;
  const xref = [`xref\n0 ${objects.length + 1}\n`, '0000000000 65535 f \n'];
  offsets.slice(1).forEach((value) => xref.push(`${String(value).padStart(10, '0')} 00000 n \n`));
  chunks.push(asciiBytes(xref.join('')));
  chunks.push(asciiBytes(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`));
  return new Blob([concatUint8Arrays(chunks)], { type: 'application/pdf' });
}

async function jpgToPdf(file) {
  const jpegFile = await imageConvert(file, ['JPEG — compact', 'jpg', 'image/jpeg']);
  const jpegBytes = new Uint8Array(await jpegFile.arrayBuffer());
  const { width, height } = await getImageDimensions(file);
  const content = `q\n${width} 0 0 ${height} 0 0 cm\n/Im0 Do\nQ\n`;
  const objects = [
    asciiBytes('<< /Type /Catalog /Pages 2 0 R >>'),
    asciiBytes('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),
    asciiBytes(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`),
    concatUint8Arrays([
      asciiBytes(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`),
      jpegBytes,
      asciiBytes('\nendstream'),
    ]),
    asciiBytes(`<< /Length ${content.length} >>\nstream\n${content}endstream`),
  ];

  const header = asciiBytes('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');
  const chunks = [header];
  const offsets = [0];
  let offset = header.length;

  objects.forEach((object, index) => {
    const prefix = asciiBytes(`${index + 1} 0 obj\n`);
    const suffix = asciiBytes('\nendobj\n');
    offsets.push(offset);
    chunks.push(prefix, object, suffix);
    offset += prefix.length + object.length + suffix.length;
  });

  const xrefOffset = offset;
  const xref = [`xref\n0 ${objects.length + 1}\n`, '0000000000 65535 f \n'];
  offsets.slice(1).forEach((value) => {
    xref.push(`${String(value).padStart(10, '0')} 00000 n \n`);
  });
  chunks.push(asciiBytes(xref.join('')));
  chunks.push(asciiBytes(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`));

  return new Blob([concatUint8Arrays(chunks)], { type: 'application/pdf' });
}

function encodeWav(buffer) {
  const channels = buffer.numberOfChannels;
  const length = buffer.length * channels * 2 + 44;
  const view = new DataView(new ArrayBuffer(length));
  const write = (offset, text) => {
    [...text].forEach((character, index) => {
      view.setUint8(offset + index, character.charCodeAt(0));
    });
  };

  write(0, 'RIFF');
  view.setUint32(4, length - 8, true);
  write(8, 'WAVE');
  write(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  write(36, 'data');
  view.setUint32(40, length - 44, true);

  let offset = 44;
  for (let index = 0; index < buffer.length; index += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const sample = Math.max(
        -1,
        Math.min(1, buffer.getChannelData(channel)[index]),
      );
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([view], { type: 'audio/wav' });
}

async function processAudioBuffer(buffer) {
  const settings = audioSettings();
  const OfflineContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OfflineContext) throw new Error('Offline audio processing is not supported in this browser.');

  const offline = new OfflineContext(
    buffer.numberOfChannels,
    buffer.length,
    buffer.sampleRate,
  );
  const source = offline.createBufferSource();
  source.buffer = buffer;
  let node = source;

  if (settings.normalize) {
    let peak = 0;
    for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
      for (const sample of buffer.getChannelData(channel)) {
        peak = Math.max(peak, Math.abs(sample));
      }
    }
    const gain = offline.createGain();
    gain.gain.value = peak ? Math.min(0.89 / peak, 4) : 1;
    node.connect(gain);
    node = gain;
  }

  if (settings.limit) {
    const compressor = offline.createDynamicsCompressor();
    compressor.threshold.value = settings.threshold;
    compressor.knee.value = 0;
    compressor.ratio.value = 20;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.15;
    node.connect(compressor);
    node = compressor;
  }

  node.connect(offline.destination);
  source.start();
  return offline.startRendering();
}

async function processMusic(file) {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) throw new Error('Web Audio is not supported in this browser.');

  const context = new AudioContextClass();
  const decoded = await context.decodeAudioData(await file.arrayBuffer());
  const processed = await processAudioBuffer(decoded);
  await context.close();
  return encodeWav(processed);
}

async function processMovieToWav(file) {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) throw new Error('Movie audio extraction is not supported in this browser.');

  const video = document.createElement('video');
  video.src = URL.createObjectURL(file);
  video.preload = 'auto';
  video.playsInline = true;

  await new Promise((resolve, reject) => {
    video.onloadedmetadata = resolve;
    video.onerror = () => reject(new Error('This movie audio could not be read.'));
  });

  const context = new AudioContextClass();
  const source = context.createMediaElementSource(video);
  const processor = context.createScriptProcessor(4096, 2, 2);
  const chunks = [[], []];
  let node = source;

  if (audioSettings().normalize) {
    const gain = context.createGain();
    gain.gain.value = 1.15;
    node.connect(gain);
    node = gain;
  }

  if (audioSettings().limit) {
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = audioSettings().threshold;
    compressor.knee.value = 0;
    compressor.ratio.value = 20;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.15;
    node.connect(compressor);
    node = compressor;
  }

  processor.onaudioprocess = (event) => {
    for (let channel = 0; channel < 2; channel += 1) {
      const inputChannel = Math.min(channel, event.inputBuffer.numberOfChannels - 1);
      chunks[channel].push(new Float32Array(event.inputBuffer.getChannelData(inputChannel)));
    }
  };

  node.connect(processor);
  processor.connect(context.destination);
  await new Promise(async (resolve, reject) => {
    video.onended = resolve;
    try {
      await video.play();
    } catch (error) {
      reject(new Error(`The browser could not play this movie: ${error.message}`));
    }
  });

  processor.disconnect();
  source.disconnect();
  const total = chunks[0].reduce((sum, chunk) => sum + chunk.length, 0);
  const audioBuffer = context.createBuffer(2, total, context.sampleRate);

  for (let channel = 0; channel < 2; channel += 1) {
    const output = audioBuffer.getChannelData(channel);
    let offset = 0;
    chunks[channel].forEach((chunk) => {
      output.set(chunk, offset);
      offset += chunk.length;
    });
  }

  await context.close();
  URL.revokeObjectURL(video.src);
  return encodeWav(audioBuffer);
}

async function processMovieToWebM(file) {
  if (!HTMLMediaElement.prototype.captureStream && !HTMLMediaElement.prototype.mozCaptureStream) {
    throw new Error('Movie capture is not supported in this browser.');
  }

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    throw new Error('Web Audio is not supported in this browser.');
  }

  const video = document.createElement('video');
  video.src = URL.createObjectURL(file);
  video.playsInline = true;

  await new Promise((resolve, reject) => {
    video.onloadedmetadata = resolve;
    video.onerror = reject;
  });

  const context = new AudioContextClass();
  const source = context.createMediaElementSource(video);
  const destination = context.createMediaStreamDestination();
  let node = source;

  if (audioSettings().normalize) {
    const gain = context.createGain();
    gain.gain.value = 1.15;
    node.connect(gain);
    node = gain;
  }

  if (audioSettings().limit) {
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = audioSettings().threshold;
    compressor.knee.value = 0;
    compressor.ratio.value = 20;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.15;
    node.connect(compressor);
    node = compressor;
  }

  node.connect(destination);
  const stream = video.captureStream
    ? video.captureStream()
    : video.mozCaptureStream();
  stream.getAudioTracks().forEach((track) => stream.removeTrack(track));
  destination.stream.getAudioTracks().forEach((track) => stream.addTrack(track));

  const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
  const chunks = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size) chunks.push(event.data);
  };

  const result = new Promise((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
    recorder.onerror = reject;
  });

  video.onended = () => recorder.stop();
  recorder.start();
  await video.play();
  const blob = await result;
  URL.revokeObjectURL(video.src);
  await context.close();
  return blob;
}

async function convertFile(file, format) {
  if (!format) throw new Error('Choose an output format for every file.');

  const inputExtension = getExtension(file.name);
  const outputExtension = format[1];

  const officeInputs = ['docx', 'doc', 'pptx', 'ppt'];
  const spreadsheetInputs = ['xlsx', 'xls'];
  const textInputs = ['txt', 'md'];

  if (categoryFor(file) === 'music' && outputExtension === 'wav') {
    return processMusic(file);
  }
  if (categoryFor(file) === 'movie' && outputExtension === 'wav') {
    return processMovieToWav(file);
  }
  if (categoryFor(file) === 'movie' && outputExtension === 'webm') {
    return processMovieToWebM(file);
  }

  if (officeInputs.includes(inputExtension) || spreadsheetInputs.includes(inputExtension) || textInputs.includes(inputExtension)) {
    const text = await sourceFileToText(file);
    if (outputExtension === 'pdf') return textToPdf(text);
    if (outputExtension === 'txt') return new Blob([text], { type: 'text/plain' });
    if (outputExtension === 'csv' && spreadsheetInputs.includes(inputExtension)) {
      return new Blob([text], { type: 'text/csv' });
    }
  }

  if (inputExtension === 'pdf' && ['jpg', 'jpeg'].includes(outputExtension)) {
    return pdfToImages(file, 'image/jpeg', 0.92);
  }
  if (inputExtension === 'pdf' && outputExtension === 'png') {
    return pdfToImages(file, 'image/png');
  }
  if (['jpg', 'jpeg', 'png', 'heic', 'heif'].includes(inputExtension) && outputExtension === 'pdf') {
    return jpgToPdf(file);
  }
  if (['jpg', 'jpeg', 'png', 'heic', 'heif'].includes(inputExtension)
    && ['jpg', 'jpeg', 'png'].includes(outputExtension)) {
    return imageConvert(file, format);
  }
  throw new Error('This PDF/image conversion is not available in the current browser.');
}

function outputName(file, extension, index, pageNumber, pageCount) {
  const base = file.name.replace(/\.[^/.]+$/, '');
  const duplicateCount = selectedFiles.filter(
    (item) => item.name.replace(/\.[^/.]+$/, '') === base,
  ).length;
  const duplicateSuffix = duplicateCount > 1 ? `-${index + 1}` : '';
  const pageSuffix = pageCount > 1 ? `-page-${pageNumber}` : '';
  return `${safeName(base)}${duplicateSuffix}${pageSuffix}.${extension}`;
}

function setProgress(value, title, detail) {
  progressFill.style.width = `${value}%`;
  progressPercent.textContent = `${Math.round(value)}%`;
  progressTitle.textContent = title;
  progressDetail.textContent = detail;
}

async function startConversion() {
  if (!selectedFiles.length) return;

  convertButton.disabled = true;
  conversionPanel.classList.add('hidden');
  progressCard.classList.remove('hidden');
  results.classList.add('hidden');
  convertedResults = [];

  try {
    for (let index = 0; index < selectedFiles.length; index += 1) {
      const file = selectedFiles[index];
      const extension = targetMap.get(fileKey(file));
      const format = getFormat(extension);

      setProgress(
        (index / selectedFiles.length) * 100,
        `Converting ${file.name}`,
        `${index + 1} of ${selectedFiles.length} files`,
      );
      await new Promise((resolve) => setTimeout(resolve, 220));

      const converted = await convertFile(file, format);
      const blobs = Array.isArray(converted) ? converted : [converted];
      blobs.forEach((blob, pageIndex) => {
        convertedResults.push({
          name: outputName(file, format[1], index, pageIndex + 1, blobs.length),
          size: blob.size || file.size,
          url: URL.createObjectURL(blob),
        });
      });
      setProgress(
        ((index + 1) / selectedFiles.length) * 100,
        index + 1 === selectedFiles.length ? 'Conversion complete' : `Converting ${file.name}`,
        `${index + 1} of ${selectedFiles.length} files`,
      );
    }
    renderResults();
  } catch (error) {
    progressTitle.textContent = 'Conversion could not finish';
    progressDetail.textContent = error.message || 'Choose a supported target and try again.';
  } finally {
    convertButton.disabled = false;
  }
}

function renderResults() {
  resultList.innerHTML = convertedResults
    .map(
      (item) => `
        <div class="result-item">
          <span class="result-check">✓</span>
          <span class="result-name" title="${item.name}">${item.name}</span>
          <span class="result-size">${formatBytes(item.size)}</span>
          <a class="download-button" href="${item.url}" download="${item.name}">
            Download
          </a>
        </div>`,
    )
    .join('');

  results.classList.remove('hidden');
  progressCard.classList.add('hidden');
  results.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

browseButton.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('click', (event) => {
  if (event.target !== browseButton) fileInput.click();
});
dropZone.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    fileInput.click();
  }
});
fileInput.addEventListener('change', (event) => addFiles(event.target.files));

['dragenter', 'dragover'].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.add('dragging');
  });
});

['dragleave', 'drop'].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.remove('dragging');
  });
});

dropZone.addEventListener('drop', (event) => addFiles(event.dataTransfer.files));
clearButton.addEventListener('click', resetWorkspace);
convertMoreButton.addEventListener('click', resetWorkspace);
convertButton.addEventListener('click', startConversion);
limiterThreshold.addEventListener('input', () => {
  const value = Number(limiterThreshold.value);
  thresholdValue.textContent = `${value < 0 ? '−' : ''}${Math.abs(value)} dB`;
});
