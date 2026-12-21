import { DEFAULT_LAYOUT, DEFAULT_PHOTO_CFG } from './constants.js'
import { clamp, deepClone, normalizeHexColor, toNumber } from './utils.js'

const STORAGE_KEY = 'ktm-studio-preset-v1'

export function normalizeLayout(input) {
  const base = deepClone(DEFAULT_LAYOUT)
  if (!input || typeof input !== 'object') return base

  const photo = input.photo && typeof input.photo === 'object' ? input.photo : {}
  const w = clamp(toNumber(photo.w, base.photo.w), 5, 100)
  const h = clamp(toNumber(photo.h, base.photo.h), 5, 100)
  base.photo = {
    w,
    h,
    x: clamp(toNumber(photo.x, base.photo.x), 0, Math.max(0, 100 - w)),
    y: clamp(toNumber(photo.y, base.photo.y), 0, Math.max(0, 100 - h)),
    radius: clamp(toNumber(photo.radius, base.photo.radius), 0, 120),
    borderWidth: clamp(toNumber(photo.borderWidth, base.photo.borderWidth), 0, 24),
    borderColor: normalizeHexColor(photo.borderColor, base.photo.borderColor),
  }

  const text = input.text && typeof input.text === 'object' ? input.text : {}
  base.text = {
    sizePt: clamp(toNumber(text.sizePt, base.text.sizePt), 3, 24),
    color: normalizeHexColor(text.color, base.text.color),
    maxWidth: clamp(toNumber(text.maxWidth, base.text.maxWidth), 10, 90),
    autoShrink: typeof text.autoShrink === 'boolean' ? text.autoShrink : base.text.autoShrink,
    uppercase: typeof text.uppercase === 'boolean' ? text.uppercase : base.text.uppercase,
  }

  const fields = input.fields && typeof input.fields === 'object' ? input.fields : {}
  for (const key of ['nama', 'prodi', 'nim']) {
    const f = fields[key] && typeof fields[key] === 'object' ? fields[key] : {}
    base.fields[key] = {
      x: clamp(toNumber(f.x, base.fields[key].x), 0, 96),
      y: clamp(toNumber(f.y, base.fields[key].y), 2, 98),
    }
  }
  return base
}

export function normalizePhotoCfg(input) {
  const base = { ...DEFAULT_PHOTO_CFG }
  if (!input || typeof input !== 'object') return base
  return {
    enableBgRemoval: input.enableBgRemoval === true,
    autoTrim: input.autoTrim !== false,
    mode: input.mode === 'ai' ? 'ai' : 'fast',
    tolerance: clamp(toNumber(input.tolerance, base.tolerance), 0, 100),
    bgColor: normalizeHexColor(input.bgColor, base.bgColor),
    cropY: clamp(toNumber(input.cropY, base.cropY), 0, 1),
    zoom: clamp(toNumber(input.zoom, base.zoom), 1.0, 2.0),
    offsetX: clamp(toNumber(input.offsetX, base.offsetX), -100, 100),
    offsetY: clamp(toNumber(input.offsetY, base.offsetY), -100, 100),
    alignY: clamp(toNumber(input.alignY, base.alignY), 0, 0.5),
  }
}

export function loadSavedPreset() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // format baru (slots)
    if (Array.isArray(parsed?.slots) && parsed.slots.length) {
      const first = parsed.slots[0];
      return {
        layout: normalizeLayout(first.layout),
        photoCfg: normalizePhotoCfg(first.photoCfg),
      };
    }
    // format lama (single)
    if (parsed?.layout) {
      return {
        layout: normalizeLayout(parsed.layout),
        photoCfg: normalizePhotoCfg(parsed.photoCfg),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function getPresetSlots() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.slots)) return parsed.slots;
    // format lama -> jadikan 1 slot
    if (parsed?.layout) {
      return [{ id: 1, savedAt: parsed.savedAt || null, layout: parsed.layout, photoCfg: parsed.photoCfg }];
    }
    return [];
  } catch {
    return [];
  }
}

export function savePresetToStorage(layout, photoCfg, slot) {
  try {
    let slots = [];
    try {
      const existing = localStorage.getItem(STORAGE_KEY);
      if (existing) {
        const parsed = JSON.parse(existing);
        slots = Array.isArray(parsed?.slots) ? parsed.slots : [];
      }
    } catch {
      /* abaikan */
    }
    const id = typeof slot === 'number' ? slot : slots.length + 1;
    const next = {
      id,
      savedAt: new Date().toISOString(),
      layout,
      photoCfg,
    };
    const idx = slots.findIndex((s) => s.id === id);
    if (idx >= 0) slots[idx] = next;
    else slots.push(next);
    slots = slots.slice(-3);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, savedAt: new Date().toISOString(), slots }));
    return true;
  } catch {
    return false;
  }
}

export function buildPresetPayload(layout, photoCfg) {
  return {
    app: 'Smart KTM Generator',
    version: 1,
    exportedAt: new Date().toISOString(),
    layout,
    photoCfg,
  };
}

export function parsePresetPayload(input) {
  if (!input || typeof input !== 'object') throw new Error('Format preset tidak dikenali.');
  const layoutSource = input.layout && typeof input.layout === 'object' ? input.layout : input;
  if (!layoutSource.photo || !layoutSource.fields || !layoutSource.text) {
    throw new Error('File preset tidak memiliki data tata letak yang lengkap.');
  }
  return {
    layout: normalizeLayout(layoutSource),
    photoCfg: input.photoCfg ? normalizePhotoCfg(input.photoCfg) : null,
  };
}
