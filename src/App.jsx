import React, { useState, useRef, useEffect } from 'react';
import {
  ClipboardCheck, ClipboardList, AlertTriangle, Bug, Leaf, Settings,
  Plus, ArrowLeft, MapPin, Trash2, Camera, Flag, Pencil, ChevronDown,
  ChevronRight, Download, RefreshCw, Save, X, Calendar as CalendarIcon,
  List as ListIcon, Clock, CheckCircle2, PlayCircle, Image as ImageIcon,
  Minus, ThumbsUp, Search, Sparkles, Sun, Droplets, Thermometer, Info, Eye
} from 'lucide-react';
import { loadRecords, saveRecords } from './storage';

// Separate IndexedDB helpers for the Plant ID library (stored under a
// different key so it doesn't interfere with the QA/SA records array).
async function openPlantLibrary() {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('horticheck', 1);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onupgradeneeded = (e) => {
      const d = e.target.result;
      if (!d.objectStoreNames.contains('records')) d.createObjectStore('records');
    };
  });
  return new Promise((resolve, reject) => {
    const tx = db.transaction('records', 'readonly');
    const req = tx.objectStore('records').get('plantLibrary');
    req.onsuccess = () => resolve(req.result ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function savePlantLibrary(lib) {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('horticheck', 1);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onupgradeneeded = (e) => {
      const d = e.target.result;
      if (!d.objectStoreNames.contains('records')) d.createObjectStore('records');
    };
  });
  return new Promise((resolve, reject) => {
    const tx = db.transaction('records', 'readwrite');
    const req = tx.objectStore('records').put(lib, 'plantLibrary');
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

/* ---------------------------------------------------------------
   Shared constants
--------------------------------------------------------------- */

const MODULES = {
  qa: { label: 'QA', fullLabel: 'Quality assessment', icon: ClipboardCheck, color: '#0F6E56', bg: '#E1F5EE', text: '#085041' },
  sa: { label: 'SA', fullLabel: 'Site audit', icon: ClipboardList, color: '#185FA5', bg: '#E6F1FB', text: '#0C447C' },
  ra: { label: 'RA', fullLabel: 'Risk assessment', icon: AlertTriangle, color: '#854F0B', bg: '#FAEEDA', text: '#633806' },
  pest: { label: 'Pest ID', fullLabel: 'Pest identification & control', icon: Bug, color: '#A32D2D', bg: '#FCEBEB', text: '#791F1F' },
  plantid: { label: 'Plant ID', fullLabel: 'Plant identification', icon: Leaf, color: '#5F5E5A', bg: '#F1EFE8', text: '#444441' },
};

const RATINGS = ['Excellent', 'Good', 'Fair', 'Below standard'];

const RATING_STYLES = {
  Excellent: 'bg-green-50 text-green-700 border-green-300',
  Good: 'bg-blue-50 text-blue-700 border-blue-300',
  Fair: 'bg-amber-50 text-amber-700 border-amber-300',
  'Below standard': 'bg-red-50 text-red-700 border-red-300',
  Yes: 'bg-slate-100 text-slate-700 border-slate-300',
  No: 'bg-slate-100 text-slate-700 border-slate-300',
};

const RATING_PILL_ACTIVE = {
  Excellent: 'bg-green-600 text-white border-green-600',
  Good: 'bg-blue-600 text-white border-blue-600',
  Fair: 'bg-amber-500 text-white border-amber-500',
  'Below standard': 'bg-red-600 text-white border-red-600',
  Yes: 'bg-slate-600 text-white border-slate-600',
  No: 'bg-slate-600 text-white border-slate-600',
};

const CATEGORIES = [
  {
    id: 'plantHealth',
    label: 'Plant health',
    icon: Leaf,
    paragraphs: {
      Excellent: 'Plants are in excellent health, displaying strong turgidity, good vigour and healthy leaf colour throughout. No signs of stress, yellowing or dieback were observed.',
      Good: 'Plants are generally healthy with good turgidity and vigour. Minor yellowing was noted on isolated specimens, but overall vitality remains satisfactory.',
      Fair: 'Plant health is fair, with some specimens showing reduced vigour, yellowing or early signs of stress. Closer monitoring and remedial care is recommended.',
      'Below standard': 'Plant health is below standard, with multiple specimens showing wilting, significant yellowing, leaf drop or dieback. Remedial action is required to restore plant condition.',
    },
  },
  {
    id: 'containers',
    label: 'Container condition',
    icon: ClipboardList,
    paragraphs: {
      Excellent: 'Containers are clean, well-presented and in excellent condition, with no visible damage, staining or residue.',
      Good: 'Containers are generally clean and presentable, with only minor marks or residue noted that do not significantly affect appearance.',
      Fair: 'Container condition is fair. Some containers show visible staining, residue or minor damage and would benefit from cleaning or attention.',
      'Below standard': 'Container condition is below standard. Multiple containers show significant staining, residue, damage or are in need of replacement.',
    },
  },
  {
    id: 'soil',
    label: 'Soil / Vulkaponic condition',
    icon: ClipboardList,
    paragraphs: {
      Excellent: 'Growing medium condition is excellent, with appropriate moisture levels, good structure and no signs of compaction, waterlogging or nutrient deficiency.',
      Good: 'Growing medium condition is good overall, with adequate moisture and structure. Minor adjustments to watering or feeding may be beneficial.',
      Fair: 'Growing medium condition is fair. Some areas show signs of compaction, drying out or poor structure, and would benefit from attention.',
      'Below standard': 'Growing medium condition is below standard, with notable issues such as compaction, waterlogging, drying out or visible root disturbance. Remedial action is required.',
    },
  },
  {
    id: 'pests',
    label: 'Signs of pests',
    icon: Bug,
    paragraphs: {
      Excellent: 'No signs of pests or disease were identified. Foliage and stems are clear of infestation, and plants show no symptoms of pest-related damage.',
      Good: 'No significant pest activity was identified. Very minor, isolated signs were noted but do not currently require treatment.',
      Fair: 'Some signs of pest activity were identified, including isolated infestations or early symptoms of disease. Treatment is recommended to prevent further spread.',
      'Below standard': 'Pest or disease activity is evident across multiple plants. Treatment is required as a priority to prevent further spread and plant decline.',
    },
  },
  {
    id: 'dust',
    label: 'Dust on leaves',
    icon: ClipboardList,
    paragraphs: {
      Excellent: 'Foliage is clean and free from dust, with leaves displaying a healthy sheen throughout.',
      Good: 'Foliage is generally clean, with only light dust accumulation noted on a small number of leaves.',
      Fair: 'Dust accumulation is noticeable on a number of plants. Leaf cleaning is recommended to restore presentation and plant health.',
      'Below standard': 'Dust accumulation is significant across multiple plants, affecting appearance and potentially plant health. Leaf cleaning is required as a priority.',
    },
  },
  {
    id: 'display',
    label: 'Display quality',
    icon: ClipboardList,
    paragraphs: {
      Excellent: 'Display quality is excellent. Plants are well pruned with a neat, balanced appearance, top dressing is neat and presentable, and there are no noticeable gaps in the display.',
      Good: 'Display quality is good overall. Plants are generally well maintained with a tidy, balanced appearance, top dressing is in good condition, and there are no significant gaps in the display. Minor refinements would further enhance presentation.',
      Fair: 'Display quality is fair. Some plants are becoming overgrown or have an untidy, unbalanced appearance and would benefit from pruning, and some gaps in the display are noticeable and affect overall presentation.',
      'Below standard': 'Display quality is below standard. Plants are overgrown with an untidy, unbalanced appearance and require pruning, top dressing is patchy or missing in places, and noticeable gaps in the display are affecting the overall aesthetic.',
    },
  },
];

// Health & safety check — rendered as its own card after Replacements,
// not as part of the main CATEGORIES list.
const HAZARD_CATEGORY = {
  id: 'hazards',
  label: 'Health & safety',
  icon: AlertTriangle,
  type: 'yesno',
  question: 'Are there any hazards not included in RAMs?',
  paragraphs: {
    No: 'No hazards were identified beyond those already covered in the existing Risk Assessment Method Statement (RAMs).',
    Yes: 'A hazard was identified that is not currently covered in the existing Risk Assessment Method Statement (RAMs) and requires attention.',
  },
};

/* ---------------------------------------------------------------
   Helpers
--------------------------------------------------------------- */

function formatDateUK(iso) {
  if (!iso) return '-';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function relativeDate(iso) {
  if (!iso) return '';
  const today = new Date();
  const d = new Date(iso + 'T00:00:00');
  const diffDays = Math.round((d - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays === -1) return 'Yesterday';
  if (diffDays > 1 && diffDays < 7) return `In ${diffDays} days`;
  if (diffDays < -1 && diffDays > -7) return `${Math.abs(diffDays)} days ago`;
  return formatDateUK(iso);
}

function newZone(name) {
  const categories = {};
  CATEGORIES.forEach((c) => {
    categories[c.id] = { rating: null, feedback: '', notes: '', photos: [] };
  });
  categories[HAZARD_CATEGORY.id] = { rating: null, feedback: '', notes: '', photos: [] };
  return {
    id: `zone-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    name,
    rating: null,
    categories,
    replacements: { count: 0, notes: '', rows: [], photos: [] },
    summary: '',
  };
}

// QA replacements: manual rows + photo lines. Older records only have a
// single count, which is used until rows or photo lines are added.
function qaReplacementEntries(zone) {
  const r = zone?.replacements || {};
  const rows = (r.rows || [])
    .filter((row) => parseInt(row.qty, 10) > 0)
    .map((row) => ({
      qty: parseInt(row.qty, 10),
      potSize: row.potSize === 'Other' ? (row.customSize || 'Other') : row.potSize,
      species: (row.species || '').trim(),
    }));
  return [...rows, ...photoReplacementEntries(r.photos)];
}

function qaReplacementTotal(zone) {
  const entries = qaReplacementEntries(zone);
  if (entries.length > 0) return entries.reduce((s, e) => s + e.qty, 0);
  return parseInt(zone?.replacements?.count, 10) || 0;
}

function qaReplacementBullets(zone) {
  return qaReplacementEntries(zone).map(replacementLineLabel);
}

function qaAllReplacementBullets(zones) {
  const groups = new Map();
  zones.forEach((z) => {
    qaReplacementEntries(z).forEach((e) => {
      const key = `${e.species}|||${e.potSize}`;
      const ex = groups.get(key);
      if (ex) ex.qty += e.qty; else groups.set(key, { ...e });
    });
  });
  return [...groups.values()].map(replacementLineLabel);
}

function generateSummary(zone) {
  if (!zone.categories) return '';
  const parts = [];
  if (zone.rating && SA_RATING_PARAGRAPHS[zone.rating]) parts.push(SA_RATING_PARAGRAPHS[zone.rating]);
  CATEGORIES.forEach((c) => {
    const entry = zone.categories[c.id];
    if (entry && entry.notes && entry.notes.trim()) {
      parts.push(`${c.label}: ${entry.notes.trim()}`);
    }
  });
  const repTotal = qaReplacementTotal(zone);
  if (repTotal > 0) {
    // With a species/size breakdown the plants are listed as bullets, so the
    // sentence is only used for older count-only records.
    if (qaReplacementEntries(zone).length === 0) {
      parts.push(`${repTotal} plant${repTotal === 1 ? '' : 's'} ${repTotal === 1 ? 'has' : 'have'} been identified as requiring replacement in this zone.`);
    }
    if (zone.replacements.notes && zone.replacements.notes.trim()) {
      parts.push(zone.replacements.notes.trim());
    }
  }
  const hazardEntry = zone.categories[HAZARD_CATEGORY.id];
  if (hazardEntry && hazardEntry.rating) {
    let text = hazardEntry.feedback || HAZARD_CATEGORY.paragraphs[hazardEntry.rating];
    if (hazardEntry.notes && hazardEntry.notes.trim()) {
      text += ` ${hazardEntry.notes.trim()}`;
    }
    parts.push(text);
  }
  if (parts.length === 0) {
    return 'This zone has not been rated yet.';
  }
  return parts.join('\n\n');
}

// Counts of zones at each of the five ratings.
function totalRatingCounts(zones) {
  const totals = {};
  SA_RATINGS.forEach((r) => { totals[r] = 0; });
  zones.forEach((z) => { if (z.rating && totals[z.rating] !== undefined) totals[z.rating] += 1; });
  return totals;
}

// Zones rated Fair or worse — used for the dashboard "issues" figure.
function zonesNeedingAttention(zones) {
  return zones.filter((z) => ['Fair', 'Needs work', 'Below standard'].includes(z.rating)).length;
}

function generateOverallSummary(zones, siteName) {
  if (zones.length === 0) return 'No zones have been added yet.';
  const overall = saOverallRating(zones);
  const hazardZones = [];
  let totalReplacements = 0;
  const replacementZones = [];
  const priority = [];
  const monitor = [];
  zones.forEach((z) => {
    if (z.rating === 'Below standard' || z.rating === 'Needs work') priority.push(`${z.name} (${z.rating.toLowerCase()})`);
    else if (z.rating === 'Fair') monitor.push(z.name);
    const hazardEntry = z.categories && z.categories[HAZARD_CATEGORY.id];
    if (hazardEntry && hazardEntry.rating === 'Yes') hazardZones.push(z.name);
    const repN = qaReplacementTotal(z);
    if (repN > 0) {
      totalReplacements += repN;
      replacementZones.push(`${z.name} (${repN})`);
    }
  });
  if (!overall && totalReplacements === 0 && hazardZones.length === 0) {
    return `None of the ${zones.length} zone${zones.length === 1 ? '' : 's'} have been rated yet.`;
  }
  const siteLabel = siteName ? ` at ${siteName}` : '';
  let text = `This assessment covered ${zones.length} zone${zones.length === 1 ? '' : 's'}${siteLabel}.`;
  if (overall) text += ` ${SA_OVERALL_PARAGRAPHS[overall]}`;
  if (hazardZones.length > 0) {
    text += ` Hazards not covered by the existing RAMs were identified in: ${hazardZones.join(', ')}.`;
  }
  if (priority.length > 0) {
    text += ` The following zones require priority attention: ${priority.join(', ')}.`;
  }
  if (monitor.length > 0) {
    text += ` Zones rated fair and worth monitoring: ${monitor.join(', ')}.`;
  }
  if (totalReplacements > 0) {
    text += ` A total of ${totalReplacements} plant${totalReplacements === 1 ? '' : 's'} ${totalReplacements === 1 ? 'has' : 'have'} been identified as requiring replacement: ${replacementZones.join(', ')}.`;
  }
  return text;
}

// Per-category short action phrases, used to build auto-generated action points.
const ACTION_PHRASES = {
  plantHealth: 'Address plant health issues (wilting, yellowing or dieback)',
  containers: 'Clean or replace containers showing staining, residue or damage',
  soil: 'Attend to growing medium issues (compaction, watering, drainage)',
  pests: 'Treat pest or disease activity identified',
  dust: 'Clean dust from foliage',
  display: 'Prune overgrown growth and tidy the display, including top dressing and gaps',
};

// Builds a starting list of bulleted action points from zone ratings,
// hazards and replacement counts. Returns an array of plain-text strings.
function generateActionPoints(zones) {
  const hazards = [];
  const below = [];
  const needs = [];
  const fair = [];
  const replacements = [];

  zones.forEach((z) => {
    if (z.rating === 'Below standard') below.push(`${z.name}: Prompt remedial action required to bring the zone up to standard`);
    else if (z.rating === 'Needs work') needs.push(`${z.name}: Targeted maintenance required to restore presentation and plant health`);
    else if (z.rating === 'Fair') fair.push(`${z.name}: Additional maintenance recommended`);
    const hazardEntry = z.categories && z.categories[HAZARD_CATEGORY.id];
    if (hazardEntry && hazardEntry.rating === 'Yes') {
      const detail = hazardEntry.notes && hazardEntry.notes.trim() ? `: ${hazardEntry.notes.trim()}` : '';
      hazards.push(`${z.name}: Hazard not covered by RAMs identified${detail}`);
    }
    const n = qaReplacementTotal(z);
    if (n > 0) {
      const detail = qaReplacementBullets(z);
      replacements.push(`${z.name}: replace ${n} plant${n === 1 ? '' : 's'}${detail.length ? ` (${detail.join(', ')})` : (z.replacements.notes ? ` (${z.replacements.notes.trim()})` : '')}`);
    }
  });

  return [...hazards, ...below, ...needs, ...replacements, ...fair];
}

function zoneRated(zone) {
  return !!zone.rating;
}

// Reads an image file and re-encodes it via canvas as a JPEG data URL,
// downscaling to a max dimension to keep memory and storage use reasonable.
//
// Modern browsers already decode <img>/createImageBitmap with EXIF
// orientation applied automatically — img.width/height and the pixels drawn
// via ctx.drawImage() are already "upright". Re-encoding through canvas
// simply strips the EXIF block, which avoids jsPDF (which does NOT honour
// EXIF orientation when embedding images) re-applying a rotation that the
// browser has already accounted for.
const MAX_PHOTO_DIMENSION = 1600;
const PHOTO_JPEG_QUALITY = 0.8;

/* ---------------------------------------------------------------
   Record export / import — lets a record (or all records) be moved
   between devices as a file, without any backend/sync infrastructure.
--------------------------------------------------------------- */

function slugifyFilename(name) {
  return (name || 'untitled').replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '') || 'untitled';
}

function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function exportRecordToFile(record) {
  const site = record.siteInfo?.site || 'record';
  const date = record.siteInfo?.date || new Date().toISOString().slice(0, 10);
  const filename = `HortiCheck_${record.module?.toUpperCase() || 'record'}_${slugifyFilename(site)}_${date}.json`;
  downloadJson(filename, { type: 'horticheck-record', version: 1, record });
}

function exportAllRecordsToFile(records) {
  const filename = `HortiCheck_AllRecords_${new Date().toISOString().slice(0, 10)}.json`;
  downloadJson(filename, { type: 'horticheck-records', version: 1, records });
}

// Parses an imported file's contents and returns an array of records
// (regardless of whether it was a single-record or bulk export), each
// given a fresh ID so it's always added as a new entry rather than
// colliding with / overwriting anything already present locally.
function parseImportedRecords(fileText) {
  const data = JSON.parse(fileText);
  let records = [];
  if (data.type === 'horticheck-record' && data.record) {
    records = [data.record];
  } else if (data.type === 'horticheck-records' && Array.isArray(data.records)) {
    records = data.records;
  } else {
    throw new Error('This file does not look like a HortiCheck export.');
  }
  return records.map((r) => ({
    ...r,
    id: `${r.module || 'qa'}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  }));
}


function readFileAsImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > MAX_PHOTO_DIMENSION || height > MAX_PHOTO_DIMENSION) {
          const scale = MAX_PHOTO_DIMENSION / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve({
          src: canvas.toDataURL('image/jpeg', PHOTO_JPEG_QUALITY),
          width,
          height,
        });
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function newQARecord(overrides = {}) {
  return {
    id: `qa-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    module: 'qa',
    status: 'scheduled',
    siteInfo: {
      client: '',
      site: '',
      address: '',
      technicians: '',
      lastService: '',
      inspector: '',
      date: new Date().toISOString().slice(0, 10),
    },
    zones: [],
    overallSummary: '',
    actionPoints: [],
    ...overrides,
  };
}

function newSARecord(overrides = {}) {
  return {
    id: `sa-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    module: 'sa',
    status: 'scheduled',
    siteInfo: {
      client: '',
      site: '',
      address: '',
      inspector: '',
      date: new Date().toISOString().slice(0, 10),
    },
    zones: [],
    overallNotes: '',
    ...overrides,
  };
}

const SA_POT_SIZES = ['9cm','10cm','12cm','14cm','15cm','17cm','19cm','21cm','24cm','28cm','1m','1.2m','1.5m','Other'];

const SA_SPECIES_LIST = [
  'Aglaonema Crete', 'Aglaonema Silver Bay', 'Aglaonema Stripes', 'Alocasia',
  'Anthurium', 'Anthurium Plowmanii', 'Areca Palm', 'Asparagus Fern',
  'Aspidistra Elatior', 'Asplenium Antiquum', 'Asplenium Nidus',
  'Chamaedorea Elegans', 'Chamaedorea Metallica', 'Chlorophytum Comosum',
  'Cordyline Glauca', 'Cordyline Kiwi', 'Cordyline Mambo', 'Cordyline Tango',
  'Crasula Ovata', 'Croton Iceton', 'Croton Mami', 'Croton Petra',
  'Dieffenbachia', 'Dracena Compacta', 'Dracena Dorado', 'Dracena Janet Craig',
  'Dracena Lemon and Lime', 'Dracena Marginata', 'Dracena Riki', 'Dracena White Stripe',
  'Echiveria', 'Elastica Belize', 'Elastica Robusta', 'Elastica Tineke',
  'Epipremnum Aureum', 'Ficus Benghalensis', 'Ficus Benjamina', 'Ficus Cyathistipula',
  'Ficus Ginseng', 'Ficus Lyrata', 'Guzmania Red', 'Guzmania White', 'Guzmania Yellow',
  'Kentia', 'Living Picture Plants', 'Mix Aglaonema Green', 'Mix Aglaonema Red',
  'Monstera Adansonii', 'Monstera Deliciosa', 'Monstera Deliciosa Moss Pole',
  'Orchid (Phalaenopsis)', 'Philodendron Green Congo', 'Philodendron Imperial Green',
  'Philodendron Imperial Red', 'Philodendron Red Congo', 'Philodendron Scandens',
  'Sansevieria Cylindrica', 'Sansevieria Fernwood', 'Sansevieria Hahnii',
  'Sansevieria Laurentii', 'Sansevieria Moonshine', 'Sansevieria Zeylanica',
  'Schefflera Amate', 'Schefflera Arboricola', 'Scindapsus Pictus', 'Spathiphyllum',
  'Strelitzia', 'Succulent', 'Zamioculcas Zamiifolia', 'Zamioculcas Zenzii',
];

const SA_RATINGS = ['Excellent', 'Good', 'Fair', 'Needs work', 'Below standard'];

const SA_RATING_STYLES = {
  'Excellent':      'bg-green-50 text-green-700 border-green-300',
  'Good':           'bg-blue-50 text-blue-700 border-blue-300',
  'Fair':           'bg-amber-50 text-amber-700 border-amber-300',
  'Needs work':     'bg-orange-50 text-orange-700 border-orange-300',
  'Below standard': 'bg-red-50 text-red-700 border-red-300',
};

const SA_RATING_ACTIVE = {
  'Excellent':      'bg-green-600 text-white border-green-600',
  'Good':           'bg-blue-600 text-white border-blue-600',
  'Fair':           'bg-amber-500 text-white border-amber-500',
  'Needs work':     'bg-orange-500 text-white border-orange-500',
  'Below standard': 'bg-red-600 text-white border-red-600',
};

const SA_RATING_PARAGRAPHS = {
  'Excellent':      'Overall zone condition is excellent. Plants are healthy and vigorous, displays are well presented and neatly arranged, and the general appearance is to a very high standard.',
  'Good':           'Overall zone condition is good. Plants are in satisfactory health, displays are generally well maintained, and the overall appearance meets the expected standard with only minor points to note.',
  'Fair':           'Overall zone condition is fair. Some plants or display areas require attention, and the general appearance would benefit from additional maintenance to meet the expected standard.',
  'Needs work':     'Overall zone condition requires improvement. A number of plants or display areas are below the expected standard, and targeted maintenance is required to restore presentation and plant health.',
  'Below standard': 'Overall zone condition is below standard. Significant issues were identified across plants and displays, and prompt remedial action is required to bring the zone up to the expected standard.',
};

function saOverallRating(zones) {
  // Returns the dominant (worst) rating across all zones that have been rated.
  const order = SA_RATINGS;
  let worst = null;
  zones.forEach((z) => {
    if (!z.rating) return;
    if (worst === null || order.indexOf(z.rating) > order.indexOf(worst)) worst = z.rating;
  });
  return worst;
}

const SA_OVERALL_PARAGRAPHS = {
  'Excellent':      'Overall site condition is excellent. Plants are healthy and displays are well presented throughout, with a consistently high standard maintained across all zones.',
  'Good':           'Overall site condition is good. The site is well maintained and generally meets the expected standard, with only minor points noted across individual zones.',
  'Fair':           'Overall site condition is fair. While some zones are well maintained, others would benefit from additional attention to bring the site up to the expected standard.',
  'Needs work':     'Overall site condition requires improvement. A number of zones showed issues that need to be addressed, and targeted maintenance is recommended across the site.',
  'Below standard': 'Overall site condition is below standard. Significant issues were identified across multiple zones, and prompt remedial action is required to restore the site to the expected standard.',
};

function generateSAOverallSummary(record) {
  const parts = [];
  const overall = saOverallRating(record.zones);
  if (overall && SA_OVERALL_PARAGRAPHS[overall]) {
    parts.push(SA_OVERALL_PARAGRAPHS[overall]);
  }
  const totalPlants = record.zones.reduce((s, z) => s + (parseInt(z.plants, 10) || 0), 0);
  const totalContainers = record.zones.reduce((s, z) => s + saContainerTotal(z), 0);
  if (totalPlants > 0 || totalContainers > 0) {
    const bits = [];
    if (totalPlants > 0) bits.push(`${totalPlants} plant${totalPlants === 1 ? '' : 's'}`);
    if (totalContainers > 0) bits.push(`${totalContainers} container${totalContainers === 1 ? '' : 's'}`);
    parts.push(`The site contains a total of ${bits.join(' across ')}.`);
  }
  const totalReplacements = record.zones.reduce((s, z) => s + saReplacementTotal(z), 0);
  if (totalReplacements > 0) {
    parts.push(`A total of ${totalReplacements} plant${totalReplacements === 1 ? '' : 's'} ${totalReplacements === 1 ? 'requires' : 'require'} replacement across the site.`);
  }
  const pestZones = record.zones.filter((z) => z.pests === 'Yes').map((z) => z.name);
  if (pestZones.length > 0) {
    parts.push(`Signs of pest activity were identified in: ${pestZones.join(', ')}.`);
  }
  const hazardZones = record.zones.filter((z) => z.hazards === 'Yes').map((z) => z.name);
  if (hazardZones.length > 0) {
    parts.push(`Health and safety hazards not covered by existing RAMs were identified in: ${hazardZones.join(', ')}.`);
  }
  return parts.join(' ');
}

const SA_DISPLAY_TYPES = [
  'Floor Standing', 'Floor Standing Troughs', 'End of Desktop Troughs', 'Cabinet Troughs',
  'Shelf Troughs', 'Joinery Troughs', 'Living Wall', 'Living Pictures', 'Pots', 'Hanging Pots', 'Other',
];

function newSAContainerRow(type) {
  return { id: `cr-${Date.now()}-${Math.random().toString(36).slice(2)}`, type: type || SA_DISPLAY_TYPES[0], qty: '', customType: '' };
}

// Display types not yet used by another row (so a type can't be picked twice).
// "Other" stays available on every row because each can carry its own label.
function saAvailableDisplayTypes(rows, currentRowId) {
  const used = new Set((rows || []).filter((r) => r.id !== currentRowId && r.type !== 'Other').map((r) => r.type));
  return SA_DISPLAY_TYPES.filter((t) => !used.has(t));
}

function saNextDisplayType(rows) {
  return saAvailableDisplayTypes(rows, null)[0] || 'Other';
}

// Container entries for a zone as { qty, label }. Rows win once any exist;
// until then the older single "containers" figure is kept as the total.
function saContainerPhotoEntries(zone) {
  return (zone?.containerPhotos || [])
    .filter((p) => parseInt(p.quantity, 10) > 0)
    .map((p) => {
      const t = p.displayType || SA_DISPLAY_TYPES[0];
      return { qty: parseInt(p.quantity, 10), label: t === 'Other' ? ((p.customType || '').trim() || 'Other') : t };
    });
}

// Manual rows plus any container photos that have a quantity entered.
function saContainerEntries(zone) {
  const rows = (zone?.containerRows || [])
    .filter((r) => parseInt(r.qty, 10) > 0)
    .map((r) => ({
      qty: parseInt(r.qty, 10),
      label: r.type === 'Other' ? ((r.customType || '').trim() || 'Other') : r.type,
    }));
  return [...rows, ...saContainerPhotoEntries(zone)];
}

function saHasContainerBreakdown(zone) {
  return (zone?.containerRows || []).length > 0 || saContainerPhotoEntries(zone).length > 0;
}

function saContainerTotal(zone) {
  if (saHasContainerBreakdown(zone)) {
    return saContainerEntries(zone).reduce((s, e) => s + e.qty, 0);
  }
  return parseInt(zone?.containers, 10) || 0;
}

// Per-zone list, one line per row (ungrouped).
function saZoneContainerBullets(zone) {
  return saContainerEntries(zone).map((e) => `${e.qty} × ${e.label}`);
}

// Site-wide list, grouped and summed by display type across every zone.
function saAllContainerBullets(zones) {
  const groups = new Map();
  let anyRows = false;
  zones.forEach((z) => {
    if (saHasContainerBreakdown(z)) {
      anyRows = true;
      saContainerEntries(z).forEach((e) => {
        groups.set(e.label, (groups.get(e.label) || 0) + e.qty);
      });
    } else {
      // Older single-number count with no breakdown — keep it in the total.
      const legacy = parseInt(z.containers, 10) || 0;
      if (legacy > 0) groups.set('Type not recorded', (groups.get('Type not recorded') || 0) + legacy);
    }
  });
  if (!anyRows) return [];
  return [...groups.entries()].map(([label, qty]) => `${qty} × ${label}`);
}

function newQAReplacementRow() {
  return { id: `qr-${Date.now()}-${Math.random().toString(36).slice(2)}`, qty: '', potSize: '9cm', customSize: '', species: '' };
}

function newReplacementLine() {
  return { id: `rl-${Date.now()}-${Math.random().toString(36).slice(2)}`, species: '', potSize: '9cm', customSize: '', quantity: '' };
}

// A photo's replacement lines. New photos carry a `lines` array; older SA
// photos with a single species/size/quantity are read as one line.
function photoReplacementLines(photo) {
  if (Array.isArray(photo.lines)) return photo.lines;
  if ((photo.species && photo.species.trim()) || parseInt(photo.quantity, 10) > 0) {
    return [{ id: `legacy-${photo.id}`, species: photo.species || '', potSize: photo.potSize || '9cm', customSize: photo.customSize || '', quantity: photo.quantity || '' }];
  }
  return [];
}

function photoReplacementEntries(photos) {
  const out = [];
  (photos || []).forEach((p) => {
    photoReplacementLines(p).forEach((l) => {
      if (parseInt(l.quantity, 10) > 0) {
        out.push({
          qty: parseInt(l.quantity, 10),
          potSize: l.potSize ? (l.potSize === 'Other' ? (l.customSize || 'Other') : l.potSize) : '',
          species: (l.species || '').trim(),
        });
      }
    });
  });
  return out;
}

function replacementLineLabel(e) {
  if (e.species && e.potSize) return `${e.qty} × ${e.species} (${e.potSize})`;
  if (e.species) return `${e.qty} × ${e.species}`;
  if (e.potSize) return `${e.qty} × ${e.potSize}`;
  return `${e.qty}`;
}

function newSAReplacementRow() {
  return { id: `rr-${Date.now()}-${Math.random().toString(36).slice(2)}`, qty: '', potSize: '9cm', customSize: '', species: '', notes: '' };
}

// Combines manual replacement rows with any replacement photos that have a
// quantity entered, into one list of { qty, potSize, species } entries.
function saReplacementEntries(zone) {
  const rows = (zone?.replacementRows || [])
    .filter((r) => parseInt(r.qty, 10) > 0)
    .map((r) => ({
      qty: parseInt(r.qty, 10),
      potSize: r.potSize === 'Other' ? (r.customSize || 'Other') : r.potSize,
      species: (r.species || '').trim(),
    }));
  return [...rows, ...photoReplacementEntries(zone?.replacementPhotos)];
}

function saReplacementTotal(zone) {
  return saReplacementEntries(zone).reduce((s, e) => s + e.qty, 0);
}

function saReplacementSummary(zone) {
  const entries = saReplacementEntries(zone);
  if (!entries.length) return '';
  return entries.map((e) => {
    if (e.species && e.potSize) return `${e.qty} × ${e.species} (${e.potSize})`;
    if (e.species) return `${e.qty} × ${e.species}`;
    if (e.potSize) return `${e.qty} × ${e.potSize}`;
    return `${e.qty}`;
  }).join(', ');
}

// Every replacement entry across the whole site, labelled by zone — used
// for the bulleted list on the report's overall site summary / PDF cover.
// Every replacement entry across the whole site, grouped and summed by
// species + pot size (e.g. all "Kentia (1.5m)" entries from every zone
// collapse into one line) — no zone names, since this is a site-wide total.
function saAllReplacementBullets(zones) {
  const groups = new Map();
  zones.forEach((z) => {
    saReplacementEntries(z).forEach((e) => {
      const key = `${e.species}|||${e.potSize}`;
      const existing = groups.get(key);
      if (existing) existing.qty += e.qty;
      else groups.set(key, { qty: e.qty, species: e.species, potSize: e.potSize });
    });
  });
  return [...groups.values()].map((e) => {
    if (e.species && e.potSize) return `${e.qty} × ${e.species} (${e.potSize})`;
    if (e.species) return `${e.qty} × ${e.species}`;
    if (e.potSize) return `${e.qty} × ${e.potSize}`;
    return `${e.qty}`;
  });
}

// Same underlying entries but scoped to one zone, without the zone-name
// prefix and left ungrouped (one line per row/photo) — used on that
// zone's own PDF page.
function saZoneReplacementBullets(zone) {
  return saReplacementEntries(zone).map((e) => {
    if (e.species && e.potSize) return `${e.qty} × ${e.species} (${e.potSize})`;
    if (e.species) return `${e.qty} × ${e.species}`;
    if (e.potSize) return `${e.qty} × ${e.potSize}`;
    return `${e.qty}`;
  });
}

function newSAZone(name) {
  return {
    id: `sazone-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    name,
    rating: null,
    plants: '',
    containers: '',
    containerRows: [],
    containerPhotos: [],
    pests: null,
    pestPhotos: [],
    replacementRows: [],
    replacementPhotos: [],
    hazards: null,
    hazardNotes: '',
    hazardPhotos: [],
    notes: '',
    notePhotos: [],
    zonePhotos: [],
    summary: '',
  };
}

/* ---------------------------------------------------------------
   Photo annotation modal
--------------------------------------------------------------- */

function AnnotatorModal({ photo, onSave, onClose }) {
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
    };
    img.src = photo.src;
  }, [photo]);

  const getPos = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: (clientX - rect.left) * scaleX, y: (clientY - rect.top) * scaleY };
  };

  const start = (e) => {
    e.preventDefault();
    drawingRef.current = true;
    const ctx = canvasRef.current.getContext('2d');
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  };
  const move = (e) => {
    if (!drawingRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = Math.max(4, canvas.width / 120);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  };
  const end = () => { drawingRef.current = false; };

  const clearDrawing = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
    };
    img.src = photo.src;
  };

  const save = () => {
    const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.85);
    onSave(dataUrl);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-xl max-w-lg w-full p-4 max-h-[90vh] overflow-auto">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-medium text-slate-800">Mark up issue</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={20} />
          </button>
        </div>
        <p className="text-xs text-slate-500 mb-2">Draw on the photo to highlight the issue area.</p>
        <div className="border border-slate-200 rounded-lg overflow-hidden mb-3 bg-slate-50">
          <canvas
            ref={canvasRef}
            className="w-full h-auto touch-none cursor-crosshair block"
            onMouseDown={start}
            onMouseMove={move}
            onMouseUp={end}
            onMouseLeave={end}
            onTouchStart={start}
            onTouchMove={move}
            onTouchEnd={end}
          />
        </div>
        <div className="flex gap-2">
          <button
            onClick={clearDrawing}
            className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50"
          >
            Clear marks
          </button>
          <button
            onClick={save}
            className="flex-1 px-3 py-2 text-sm bg-teal-600 text-white rounded-lg hover:bg-teal-700 flex items-center justify-center gap-1.5"
          >
            <Save size={15} /> Save markup
          </button>
        </div>
      </div>
    </div>
  );
}

// Controlled caption input with local state so typing doesn't trigger
// expensive parent re-renders on every keystroke — commits on blur.
function CaptionInput({ value, onChange, readOnly }) {
  return (
    <input
      type="text"
      key={value}
      defaultValue={value || ''}
      onBlur={(e) => onChange(e.target.value)}
      placeholder="Caption (optional)"
      readOnly={readOnly}
      className="flex-1 self-start text-sm border border-slate-200 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-1 focus:ring-teal-400"
    />
  );
}

function PhotoThumb({ photo, onAnnotate, onFlagIssue, onFlagGood, onRemove, readOnly }) {
  const flagType = photo.flagType || null;
  return (
    <div className="flex-shrink-0 w-28">
      <div className="relative w-28 h-28 rounded-lg border border-slate-200 overflow-hidden bg-slate-50">
        <img src={photo.annotatedSrc || photo.src} alt="" className="w-full h-full object-cover" />
        {flagType === 'issue' && (
          <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-red-500 border border-white flex items-center justify-center">
            <Flag size={11} className="text-white" />
          </div>
        )}
        {flagType === 'good' && (
          <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-green-500 border border-white flex items-center justify-center">
            <ThumbsUp size={11} className="text-white" />
          </div>
        )}
      </div>
      {!readOnly && (
        <div className="grid grid-cols-2 gap-1 mt-1.5">
          <button
            onClick={onAnnotate}
            title="Draw on photo"
            aria-label="Draw on photo"
            className="flex items-center justify-center py-1.5 rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 active:bg-slate-100"
          >
            <Pencil size={15} />
          </button>
          <button
            onClick={onRemove}
            title="Remove photo"
            aria-label="Remove photo"
            className="flex items-center justify-center py-1.5 rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 active:bg-slate-100"
          >
            <Trash2 size={15} />
          </button>
          <button
            onClick={onFlagIssue}
            title="Flag as issue"
            aria-label="Flag as issue"
            className={`flex items-center justify-center gap-1 py-1.5 rounded-md border text-xs active:bg-slate-100 ${
              flagType === 'issue' ? 'border-red-300 text-red-600 bg-red-50' : 'border-slate-200 text-slate-500 hover:bg-slate-50'
            }`}
          >
            <Flag size={13} /> Issue
          </button>
          <button
            onClick={onFlagGood}
            title="Flag as good practice"
            aria-label="Flag as good practice"
            className={`flex items-center justify-center gap-1 py-1.5 rounded-md border text-xs active:bg-slate-100 ${
              flagType === 'good' ? 'border-green-300 text-green-600 bg-green-50' : 'border-slate-200 text-slate-500 hover:bg-slate-50'
            }`}
          >
            <ThumbsUp size={13} /> Good
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------
   Category card (QA assessment)
--------------------------------------------------------------- */

function CategoryCard({ category, entry, expanded, onToggle, onRate, onFeedbackChange, onNotesChange, onAddPhotos, onAnnotate, onSetFlag, onRemovePhoto, onCaptionChange, readOnly }) {
  const Icon = category.icon;
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);

  return (
    <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3 text-left"
      >
        <span className="flex items-center gap-2 text-sm font-medium text-slate-800">
          <Icon size={16} className="text-slate-500" />
          {category.label}
        </span>
        <span className="flex items-center gap-2">
          {entry.photos.length > 0 && (
            <span className="text-xs text-slate-400 flex items-center gap-1">
              <Camera size={13} /> {entry.photos.length}
            </span>
          )}
          {category.type === 'yesno' && entry.rating && (
            <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${RATING_STYLES[entry.rating]}`}>
              {entry.rating}
            </span>
          )}
          {expanded ? <ChevronDown size={16} className="text-slate-400" /> : <ChevronRight size={16} className="text-slate-400" />}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-slate-100 px-4 py-3 space-y-3">
          {category.type === 'yesno' ? (
            <>
              <p className="text-sm text-slate-700">{category.question}</p>
              <div className="grid grid-cols-2 gap-2">
                {['No', 'Yes'].map((r) => (
                  <button
                    key={r}
                    onClick={() => onRate(r)}
                    disabled={readOnly}
                    className={`text-sm py-2 rounded-lg border transition-colors ${
                      entry.rating === r
                        ? 'border-slate-400 bg-slate-100 text-slate-800 font-medium'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    } ${readOnly ? 'opacity-60 cursor-default' : ''}`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </>
          ) : null}

          {category.type === 'yesno' && entry.rating === 'Yes' && (
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">
                Auto-generated feedback
              </p>
              <textarea
                key={entry.feedback}
                defaultValue={entry.feedback || ''}
                onBlur={(e) => onFeedbackChange(e.target.value)}
                rows={3}
                readOnly={readOnly}
                className="w-full text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5 resize-none focus:outline-none focus:ring-1 focus:ring-teal-400"
              />
            </div>
          )}

          {(category.type !== 'yesno' || entry.rating === 'Yes') && (
            <>
              <div>
                <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">
                  {category.type === 'yesno' ? 'Hazard details' : 'Additional notes'}
                </p>
                <textarea
                  key={entry.notes}
                  defaultValue={entry.notes || ''}
                  onBlur={(e) => onNotesChange(e.target.value)}
                  rows={2}
                  placeholder={category.type === 'yesno' ? 'Describe the hazard...' : 'Add site-specific observations...'}
                  readOnly={readOnly}
                  className="w-full text-sm text-slate-700 border border-slate-200 rounded-lg p-2.5 resize-none focus:outline-none focus:ring-1 focus:ring-teal-400"
                />
              </div>

              <div>
                <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1.5">Photos</p>
                <div className="flex flex-col gap-3">
                  {entry.photos.map((photo) => (
                    <div key={photo.id} className="flex gap-3">
                      <PhotoThumb
                        photo={photo}
                        onAnnotate={() => onAnnotate(photo)}
                        onFlagIssue={() => onSetFlag(photo.id, 'issue')}
                        onFlagGood={() => onSetFlag(photo.id, 'good')}
                        onRemove={() => onRemovePhoto(photo.id)}
                        readOnly={readOnly}
                      />
                      <CaptionInput
                        value={photo.caption || ''}
                        onChange={(val) => onCaptionChange(photo.id, val)}
                        readOnly={readOnly}
                      />
                    </div>
                  ))}
                  {!readOnly && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => cameraInputRef.current.click()}
                        className="flex-1 flex items-center justify-center gap-2 text-sm text-slate-500 border border-dashed border-slate-300 rounded-lg py-2 hover:bg-slate-50"
                      >
                        <Camera size={16} /> Take photo
                      </button>
                      <button
                        onClick={() => galleryInputRef.current.click()}
                        className="flex-1 flex items-center justify-center gap-2 text-sm text-slate-500 border border-dashed border-slate-300 rounded-lg py-2 hover:bg-slate-50"
                      >
                        <ImageIcon size={16} /> Upload
                      </button>
                    </div>
                  )}
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      onAddPhotos(e.target.files);
                      e.target.value = '';
                    }}
                  />
                  <input
                    ref={galleryInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      onAddPhotos(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------
   Replacements card
--------------------------------------------------------------- */

function ReplacementsCard({ replacements, expanded, onToggle, onRowsChange, onNotesChange, onAddPhotos, onAnnotate, onSetFlag, onRemovePhoto, onCaptionChange, onPhotoFieldChange, readOnly }) {
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const rows = replacements.rows || [];
  const total = qaReplacementTotal({ replacements });
  const hasBreakdown = qaReplacementEntries({ replacements }).length > 0;
  const legacyCount = parseInt(replacements.count, 10) || 0;
  const setRow = (i, patch) => onRowsChange(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  return (
    <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3 text-left"
      >
        <span className="flex items-center gap-2 text-sm font-medium text-slate-800">
          <RefreshCw size={16} className="text-slate-500" />
          Replacements
        </span>
        <span className="flex items-center gap-2">
          {replacements.photos.length > 0 && (
            <span className="text-xs text-slate-400 flex items-center gap-1">
              <Camera size={13} /> {replacements.photos.length}
            </span>
          )}
          {total > 0 ? (
            <span className="text-xs font-medium px-2.5 py-0.5 rounded-full border bg-red-50 text-red-700 border-red-300">
              {total} required
            </span>
          ) : (
            <span className="text-xs font-medium px-2.5 py-0.5 rounded-full border bg-slate-50 text-slate-400 border-slate-200">
              None
            </span>
          )}
          {expanded ? <ChevronDown size={16} className="text-slate-400" /> : <ChevronRight size={16} className="text-slate-400" />}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-slate-100 px-4 py-3 space-y-3">
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Replacement rows</p>
            {rows.map((row, i) => (
              <div key={row.id} className="border border-slate-200 rounded-lg p-2.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-slate-400">Row {i + 1}</span>
                  {!readOnly && (
                    <button
                      onClick={() => onRowsChange(rows.filter((_, idx) => idx !== i))}
                      aria-label="Remove row"
                      className="w-6 h-6 flex items-center justify-center rounded-md border border-slate-200 text-slate-400 hover:text-red-500 flex-shrink-0"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <SpeciesAutocomplete value={row.species || ''} onChange={(val) => setRow(i, { species: val })} readOnly={readOnly} />
                  <div className="flex gap-1.5">
                    <select
                      value={row.potSize}
                      onChange={(e) => setRow(i, { potSize: e.target.value, customSize: '' })}
                      disabled={readOnly}
                      className="flex-1 min-w-0 text-sm border border-slate-200 rounded-lg px-2 py-2 focus:outline-none focus:ring-1 focus:ring-teal-400"
                    >
                      {SA_POT_SIZES.map((sz) => <option key={sz}>{sz}</option>)}
                    </select>
                    <input
                      key={`qty-${row.id}`}
                      type="number" min="0" placeholder="Qty"
                      defaultValue={row.qty || ''}
                      onFocus={(e) => e.target.select()}
                      onBlur={(e) => setRow(i, { qty: e.target.value })}
                      readOnly={readOnly}
                      className="w-16 flex-shrink-0 text-sm border border-slate-200 rounded-lg px-2 py-2 text-center focus:outline-none focus:ring-1 focus:ring-teal-400"
                    />
                  </div>
                  {row.potSize === 'Other' && (
                    <input
                      key={`custom-${row.id}`}
                      type="text" placeholder="Specify pot size"
                      defaultValue={row.customSize || ''}
                      onBlur={(e) => setRow(i, { customSize: e.target.value })}
                      readOnly={readOnly}
                      className="w-full text-sm border border-slate-200 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-1 focus:ring-teal-400"
                    />
                  )}
                </div>
              </div>
            ))}
            {!readOnly && (
              <button
                onClick={() => onRowsChange([...rows, newQAReplacementRow()])}
                className="w-full py-2 border border-dashed border-slate-300 rounded-lg text-xs text-slate-500 flex items-center justify-center gap-1.5 hover:bg-slate-50"
              >
                <Plus size={13} /> Add replacement
              </button>
            )}
            {hasBreakdown && (
              <div className="flex items-center justify-between px-1 pt-1 border-t border-slate-100">
                <span className="text-xs text-slate-500">Total</span>
                <span className="text-sm font-semibold text-red-700">{total}</span>
              </div>
            )}
            {!hasBreakdown && legacyCount > 0 && (
              <p className="text-xs text-slate-400">Earlier count recorded: {legacyCount}. This is used until you add rows or photo plants.</p>
            )}
          </div>

          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">
              Notes
            </p>
            <textarea
              key={replacements.notes}
              defaultValue={replacements.notes || ''}
              onBlur={(e) => onNotesChange(e.target.value)}
              rows={2}
              placeholder="E.g. location within zone, suggested replacements..."
              readOnly={readOnly}
              className="w-full text-sm text-slate-700 border border-slate-200 rounded-lg p-2.5 resize-none focus:outline-none focus:ring-1 focus:ring-teal-400"
            />
          </div>

          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1.5">Photos</p>
            <div className="flex flex-col gap-3">
              {replacements.photos.map((photo) => (
                <div key={photo.id} className="flex gap-3">
                  <PhotoThumb
                    photo={photo}
                    onAnnotate={() => onAnnotate(photo)}
                    onFlagIssue={() => onSetFlag(photo.id, 'issue')}
                    onFlagGood={() => onSetFlag(photo.id, 'good')}
                    onRemove={() => onRemovePhoto(photo.id)}
                    readOnly={readOnly}
                  />
                  <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                    <ReplacementLines photo={photo} onChange={(patch) => onPhotoFieldChange(photo.id, patch)} readOnly={readOnly} />
                    <CaptionInput
                      value={photo.caption || ''}
                      onChange={(val) => onCaptionChange(photo.id, val)}
                      readOnly={readOnly}
                    />
                  </div>
                </div>
              ))}
              {!readOnly && (
                <div className="flex gap-2">
                  <button
                    onClick={() => cameraInputRef.current.click()}
                    className="flex-1 flex items-center justify-center gap-2 text-sm text-slate-500 border border-dashed border-slate-300 rounded-lg py-2 hover:bg-slate-50"
                  >
                    <Camera size={16} /> Take photo
                  </button>
                  <button
                    onClick={() => galleryInputRef.current.click()}
                    className="flex-1 flex items-center justify-center gap-2 text-sm text-slate-500 border border-dashed border-slate-300 rounded-lg py-2 hover:bg-slate-50"
                  >
                    <ImageIcon size={16} /> Upload
                  </button>
                </div>
              )}
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                multiple
                capture="environment"
                className="hidden"
                onChange={(e) => { if (e.target.files.length) onAddPhotos(e.target.files); e.target.value = ''; }}
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => { if (e.target.files.length) onAddPhotos(e.target.files); e.target.value = ''; }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------
   PDF export
--------------------------------------------------------------- */

function loadJsPDF() {
  return import('jspdf').then((mod) => mod.jsPDF);
}

const ACCENT = [15, 110, 86];
const PDF_COLORS = {
  Excellent: [22, 163, 74],
  Good: [37, 99, 235],
  Fair: [217, 119, 6],
  'Needs work': [234, 88, 12],
  'Below standard': [220, 38, 38],
  'Not assessed': [148, 163, 184],
  Yes: [100, 116, 139],
  No: [100, 116, 139],
};

async function exportQAPdf(record, options = {}) {
  const { includeRatings = true, returnFile = false } = options;
  const jsPDF = await loadJsPDF();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const margin = 16;
  let y = margin;
  const { siteInfo, zones } = record;

  const addHeaderBar = (title) => {
    doc.setFillColor(...ACCENT);
    doc.rect(0, 0, pageW, 14, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.setFont(undefined, 'bold');
    doc.text('HortiCheck', margin, 9);
    doc.setFont(undefined, 'normal');
    doc.setFontSize(9);
    doc.text(title, pageW - margin, 9, { align: 'right' });
    doc.setTextColor(40, 40, 40);
    y = 24;
  };

  // Renders text split into paragraphs (on blank lines / \n\n), wrapping
  // each paragraph to the page width and adding extra vertical spacing
  // between paragraphs. Handles page breaks via addHeaderBar.
  const drawWrappedParagraphs = (text, headerTitle) => {
    const paragraphs = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    paragraphs.forEach((paragraph, idx) => {
      const lines = doc.splitTextToSize(paragraph, pageW - margin * 2);
      lines.forEach((line) => {
        if (y > pageH - margin) {
          doc.addPage();
          addHeaderBar(headerTitle);
        }
        doc.text(line, margin, y);
        y += 5.5;
      });
      if (idx < paragraphs.length - 1) y += 2.5; // extra gap between paragraphs
    });
  };

  // Renders a bulleted list, wrapping each item to the page width (with a
  // hanging indent for wrapped lines) and handling page breaks.
  const drawBulletedList = (items, headerTitle) => {
    const bulletIndent = 5;
    items.forEach((item) => {
      const text = (item || '').trim();
      if (!text) return;
      const lines = doc.splitTextToSize(text, pageW - margin * 2 - bulletIndent);
      lines.forEach((line, i) => {
        if (y > pageH - margin) {
          doc.addPage();
          addHeaderBar(headerTitle);
        }
        if (i === 0) {
          doc.text('\u2022', margin, y);
        }
        doc.text(line, margin + bulletIndent, y);
        y += 5.5;
      });
    });
  };


  doc.setFillColor(...ACCENT);
  doc.rect(0, 0, pageW, 60, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont(undefined, 'bold');
  doc.text('HortiCheck', margin, 28);
  doc.setFontSize(12);
  doc.setFont(undefined, 'normal');
  doc.text('Quality assessment report', margin, 38);

  doc.setTextColor(40, 40, 40);
  y = 80;
  doc.setFontSize(11);
  const rows = [
    ['Client', siteInfo.client || '-'],
    ['Site', siteInfo.site || '-'],
    ['Address', siteInfo.address || '-'],
    ['Technician(s)', siteInfo.technicians || '-'],
    ['Last service', formatDateUK(siteInfo.lastService)],
    ['QA date', formatDateUK(siteInfo.date)],
    ['Inspector', siteInfo.inspector || '-'],
    ['Zones assessed', String(zones.length)],
    ...(includeRatings && saOverallRating(zones) ? [['Overall condition', saOverallRating(zones)]] : []),
  ];
  rows.forEach(([label, value]) => {
    doc.setFont(undefined, 'bold');
    doc.text(`${label}:`, margin, y);
    doc.setFont(undefined, 'normal');
    doc.text(String(value), margin + 38, y);
    y += 8;
  });

  y += 6;
  doc.setFont(undefined, 'bold');
  doc.setFontSize(12);
  doc.setTextColor(20, 20, 20);
  doc.text('Overall site summary', margin, y);
  y += 7;
  doc.setFont(undefined, 'normal');
  doc.setFontSize(10);
  doc.setTextColor(60, 60, 60);
  const overallText = record.overallSummary || generateOverallSummary(zones, siteInfo.site);
  drawWrappedParagraphs(overallText, siteInfo.site || '');

  const coverRepBullets = qaAllReplacementBullets(zones);
  if (coverRepBullets.length > 0) {
    y += 6;
    if (y > pageH - margin) { doc.addPage(); addHeaderBar(siteInfo.site || ''); }
    doc.setFont(undefined, 'bold'); doc.setFontSize(12); doc.setTextColor(20, 20, 20);
    doc.text('Plant replacements', margin, y); y += 7;
    doc.setFont(undefined, 'normal'); doc.setFontSize(10); doc.setTextColor(60, 60, 60);
    doc.text('The following replacements are required:', margin, y); y += 6;
    drawBulletedList(coverRepBullets, siteInfo.site || '');
  }

  const actionPoints = (record.actionPoints && record.actionPoints.length > 0)
    ? record.actionPoints
    : generateActionPoints(zones);
  const actionPointItems = actionPoints.map((p) => (p || '').trim()).filter(Boolean);
  if (actionPointItems.length > 0) {
    y += 6;
    doc.setFont(undefined, 'bold');
    doc.setFontSize(12);
    doc.setTextColor(20, 20, 20);
    if (y > pageH - margin) {
      doc.addPage();
      addHeaderBar(siteInfo.site || '');
    }
    doc.text('Action points', margin, y);
    y += 7;
    doc.setFont(undefined, 'normal');
    doc.setFontSize(10);
    doc.setTextColor(60, 60, 60);
    drawBulletedList(actionPointItems, siteInfo.site || '');
  }

  if (y < 255) {
    y += 8;
    doc.setFontSize(9);
    doc.setTextColor(120, 120, 120);
    doc.text('This report provides a qualitative overview of site, plant and maintenance', margin, y);
    doc.text('conditions at the time of inspection, with photographic evidence where relevant.', margin, y + 5);
  }

  zones.forEach((zone) => {
    doc.addPage();
    addHeaderBar(siteInfo.site || '');

    doc.setFontSize(15);
    doc.setFont(undefined, 'bold');
    doc.setTextColor(20, 20, 20);
    doc.text(zone.name, margin, y);
    y += 8;

    if (!includeRatings) {
      doc.setDrawColor(220, 220, 220);
      doc.line(margin, y, pageW - margin, y);
      y += 8;
    }

    if (includeRatings) {
      doc.setFontSize(10);
      if (zone.rating) {
        doc.setFont(undefined, 'normal');
        doc.setTextColor(60, 60, 60);
        doc.text('Overall zone condition', margin, y);
        doc.setTextColor(...PDF_COLORS[zone.rating]);
        doc.setFont(undefined, 'bold');
        doc.text(zone.rating, pageW - margin, y, { align: 'right' });
        y += 6;
      }

      if (qaReplacementTotal(zone) > 0) {
        doc.setFont(undefined, 'normal');
        doc.setTextColor(60, 60, 60);
        doc.text('Replacements required', margin, y);
        doc.setTextColor(...PDF_COLORS['Below standard']);
        doc.setFont(undefined, 'bold');
        doc.text(String(qaReplacementTotal(zone)), pageW - margin, y, { align: 'right' });
        y += 6;
      }

      const hazardEntry = zone.categories[HAZARD_CATEGORY.id];
      if (hazardEntry && hazardEntry.rating) {
        doc.setFont(undefined, 'normal');
        doc.setTextColor(60, 60, 60);
        doc.text(HAZARD_CATEGORY.question, margin, y);
        doc.setTextColor(...PDF_COLORS[hazardEntry.rating]);
        doc.setFont(undefined, 'bold');
        doc.text(hazardEntry.rating, pageW - margin, y, { align: 'right' });
        y += 6;
      }

      y += 4;
      doc.setDrawColor(220, 220, 220);
      doc.line(margin, y, pageW - margin, y);
      y += 8;
    }

    doc.setFont(undefined, 'bold');
    doc.setFontSize(11);
    doc.setTextColor(20, 20, 20);
    doc.text('Summary', margin, y);
    y += 6;
    doc.setFont(undefined, 'normal');
    doc.setFontSize(10);
    doc.setTextColor(60, 60, 60);
    const summaryText = zone.summary || generateSummary(zone);
    drawWrappedParagraphs(summaryText, siteInfo.site || '');

    const zoneRepBullets = qaReplacementBullets(zone);
    if (zoneRepBullets.length > 0) {
      y += 4;
      if (y > pageH - margin) { doc.addPage(); addHeaderBar(siteInfo.site || ''); }
      doc.setFont(undefined, 'normal'); doc.setFontSize(10); doc.setTextColor(60, 60, 60);
      doc.text('The following replacements are required:', margin, y); y += 6;
      drawBulletedList(zoneRepBullets, siteInfo.site || '');
    }

    const issuePhotoEntries = [];
    const goodPracticeEntries = [];
    CATEGORIES.forEach((c) => {
      const entry = zone.categories[c.id];
      entry.photos.forEach((p) => {
        if (p.flagType === 'issue') issuePhotoEntries.push({ category: c.label, photo: p });
        else if (p.flagType === 'good') goodPracticeEntries.push({ category: c.label, photo: p });
      });
    });
    const replacementPhotoEntries = [];
    if (zone.replacements) {
      zone.replacements.photos.forEach((p) => {
        if (p.flagType === 'issue') issuePhotoEntries.push({ category: 'Replacements', photo: p });
        else if (p.flagType === 'good') goodPracticeEntries.push({ category: 'Replacements', photo: p });
        else if (photoReplacementEntries([p]).length > 0) replacementPhotoEntries.push({ category: 'Replacements', photo: p });
      });
    }
    if (zone.categories[HAZARD_CATEGORY.id]) {
      zone.categories[HAZARD_CATEGORY.id].photos.forEach((p) => {
        if (p.flagType === 'issue') issuePhotoEntries.push({ category: HAZARD_CATEGORY.label, photo: p });
        else if (p.flagType === 'good') goodPracticeEntries.push({ category: HAZARD_CATEGORY.label, photo: p });
      });
    }

    // Renders a labelled photo gallery (grid of thumbnails with category + caption).
    const drawPhotoGallery = (heading, photoEntries) => {
      if (photoEntries.length === 0) return;
      y += 6;
      if (y > pageH - 60) {
        doc.addPage();
        addHeaderBar(siteInfo.site || '');
      }
      doc.setFont(undefined, 'bold');
      doc.setFontSize(11);
      doc.setTextColor(20, 20, 20);
      doc.text(heading, margin, y);
      y += 8;

      const imgW = 80;
      let x = margin;
      let rowMaxH = 0;

      photoEntries.forEach(({ category, photo }) => {
        const src = photo.annotatedSrc || photo.src;
        const ratio = photo.height && photo.width ? photo.height / photo.width : 0.75;
        const imgH = imgW * ratio;

        if (x + imgW > pageW - margin) {
          x = margin;
          y += rowMaxH + 16;
          rowMaxH = 0;
        }
        if (y + imgH + 12 > pageH - margin) {
          doc.addPage();
          addHeaderBar(siteInfo.site || '');
          x = margin;
          y = 24;
        }

        try {
          doc.addImage(src, 'JPEG', x, y, imgW, imgH);
        } catch (e) {
          // skip image if it fails to embed
        }
        doc.setFontSize(8);
        doc.setTextColor(100, 100, 100);
        doc.setFont(undefined, 'bold');
        doc.text(category, x, y + imgH + 4);
        let textY = y + imgH + 8;
        let extra = 0;
        if (category === 'Replacements') {
          doc.setTextColor(60, 60, 60);
          photoReplacementEntries([photo]).forEach((e) => {
            doc.text(replacementLineLabel(e), x, textY);
            textY += 4; extra += 4;
          });
          doc.setTextColor(100, 100, 100);
        }
        if (photo.caption) {
          doc.setFont(undefined, 'normal');
          const capLines = doc.splitTextToSize(photo.caption, imgW);
          doc.text(capLines[0] || '', x, textY);
        }

        rowMaxH = Math.max(rowMaxH, imgH + extra);
        x += imgW + 8;
      });

      y += rowMaxH + 16;
    };

    const hasGalleryContent = issuePhotoEntries.length > 0 || goodPracticeEntries.length > 0 || replacementPhotoEntries.length > 0;
    if (hasGalleryContent) {
      doc.addPage();
      addHeaderBar(siteInfo.site || '');
    }

    drawPhotoGallery('Issues identified', issuePhotoEntries);
    drawPhotoGallery('Replacement photos', replacementPhotoEntries);
    drawPhotoGallery('Good practice examples', goodPracticeEntries);
  });

  const qaFileName = `HortiCheck_${(siteInfo.site || 'report').replace(/\s+/g, '_')}.pdf`;
  if (returnFile) return new File([doc.output('blob')], qaFileName, { type: 'application/pdf' });
  doc.save(qaFileName);
}

/* ---------------------------------------------------------------
   Dashboard
--------------------------------------------------------------- */

function Dashboard({ records, onNewQA, onNewSA, onOpenPlantID, onOpenRecord, onOpenModuleStub, onDeleteRecord, onImportRecords }) {
  const [view, setView] = useState('list'); // list | calendar
  const [showDataMenu, setShowDataMenu] = useState(false);
  const [importError, setImportError] = useState('');
  const importInputRef = useRef(null);

  const handleImportFile = (file) => {
    if (!file) return;
    setImportError('');
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = parseImportedRecords(reader.result);
        onImportRecords(imported);
        setShowDataMenu(false);
      } catch (e) {
        setImportError(e.message || 'Could not read that file.');
      }
    };
    reader.onerror = () => setImportError('Could not read that file.');
    reader.readAsText(file);
  };

  const scheduled = records.filter((r) => r.status === 'scheduled');
  const inProgress = records.filter((r) => r.status === 'in_progress');
  const completed = records.filter((r) => r.status === 'completed');

  const recentSorted = [...records].sort((a, b) => {
    const da = a.siteInfo?.date || '';
    const db = b.siteInfo?.date || '';
    return db.localeCompare(da);
  });

  const upcomingSorted = [...scheduled].sort((a, b) => (a.siteInfo?.date || '').localeCompare(b.siteInfo?.date || ''));

  // Build a simple month grid for the calendar view, centred on the earliest scheduled date or today
  const today = new Date();
  const baseDate = upcomingSorted.length > 0 ? new Date(upcomingSorted[0].siteInfo.date + 'T00:00:00') : today;
  const year = baseDate.getFullYear();
  const month = baseDate.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const startWeekday = (firstOfMonth.getDay() + 6) % 7; // make Monday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = baseDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  const eventsByDate = {};
  scheduled.forEach((r) => {
    const d = r.siteInfo?.date;
    if (!d) return;
    if (!eventsByDate[d]) eventsByDate[d] = [];
    eventsByDate[d].push(r);
  });

  const calendarCells = [];
  for (let i = 0; i < startWeekday; i++) calendarCells.push(null);
  for (let day = 1; day <= daysInMonth; day++) calendarCells.push(day);

  const StatusPill = ({ status }) => {
    const map = {
      scheduled: { label: 'Scheduled', cls: 'bg-slate-100 text-slate-600' },
      in_progress: { label: 'In progress', cls: 'bg-amber-50 text-amber-700' },
      completed: { label: 'Completed', cls: 'bg-green-50 text-green-700' },
    };
    const s = map[status] || map.scheduled;
    return <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${s.cls}`}>{s.label}</span>;
  };

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-teal-700 flex items-center justify-center text-teal-50">
            <ClipboardCheck size={18} />
          </div>
          <span className="text-lg font-medium text-slate-800">HortiCheck</span>
        </div>
        <div className="flex items-center gap-1 relative">
          <button onClick={() => setShowDataMenu((v) => !v)} aria-label="Import or export records" className="p-1.5">
            <Settings size={18} className="text-slate-400" />
          </button>
          {showDataMenu && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setShowDataMenu(false)} />
              <div className="absolute right-0 top-9 z-20 w-64 bg-white border border-slate-200 rounded-xl shadow-lg p-2">
                <button
                  onClick={() => { exportAllRecordsToFile(records); setShowDataMenu(false); }}
                  disabled={records.length === 0}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-left"
                >
                  <Download size={14} className="text-slate-400" /> Export all records
                </button>
                <button
                  onClick={() => importInputRef.current.click()}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 rounded-lg hover:bg-slate-50 text-left"
                >
                  <Save size={14} className="text-slate-400" /> Import record(s) from file
                </button>
                {importError && (
                  <p className="text-xs text-red-600 px-3 pt-1 pb-1">{importError}</p>
                )}
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => { handleImportFile(e.target.files[0]); e.target.value = ''; }}
                />
              </div>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 mb-6">
        <div className="bg-slate-50 rounded-lg p-3">
          <p className="text-xs text-slate-500 mb-1 flex items-center gap-1"><Clock size={12} /> Scheduled</p>
          <p className="text-xl font-medium text-slate-700">{scheduled.length}</p>
        </div>
        <div className="bg-slate-50 rounded-lg p-3">
          <p className="text-xs text-slate-500 mb-1 flex items-center gap-1"><PlayCircle size={12} /> In progress</p>
          <p className="text-xl font-medium text-amber-600">{inProgress.length}</p>
        </div>
        <div className="bg-slate-50 rounded-lg p-3">
          <p className="text-xs text-slate-500 mb-1 flex items-center gap-1"><CheckCircle2 size={12} /> Completed</p>
          <p className="text-xl font-medium text-green-600">{completed.length}</p>
        </div>
      </div>

      <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2.5">New assessment</p>
      <div className="grid grid-cols-5 gap-2 mb-6">
        {Object.entries(MODULES).map(([key, mod]) => {
          const Icon = mod.icon;
          return (
            <button
              key={key}
              onClick={() => key === 'qa' ? onNewQA() : key === 'sa' ? onNewSA() : key === 'plantid' ? onOpenPlantID() : onOpenModuleStub(key)}
              className="flex flex-col items-center gap-1.5 py-3 px-1 rounded-xl border border-slate-200 hover:border-slate-300 bg-white text-center"
            >
              <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: mod.bg, color: mod.text }}>
                <Icon size={17} />
              </div>
              <span className="text-[11px] font-medium text-slate-700">{mod.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between mb-2.5">
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">
          {view === 'list' ? 'Upcoming & recent' : 'Schedule'}
        </p>
        <div className="flex border border-slate-200 rounded-lg overflow-hidden">
          <button
            onClick={() => setView('list')}
            className={`px-2 py-1 flex items-center gap-1 text-xs ${view === 'list' ? 'bg-teal-600 text-white' : 'bg-white text-slate-500'}`}
          >
            <ListIcon size={13} /> List
          </button>
          <button
            onClick={() => setView('calendar')}
            className={`px-2 py-1 flex items-center gap-1 text-xs ${view === 'calendar' ? 'bg-teal-600 text-white' : 'bg-white text-slate-500'}`}
          >
            <CalendarIcon size={13} /> Calendar
          </button>
        </div>
      </div>

      {view === 'list' && (
        <div className="space-y-2">
          {upcomingSorted.length > 0 && (
            <>
              <p className="text-[11px] text-slate-400 mt-1">Scheduled</p>
              {upcomingSorted.map((r) => {
                const mod = MODULES[r.module];
                const Icon = mod.icon;
                return (
                  <div
                    key={r.id}
                    className="w-full bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-between text-left"
                  >
                    <button onClick={() => onOpenRecord(r.id)} className="flex items-center gap-3 text-left flex-1 min-w-0">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: mod.bg, color: mod.text }}>
                        <Icon size={14} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-800 truncate">{r.siteInfo.site || 'Untitled site'}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{mod.label} &middot; {r.zones.length} zone{r.zones.length === 1 ? '' : 's'} planned</p>
                      </div>
                    </button>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button onClick={() => onOpenRecord(r.id)} className="text-right">
                        <StatusPill status={r.status} />
                        <p className="text-xs text-slate-400 mt-1">{relativeDate(r.siteInfo.date)}</p>
                      </button>
                      <button
                        onClick={() => onDeleteRecord(r.id, r.siteInfo.site || 'Untitled site', r.status)}
                        aria-label="Delete assessment"
                        className="w-7 h-7 flex items-center justify-center rounded-md text-slate-300 hover:text-red-500 hover:bg-red-50 flex-shrink-0"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {recentSorted.filter((r) => r.status !== 'scheduled').length > 0 && (
            <>
              <p className="text-[11px] text-slate-400 mt-3">Recent activity</p>
              {recentSorted.filter((r) => r.status !== 'scheduled').map((r) => {
                const mod = MODULES[r.module];
                const Icon = mod.icon;
                const issues = zonesNeedingAttention(r.zones);
                return (
                  <div
                    key={r.id}
                    className="w-full bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-between text-left"
                  >
                    <button onClick={() => onOpenRecord(r.id)} className="flex items-center gap-3 text-left flex-1 min-w-0">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: mod.bg, color: mod.text }}>
                        <Icon size={14} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-800 truncate">{r.siteInfo.site || 'Untitled site'}</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {mod.label} &middot; {r.zones.length} zone{r.zones.length === 1 ? '' : 's'}
                          {issues > 0 ? ` \u00b7 ${issues} issue${issues === 1 ? '' : 's'} flagged` : ''}
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button onClick={() => onOpenRecord(r.id)} className="text-right">
                        <StatusPill status={r.status} />
                        <p className="text-xs text-slate-400 mt-1">{relativeDate(r.siteInfo.date)}</p>
                      </button>
                      <button
                        onClick={() => onDeleteRecord(r.id, r.siteInfo.site || 'Untitled site', r.status)}
                        aria-label="Delete assessment"
                        className="w-7 h-7 flex items-center justify-center rounded-md text-slate-300 hover:text-red-500 hover:bg-red-50 flex-shrink-0"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {records.length === 0 && (
            <div className="text-center text-sm text-slate-400 py-8 border border-dashed border-slate-200 rounded-xl">
              No assessments yet — tap QA above to get started
            </div>
          )}
        </div>
      )}

      {view === 'calendar' && (
        <div className="bg-white border border-slate-200 rounded-xl p-3">
          <p className="text-sm font-medium text-slate-700 mb-2 text-center">{monthLabel}</p>
          <div className="grid grid-cols-7 gap-1 mb-1">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d} className="text-[10px] text-center text-slate-400">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((day, idx) => {
              if (day === null) return <div key={idx} />;
              const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const events = eventsByDate[iso] || [];
              const isToday = iso === today.toISOString().slice(0, 10);
              return (
                <div
                  key={idx}
                  className={`text-center rounded-lg py-1.5 text-xs ${isToday ? 'bg-teal-50 text-teal-700 font-medium' : 'text-slate-600'} ${events.length > 0 ? 'border border-teal-200' : ''}`}
                >
                  {day}
                  {events.length > 0 && (
                    <div className="flex justify-center mt-0.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {upcomingSorted.length > 0 ? (
            <div className="mt-3 space-y-1.5">
              {upcomingSorted.map((r) => (
                <button
                  key={r.id}
                  onClick={() => onOpenRecord(r.id)}
                  className="w-full flex items-center justify-between text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-xs"
                >
                  <span className="text-slate-700">{r.siteInfo.site || 'Untitled site'}</span>
                  <span className="text-slate-400">{formatDateUK(r.siteInfo.date)}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 text-center mt-3">No QAs scheduled</p>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------
   QA flow (setup / assess / summary / sitesummary / report)
--------------------------------------------------------------- */

function ZoneNameInput({ name, onBlur }) {
  const [local, setLocal] = useState(name);
  useEffect(() => { setLocal(name); }, [name]);
  return (
    <input
      className="border-none outline-none bg-transparent text-sm text-slate-700"
      value={local}
      onChange={(e) => setLocal(e.target.value)}
      onBlur={() => onBlur(local)}
    />
  );
}

// Setup form with local state per field — commits on blur to prevent
// expensive re-renders on every keystroke.
function SiteInfoForm({ siteInfo, onCommit }) {
  const field = (key, placeholder, type = 'text') => (
    <input
      key={key + '|' + (siteInfo[key] || '')}
      type={type}
      className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-teal-400"
      placeholder={placeholder}
      defaultValue={siteInfo[key] || ''}
      onBlur={(e) => onCommit({ [key]: e.target.value })}
    />
  );

  return (
    <div className="space-y-2">
      {field('client', 'Client name')}
      {field('site', 'Site name')}
      {field('address', 'Address')}
      {field('technicians', 'Technician(s)')}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-xs text-slate-400 block mb-1">Last service date</label>
          {field('lastService', '', 'date')}
        </div>
        <div>
          <label className="text-xs text-slate-400 block mb-1">QA date</label>
          {field('date', '', 'date')}
        </div>
      </div>
      {field('inspector', 'Inspector / assessor')}
    </div>
  );
}

function QAFlow({ record, onChange, onClose }) {
  const [screen, setScreen] = useState(record.status === 'scheduled' && record.zones.length === 0 ? 'setup' : 'assess');
  const [currentZoneIdx, setCurrentZoneIdx] = useState(0);
  const [expandedCat, setExpandedCat] = useState(null);
  const [annotating, setAnnotating] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [includeRatings, setIncludeRatings] = useState(false);
  const [newZoneName, setNewZoneName] = useState('');
  const [addingZone, setAddingZone] = useState(false);
  const [pendingZoneName, setPendingZoneName] = useState('');
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);

  useEffect(() => {
    loadJsPDF().catch(() => {});
  }, []);

  const readOnly = false; // records are never locked

  const update = (patch) => {
    if (readOnly) return;
    onChange({ ...record, ...patch });
  };

  const updateSiteInfo = (patch) => {
    update({ siteInfo: { ...record.siteInfo, ...patch } });
  };

  const updateZones = (zones) => {
    update({ zones });
  };

  const updateZone = (idx, updater) => {
    updateZones(record.zones.map((z, i) => (i === idx ? updater(z) : z)));
  };

  const updateCategory = (zoneIdx, catId, patch) => {
    updateZone(zoneIdx, (z) => ({
      ...z,
      categories: { ...z.categories, [catId]: { ...z.categories[catId], ...patch } },
    }));
  };

  const addZone = (name) => {
    const z = newZone(name || `Zone ${record.zones.length + 1}`);
    updateZones([...record.zones, z]);
    return z;
  };

  const addZoneAndSwitch = (name) => {
    addZone(name);
    setCurrentZoneIdx(record.zones.length); // length before push = new index
    setExpandedCat(null);
  };

  const removeZone = (idx) => {
    updateZones(record.zones.filter((_, i) => i !== idx));
  };

  const currentZone = record.zones[currentZoneIdx];

  const handleRate = (zoneIdx, catId, rating) => {
    const category = catId === HAZARD_CATEGORY.id ? HAZARD_CATEGORY : CATEGORIES.find((c) => c.id === catId);
    updateCategory(zoneIdx, catId, { rating, feedback: category.paragraphs[rating] });
    if (record.status === 'scheduled') update({ status: 'in_progress' });
  };

  const updateReplacements = (zoneIdx, patch) => {
    updateZone(zoneIdx, (z) => ({ ...z, replacements: { ...z.replacements, ...patch } }));
  };

  const handleAddPhotos = async (zoneIdx, catId, files) => {
    const newPhotos = [];
    for (const file of Array.from(files)) {
      try {
        const { src, width, height } = await readFileAsImage(file);
        newPhotos.push({
          id: `photo-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          src, width, height, flagType: null, annotatedSrc: null, caption: '',
        });
      } catch (e) {
        // ignore failed reads
      }
    }
    const zone = record.zones[zoneIdx];
    if (catId === '_replacements') {
      updateReplacements(zoneIdx, { photos: [...zone.replacements.photos, ...newPhotos] });
      return;
    }
    const existing = zone.categories[catId].photos;
    updateCategory(zoneIdx, catId, { photos: [...existing, ...newPhotos] });
  };

  const handleAnnotateSave = (zoneIdx, catId, photoId, dataUrl) => {
    const zone = record.zones[zoneIdx];
    if (catId === '_replacements') {
      const photos = zone.replacements.photos.map((p) =>
        p.id === photoId ? { ...p, annotatedSrc: dataUrl, flagType: p.flagType || 'issue' } : p
      );
      updateReplacements(zoneIdx, { photos });
      setAnnotating(null);
      return;
    }
    const photos = zone.categories[catId].photos.map((p) =>
      p.id === photoId ? { ...p, annotatedSrc: dataUrl, flagType: p.flagType || 'issue' } : p
    );
    updateCategory(zoneIdx, catId, { photos });
    setAnnotating(null);
  };

  const setFlag = (zoneIdx, catId, photoId, flagType) => {
    const zone = record.zones[zoneIdx];
    if (catId === '_replacements') {
      const photos = zone.replacements.photos.map((p) =>
        p.id === photoId ? { ...p, flagType: p.flagType === flagType ? null : flagType } : p
      );
      updateReplacements(zoneIdx, { photos });
      return;
    }
    const photos = zone.categories[catId].photos.map((p) =>
      p.id === photoId ? { ...p, flagType: p.flagType === flagType ? null : flagType } : p
    );
    updateCategory(zoneIdx, catId, { photos });
  };

  const removePhoto = (zoneIdx, catId, photoId) => {
    const zone = record.zones[zoneIdx];
    if (catId === '_replacements') {
      updateReplacements(zoneIdx, { photos: zone.replacements.photos.filter((p) => p.id !== photoId) });
      return;
    }
    const photos = zone.categories[catId].photos.filter((p) => p.id !== photoId);
    updateCategory(zoneIdx, catId, { photos });
  };

  const setCaption = (zoneIdx, catId, photoId, caption) => {
    const zone = record.zones[zoneIdx];
    if (catId === '_replacements') {
      updateReplacements(zoneIdx, { photos: zone.replacements.photos.map((p) => (p.id === photoId ? { ...p, caption } : p)) });
      return;
    }
    const photos = zone.categories[catId].photos.map((p) => (p.id === photoId ? { ...p, caption } : p));
    updateCategory(zoneIdx, catId, { photos });
  };

  const regenerateSummary = (zoneIdx) => {
    const zone = record.zones[zoneIdx];
    const summary = generateSummary(zone);
    updateZone(zoneIdx, (z) => ({ ...z, summary }));
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      setPreviewFile(await exportQAPdf(record, { includeRatings, returnFile: true }));
    } catch (e) {
      alert('Could not generate the PDF. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const confirmNewZone = () => {
    const name = pendingZoneName.trim() || `Zone ${record.zones.length + 1}`;
    addZoneAndSwitch(name);
    setAddingZone(false);
    setPendingZoneName('');
    setScreen('assess');
  };

  const NewZoneInline = () => (
    <div className="border border-slate-200 rounded-xl p-3 flex gap-2 items-center mb-3 bg-white">
      <input
        autoFocus
        className="flex-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-teal-400"
        placeholder="Zone name"
        value={pendingZoneName}
        onChange={(e) => setPendingZoneName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && confirmNewZone()}
      />
      <button onClick={confirmNewZone} className="px-3 py-2 rounded-lg bg-teal-600 text-white text-sm font-medium">Add</button>
      <button onClick={() => { setAddingZone(false); setPendingZoneName(''); }} className="px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-600">Cancel</button>
    </div>
  );

  return (
    <div className="pb-4">
      <div className="px-4 py-3 flex items-center justify-between border-b border-slate-200 bg-white sticky top-0 z-10">
        <button onClick={onClose} className="text-xs text-slate-500 flex items-center gap-1">
          <ArrowLeft size={14} /> Dashboard
        </button>
        <span className="text-sm font-medium text-slate-800 flex items-center gap-1.5">
          <ClipboardCheck size={14} className="text-teal-600" /> HortiCheck QA
        </span>
        <span className="text-xs text-slate-400">
          {record.zones.length > 0 ? `${currentZoneIdx + 1} / ${record.zones.length}` : ''}
        </span>
      </div>

      {screen === 'setup' && (
        <div className="p-4 space-y-4">
          <div>
            <h2 className="text-base font-medium text-slate-800 mb-3">Visit details</h2>
            <SiteInfoForm siteInfo={record.siteInfo} onCommit={updateSiteInfo} />
          </div>

          <div>
            <h2 className="text-base font-medium text-slate-800 mb-3">Zones</h2>
            <div className="space-y-2 mb-3">
              {record.zones.map((z, idx) => (
                <div key={z.id} className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-3 py-2">
                  <span className="text-sm text-slate-700 flex items-center gap-2">
                    <MapPin size={14} className="text-slate-400" />
                    <ZoneNameInput
                      name={z.name}
                      onBlur={(val) => updateZone(idx, (zz) => ({ ...zz, name: val }))}
                    />
                  </span>
                  <button onClick={() => removeZone(idx)} className="text-slate-400 hover:text-red-500">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                className="flex-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-teal-400"
                placeholder={`Zone ${record.zones.length + 1} name`}
                value={newZoneName}
                onChange={(e) => setNewZoneName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    addZone(newZoneName.trim());
                    setNewZoneName('');
                  }
                }}
              />
              <button
                onClick={() => { addZone(newZoneName.trim()); setNewZoneName(''); }}
                className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-white"
              >
                <Plus size={16} />
              </button>
            </div>
          </div>

          <button
            disabled={record.zones.length === 0}
            onClick={() => {
              const firstIncomplete = record.zones.findIndex((z) => !zoneRated(z));
              setCurrentZoneIdx(firstIncomplete === -1 ? 0 : firstIncomplete);
              setScreen('assess');
              if (record.status === 'scheduled') update({ status: 'in_progress' });
            }}
            className="w-full py-2.5 rounded-lg bg-teal-600 text-white text-sm font-medium disabled:bg-slate-200 disabled:text-slate-400"
          >
            {record.status === 'scheduled' ? 'Start assessment' : 'Return to assessment'}
          </button>
        </div>
      )}

      {screen === 'assess' && currentZone && (
        <div className="pb-4">
          <div className="px-4 pt-3 pb-1">
            <div className="flex items-center gap-2 mb-2">
              <button onClick={() => setScreen('setup')} className="text-xs text-slate-500 flex items-center gap-1">
                <ArrowLeft size={14} /> Setup
              </button>
              <span className="text-sm font-medium text-slate-800 ml-1">{currentZone.name}</span>
            </div>

            {addingZone && <NewZoneInline />}

            <div className="flex gap-1.5 items-center mb-2">
              <div className="flex gap-1.5 overflow-x-auto pb-1 flex-1">
                {record.zones.map((z, idx) => {
                  const done = zoneRated(z);
                  const active = idx === currentZoneIdx;
                  return (
                    <button
                      key={z.id}
                      onClick={() => { setCurrentZoneIdx(idx); setExpandedCat(null); }}
                      className={`flex-shrink-0 px-2.5 py-1.5 rounded-lg text-xs border ${
                        active
                          ? 'bg-teal-600 text-white border-teal-600'
                          : done
                          ? 'bg-green-50 text-green-700 border-green-200'
                          : 'bg-white text-slate-500 border-slate-200'
                      }`}
                    >
                      {z.name}
                    </button>
                  );
                })}
              </div>
              {!readOnly && (
                <button
                  onClick={() => { setAddingZone(true); setPendingZoneName(`Zone ${record.zones.length + 1}`); }}
                  className="w-8 h-8 flex items-center justify-center border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-50 flex-shrink-0"
                  aria-label="Add new zone"
                  title="New zone"
                >
                  <Plus size={15} />
                </button>
              )}
              <button
                onClick={() => setScreen('report')}
                className="flex-shrink-0 flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-600 hover:bg-slate-50"
                title="Jump to report overview"
              >
                <ClipboardList size={13} /> Report
              </button>
            </div>

            <div className="mb-2" />
          </div>

          <div className="px-4 space-y-2">
            {CATEGORIES.map((c) => {
              const entry = currentZone.categories[c.id];
              return (
                <CategoryCard
                  key={c.id}
                  category={c}
                  entry={entry}
                  expanded={expandedCat === c.id}
                  onToggle={() => setExpandedCat(expandedCat === c.id ? null : c.id)}
                  onRate={(rating) => handleRate(currentZoneIdx, c.id, rating)}
                  onFeedbackChange={(val) => updateCategory(currentZoneIdx, c.id, { feedback: val })}
                  onNotesChange={(val) => updateCategory(currentZoneIdx, c.id, { notes: val })}
                  onAddPhotos={(files) => handleAddPhotos(currentZoneIdx, c.id, files)}
                  onAnnotate={(photo) => setAnnotating({ catId: c.id, photo })}
                  onSetFlag={(photoId, flagType) => setFlag(currentZoneIdx, c.id, photoId, flagType)}
                  onRemovePhoto={(photoId) => removePhoto(currentZoneIdx, c.id, photoId)}
                  onCaptionChange={(photoId, caption) => setCaption(currentZoneIdx, c.id, photoId, caption)}
                  readOnly={readOnly}
                />
              );
            })}
            <ReplacementsCard
              replacements={currentZone.replacements}
              expanded={expandedCat === '_replacements'}
              onToggle={() => setExpandedCat(expandedCat === '_replacements' ? null : '_replacements')}
              onRowsChange={(rows) => updateReplacements(currentZoneIdx, { rows })}
              onPhotoFieldChange={(photoId, patch) => updateReplacements(currentZoneIdx, {
                photos: currentZone.replacements.photos.map((p) => (p.id === photoId ? { ...p, ...patch } : p)),
              })}
              onNotesChange={(val) => updateReplacements(currentZoneIdx, { notes: val })}
              onAddPhotos={(files) => handleAddPhotos(currentZoneIdx, '_replacements', files)}
              onAnnotate={(photo) => setAnnotating({ catId: '_replacements', photo })}
              onSetFlag={(photoId, flagType) => setFlag(currentZoneIdx, '_replacements', photoId, flagType)}
              onRemovePhoto={(photoId) => removePhoto(currentZoneIdx, '_replacements', photoId)}
              onCaptionChange={(photoId, caption) => setCaption(currentZoneIdx, '_replacements', photoId, caption)}
              readOnly={readOnly}
            />
            <CategoryCard
              category={HAZARD_CATEGORY}
              entry={currentZone.categories[HAZARD_CATEGORY.id]}
              expanded={expandedCat === HAZARD_CATEGORY.id}
              onToggle={() => setExpandedCat(expandedCat === HAZARD_CATEGORY.id ? null : HAZARD_CATEGORY.id)}
              onRate={(rating) => handleRate(currentZoneIdx, HAZARD_CATEGORY.id, rating)}
              onFeedbackChange={(val) => updateCategory(currentZoneIdx, HAZARD_CATEGORY.id, { feedback: val })}
              onNotesChange={(val) => updateCategory(currentZoneIdx, HAZARD_CATEGORY.id, { notes: val })}
              onAddPhotos={(files) => handleAddPhotos(currentZoneIdx, HAZARD_CATEGORY.id, files)}
              onAnnotate={(photo) => setAnnotating({ catId: HAZARD_CATEGORY.id, photo })}
              onSetFlag={(photoId, flagType) => setFlag(currentZoneIdx, HAZARD_CATEGORY.id, photoId, flagType)}
              onRemovePhoto={(photoId) => removePhoto(currentZoneIdx, HAZARD_CATEGORY.id, photoId)}
              onCaptionChange={(photoId, caption) => setCaption(currentZoneIdx, HAZARD_CATEGORY.id, photoId, caption)}
              readOnly={readOnly}
            />
          </div>

          <div className="px-4 pt-4">
            <div className="bg-white border border-slate-200 rounded-xl p-3">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Overall zone condition</p>
              <div className="grid grid-cols-3 gap-2">
                {SA_RATINGS.map((r) => (
                  <button key={r} disabled={readOnly}
                    onClick={() => {
                      updateZone(currentZoneIdx, (z) => ({ ...z, rating: z.rating === r ? null : r }));
                      if (record.status === 'scheduled') update({ status: 'in_progress' });
                    }}
                    className={`py-2 rounded-lg text-xs font-medium border transition-colors ${
                      currentZone.rating === r ? SA_RATING_ACTIVE[r] : 'border-slate-200 text-slate-600 bg-white'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="px-4 pt-4 flex gap-2">
            <button
              onClick={() => { regenerateSummary(currentZoneIdx); setScreen('summary'); }}
              className="flex-1 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-600 bg-white"
            >
              Zone summary
            </button>
            {currentZoneIdx < record.zones.length - 1 ? (
              <button
                onClick={() => { setCurrentZoneIdx(currentZoneIdx + 1); setExpandedCat(null); }}
                className="flex-1 py-2.5 rounded-lg bg-teal-600 text-white text-sm font-medium"
              >
                Next zone
              </button>
            ) : (
              <button
                onClick={() => setScreen('report')}
                className="flex-1 py-2.5 rounded-lg bg-teal-600 text-white text-sm font-medium"
              >
                Report
              </button>
            )}
          </div>
        </div>
      )}

      {screen === 'summary' && currentZone && (
        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <button onClick={() => setScreen('assess')} className="text-xs text-slate-500 flex items-center gap-1">
              <ArrowLeft size={14} /> {currentZone.name}
            </button>
            <span className="text-sm font-medium text-slate-800">Zone summary</span>
            <span></span>
          </div>

          {addingZone && <NewZoneInline />}

          <div className="flex items-center gap-2">
            {currentZone.rating ? (
              <span className={`px-3 py-1.5 rounded-lg text-sm font-semibold border ${SA_RATING_ACTIVE[currentZone.rating]}`}>{currentZone.rating}</span>
            ) : (
              <span className="text-sm text-slate-400">Zone not rated yet</span>
            )}
            <span className="text-xs text-slate-400">{currentZone.name}</span>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">
                Narrative — auto-generated from the zone rating and notes
              </p>
              {!readOnly && (
                <button
                  onClick={() => regenerateSummary(currentZoneIdx)}
                  className="text-xs text-slate-500 border border-slate-200 rounded-md px-2 py-1 flex items-center gap-1 hover:bg-slate-50"
                >
                  <RefreshCw size={11} /> Regenerate
                </button>
              )}
            </div>
            <textarea
              key={currentZoneIdx + '|' + currentZone.summary}
              defaultValue={currentZone.summary || ''}
              onBlur={(e) => updateZone(currentZoneIdx, (z) => ({ ...z, summary: e.target.value }))}
              rows={8}
              readOnly={readOnly}
              className="w-full text-sm text-slate-700 border border-slate-200 rounded-lg p-2.5 resize-none focus:outline-none focus:ring-1 focus:ring-teal-400 leading-relaxed"
            />
          </div>

          <div className="flex gap-2">
            {!readOnly && (
              <button
                onClick={() => { setAddingZone(true); setPendingZoneName(`Zone ${record.zones.length + 1}`); }}
                className="flex-1 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-600 bg-white flex items-center justify-center gap-1.5"
              >
                <Plus size={14} /> New zone
              </button>
            )}
            <button
              onClick={() => setScreen('report')}
              className="flex-1 py-2.5 rounded-lg bg-teal-600 text-white text-sm font-medium"
            >
              Report
            </button>
          </div>
        </div>
      )}

      {screen === 'sitesummary' && (
        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <button onClick={() => setScreen('report')} className="text-xs text-slate-500 flex items-center gap-1">
              <ArrowLeft size={14} /> Report
            </button>
            <span className="text-sm font-medium text-slate-800">Overall site summary</span>
            <span></span>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {SA_RATINGS.map((r) => (
              <div key={r} className={`rounded-lg border text-center py-2 ${SA_RATING_STYLES[r]}`}>
                <div className="text-lg font-medium">{totalRatingCounts(record.zones)[r]}</div>
                <div className="text-[9px] mt-0.5 leading-tight">{r}</div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">
                Site-wide narrative — auto-generated
              </p>
              {!readOnly && (
                <button
                  onClick={() => update({ overallSummary: generateOverallSummary(record.zones, record.siteInfo.site) })}
                  className="text-xs text-slate-500 border border-slate-200 rounded-md px-2 py-1 flex items-center gap-1 hover:bg-slate-50"
                >
                  <RefreshCw size={11} /> Regenerate
                </button>
              )}
            </div>
            <textarea
              key={record.overallSummary}
              defaultValue={record.overallSummary || ''}
              onBlur={(e) => update({ overallSummary: e.target.value })}
              rows={8}
              readOnly={readOnly}
              className="w-full text-sm text-slate-700 border border-slate-200 rounded-lg p-2.5 resize-none focus:outline-none focus:ring-1 focus:ring-teal-400 leading-relaxed"
            />
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">
                Action points / priority actions
              </p>
              {!readOnly && (
                <button
                  onClick={() => update({ actionPoints: generateActionPoints(record.zones) })}
                  className="text-xs text-slate-500 border border-slate-200 rounded-md px-2 py-1 flex items-center gap-1 hover:bg-slate-50"
                >
                  <RefreshCw size={11} /> Regenerate
                </button>
              )}
            </div>
            {record.actionPoints.length === 0 ? (
              <p className="text-sm text-slate-400 italic py-1">No action points yet.</p>
            ) : (
              <div className="space-y-2">
                {record.actionPoints.map((point, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <span className="text-slate-400 mt-2.5 text-xs">&bull;</span>
                    <textarea
                      key={idx + '|' + point}
                      defaultValue={point || ''}
                      onBlur={(e) => {
                        const next = [...record.actionPoints];
                        next[idx] = e.target.value;
                        update({ actionPoints: next });
                      }}
                      rows={1}
                      readOnly={readOnly}
                      className="flex-1 text-sm text-slate-700 border border-slate-200 rounded-lg p-2 resize-none focus:outline-none focus:ring-1 focus:ring-teal-400 leading-snug"
                    />
                    {!readOnly && (
                      <button
                        onClick={() => {
                          const next = record.actionPoints.filter((_, i) => i !== idx);
                          update({ actionPoints: next });
                        }}
                        aria-label="Remove action point"
                        className="mt-1 w-7 h-7 flex items-center justify-center rounded-md border border-slate-200 text-slate-400 hover:bg-slate-50 flex-shrink-0"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
            {!readOnly && (
              <button
                onClick={() => update({ actionPoints: [...record.actionPoints, ''] })}
                className="mt-2 w-full flex items-center justify-center gap-2 text-sm text-slate-500 border border-dashed border-slate-300 rounded-lg py-2 hover:bg-slate-50"
              >
                <Plus size={14} /> Add action point
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setScreen('report')}
              className="w-full py-2.5 rounded-lg bg-teal-600 text-white text-sm font-medium"
            >
              Back to report
            </button>
          </div>
        </div>
      )}

      {screen === 'report' && (
        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <button onClick={() => setScreen('assess')} className="text-xs text-slate-500 flex items-center gap-1">
              <ArrowLeft size={14} /> Back
            </button>
            <span className="text-sm font-medium text-slate-800">Report overview</span>
            <span></span>
          </div>

          {record.lastEmailed && (
            <p className="text-xs text-slate-400 text-center">Last emailed {formatDateTimeUK(record.lastEmailed)}</p>
          )}

          {addingZone && <NewZoneInline />}

          <div className="bg-white border border-slate-200 rounded-xl p-3 text-sm text-slate-700 space-y-1">
            <p className="font-medium">{record.siteInfo.site || 'Untitled site'}</p>
            <p className="text-xs text-slate-500">{record.siteInfo.client}</p>
            <p className="text-xs text-slate-500">{record.siteInfo.address}</p>
            <p className="text-xs text-slate-500">Technician(s): {record.siteInfo.technicians || '-'}</p>
            <p className="text-xs text-slate-500">Last service: {formatDateUK(record.siteInfo.lastService)} &middot; QA: {formatDateUK(record.siteInfo.date)}</p>
            <p className="text-xs text-slate-500">Inspector: {record.siteInfo.inspector || '-'}</p>
          </div>

          {(() => {
            const overall = saOverallRating(record.zones);
            const ratedCount = record.zones.filter((z) => z.rating).length;
            return (
              <div className="bg-white border border-slate-200 rounded-xl p-3">
                <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Overall site condition</p>
                {overall ? (
                  <div className="flex items-center gap-3">
                    <span className={`px-3 py-1.5 rounded-lg text-sm font-semibold border ${SA_RATING_ACTIVE[overall]}`}>{overall}</span>
                    <span className="text-xs text-slate-400">{ratedCount} of {record.zones.length} zone{record.zones.length === 1 ? '' : 's'} rated</span>
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">No zones rated yet</p>
                )}
              </div>
            );
          })()}

          <button
            onClick={() => {
              const patch = {};
              if (!record.overallSummary) patch.overallSummary = generateOverallSummary(record.zones, record.siteInfo.site);
              if (!record.actionPoints || record.actionPoints.length === 0) patch.actionPoints = generateActionPoints(record.zones);
              if (Object.keys(patch).length > 0) {
                update(patch);
              }
              setScreen('sitesummary');
            }}
            className="w-full py-2.5 rounded-lg border border-slate-200 text-sm text-slate-600 bg-white flex items-center justify-center gap-1.5"
          >
            <ClipboardList size={14} /> Overall site summary / impressions
          </button>

          <div className="space-y-2">
            {record.zones.map((z, idx) => {
              return (
                <button
                  key={z.id}
                  onClick={() => { setCurrentZoneIdx(idx); setExpandedCat(null); setScreen('assess'); }}
                  className="w-full bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-between text-left"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-800">{z.name}</p>
                  </div>
                  {z.rating ? (
                    <span className={`text-[11px] px-2 py-0.5 rounded-full border ${SA_RATING_STYLES[z.rating]}`}>{z.rating}</span>
                  ) : (
                    <span className="text-[11px] px-2 py-0.5 rounded-full border bg-slate-50 text-slate-400 border-slate-200">Not rated</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleExport}
              disabled={exporting}
              className="flex-1 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-600 bg-white flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Eye size={14} /> {exporting ? 'Preparing...' : 'Preview PDF'}
            </button>
            <button
              onClick={() => setShowSubmitConfirm(true)}
              className="flex-1 py-2.5 rounded-lg bg-teal-600 text-white text-sm font-medium"
            >
              Submit
            </button>
          </div>

          <button
            onClick={() => exportRecordToFile(record)}
            className="w-full py-2 rounded-lg text-xs text-slate-400 flex items-center justify-center gap-1.5"
          >
            <Save size={12} /> Export record as file (for transfer to another device)
          </button>

          <button
            onClick={() => setIncludeRatings((v) => !v)}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-600"
          >
            <span>Include ratings in PDF</span>
            <span className={`w-10 h-6 rounded-full flex items-center transition-colors flex-shrink-0 ${includeRatings ? 'bg-teal-600' : 'bg-slate-200'}`}>
              <span className={`w-5 h-5 bg-white rounded-full shadow transition-transform mx-0.5 ${includeRatings ? 'translate-x-4' : 'translate-x-0'}`} />
            </span>
          </button>

          {previewFile && <PdfPreviewModal file={previewFile} accent="#0d9488" onClose={() => setPreviewFile(null)} />}
          {showSubmitConfirm && (
            <SubmitEmailModal
              record={record} kind="qa" includeRatings={includeRatings} accent="#0d9488"
              onClose={() => setShowSubmitConfirm(false)}
              onDone={() => {
                onChange({ ...record, status: 'completed', lastEmailed: new Date().toISOString() });
                setShowSubmitConfirm(false);
              }}
            />
          )}
        </div>

      )}

      {annotating && (
        <AnnotatorModal
          photo={annotating.photo}
          onSave={(dataUrl) => handleAnnotateSave(currentZoneIdx, annotating.catId, annotating.photo.id, dataUrl)}
          onClose={() => setAnnotating(null)}
        />
      )}
    </div>
  );
}

/* ---------------------------------------------------------------
   SA — PDF export
--------------------------------------------------------------- */

const SA_ACCENT = [30, 64, 175]; // blue #1E40AF

async function exportSAPdf(record, options = {}) {
  const { includeRatings = true, returnFile = false } = options;
  const jsPDF = await loadJsPDF();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const margin = 16;
  let y = margin;
  const { siteInfo, zones } = record;

  const addHeaderBar = (title) => {
    doc.setFillColor(...SA_ACCENT);
    doc.rect(0, 0, pageW, 14, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11); doc.setFont(undefined, 'bold');
    doc.text('HortiCheck', margin, 9);
    doc.setFont(undefined, 'normal'); doc.setFontSize(9);
    doc.text(title, pageW - margin, 9, { align: 'right' });
    doc.setTextColor(40, 40, 40);
    y = 24;
  };

  const drawWrappedText = (text, headerTitle) => {
    if (!text) return;
    text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).forEach((para, idx, arr) => {
      doc.splitTextToSize(para, pageW - margin * 2).forEach((line) => {
        if (y > pageH - margin) { doc.addPage(); addHeaderBar(headerTitle); }
        doc.text(line, margin, y); y += 5.5;
      });
      if (idx < arr.length - 1) y += 2.5;
    });
  };

  const drawBulletedList = (items, headerTitle) => {
    const bulletIndent = 5;
    items.forEach((item) => {
      const text = (item || '').trim();
      if (!text) return;
      const lines = doc.splitTextToSize(text, pageW - margin * 2 - bulletIndent);
      lines.forEach((line, i) => {
        if (y > pageH - margin) { doc.addPage(); addHeaderBar(headerTitle); }
        if (i === 0) doc.text('\u2022', margin, y);
        doc.text(line, margin + bulletIndent, y);
        y += 5.5;
      });
    });
  };

  // Cover page
  doc.setFillColor(...SA_ACCENT);
  doc.rect(0, 0, pageW, 60, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22); doc.setFont(undefined, 'bold');
  doc.text('HortiCheck', margin, 28);
  doc.setFontSize(13); doc.setFont(undefined, 'normal');
  doc.text('Site audit report', margin, 38);
  doc.setTextColor(40, 40, 40);
  y = 78;
  [['Client', siteInfo.client || '-'], ['Site', siteInfo.site || '-'], ['Address', siteInfo.address || '-'],
   ['Date', siteInfo.date ? new Date(siteInfo.date + 'T00:00:00').toLocaleDateString('en-GB') : '-'],
   ['Inspector', siteInfo.inspector || '-'], ['Zones audited', String(zones.length)],
   ...(includeRatings && saOverallRating(zones) ? [['Overall condition', saOverallRating(zones)]] : [])].forEach(([label, val]) => {
    doc.setFont(undefined, 'bold'); doc.setFontSize(11);
    doc.text(label + ':', margin, y);
    doc.setFont(undefined, 'normal');
    doc.text(val, margin + 38, y);
    y += 8;
  });
  if (record.overallNotes) {
    y += 4;
    doc.setFont(undefined, 'bold'); doc.setFontSize(12); doc.setTextColor(20, 20, 20);
    doc.text('Overall site notes', margin, y); y += 7;
    doc.setFont(undefined, 'normal'); doc.setFontSize(10); doc.setTextColor(60, 60, 60);
    drawWrappedText(record.overallNotes, siteInfo.site || '');
  }

  const containerBullets = saAllContainerBullets(zones);
  if (containerBullets.length > 0) {
    y += 6;
    doc.setFont(undefined, 'bold'); doc.setFontSize(12); doc.setTextColor(20, 20, 20);
    if (y > pageH - margin) { doc.addPage(); addHeaderBar(siteInfo.site || ''); }
    doc.text('Containers', margin, y); y += 7;
    doc.setFont(undefined, 'normal'); doc.setFontSize(10); doc.setTextColor(60, 60, 60);
    doc.text('The site includes the following displays:', margin, y); y += 6;
    drawBulletedList(containerBullets, siteInfo.site || '');

    const totalContainers = zones.reduce((s, z) => s + saContainerTotal(z), 0);
    y += 3;
    if (y > pageH - margin) { doc.addPage(); addHeaderBar(siteInfo.site || ''); }
    doc.setDrawColor(220, 220, 220); doc.line(margin, y, pageW - margin, y); y += 6;
    doc.setFont(undefined, 'bold'); doc.setFontSize(10.5); doc.setTextColor(20, 20, 20);
    doc.text('Total containers', margin, y);
    doc.text(String(totalContainers), pageW - margin, y, { align: 'right' });
    y += 7;
  }

  const replacementBullets = saAllReplacementBullets(zones);
  if (replacementBullets.length > 0) {
    y += 6;
    doc.setFont(undefined, 'bold'); doc.setFontSize(12); doc.setTextColor(20, 20, 20);
    if (y > pageH - margin) { doc.addPage(); addHeaderBar(siteInfo.site || ''); }
    doc.text('Plant replacements', margin, y); y += 7;
    doc.setFont(undefined, 'normal'); doc.setFontSize(10); doc.setTextColor(60, 60, 60);
    doc.text('The following replacements are required:', margin, y); y += 6;
    drawBulletedList(replacementBullets, siteInfo.site || '');

    const totalReplacements = zones.reduce((s, z) => s + saReplacementTotal(z), 0);
    y += 3;
    if (y > pageH - margin) { doc.addPage(); addHeaderBar(siteInfo.site || ''); }
    doc.setDrawColor(220, 220, 220); doc.line(margin, y, pageW - margin, y); y += 6;
    doc.setFont(undefined, 'bold'); doc.setFontSize(10.5); doc.setTextColor(20, 20, 20);
    doc.text('Total replacements', margin, y);
    doc.text(String(totalReplacements), pageW - margin, y, { align: 'right' });
    y += 7;
  }

  // Per-zone pages
  zones.forEach((zone) => {
    doc.addPage();
    addHeaderBar(siteInfo.site || '');
    doc.setFontSize(15); doc.setFont(undefined, 'bold'); doc.setTextColor(20, 20, 20);
    doc.text(zone.name, margin, y);

    if (includeRatings && zone.rating) {
      const nameWidth = doc.getTextWidth(zone.name);
      const pillX = margin + nameWidth + 6;
      const pillColors = {
        'Excellent': [220, 252, 231, 21, 128, 61],
        'Good': [219, 234, 254, 29, 78, 216],
        'Fair': [254, 243, 199, 180, 83, 9],
        'Needs work': [255, 237, 213, 194, 65, 12],
        'Below standard': [254, 226, 226, 185, 28, 28],
      };
      const [bgR, bgG, bgB, txR, txG, txB] = pillColors[zone.rating] || [241, 245, 249, 100, 116, 139];
      doc.setFontSize(8.5); doc.setFont(undefined, 'bold');
      const pillTextWidth = doc.getTextWidth(zone.rating);
      const pillW = pillTextWidth + 8;
      doc.setFillColor(bgR, bgG, bgB);
      doc.roundedRect(pillX, y - 4.5, pillW, 6.5, 2, 2, 'F');
      doc.setTextColor(txR, txG, txB);
      doc.text(zone.rating, pillX + 4, y);
      doc.setFontSize(15); doc.setTextColor(20, 20, 20);
    }

    y += 10;
    doc.setFontSize(10);
    const zoneReplacementBullets = saZoneReplacementBullets(zone);
    const zoneContainerBullets = saZoneContainerBullets(zone);
    if (zone.notes || zone.summary || zoneReplacementBullets.length > 0 || zoneContainerBullets.length > 0) {
      if (zone.summary || zoneReplacementBullets.length > 0 || zoneContainerBullets.length > 0) {
        doc.setFont(undefined, 'bold'); doc.setFontSize(11); doc.setTextColor(20, 20, 20);
        doc.text('Summary', margin, y); y += 6;
        doc.setFont(undefined, 'normal'); doc.setFontSize(10); doc.setTextColor(60, 60, 60);
        if (zone.summary) {
          drawWrappedText(zone.summary, siteInfo.site || '');
          y += 4;
        }
        if (zoneContainerBullets.length > 0) {
          if (y > pageH - margin) { doc.addPage(); addHeaderBar(siteInfo.site || ''); }
          doc.setFont(undefined, 'normal'); doc.setFontSize(10); doc.setTextColor(60, 60, 60);
          doc.text('The zone includes the following displays:', margin, y); y += 6;
          drawBulletedList(zoneContainerBullets, siteInfo.site || '');
          y += 4;
        }
        if (zoneReplacementBullets.length > 0) {
          if (y > pageH - margin) { doc.addPage(); addHeaderBar(siteInfo.site || ''); }
          doc.setFont(undefined, 'normal'); doc.setFontSize(10); doc.setTextColor(60, 60, 60);
          doc.text('The following replacements are required:', margin, y); y += 6;
          drawBulletedList(zoneReplacementBullets, siteInfo.site || '');
          y += 4;
        }
      }
      if (zone.notes) {
        doc.setFont(undefined, 'bold'); doc.setFontSize(11); doc.setTextColor(20, 20, 20);
        doc.text('Notes', margin, y); y += 6;
        doc.setFont(undefined, 'normal'); doc.setFontSize(10); doc.setTextColor(60, 60, 60);
        drawWrappedText(zone.notes, siteInfo.site || '');
      }
    }
    [{ label: 'Zone photos', photos: zone.zonePhotos || [] },
     { label: 'Container photos', photos: zone.containerPhotos || [] },
     { label: 'Pest photos', photos: zone.pestPhotos || [] },
     { label: 'Replacement photos', photos: zone.replacementPhotos || [] },
     { label: 'H&S photos', photos: zone.hazardPhotos || [] },
     { label: 'Note photos', photos: zone.notePhotos || [] }].filter((s) => s.photos.length > 0).forEach(({ label, photos }) => {
      if (y > pageH - 60) { doc.addPage(); addHeaderBar(siteInfo.site || ''); }
      y += 6;
      doc.setFont(undefined, 'bold'); doc.setFontSize(11); doc.setTextColor(20, 20, 20);
      doc.text(label, margin, y); y += 8;
      const imgW = 80; let x = margin; let rowMaxH = 0;
      photos.forEach((photo) => {
        const src = photo.annotatedSrc || photo.src;
        const ratio = photo.height && photo.width ? photo.height / photo.width : 0.75;
        const imgH = imgW * ratio;
        if (x + imgW > pageW - margin) { x = margin; y += rowMaxH + 12; rowMaxH = 0; }
        if (y + imgH + 8 > pageH - margin) { doc.addPage(); addHeaderBar(siteInfo.site || ''); x = margin; y = 24; }
        try { doc.addImage(src, 'JPEG', x, y, imgW, imgH); } catch (e) {}
        let labelY = y + imgH + 4;
        if (label === 'Replacement photos') {
          photoReplacementEntries([photo]).forEach((e) => {
            doc.setFontSize(8); doc.setTextColor(60, 60, 60); doc.setFont(undefined, 'bold');
            doc.text(replacementLineLabel(e), x, labelY);
            labelY += 4;
          });
        }
        if (label === 'Container photos') {
          const t = photo.displayType || SA_DISPLAY_TYPES[0];
          const tLabel = t === 'Other' ? (photo.customType || 'Other') : t;
          const detail = parseInt(photo.quantity, 10) > 0 ? `${photo.quantity} × ${tLabel}` : tLabel;
          doc.setFontSize(8); doc.setTextColor(60, 60, 60); doc.setFont(undefined, 'bold');
          doc.text(detail, x, labelY);
          labelY += 4;
        }
        if (photo.caption) {
          doc.setFontSize(8); doc.setTextColor(100, 100, 100); doc.setFont(undefined, 'normal');
          doc.text(photo.caption.slice(0, 60), x, labelY);
        }
        rowMaxH = Math.max(rowMaxH, imgH); x += imgW + 8;
      });
      y += rowMaxH + 10;
    });
  });
  const saFileName = `HortiCheck_SA_${(siteInfo.site || 'report').replace(/\s+/g, '_')}.pdf`;
  if (returnFile) return new File([doc.output('blob')], saFileName, { type: 'application/pdf' });
  doc.save(saFileName);
}

/* ---------------------------------------------------------------
   Email report (Submit) — shared by QA and SA
--------------------------------------------------------------- */

function formatDateTimeUK(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

async function buildReportEmail(record, kind, includeRatings) {
  const file = kind === 'sa'
    ? await exportSAPdf(record, { includeRatings, returnFile: true })
    : await exportQAPdf(record, { includeRatings, returnFile: true });
  const site = record.siteInfo.site || 'Untitled site';
  const label = kind === 'sa' ? 'site audit' : 'QA';
  const shortLabel = kind === 'sa' ? 'SA' : 'QA';
  const d = record.siteInfo.date ? formatDateUK(record.siteInfo.date) : '';
  const subject = `HortiCheck ${shortLabel} report – ${site}`;
  const body = `Please find attached the ${label} report for ${site}${d ? ` (${d})` : ''}.`;
  return { file, subject, body };
}

// Returns 'shared' | 'cancelled' | 'needs-tap' | 'fallback'
async function deliverReportEmail({ file, subject, body }) {
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
      await navigator.share({ files: [file], title: subject, text: body });
      return 'shared';
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return 'cancelled';
    if (e && e.name === 'NotAllowedError') return 'needs-tap';
  }
  // Fallback: download the PDF and open a prefilled email (mailto cannot attach files)
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url; a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  setTimeout(() => {
    window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body + '\n\n(Please attach the downloaded PDF: ' + file.name + ')')}`;
  }, 400);
  return 'fallback';
}

/* ---------------------------------------------------------------
   SA — Simple photo row (no flagging needed)
--------------------------------------------------------------- */

function generateSASummary(zone) {
  const parts = [];

  // Rating paragraph first
  if (zone.rating && SA_RATING_PARAGRAPHS[zone.rating]) {
    parts.push(SA_RATING_PARAGRAPHS[zone.rating]);
  }

  const plants = parseInt(zone.plants, 10);
  const containers = saContainerTotal(zone);
  if (!isNaN(plants) && plants > 0 && containers > 0) {
    parts.push(`This zone contains ${plants} plant${plants === 1 ? '' : 's'} across ${containers} container${containers === 1 ? '' : 's'}.`);
  } else if (!isNaN(plants) && plants > 0) {
    parts.push(`This zone contains ${plants} plant${plants === 1 ? '' : 's'}.`);
  } else if (containers > 0) {
    parts.push(`This zone contains ${containers} container${containers === 1 ? '' : 's'}.`);
  }

  if (zone.pests === 'No') {
    parts.push('No signs of pest activity were identified.');
  } else if (zone.pests === 'Yes') {
    parts.push('Signs of pest activity were identified and have been recorded.');
  }

  const total = saReplacementTotal(zone);
  if (total > 0) {
    parts.push(`${total} plant${total === 1 ? '' : 's'} ${total === 1 ? 'has' : 'have'} been identified as requiring replacement.`);
  }

  if (zone.hazards === 'Yes') {
    const detail = zone.hazardNotes && zone.hazardNotes.trim() ? ` ${zone.hazardNotes.trim()}` : '';
    parts.push(`A health and safety hazard not covered by the existing RAMs was identified.${detail}`);
  } else if (zone.hazards === 'No') {
    parts.push('No health and safety hazards outside the existing RAMs were identified.');
  }

  // Notes are NOT included here to avoid duplication — they appear in the
  // Notes field separately and shouldn't be repeated in the zone summary.

  return parts.join(' ');
}

// Searchable species field — filters SA_SPECIES_LIST as you type, shows the
// full alphabetical list when tapped while empty, and falls back to
// whatever was typed if nothing on the list matches.
function SpeciesAutocomplete({ value, onChange, readOnly }) {
  const [text, setText] = useState(value || '');
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const prevRef = useRef(value);

  useEffect(() => {
    if (value !== prevRef.current) {
      setText(value || '');
      prevRef.current = value;
    }
  }, [value]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        onChange(text);
      }
    };
    if (open) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open, text]);

  const matches = SA_SPECIES_LIST.filter((s) => s.toLowerCase().includes(text.trim().toLowerCase()));

  const select = (species) => {
    setText(species);
    setOpen(false);
    onChange(species);
  };

  return (
    <div ref={wrapRef} className="relative">
      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onFocus={() => setOpen(true)}
        readOnly={readOnly}
        placeholder="Species (optional)"
        className="w-full text-sm border border-slate-200 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400"
      />
      {open && !readOnly && (
        <div className="absolute left-0 right-0 top-full mt-1 z-20 bg-white border border-slate-300 rounded-lg max-h-44 overflow-y-auto shadow-lg">
          {matches.length > 0 ? (
            matches.map((s) => (
              <button
                key={s}
                type="button"
                onMouseDown={(e) => { e.preventDefault(); select(s); }}
                className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-50 ${s.toLowerCase() === text.trim().toLowerCase() ? 'bg-blue-50 text-blue-700' : 'text-slate-700'}`}
              >
                {s}
              </button>
            ))
          ) : (
            <p className="px-3 py-2 text-xs text-slate-400">No match — will be saved as typed</p>
          )}
        </div>
      )}
    </div>
  );
}

function ReplacementLines({ photo, onChange, readOnly }) {
  const lines = photoReplacementLines(photo);
  const shown = lines.length > 0 ? lines : [{ id: `empty-${photo.id}`, species: '', potSize: '9cm', customSize: '', quantity: '' }];
  const commit = (next) => onChange({ lines: next });
  const setLine = (i, patch) => commit(shown.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  return (
    <div className="flex flex-col gap-1.5">
      {shown.map((line, i) => (
        <div key={line.id} className={`flex flex-col gap-1.5 ${shown.length > 1 ? 'border border-slate-200 rounded-lg p-1.5' : ''}`}>
          <SpeciesAutocomplete value={line.species || ''} onChange={(val) => setLine(i, { species: val })} readOnly={readOnly} />
          <div className="flex gap-1.5">
            <select
              value={line.potSize || '9cm'}
              onChange={(e) => setLine(i, { potSize: e.target.value, customSize: '' })}
              disabled={readOnly}
              className="flex-1 min-w-0 text-sm border border-slate-200 rounded-lg px-2 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400"
            >
              {SA_POT_SIZES.map((sz) => <option key={sz}>{sz}</option>)}
            </select>
            <input
              key={`q-${line.id}-${line.quantity}`}
              type="number" min="0"
              defaultValue={line.quantity || ''}
              onFocus={(e) => e.target.select()}
              onBlur={(e) => setLine(i, { quantity: e.target.value })}
              readOnly={readOnly}
              placeholder="Qty"
              className="w-16 flex-shrink-0 text-sm text-center border border-slate-200 rounded-lg px-2 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400"
            />
            {!readOnly && shown.length > 1 && (
              <button onClick={() => commit(shown.filter((_, idx) => idx !== i))} aria-label="Remove plant" className="w-8 flex-shrink-0 flex items-center justify-center rounded-lg border border-slate-200 text-slate-400">
                <X size={13} />
              </button>
            )}
          </div>
          {line.potSize === 'Other' && (
            <input
              key={`c-${line.id}-${line.customSize}`}
              type="text"
              defaultValue={line.customSize || ''}
              onBlur={(e) => setLine(i, { customSize: e.target.value })}
              readOnly={readOnly}
              placeholder="Specify pot size"
              className="w-full text-sm border border-slate-200 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400"
            />
          )}
        </div>
      ))}
      {!readOnly && (
        <button onClick={() => commit([...shown, newReplacementLine()])} className="text-xs text-blue-600 text-left py-0.5 flex items-center gap-1">
          <Plus size={12} /> Add another plant
        </button>
      )}
    </div>
  );
}

function SAPhotoRow({ photos, onAdd, onAnnotate, onRemove, onCaptionChange, onFieldChange, showReplacementFields, showContainerFields, readOnly }) {
  const cameraRef = useRef(null);
  const galleryRef = useRef(null);
  return (
    <div className="space-y-2 mt-2">
      {photos.map((photo) => (
        <div key={photo.id} className="flex gap-3">
          <div className="flex-shrink-0 w-24">
            <div className="relative w-24 h-24 rounded-lg border border-slate-200 overflow-hidden bg-slate-50">
              <img src={photo.annotatedSrc || photo.src} alt="" className="w-full h-full object-cover" />
            </div>
            {!readOnly && (
              <div className="flex gap-1 mt-1">
                <button onClick={() => onAnnotate(photo)} className="flex-1 flex items-center justify-center py-1.5 rounded-md border border-slate-200 text-slate-500">
                  <Pencil size={13} />
                </button>
                <button onClick={() => onRemove(photo.id)} className="flex-1 flex items-center justify-center py-1.5 rounded-md border border-slate-200 text-slate-500">
                  <Trash2 size={13} />
                </button>
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
            {showReplacementFields && (
              <ReplacementLines photo={photo} onChange={(patch) => onFieldChange(photo.id, patch)} readOnly={readOnly} />
            )}
            {showContainerFields && (
              <>
                <div className="flex gap-1.5">
                  <select
                    value={photo.displayType || SA_DISPLAY_TYPES[0]}
                    onChange={(e) => onFieldChange(photo.id, { displayType: e.target.value, customType: '' })}
                    disabled={readOnly}
                    className="flex-1 min-w-0 text-sm border border-slate-200 rounded-lg px-2 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400"
                  >
                    {SA_DISPLAY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <input
                    key={`cqty-${photo.id}-${photo.quantity}`}
                    type="number" min="0"
                    defaultValue={photo.quantity || ''}
                    onFocus={(e) => e.target.select()}
                    onBlur={(e) => onFieldChange(photo.id, { quantity: e.target.value })}
                    readOnly={readOnly}
                    placeholder="Qty"
                    className="w-16 flex-shrink-0 text-sm text-center border border-slate-200 rounded-lg px-2 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400"
                  />
                </div>
                {photo.displayType === 'Other' && (
                  <input
                    key={`cct-${photo.id}-${photo.customType}`}
                    type="text"
                    defaultValue={photo.customType || ''}
                    onBlur={(e) => onFieldChange(photo.id, { customType: e.target.value })}
                    readOnly={readOnly}
                    placeholder="Specify display type"
                    className="w-full text-sm border border-slate-200 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400"
                  />
                )}
              </>
            )}
            <CaptionInput value={photo.caption || ''} onChange={(val) => onCaptionChange(photo.id, val)} readOnly={readOnly} />
          </div>
        </div>
      ))}
      {!readOnly && (
        <div className="flex gap-2">
          <button onClick={() => cameraRef.current.click()} className="flex-1 flex items-center justify-center gap-1.5 text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg py-2 hover:bg-slate-50">
            <Camera size={14} /> Take photo
          </button>
          <button onClick={() => galleryRef.current.click()} className="flex-1 flex items-center justify-center gap-1.5 text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg py-2 hover:bg-slate-50">
            <ImageIcon size={14} /> Upload
          </button>
        </div>
      )}
      <input ref={cameraRef} type="file" accept="image/*" multiple capture="environment" className="hidden" onChange={(e) => { onAdd(e.target.files); e.target.value = ''; }} />
      <input ref={galleryRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { onAdd(e.target.files); e.target.value = ''; }} />
    </div>
  );
}

/* ---------------------------------------------------------------
   SA — Main flow component
--------------------------------------------------------------- */

function SAFlow({ record, onChange, onClose }) {
  const [screen, setScreen] = useState(record.status === 'scheduled' && record.zones.length === 0 ? 'setup' : 'assess');
  const [currentZoneIdx, setCurrentZoneIdx] = useState(0);
  const [annotating, setAnnotating] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [includeRatings, setIncludeRatings] = useState(false);
  const [addingZone, setAddingZone] = useState(false);
  const [pendingZoneName, setPendingZoneName] = useState('');
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const [expandedSection, setExpandedSection] = useState(null);
  const toggleSection = (key) => setExpandedSection((prev) => prev === key ? null : key);

  const readOnly = false; // records are never locked
  const currentZone = record.zones[currentZoneIdx];
  const ACCENT = '#1E40AF';

  const update = (patch) => { if (!readOnly) onChange({ ...record, ...patch }); };
  const updateSiteInfo = (patch) => update({ siteInfo: { ...record.siteInfo, ...patch } });
  const updateZone = (idx, updater) => update({ zones: record.zones.map((z, i) => i === idx ? updater(z) : z) });
  const updateZoneField = (idx, field, val) => updateZone(idx, (z) => ({ ...z, [field]: val }));

  const addPhoto = async (zoneIdx, field, files) => {
    const newPhotos = [];
    for (const file of Array.from(files)) {
      try {
        const { src, width, height } = await readFileAsImage(file);
        newPhotos.push({
          id: `p-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          src, width, height, annotatedSrc: null, caption: '',
          species: '', potSize: '9cm', customSize: '', quantity: '',
          displayType: SA_DISPLAY_TYPES[0], customType: '',
        });
      } catch (e) {}
    }
    if (!newPhotos.length) return;
    updateZone(zoneIdx, (z) => ({ ...z, [field]: [...(z[field] || []), ...newPhotos] }));
    if (record.status === 'scheduled') update({ status: 'in_progress' });
  };

  const removePhoto = (zoneIdx, field, photoId) => updateZone(zoneIdx, (z) => ({ ...z, [field]: (z[field] || []).filter((p) => p.id !== photoId) }));
  const setCaption = (zoneIdx, field, photoId, caption) => updateZone(zoneIdx, (z) => ({ ...z, [field]: (z[field] || []).map((p) => p.id === photoId ? { ...p, caption } : p) }));
  const setPhotoField = (zoneIdx, field, photoId, patch) => updateZone(zoneIdx, (z) => ({ ...z, [field]: (z[field] || []).map((p) => p.id === photoId ? { ...p, ...patch } : p) }));
  const saveAnnotation = (zoneIdx, field, photoId, dataUrl) => {
    updateZone(zoneIdx, (z) => ({ ...z, [field]: (z[field] || []).map((p) => p.id === photoId ? { ...p, annotatedSrc: dataUrl } : p) }));
    setAnnotating(null);
  };

  const confirmNewZone = () => {
    if (!pendingZoneName.trim()) return;
    const z = newSAZone(pendingZoneName.trim());
    update({ zones: [...record.zones, z] });
    setCurrentZoneIdx(record.zones.length);
    setAddingZone(false);
    setPendingZoneName('');
    setScreen('assess');
  };

  const handleExport = async () => {
    setExporting(true);
    try { setPreviewFile(await exportSAPdf(record, { includeRatings, returnFile: true })); }
    catch (e) { alert('Could not generate the PDF. Please try again.'); }
    finally { setExporting(false); }
  };

  const TopBar = ({ title }) => (
    <div className="px-4 py-3 flex items-center justify-between border-b border-slate-200 bg-white sticky top-0 z-10">
      <button onClick={onClose} className="text-xs text-slate-500 flex items-center gap-1"><ArrowLeft size={14} /> Dashboard</button>
      <span className="text-sm font-medium text-slate-800 flex items-center gap-1.5">
        <ClipboardList size={14} style={{ color: ACCENT }} /> {title || 'HortiCheck SA'}
      </span>
      <span className="text-xs text-slate-400">
        {record.zones.length > 0 && screen === 'assess' ? `${currentZoneIdx + 1} / ${record.zones.length}` : ''}
      </span>
    </div>
  );

  return (
    <div className="pb-4">
      {annotating && (
        <AnnotatorModal
          photo={annotating.photo}
          onSave={(dataUrl) => saveAnnotation(annotating.zoneIdx, annotating.field, annotating.photo.id, dataUrl)}
          onClose={() => setAnnotating(null)}
        />
      )}

      {/* Setup */}
      {screen === 'setup' && (
        <>
          <TopBar title="New site audit" />
          <div className="p-4 space-y-4">
            <div>
              <h2 className="text-base font-medium text-slate-800 mb-3">Visit details</h2>
              <div className="space-y-2">
                {[['client','Client name'],['site','Site name'],['address','Address'],['inspector','Inspector / assessor']].map(([key, placeholder]) => (
                  <input
                    key={key + '|' + (record.siteInfo[key] || '')}
                    type="text"
                    className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400"
                    placeholder={placeholder}
                    defaultValue={record.siteInfo[key] || ''}
                    onBlur={(e) => updateSiteInfo({ [key]: e.target.value })}
                  />
                ))}
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Audit date</label>
                  <input
                    key={'date|' + record.siteInfo.date}
                    type="date"
                    className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400"
                    defaultValue={record.siteInfo.date || ''}
                    onBlur={(e) => updateSiteInfo({ date: e.target.value })}
                  />
                </div>
              </div>
            </div>
            <div>
              <h2 className="text-base font-medium text-slate-800 mb-3">Zones / locations</h2>
              <div className="space-y-2 mb-3">
                {record.zones.map((z, idx) => (
                  <div key={z.id} className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-3 py-2">
                    <span className="text-sm text-slate-700 flex items-center gap-2">
                      <MapPin size={14} className="text-slate-400" />
                      <ZoneNameInput name={z.name} onBlur={(val) => updateZone(idx, (zz) => ({ ...zz, name: val }))} />
                    </span>
                    <button onClick={() => update({ zones: record.zones.filter((_, i) => i !== idx) })} className="text-slate-400 hover:text-red-500">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  className="flex-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400"
                  placeholder="Zone name (e.g. Reception)"
                  value={pendingZoneName}
                  onChange={(e) => setPendingZoneName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && pendingZoneName.trim()) { update({ zones: [...record.zones, newSAZone(pendingZoneName.trim())] }); setPendingZoneName(''); } }}
                />
                <button
                  onClick={() => { if (pendingZoneName.trim()) { update({ zones: [...record.zones, newSAZone(pendingZoneName.trim())] }); setPendingZoneName(''); } }}
                  className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>
            <button
              disabled={record.zones.length === 0}
              onClick={() => { setCurrentZoneIdx(0); setScreen('assess'); if (record.status === 'scheduled') update({ status: 'in_progress' }); }}
              style={{ background: record.zones.length > 0 ? ACCENT : undefined }}
              className="w-full py-2.5 rounded-lg text-white text-sm font-medium disabled:bg-slate-200 disabled:text-slate-400"
            >
              {record.status === 'scheduled' ? 'Start audit' : 'Return to audit'}
            </button>
          </div>
        </>
      )}

      {/* Assess */}
      {screen === 'assess' && currentZone && (
        <>
          <TopBar />
          <div className="px-4 pt-3 pb-1">
            <div className="flex items-center gap-2 mb-2">
              <button onClick={() => setScreen('setup')} className="text-xs text-slate-500 flex items-center gap-1"><ArrowLeft size={14} /> Setup</button>
              <span className="text-sm font-medium text-slate-800 ml-1">{currentZone.name}</span>
            </div>
            <div className="flex gap-1.5 items-center mb-3">
              <div className="flex gap-1.5 overflow-x-auto pb-1 flex-1">
                {record.zones.map((z, idx) => (
                  <button
                    key={z.id}
                    onClick={() => { setCurrentZoneIdx(idx); setExpandedSection(null); }}
                    style={idx === currentZoneIdx ? { background: ACCENT, borderColor: ACCENT } : {}}
                    className={`flex-shrink-0 px-2.5 py-1.5 rounded-lg text-xs border ${idx === currentZoneIdx ? 'text-white' : 'bg-white text-slate-500 border-slate-200'}`}
                  >
                    {z.name}
                  </button>
                ))}
              </div>
              {!readOnly && (
                <button onClick={() => { setAddingZone(true); setPendingZoneName(`Zone ${record.zones.length + 1}`); }} className="w-8 h-8 flex items-center justify-center border border-slate-200 rounded-lg text-slate-500 flex-shrink-0">
                  <Plus size={15} />
                </button>
              )}
              <button onClick={() => setScreen('report')} className="flex-shrink-0 flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-600">
                <ClipboardList size={13} /> Report
              </button>
            </div>
            {addingZone && (
              <div className="border border-slate-200 rounded-xl p-3 flex gap-2 items-center mb-3 bg-white">
                <input autoFocus className="flex-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400" placeholder="Zone name" value={pendingZoneName} onChange={(e) => setPendingZoneName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && confirmNewZone()} />
                <button onClick={confirmNewZone} style={{ background: ACCENT }} className="px-3 py-2 rounded-lg text-white text-sm font-medium">Add</button>
                <button onClick={() => { setAddingZone(false); setPendingZoneName(''); }} className="px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-600">Cancel</button>
              </div>
            )}
          </div>

          <div className="px-4 space-y-2">

            {/* Plants */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button onClick={() => toggleSection('plants')} className="w-full flex items-center justify-between px-4 py-3 text-left">
                <span className="text-sm font-medium text-slate-800">Number of plants</span>
                <span className="flex items-center gap-2">
                  {currentZone.plants && <span className="text-xs font-semibold text-blue-700">{currentZone.plants}</span>}
                  {expandedSection === 'plants' ? <ChevronDown size={16} className="text-slate-400" /> : <ChevronRight size={16} className="text-slate-400" />}
                </span>
              </button>
              {expandedSection === 'plants' && (
                <div className="border-t border-slate-100 px-4 py-3">
                  <div className="flex items-center gap-2">
                    {!readOnly && (
                      <button onClick={() => updateZoneField(currentZoneIdx, 'plants', String(Math.max(0, (parseInt(currentZone.plants, 10) || 0) - 1)))}
                        className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 flex-shrink-0">
                        <Minus size={16} />
                      </button>
                    )}
                    <input key={`pl-${currentZoneIdx}-${currentZone.plants}`} type="number" min="0"
                      defaultValue={currentZone.plants || ''} onFocus={(e) => e.target.select()}
                      onBlur={(e) => updateZoneField(currentZoneIdx, 'plants', e.target.value)}
                      readOnly={readOnly} placeholder="0"
                      className="flex-1 text-sm text-center border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400" />
                    {!readOnly && (
                      <button onClick={() => updateZoneField(currentZoneIdx, 'plants', String((parseInt(currentZone.plants, 10) || 0) + 1))}
                        className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 flex-shrink-0">
                        <Plus size={16} />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Containers */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button onClick={() => toggleSection('containers')} className="w-full flex items-center justify-between px-4 py-3 text-left">
                <span className="text-sm font-medium text-slate-800">Number of containers</span>
                <span className="flex items-center gap-2">
                  {saContainerTotal(currentZone) > 0 && <span className="text-xs font-semibold text-blue-700">{saContainerTotal(currentZone)} total</span>}
                  {expandedSection === 'containers' ? <ChevronDown size={16} className="text-slate-400" /> : <ChevronRight size={16} className="text-slate-400" />}
                </span>
              </button>
              {expandedSection === 'containers' && (() => {
                const rows = currentZone.containerRows || [];
                const legacyTotal = parseInt(currentZone.containers, 10) || 0;
                const cPhotos = currentZone.containerPhotos || [];
                const setRows = (next) => updateZoneField(currentZoneIdx, 'containerRows', next);
                const patchRow = (idx, patch) => setRows(rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
                const bump = (idx, d) => patchRow(idx, { qty: String(Math.max(0, (parseInt(rows[idx].qty, 10) || 0) + d)) });
                return (
                  <div className="border-t border-slate-100 px-4 py-3 space-y-2">
                    {!saHasContainerBreakdown(currentZone) && legacyTotal > 0 && (
                      <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                        Existing total: <b>{legacyTotal}</b>. Tap Add to break this down by display type. Once you add a row, the rows replace this figure.
                      </p>
                    )}
                    {rows.map((row, idx) => (
                      <div key={row.id} className="border border-slate-200 rounded-lg p-2.5">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs text-slate-400">Row {idx + 1}</span>
                          {!readOnly && (
                            <button
                              onClick={() => setRows(rows.filter((_, i) => i !== idx))}
                              aria-label="Remove row"
                              className="w-6 h-6 flex items-center justify-center rounded-md border border-slate-200 text-slate-400 hover:text-red-500 flex-shrink-0"
                            >
                              <X size={13} />
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={row.type}
                            onChange={(e) => patchRow(idx, { type: e.target.value, customType: '' })}
                            disabled={readOnly}
                            className="flex-1 min-w-0 text-sm border border-slate-200 rounded-lg px-2 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400"
                          >
                            {saAvailableDisplayTypes(rows, row.id).map((t) => <option key={t} value={t}>{t}</option>)}
                          </select>
                          {!readOnly && (
                            <button onClick={() => bump(idx, -1)} aria-label="Decrease"
                              className="w-8 h-9 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 flex-shrink-0">
                              <Minus size={15} />
                            </button>
                          )}
                          <input
                            key={`cq-${row.id}-${row.qty}`}
                            type="number" min="0" placeholder="0"
                            defaultValue={row.qty || ''}
                            onFocus={(e) => e.target.select()}
                            onBlur={(e) => patchRow(idx, { qty: e.target.value })}
                            readOnly={readOnly}
                            className="w-12 flex-shrink-0 text-sm text-center border border-slate-200 rounded-lg px-1 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400"
                          />
                          {!readOnly && (
                            <button onClick={() => bump(idx, 1)} aria-label="Increase"
                              className="w-8 h-9 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 flex-shrink-0">
                              <Plus size={15} />
                            </button>
                          )}
                        </div>
                        {row.type === 'Other' && (
                          <input
                            key={`cc-${row.id}-${row.customType}`}
                            type="text" placeholder="Specify display type"
                            defaultValue={row.customType || ''}
                            onBlur={(e) => patchRow(idx, { customType: e.target.value })}
                            readOnly={readOnly}
                            className="w-full mt-1.5 text-sm border border-slate-200 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400"
                          />
                        )}
                      </div>
                    ))}
                    {!readOnly && (
                      <button
                        onClick={() => setRows([...rows, newSAContainerRow(saNextDisplayType(rows))])}
                        className="w-full py-2 border border-dashed border-slate-300 rounded-lg text-xs text-slate-500 flex items-center justify-center gap-1.5 hover:bg-slate-50"
                      >
                        <Plus size={13} /> Add
                      </button>
                    )}
                    {saHasContainerBreakdown(currentZone) && (
                      <div className="flex items-center justify-between px-1 pt-2 border-t border-slate-100">
                        <span className="text-xs text-slate-500">Total</span>
                        <span className="text-sm font-semibold text-blue-700">{saContainerTotal(currentZone)}</span>
                      </div>
                    )}
                    <div className="pt-2 border-t border-slate-100">
                      <p className="text-xs font-medium text-slate-600 flex items-center gap-1"><Camera size={12} /> Container photos{cPhotos.length > 0 ? ` (${cPhotos.length})` : ''}</p>
                      <SAPhotoRow photos={cPhotos}
                        onAdd={(files) => addPhoto(currentZoneIdx, 'containerPhotos', files)}
                        onAnnotate={(photo) => setAnnotating({ zoneIdx: currentZoneIdx, field: 'containerPhotos', photo })}
                        onRemove={(id) => removePhoto(currentZoneIdx, 'containerPhotos', id)}
                        onCaptionChange={(id, cap) => setCaption(currentZoneIdx, 'containerPhotos', id, cap)}
                        onFieldChange={(id, patch) => setPhotoField(currentZoneIdx, 'containerPhotos', id, patch)}
                        showContainerFields
                        readOnly={readOnly} />
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Pests */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button onClick={() => toggleSection('pests')} className="w-full flex items-center justify-between px-4 py-3 text-left">
                <span className="text-sm font-medium text-slate-800">Signs of pests</span>
                <span className="flex items-center gap-2">
                  {currentZone.pests && <span className={`text-xs font-semibold ${currentZone.pests === 'Yes' ? 'text-red-600' : 'text-green-600'}`}>{currentZone.pests}</span>}
                  {(currentZone.pestPhotos || []).length > 0 && <span className="text-xs text-slate-400 flex items-center gap-0.5"><Camera size={11} /> {currentZone.pestPhotos.length}</span>}
                  {expandedSection === 'pests' ? <ChevronDown size={16} className="text-slate-400" /> : <ChevronRight size={16} className="text-slate-400" />}
                </span>
              </button>
              {expandedSection === 'pests' && (
                <div className="border-t border-slate-100 px-4 py-3 space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    {['No', 'Yes'].map((v) => (
                      <button key={v} disabled={readOnly}
                        onClick={() => updateZoneField(currentZoneIdx, 'pests', currentZone.pests === v ? null : v)}
                        style={currentZone.pests === v ? { background: ACCENT, borderColor: ACCENT } : {}}
                        className={`py-2 rounded-lg text-sm border transition-colors ${currentZone.pests === v ? 'text-white font-medium' : 'border-slate-200 text-slate-600'}`}>
                        {v}
                      </button>
                    ))}
                  </div>
                  {currentZone.pests === 'Yes' && (
                    <SAPhotoRow photos={currentZone.pestPhotos || []}
                      onAdd={(files) => addPhoto(currentZoneIdx, 'pestPhotos', files)}
                      onAnnotate={(photo) => setAnnotating({ zoneIdx: currentZoneIdx, field: 'pestPhotos', photo })}
                      onRemove={(id) => removePhoto(currentZoneIdx, 'pestPhotos', id)}
                      onCaptionChange={(id, cap) => setCaption(currentZoneIdx, 'pestPhotos', id, cap)}
                      readOnly={readOnly} />
                  )}
                </div>
              )}
            </div>

            {/* Replacements */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button onClick={() => toggleSection('replacements')} className="w-full flex items-center justify-between px-4 py-3 text-left">
                <span className="text-sm font-medium text-slate-800">Replacements required</span>
                <span className="flex items-center gap-2">
                  {saReplacementTotal(currentZone) > 0 && (
                    <span className="text-xs font-semibold text-blue-700">{saReplacementTotal(currentZone)} total</span>
                  )}
                  {(currentZone.replacementPhotos || []).length > 0 && <span className="text-xs text-slate-400 flex items-center gap-0.5"><Camera size={11} /> {currentZone.replacementPhotos.length}</span>}
                  {expandedSection === 'replacements' ? <ChevronDown size={16} className="text-slate-400" /> : <ChevronRight size={16} className="text-slate-400" />}
                </span>
              </button>
              {expandedSection === 'replacements' && (
                <div className="border-t border-slate-100 px-4 py-3 space-y-2">
                  {(currentZone.replacementRows || []).map((row, rowIdx) => (
                    <div key={row.id} className="border border-slate-200 rounded-lg p-2.5">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-slate-400">Row {rowIdx + 1}</span>
                        {!readOnly && (
                          <button
                            onClick={() => {
                              const rows = (currentZone.replacementRows || []).filter((_, i) => i !== rowIdx);
                              updateZoneField(currentZoneIdx, 'replacementRows', rows);
                            }}
                            className="w-6 h-6 flex items-center justify-center rounded-md border border-slate-200 text-slate-400 hover:text-red-500 flex-shrink-0"
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <SpeciesAutocomplete
                          value={row.species || ''}
                          onChange={(val) => {
                            const rows = [...(currentZone.replacementRows || [])];
                            rows[rowIdx] = { ...rows[rowIdx], species: val };
                            updateZoneField(currentZoneIdx, 'replacementRows', rows);
                          }}
                          readOnly={readOnly}
                        />
                        <div className="flex gap-1.5">
                          <select
                            value={row.potSize}
                            onChange={(e) => {
                              const rows = [...(currentZone.replacementRows || [])];
                              rows[rowIdx] = { ...rows[rowIdx], potSize: e.target.value, customSize: '' };
                              updateZoneField(currentZoneIdx, 'replacementRows', rows);
                            }}
                            disabled={readOnly}
                            className="flex-1 min-w-0 text-sm border border-slate-200 rounded-lg px-2 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400"
                          >
                            {SA_POT_SIZES.map((s) => <option key={s}>{s}</option>)}
                          </select>
                          <input
                            key={`qty-${row.id}`}
                            type="number" min="0" placeholder="Qty"
                            defaultValue={row.qty || ''}
                            onFocus={(e) => e.target.select()}
                            onBlur={(e) => {
                              const rows = [...(currentZone.replacementRows || [])];
                              rows[rowIdx] = { ...rows[rowIdx], qty: e.target.value };
                              updateZoneField(currentZoneIdx, 'replacementRows', rows);
                            }}
                            readOnly={readOnly}
                            className="w-16 flex-shrink-0 text-sm border border-slate-200 rounded-lg px-2 py-2 text-center focus:outline-none focus:ring-1 focus:ring-blue-400"
                          />
                        </div>
                        {row.potSize === 'Other' && (
                          <input
                            key={`custom-${row.id}`}
                            type="text" placeholder="Specify pot size"
                            defaultValue={row.customSize || ''}
                            onBlur={(e) => {
                              const rows = [...(currentZone.replacementRows || [])];
                              rows[rowIdx] = { ...rows[rowIdx], customSize: e.target.value };
                              updateZoneField(currentZoneIdx, 'replacementRows', rows);
                            }}
                            readOnly={readOnly}
                            className="w-full text-sm border border-slate-200 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400"
                          />
                        )}
                        <input
                          key={`notes-${row.id}`}
                          type="text" placeholder="Notes (optional)"
                          defaultValue={row.notes || ''}
                          onBlur={(e) => {
                            const rows = [...(currentZone.replacementRows || [])];
                            rows[rowIdx] = { ...rows[rowIdx], notes: e.target.value };
                            updateZoneField(currentZoneIdx, 'replacementRows', rows);
                          }}
                          readOnly={readOnly}
                          className="w-full text-sm border border-slate-200 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400"
                        />
                      </div>
                    </div>
                  ))}
                  {!readOnly && (
                    <button
                      onClick={() => {
                        const rows = [...(currentZone.replacementRows || []), newSAReplacementRow()];
                        updateZoneField(currentZoneIdx, 'replacementRows', rows);
                      }}
                      className="w-full py-2 border border-dashed border-slate-300 rounded-lg text-xs text-slate-500 flex items-center justify-center gap-1.5 hover:bg-slate-50"
                    >
                      <Plus size={13} /> Add
                    </button>
                  )}
                  {saReplacementTotal(currentZone) > 0 && (
                    <div className="flex items-center justify-between px-1 pt-1 border-t border-slate-100">
                      <span className="text-xs text-slate-500">Total</span>
                      <span className="text-sm font-semibold text-blue-700">{saReplacementTotal(currentZone)}</span>
                    </div>
                  )}
                  <SAPhotoRow photos={currentZone.replacementPhotos || []}
                    onAdd={(files) => addPhoto(currentZoneIdx, 'replacementPhotos', files)}
                    onAnnotate={(photo) => setAnnotating({ zoneIdx: currentZoneIdx, field: 'replacementPhotos', photo })}
                    onRemove={(id) => removePhoto(currentZoneIdx, 'replacementPhotos', id)}
                    onCaptionChange={(id, cap) => setCaption(currentZoneIdx, 'replacementPhotos', id, cap)}
                    onFieldChange={(id, patch) => setPhotoField(currentZoneIdx, 'replacementPhotos', id, patch)}
                    showReplacementFields
                    readOnly={readOnly} />
                </div>
              )}
            </div>

            {/* H&S */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button onClick={() => toggleSection('hazards')} className="w-full flex items-center justify-between px-4 py-3 text-left">
                <span className="text-sm font-medium text-slate-800">Health &amp; safety</span>
                <span className="flex items-center gap-2">
                  {currentZone.hazards && (
                    <span className={`text-xs font-semibold ${currentZone.hazards === 'Yes' ? 'text-red-600' : 'text-green-600'}`}>{currentZone.hazards}</span>
                  )}
                  {(currentZone.hazardPhotos || []).length > 0 && <span className="text-xs text-slate-400 flex items-center gap-0.5"><Camera size={11} /> {currentZone.hazardPhotos.length}</span>}
                  {expandedSection === 'hazards' ? <ChevronDown size={16} className="text-slate-400" /> : <ChevronRight size={16} className="text-slate-400" />}
                </span>
              </button>
              {expandedSection === 'hazards' && (
                <div className="border-t border-slate-100 px-4 py-3 space-y-3">
                  <p className="text-xs text-slate-500">Are there any hazards not included in RAMs?</p>
                  <div className="grid grid-cols-2 gap-2">
                    {['No', 'Yes'].map((v) => (
                      <button key={v} disabled={readOnly}
                        onClick={() => updateZoneField(currentZoneIdx, 'hazards', currentZone.hazards === v ? null : v)}
                        style={currentZone.hazards === v ? { background: ACCENT, borderColor: ACCENT } : {}}
                        className={`py-2 rounded-lg text-sm border transition-colors ${currentZone.hazards === v ? 'text-white font-medium' : 'border-slate-200 text-slate-600'}`}>
                        {v}
                      </button>
                    ))}
                  </div>
                  {currentZone.hazards === 'Yes' && (
                    <>
                      <textarea
                        key={`hz-${currentZoneIdx}-${currentZone.hazardNotes}`}
                        defaultValue={currentZone.hazardNotes || ''}
                        onBlur={(e) => updateZoneField(currentZoneIdx, 'hazardNotes', e.target.value)}
                        rows={2} readOnly={readOnly}
                        placeholder="Describe the hazard..."
                        className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 resize-none focus:outline-none focus:ring-1 focus:ring-blue-400"
                      />
                      <SAPhotoRow photos={currentZone.hazardPhotos || []}
                        onAdd={(files) => addPhoto(currentZoneIdx, 'hazardPhotos', files)}
                        onAnnotate={(photo) => setAnnotating({ zoneIdx: currentZoneIdx, field: 'hazardPhotos', photo })}
                        onRemove={(id) => removePhoto(currentZoneIdx, 'hazardPhotos', id)}
                        onCaptionChange={(id, cap) => setCaption(currentZoneIdx, 'hazardPhotos', id, cap)}
                        readOnly={readOnly} />
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Notes */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button onClick={() => toggleSection('notes')} className="w-full flex items-center justify-between px-4 py-3 text-left">
                <span className="text-sm font-medium text-slate-800">Notes</span>
                <span className="flex items-center gap-2">
                  {currentZone.notes && <span className="text-xs text-slate-400 truncate max-w-[100px]">{currentZone.notes.slice(0, 20)}{currentZone.notes.length > 20 ? '…' : ''}</span>}
                  {(currentZone.notePhotos || []).length > 0 && <span className="text-xs text-slate-400 flex items-center gap-0.5"><Camera size={11} /> {currentZone.notePhotos.length}</span>}
                  {expandedSection === 'notes' ? <ChevronDown size={16} className="text-slate-400" /> : <ChevronRight size={16} className="text-slate-400" />}
                </span>
              </button>
              {expandedSection === 'notes' && (
                <div className="border-t border-slate-100 px-4 py-3 space-y-2">
                  <textarea key={`no-${currentZoneIdx}-${currentZone.notes}`}
                    defaultValue={currentZone.notes || ''} onBlur={(e) => updateZoneField(currentZoneIdx, 'notes', e.target.value)}
                    rows={3} readOnly={readOnly} placeholder="Any additional observations for this zone..."
                    className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 resize-none focus:outline-none focus:ring-1 focus:ring-blue-400" />
                  <SAPhotoRow photos={currentZone.notePhotos || []}
                    onAdd={(files) => addPhoto(currentZoneIdx, 'notePhotos', files)}
                    onAnnotate={(photo) => setAnnotating({ zoneIdx: currentZoneIdx, field: 'notePhotos', photo })}
                    onRemove={(id) => removePhoto(currentZoneIdx, 'notePhotos', id)}
                    onCaptionChange={(id, cap) => setCaption(currentZoneIdx, 'notePhotos', id, cap)}
                    readOnly={readOnly} />
                </div>
              )}
            </div>

            {/* Zone photos */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button onClick={() => toggleSection('zonePhotos')} className="w-full flex items-center justify-between px-4 py-3 text-left">
                <span className="text-sm font-medium text-slate-800">Zone photos</span>
                <span className="flex items-center gap-2">
                  {(currentZone.zonePhotos || []).length > 0 && <span className="text-xs text-slate-400 flex items-center gap-0.5"><Camera size={11} /> {currentZone.zonePhotos.length}</span>}
                  {expandedSection === 'zonePhotos' ? <ChevronDown size={16} className="text-slate-400" /> : <ChevronRight size={16} className="text-slate-400" />}
                </span>
              </button>
              {expandedSection === 'zonePhotos' && (
                <div className="border-t border-slate-100 px-4 py-3">
                  <p className="text-xs text-slate-400 mb-2">General visual record — all included in the PDF report.</p>
                  <SAPhotoRow photos={currentZone.zonePhotos || []}
                    onAdd={(files) => addPhoto(currentZoneIdx, 'zonePhotos', files)}
                    onAnnotate={(photo) => setAnnotating({ zoneIdx: currentZoneIdx, field: 'zonePhotos', photo })}
                    onRemove={(id) => removePhoto(currentZoneIdx, 'zonePhotos', id)}
                    onCaptionChange={(id, cap) => setCaption(currentZoneIdx, 'zonePhotos', id, cap)}
                    readOnly={readOnly} />
                </div>
              )}
            </div>

            {/* Zone summary */}
            {/* Zone rating */}
            <div className="bg-white border border-slate-200 rounded-xl p-3">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Overall zone condition</p>
              <div className="grid grid-cols-3 gap-2">
                {SA_RATINGS.map((r) => (
                  <button key={r} disabled={readOnly}
                    onClick={() => updateZoneField(currentZoneIdx, 'rating', currentZone.rating === r ? null : r)}
                    className={`py-2 rounded-lg text-xs font-medium border transition-colors ${
                      currentZone.rating === r ? SA_RATING_ACTIVE[r] : 'border-slate-200 text-slate-600 bg-white'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-3">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Zone summary</p>
                {!readOnly && (
                  <div className="flex gap-1">
                    <button
                      onClick={() => {
                        const generated = generateSASummary(currentZone);
                        const existing = currentZone.summary ? currentZone.summary.trim() : '';
                        const combined = existing ? `${existing}\n\n${generated}` : generated;
                        updateZoneField(currentZoneIdx, 'summary', combined);
                      }}
                      className="text-xs text-slate-500 border border-slate-200 rounded-md px-2 py-1 flex items-center gap-1 hover:bg-slate-50"
                      title="Append generated text to existing summary"
                    >
                      <Plus size={10} /> Generate
                    </button>
                    <button
                      onClick={() => updateZoneField(currentZoneIdx, 'summary', generateSASummary(currentZone))}
                      className="text-xs text-slate-500 border border-slate-200 rounded-md px-2 py-1 flex items-center gap-1 hover:bg-slate-50"
                      title="Replace summary with generated text"
                    >
                      <RefreshCw size={10} /> Replace
                    </button>
                  </div>
                )}
              </div>
              <textarea
                key={`sum-${currentZoneIdx}-${currentZone.summary}`}
                defaultValue={currentZone.summary || ''}
                onBlur={(e) => updateZoneField(currentZoneIdx, 'summary', e.target.value)}
                rows={4} readOnly={readOnly}
                placeholder="Tap 'Generate' to create a summary, or type your own..."
                className="w-full text-sm text-slate-700 border border-slate-200 rounded-lg p-2.5 resize-none focus:outline-none focus:ring-1 focus:ring-blue-400 leading-relaxed"
              />
            </div>

            <div className="flex gap-2 pt-2 pb-4">
              {!readOnly && (
                <button onClick={() => { setAddingZone(true); setPendingZoneName(`Zone ${record.zones.length + 1}`); }}
                  className="flex-1 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-600 bg-white flex items-center justify-center gap-1.5">
                  <Plus size={14} /> New zone
                </button>
              )}
              <button onClick={() => setScreen('report')}
                style={{ background: ACCENT }}
                className="flex-1 py-2.5 rounded-lg text-white text-sm font-medium flex items-center justify-center gap-1.5">
                <ClipboardList size={14} /> Report
              </button>
            </div>
          </div>
        </>
      )}

      {/* Report overview */}
      {screen === 'report' && (
        <>
          <TopBar title="Report overview" />
          <div className="p-4 space-y-3">
            {record.lastEmailed && (
              <p className="text-xs text-slate-400 text-center">Last emailed {formatDateTimeUK(record.lastEmailed)}</p>
            )}
            <div className="bg-white border border-slate-200 rounded-xl p-3 text-sm">
              <p className="font-semibold text-slate-800">{record.siteInfo.site || 'Untitled site'}</p>
              {record.siteInfo.client && <p className="text-slate-500 text-xs mt-0.5">{record.siteInfo.client}</p>}
              {record.siteInfo.address && <p className="text-slate-500 text-xs">{record.siteInfo.address}</p>}
              {record.siteInfo.inspector && <p className="text-slate-500 text-xs mt-1">Inspector: {record.siteInfo.inspector}</p>}
            </div>

            {/* Overall site rating */}
            {(() => {
              const overall = saOverallRating(record.zones);
              const ratedZones = record.zones.filter((z) => z.rating);
              if (!overall && ratedZones.length === 0) return null;
              return (
                <div className="bg-white border border-slate-200 rounded-xl p-3">
                  <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Overall site condition</p>
                  {overall ? (
                    <div className="flex items-center gap-3">
                      <span className={`px-3 py-1.5 rounded-lg text-sm font-semibold border ${SA_RATING_ACTIVE[overall]}`}>{overall}</span>
                      <span className="text-xs text-slate-400">{ratedZones.length} of {record.zones.length} zone{record.zones.length === 1 ? '' : 's'} rated</span>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400">No zones rated yet</p>
                  )}
                  {ratedZones.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {ratedZones.map((z) => (
                        <div key={z.id} className="flex items-center justify-between text-xs">
                          <span className="text-slate-500">{z.name}</span>
                          <span className={`px-2 py-0.5 rounded-md border font-medium ${SA_RATING_STYLES[z.rating]}`}>{z.rating}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="bg-white border border-slate-200 rounded-xl p-3">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Site totals</p>
              {(() => {
                const totalPlants = record.zones.reduce((s, z) => s + (parseInt(z.plants, 10) || 0), 0);
                const totalContainers = record.zones.reduce((s, z) => s + saContainerTotal(z), 0);
                const totalReplacements = record.zones.reduce((s, z) => s + saReplacementTotal(z), 0);
                const zonesWithPests = record.zones.filter((z) => z.pests === 'Yes').map((z) => z.name);
                const zonesWithHazards = record.zones.filter((z) => z.hazards === 'Yes').map((z) => z.name);
                return (
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between"><span className="text-slate-500">Total plants</span><span className="font-medium text-slate-800">{totalPlants || '-'}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Total containers</span><span className="font-medium text-slate-800">{totalContainers || '-'}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Total replacements</span><span className="font-medium text-slate-800">{totalReplacements || '-'}</span></div>
                    {totalReplacements > 0 && (
                      <div className="pt-1 border-t border-slate-100 space-y-1">
                        {record.zones.filter((z) => saReplacementTotal(z) > 0).map((z) => (
                          <div key={z.id} className="flex justify-between text-xs">
                            <span className="text-slate-400">{z.name}</span>
                            <span className="text-slate-600">{saReplacementSummary(z)} ({saReplacementTotal(z)} total)</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {zonesWithPests.length > 0 && <div className="flex justify-between"><span className="text-slate-500">Pests identified</span><span className="font-medium text-red-600">{zonesWithPests.join(', ')}</span></div>}
                    {zonesWithHazards.length > 0 && <div className="flex justify-between"><span className="text-slate-500">H&amp;S hazards</span><span className="font-medium text-red-600">{zonesWithHazards.join(', ')}</span></div>}
                  </div>
                );
              })()}
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Overall site summary</p>
                {!readOnly && (
                  <div className="flex gap-1">
                    <button
                      onClick={() => {
                        const generated = generateSAOverallSummary(record);
                        const existing = (record.overallNotes || '').trim();
                        update({ overallNotes: existing ? `${existing}\n\n${generated}` : generated });
                      }}
                      className="text-xs text-slate-500 border border-slate-200 rounded-md px-2 py-1 flex items-center gap-1 hover:bg-slate-50"
                      title="Append generated summary to existing text"
                    >
                      <Plus size={10} /> Generate
                    </button>
                    <button
                      onClick={() => update({ overallNotes: generateSAOverallSummary(record) })}
                      className="text-xs text-slate-500 border border-slate-200 rounded-md px-2 py-1 flex items-center gap-1 hover:bg-slate-50"
                      title="Replace with generated summary"
                    >
                      <RefreshCw size={10} /> Replace
                    </button>
                  </div>
                )}
              </div>
              <textarea key={record.overallNotes}
                defaultValue={record.overallNotes || ''}
                onBlur={(e) => update({ overallNotes: e.target.value })}
                rows={5} readOnly={readOnly}
                placeholder="Tap 'Generate' to create a summary, or type your own..."
                className="w-full text-sm text-slate-700 border border-slate-200 rounded-lg p-2.5 resize-none focus:outline-none focus:ring-1 focus:ring-blue-400 leading-relaxed" />
            </div>
            <div className="space-y-2">
              {record.zones.map((z, idx) => (
                <button key={z.id} onClick={() => { setCurrentZoneIdx(idx); setScreen('assess'); }}
                  className="w-full bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-between text-left">
                  <div>
                    <p className="text-sm font-medium text-slate-800">{z.name}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {[z.plants && `${z.plants} plants`, saContainerTotal(z) > 0 && `${saContainerTotal(z)} containers`,
                        saReplacementTotal(z) > 0 && `${saReplacementTotal(z)} replacements`,
                        ((z.zonePhotos || []).length + (z.containerPhotos || []).length + (z.pestPhotos || []).length + (z.replacementPhotos || []).length + (z.notePhotos || []).length + (z.hazardPhotos || []).length) > 0 &&
                          `${(z.zonePhotos || []).length + (z.containerPhotos || []).length + (z.pestPhotos || []).length + (z.replacementPhotos || []).length + (z.notePhotos || []).length + (z.hazardPhotos || []).length} photos`
                      ].filter(Boolean).join(' · ') || 'No data yet'}
                    </p>
                  </div>
                  <ChevronRight size={16} className="text-slate-400 flex-shrink-0" />
                </button>
              ))}
            </div>
            <button
              onClick={() => setIncludeRatings((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-600"
            >
              <span>Include ratings in PDF</span>
              <span className={`w-10 h-6 rounded-full flex items-center transition-colors flex-shrink-0 ${includeRatings ? 'bg-blue-600' : 'bg-slate-200'}`}>
                <span className={`w-5 h-5 bg-white rounded-full shadow transition-transform mx-0.5 ${includeRatings ? 'translate-x-4' : 'translate-x-0'}`} />
              </span>
            </button>
            <button onClick={handleExport} disabled={exporting}
              className="w-full py-2.5 rounded-lg border border-slate-200 text-sm text-slate-600 bg-white flex items-center justify-center gap-1.5 disabled:opacity-50">
              <Eye size={14} /> {exporting ? 'Preparing...' : 'Preview PDF'}
            </button>
            <button onClick={() => setShowSubmitConfirm(true)}
              style={{ background: ACCENT }}
              className="w-full py-2.5 rounded-lg text-white text-sm font-medium">
              Submit
            </button>
            <button
              onClick={() => exportRecordToFile(record)}
              className="w-full py-2 rounded-lg text-xs text-slate-400 flex items-center justify-center gap-1.5"
            >
              <Save size={12} /> Export record as file (for transfer to another device)
            </button>
          </div>
        </>
      )}

      {previewFile && <PdfPreviewModal file={previewFile} accent={ACCENT} onClose={() => setPreviewFile(null)} />}
      {showSubmitConfirm && (
        <SubmitEmailModal
          record={record} kind="sa" includeRatings={includeRatings} accent={ACCENT}
          onClose={() => setShowSubmitConfirm(false)}
          onDone={() => {
            onChange({ ...record, status: 'completed', lastEmailed: new Date().toISOString() });
            setShowSubmitConfirm(false);
          }}
        />
      )}
    </div>
  );
}


function SubmitEmailModal({ record, kind, includeRatings, accent, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(null);
  const [error, setError] = useState('');
  const noun = kind === 'sa' ? 'audit' : 'assessment';

  const finish = (result) => {
    if (result === 'cancelled') { onClose(); return; }
    onDone(result);
  };

  const start = async () => {
    setBusy(true); setError('');
    try {
      const email = await buildReportEmail(record, kind, includeRatings);
      const result = await deliverReportEmail(email);
      if (result === 'needs-tap') { setPending(email); setBusy(false); return; }
      finish(result);
    } catch (e) {
      setError('Could not prepare the PDF. Please try again.');
      setBusy(false);
    }
  };

  const shareNow = async () => {
    try {
      await navigator.share({ files: [pending.file], title: pending.subject, text: pending.body });
      finish('shared');
    } catch (e) {
      if (e && e.name === 'AbortError') { onClose(); return; }
      setError('Sharing failed. Please try again.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl p-5 w-full max-w-sm shadow-xl">
        <p className="text-base font-semibold text-slate-800 mb-2">Email this report?</p>
        <p className="text-sm text-slate-500 mb-1">
          A PDF of this {noun} ({(record.siteInfo.site || 'report')}) will be created and your email app opened so you can choose a recipient.
        </p>
        <p className="text-xs text-slate-400 mb-4">
          {includeRatings ? 'Ratings are included.' : 'Ratings are not included.'} The record will be marked Completed but stays editable.
        </p>
        {error && <p className="text-xs text-red-600 mb-3">{error}</p>}
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-600">Cancel</button>
          {pending ? (
            <button onClick={shareNow} style={{ background: accent }} className="flex-1 py-2.5 rounded-lg text-white text-sm font-medium">Open email</button>
          ) : (
            <button onClick={start} disabled={busy} style={{ background: accent }} className="flex-1 py-2.5 rounded-lg text-white text-sm font-medium disabled:opacity-60">
              {busy ? 'Preparing...' : 'Email report'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}


let pdfJsPromise = null;
function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (pdfJsPromise) return pdfJsPromise;
  pdfJsPromise = new Promise((resolve, reject) => {
    const sc = document.createElement('script');
    sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    sc.onload = () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      resolve(window.pdfjsLib);
    };
    sc.onerror = () => { pdfJsPromise = null; reject(new Error('pdf.js failed to load')); };
    document.head.appendChild(sc);
  });
  return pdfJsPromise;
}

function PdfPreviewModal({ file, accent, onClose }) {
  const containerRef = useRef(null);
  const [status, setStatus] = useState('loading');
  const [pageCount, setPageCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const pdfjs = await loadPdfJs();
        const data = new Uint8Array(await file.arrayBuffer());
        const pdf = await pdfjs.getDocument({ data }).promise;
        if (cancelled) return;
        setPageCount(pdf.numPages);
        const host = containerRef.current;
        if (!host) return;
        host.innerHTML = '';
        const width = Math.min(host.clientWidth - 16, 900);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          if (cancelled) return;
          const base = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: (width / base.width) * dpr });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          canvas.style.width = width + 'px';
          canvas.style.height = (viewport.height / dpr) + 'px';
          canvas.style.background = '#fff';
          canvas.style.margin = '0 auto 8px';
          canvas.style.display = 'block';
          canvas.style.boxShadow = '0 0 0 1px rgba(0,0,0,0.08)';
          host.appendChild(canvas);
          await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
          if (i === 1) setStatus('ready');
        }
      } catch (e) {
        if (!cancelled) setStatus('error');
      }
    })();
    return () => { cancelled = true; };
  }, [file]);

  const download = () => {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url; a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-100">
      <div className="px-4 py-3 flex items-center justify-between bg-white border-b border-slate-200">
        <button onClick={onClose} className="text-sm text-slate-600 flex items-center gap-1"><X size={16} /> Close</button>
        <span className="text-sm font-medium text-slate-800">Preview</span>
        <span className="text-xs text-slate-400 min-w-[40px] text-right">{pageCount ? `${pageCount} pg` : ''}</span>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {status === 'loading' && <p className="text-sm text-slate-500 text-center mt-10">Preparing preview...</p>}
        {status === 'error' && (
          <p className="text-sm text-slate-500 text-center mt-10 px-6">Couldn't display the preview. You can still download the PDF.</p>
        )}
        <div ref={containerRef} />
      </div>
      <div className="p-3 bg-white border-t border-slate-200">
        <button onClick={download} style={{ background: accent }} className="w-full py-2.5 rounded-lg text-white text-sm font-medium flex items-center justify-center gap-1.5">
          <Download size={14} /> Download
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   Stub screen for not-yet-built modules
--------------------------------------------------------------- */

/* ---------------------------------------------------------------
   Plant ID — AI-powered plant identification
--------------------------------------------------------------- */

const PLANT_ID_ACCENT = '#3D6B35';

function PlantIDFlow({ onClose }) {
  const [view, setView] = useState('identify');   // identify | history | detail
  const [image, setImage] = useState(null);
  const [status, setStatus] = useState('idle');   // idle | loading | result | error
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [saved, setSaved] = useState(false);
  const [library, setLibrary] = useState([]);
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [quickMode, setQuickMode] = useState(false);
  const cameraRef = useRef(null);
  const galleryRef = useRef(null);

  // Load library from IndexedDB on mount
  useEffect(() => {
    openPlantLibrary().then(setLibrary).catch(() => {});
  }, []);

  const saveLibrary = async (lib) => {
    try { await savePlantLibrary(lib); } catch (e) {}
  };

  const handleFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      const base64 = dataUrl.split(',')[1];
      const mediaType = file.type || 'image/jpeg';
      setImage({ src: dataUrl, base64, mediaType });
      setStatus('idle');
      setResult(null);
      setSaved(false);
    };
    reader.readAsDataURL(file);
  };

  const identify = async () => {
    if (!image) return;
    setStatus('loading');
    setResult(null);
    setErrorMsg('');
    setSaved(false);
    try {
      const res = await fetch('/api/identify-plant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: image.base64, mediaType: image.mediaType, quickMode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Identification failed');
      if (!data.identified) {
        setStatus('error');
        setErrorMsg('Could not identify a plant in this photo. Try a clearer image with the plant more prominent.');
        return;
      }
      setResult(data);
      setStatus('result');
      setActiveTab('overview');
    } catch (e) {
      setStatus('error');
      setErrorMsg(e.message || 'Something went wrong. Please try again.');
    }
  };

  const saveToLibrary = async () => {
    if (!result || saved) return;
    const entry = {
      id: `pid-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      imageSrc: image?.src || null,
      result,
    };
    const updated = [entry, ...library];
    setLibrary(updated);
    setSaved(true);
    await saveLibrary(updated);
  };

  const deleteFromLibrary = async (id) => {
    const updated = library.filter((e) => e.id !== id);
    setLibrary(updated);
    await saveLibrary(updated);
    if (selectedEntry?.id === id) { setSelectedEntry(null); setView('history'); }
  };

  const reset = () => {
    setImage(null);
    setResult(null);
    setStatus('idle');
    setErrorMsg('');
    setSaved(false);
  };

  const ACCENT = PLANT_ID_ACCENT;
  const TABS = ['overview', 'care', 'display'];

  const ResultCard = ({ res, imgSrc, showSaveButton = false, isQuick = false }) => (
    <div className="space-y-3">
      {imgSrc && (
        <div className="rounded-xl overflow-hidden bg-slate-100">
          <img src={imgSrc} alt="Plant" className="w-full max-h-56 object-cover" />
        </div>
      )}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="p-4" style={{ background: `${ACCENT}12` }}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-800">{res.commonName}</h2>
              <p className="text-sm italic text-slate-500">{res.scientificName}</p>
            </div>
            <span className={`flex-shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full ${
              res.confidence === 'High' ? 'bg-green-100 text-green-700' :
              res.confidence === 'Medium' ? 'bg-amber-100 text-amber-700' :
              'bg-slate-100 text-slate-600'
            }`}>
              {res.confidence} confidence
            </span>
          </div>
          {res.summary && <p className="text-sm text-slate-600 mt-2 leading-relaxed">{res.summary}</p>}
        </div>
        {res.alternatives && res.alternatives.length > 0 && (
          <div className="px-4 py-3 border-t border-slate-100">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Could also be</p>
            <div className="space-y-1">
              {res.alternatives.map((alt, i) => (
                <div key={i} className="flex items-baseline gap-2">
                  <span className="text-sm text-slate-700 font-medium">{alt.commonName}</span>
                  <span className="text-xs italic text-slate-400">{alt.scientificName}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {!isQuick && (
      <>
      <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
        {TABS.map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`flex-1 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${activeTab === tab ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500'}`}>
            {tab === 'overview' ? 'Overview' : tab === 'care' ? 'Care guide' : 'Display ideas'}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && res.care && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-2 gap-3">
          {[['Light', res.care.light, <Sun size={16} className="text-amber-500" />],
            ['Watering', res.care.watering, <Droplets size={16} className="text-blue-500" />],
            ['Temperature', res.care.temperature, <Thermometer size={16} className="text-red-400" />],
            ['Humidity', res.care.humidity, <Info size={16} className="text-slate-400" />],
          ].map(([label, value, icon]) => value ? (
            <div key={label} className="flex items-start gap-2">
              <span className="flex-shrink-0 mt-0.5">{icon}</span>
              <div><p className="text-xs text-slate-400">{label}</p><p className="text-sm text-slate-700">{value}</p></div>
            </div>
          ) : null)}
        </div>
      )}

      {activeTab === 'care' && res.care && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {[['Light', res.care.light], ['Watering', res.care.watering], ['Humidity', res.care.humidity],
            ['Temperature', res.care.temperature], ['Feeding', res.care.feeding], ['Notes', res.care.notes],
          ].filter(([, v]) => v).map(([label, value]) => (
            <div key={label} className="px-4 py-3">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-0.5">{label}</p>
              <p className="text-sm text-slate-700">{value}</p>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'display' && res.displayTips && (
        <div className="space-y-3">
          {res.displayTips.positioning && (
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1.5">Best positioning</p>
              <p className="text-sm text-slate-700">{res.displayTips.positioning}</p>
            </div>
          )}
          {res.displayTips.companions?.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Companion plants</p>
              <div className="flex flex-wrap gap-2">
                {res.displayTips.companions.map((c, i) => (
                  <span key={i} className="text-xs px-2.5 py-1 rounded-full bg-green-50 text-green-700 border border-green-200">{c}</span>
                ))}
              </div>
            </div>
          )}
          {res.displayTips.displayIdeas && (
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1.5">Mixed display ideas</p>
              <p className="text-sm text-slate-700">{res.displayTips.displayIdeas}</p>
            </div>
          )}
        </div>
      )}
      </>
      )}

      {showSaveButton && (
        <button
          onClick={saveToLibrary}
          disabled={saved}
          style={!saved ? { background: ACCENT } : {}}
          className={`w-full py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2 ${saved ? 'bg-green-50 text-green-700 border border-green-200' : 'text-white'}`}
        >
          {saved ? <><CheckCircle2 size={15} /> Saved to library</> : <><Save size={15} /> Save to library</>}
        </button>
      )}
    </div>
  );

  return (
    <div className="pb-6">
      {/* Top bar */}
      <div className="px-4 py-3 flex items-center justify-between border-b border-slate-200 bg-white sticky top-0 z-10">
        <button
          onClick={view === 'identify' ? onClose : () => { setView('identify'); setSelectedEntry(null); }}
          className="text-xs text-slate-500 flex items-center gap-1"
        >
          <ArrowLeft size={14} /> {view === 'identify' ? 'Dashboard' : 'Back'}
        </button>
        <span className="text-sm font-medium text-slate-800 flex items-center gap-1.5">
          <Leaf size={14} style={{ color: ACCENT }} />
          {view === 'history' ? 'Plant library' : view === 'detail' ? selectedEntry?.result?.commonName || 'Plant ID' : 'Plant ID'}
        </span>
        {view === 'identify' ? (
          <button onClick={() => setView('history')} className="text-xs text-slate-500 flex items-center gap-1">
            <ListIcon size={13} /> Library {library.length > 0 && `(${library.length})`}
          </button>
        ) : (
          <span className="w-16" />
        )}
      </div>

      {/* History / library screen */}
      {view === 'history' && (
        <div className="p-4 space-y-3">
          {library.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <Leaf size={32} className="mx-auto text-slate-300" />
              <p className="text-sm text-slate-400">No plants saved yet.</p>
              <p className="text-xs text-slate-400">After identifying a plant, tap "Save to library" to keep it here.</p>
              <button onClick={() => setView('identify')} style={{ color: ACCENT }} className="text-sm font-medium mt-2">
                Identify a plant →
              </button>
            </div>
          ) : (
            library.map((entry) => (
              <button
                key={entry.id}
                onClick={() => { setSelectedEntry(entry); setActiveTab('overview'); setView('detail'); }}
                className="w-full bg-white border border-slate-200 rounded-xl p-3 flex items-center gap-3 text-left"
              >
                {entry.imageSrc ? (
                  <img src={entry.imageSrc} alt="" className="w-14 h-14 rounded-lg object-cover flex-shrink-0" />
                ) : (
                  <div className="w-14 h-14 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
                    <Leaf size={22} className="text-slate-300" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-800 truncate">{entry.result.commonName}</p>
                  <p className="text-xs italic text-slate-400 truncate">{entry.result.scientificName}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{new Date(entry.date + 'T00:00:00').toLocaleDateString('en-GB')}</p>
                </div>
                <ChevronRight size={16} className="text-slate-400 flex-shrink-0" />
              </button>
            ))
          )}
        </div>
      )}

      {/* Detail screen — saved entry */}
      {view === 'detail' && selectedEntry && (
        <div className="p-4 space-y-3">
          <ResultCard res={selectedEntry.result} imgSrc={selectedEntry.imageSrc} />
          <button
            onClick={() => { if (window.confirm(`Remove ${selectedEntry.result.commonName} from your library?`)) deleteFromLibrary(selectedEntry.id); }}
            className="w-full py-2.5 rounded-xl border border-red-200 text-sm text-red-500 flex items-center justify-center gap-2"
          >
            <Trash2 size={14} /> Remove from library
          </button>
        </div>
      )}

      {/* Identify screen */}
      {view === 'identify' && (
        <div className="p-4 space-y-4">
          {!image ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-500 text-center">Take or upload a photo of a plant to identify it</p>
              <div className="flex gap-3">
                <button onClick={() => cameraRef.current.click()}
                  className="flex-1 flex flex-col items-center gap-2 py-8 rounded-xl border-2 border-dashed border-slate-300 text-slate-500 hover:bg-slate-50">
                  <Camera size={28} className="text-slate-400" />
                  <span className="text-sm font-medium">Take photo</span>
                </button>
                <button onClick={() => galleryRef.current.click()}
                  className="flex-1 flex flex-col items-center gap-2 py-8 rounded-xl border-2 border-dashed border-slate-300 text-slate-500 hover:bg-slate-50">
                  <ImageIcon size={28} className="text-slate-400" />
                  <span className="text-sm font-medium">Upload photo</span>
                </button>
              </div>
              <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handleFile(e.target.files[0])} />
              <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files[0])} />
              <p className="text-xs text-slate-400 text-center">Best results: clear photo of leaves, flower or whole plant in good light</p>
            </div>
          ) : (
            <>
              <div className="relative rounded-xl overflow-hidden bg-slate-100">
                <img src={image.src} alt="Plant to identify" className="w-full max-h-64 object-cover" />
                {status === 'idle' && (
                  <button onClick={reset} className="absolute top-2 right-2 w-7 h-7 bg-black/50 rounded-full flex items-center justify-center text-white">
                    <X size={14} />
                  </button>
                )}
              </div>

              {status === 'idle' && (
                <>
                  <button
                    onClick={() => setQuickMode((v) => !v)}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-600"
                  >
                    <div>
                      <span className="font-medium">Quick ID</span>
                      <span className="text-slate-400 text-xs ml-2">{quickMode ? 'Name only' : 'Full care & display info'}</span>
                    </div>
                    <span className={`w-10 h-6 rounded-full flex items-center transition-colors flex-shrink-0 ${quickMode ? 'bg-teal-600' : 'bg-slate-200'}`}>
                      <span className={`w-5 h-5 bg-white rounded-full shadow transition-transform mx-0.5 ${quickMode ? 'translate-x-4' : 'translate-x-0'}`} />
                    </span>
                  </button>
                  <button onClick={identify} style={{ background: ACCENT }}
                    className="w-full py-3 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2">
                    <Search size={16} /> Identify plant
                  </button>
                </>
              )}

              {status === 'loading' && (
                <div className="flex flex-col items-center gap-3 py-6">
                  <div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-green-600 animate-spin" />
                  <p className="text-sm text-slate-500">Analysing plant...</p>
                </div>
              )}

              {status === 'error' && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-3">
                  <p className="text-sm text-red-700">{errorMsg}</p>
                  <button onClick={() => setStatus('idle')} className="text-sm text-red-600 font-medium underline">Try again</button>
                </div>
              )}

              {status === 'result' && result && (
                <div className="space-y-3">
                  <ResultCard res={result} showSaveButton={true} isQuick={quickMode} />
                  <button onClick={reset}
                    className="w-full py-2.5 rounded-xl border border-slate-200 text-sm text-slate-600 flex items-center justify-center gap-2">
                    <Search size={14} /> Identify another plant
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
function ModuleStub({ moduleKey, onClose }) {
  const mod = MODULES[moduleKey];
  const Icon = mod.icon;
  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-6">
        <button onClick={onClose} className="text-xs text-slate-500 flex items-center gap-1">
          <ArrowLeft size={14} /> Dashboard
        </button>
        <span className="text-sm font-medium text-slate-800">{mod.fullLabel}</span>
        <span></span>
      </div>
      <div className="flex flex-col items-center text-center py-12 px-6">
        <div className="w-14 h-14 rounded-full flex items-center justify-center mb-4" style={{ background: mod.bg, color: mod.text }}>
          <Icon size={26} />
        </div>
        <h2 className="text-base font-medium text-slate-800 mb-2">HortiCheck {mod.label}</h2>
        <p className="text-sm text-slate-500 max-w-xs">
          This module is on the way. {mod.fullLabel} will work alongside QA using the same zones, photos and reporting tools.
        </p>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   Root app
--------------------------------------------------------------- */

export default function HortiCheckApp() {
  const [records, setRecords] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [view, setView] = useState({ screen: 'dashboard' }); // { screen: 'dashboard' } | { screen: 'qa', id } | { screen: 'stub', module }

  // Migrates a single photo object from the old boolean `flagged` field
  // (pre-dating separate issue/good-practice flags) to the new `flagType`.
  const migratePhoto = (p) => {
    if (p.flagType !== undefined) return p;
    const { flagged, ...rest } = p;
    return { ...rest, flagType: flagged ? 'issue' : null };
  };

  const migrateRecord = (r) => {
    const base = { actionPoints: [], module: 'qa', ...r };

    if (base.module === 'sa') {
      return {
        ...base,
        overallNotes: r.overallNotes || '',
        zones: (r.zones || []).map((z) => ({
          plants: '',
          containers: '',
          containerRows: [],
          containerPhotos: [],
          pests: null,
          pestPhotos: [],
          replacementRows: [],
          replacementPhotos: [],
          hazards: null,
          hazardNotes: '',
          hazardPhotos: [],
          notes: '',
          notePhotos: [],
          zonePhotos: [],
          summary: '',
          rating: null,
          ...z,
          containerPhotos: (z.containerPhotos || []).map(migratePhoto),
          pestPhotos: (z.pestPhotos || []).map(migratePhoto),
          replacementPhotos: (z.replacementPhotos || []).map(migratePhoto),
          hazardPhotos: (z.hazardPhotos || []).map(migratePhoto),
          notePhotos: (z.notePhotos || []).map(migratePhoto),
          zonePhotos: (z.zonePhotos || []).map(migratePhoto),
        })),
      };
    }

    // QA record migration (default)
    return {
      ...base,
      zones: (r.zones || []).map((z) => {
        const zoneRating = z.rating || null;
        const migratedCategories = Object.fromEntries(
          Object.entries(z.categories || {}).map(([key, entry]) => [
            key,
            { ...entry, photos: (entry.photos || []).map(migratePhoto) },
          ])
        );
        [...CATEGORIES, HAZARD_CATEGORY].forEach((c) => {
          if (!migratedCategories[c.id]) {
            migratedCategories[c.id] = { rating: null, feedback: '', notes: '', photos: [] };
          }
        });
        return {
          ...z,
          rating: zoneRating,
          categories: migratedCategories,
          replacements: z.replacements
            ? { ...z.replacements, rows: z.replacements.rows || [], photos: (z.replacements.photos || []).map(migratePhoto) }
            : { count: 0, notes: '', rows: [], photos: [] },
        };
      }),
    };
  };

  // Load saved records from IndexedDB on first mount.
  useEffect(() => {
    let cancelled = false;
    loadRecords().then((saved) => {
      if (cancelled) return;
      if (saved && Array.isArray(saved) && saved.length > 0) {
        const migrated = saved.reduce((acc, r) => {
          try {
            acc.push(migrateRecord(r));
          } catch (e) {
            console.error('Failed to migrate record, skipping:', r.id, e);
          }
          return acc;
        }, []);
        setRecords(migrated.length > 0 ? migrated : saved);
      } else {
        // First run / nothing saved yet — seed with a sample record.
        const sample = newQARecord({
          status: 'completed',
          siteInfo: {
            client: 'Acme Property Group',
            site: 'Bishopsgate Tower',
            address: '150 Bishopsgate, London EC2M 4AT',
            technicians: 'J. Carter, M. Osei',
            lastService: '2026-06-02',
            inspector: 'R. Allen',
            date: '2026-06-09',
          },
        });
        const z = newZone('Reception');
        z.rating = 'Good';
        sample.zones = [z];
        setRecords([sample]);
      }
      setLoaded(true);
    });
    return () => { cancelled = true; };
  }, []);

  // Persist to IndexedDB whenever records change (after initial load).
  useEffect(() => {
    if (!loaded) return;
    saveRecords(records);
  }, [records, loaded]);

  const openRecord = (id) => {
    const record = records.find((r) => r.id === id);
    if (!record) return;
    if (record.module === 'qa') setView({ screen: 'qa', id });
    else if (record.module === 'sa') setView({ screen: 'sa', id });
    else setView({ screen: 'stub', module: record.module });
  };

  const newQA = () => {
    const record = newQARecord({ status: 'scheduled' });
    setRecords((prev) => [...prev, record]);
    setView({ screen: 'qa', id: record.id });
  };

  const newSA = () => {
    const record = newSARecord({ status: 'scheduled' });
    setRecords((prev) => [...prev, record]);
    setView({ screen: 'sa', id: record.id });
  };

  const updateRecord = (id, updated) => {
    setRecords((prev) => prev.map((r) => (r.id === id ? updated : r)));
  };

  const deleteRecord = (id, siteName, status) => {
    const label = status === 'completed' ? 'completed' : status === 'in_progress' ? 'in-progress' : 'scheduled';
    if (!window.confirm(`Delete this ${label} assessment for "${siteName}"? This can't be undone.`)) return;
    setRecords((prev) => prev.filter((r) => r.id !== id));
  };

  if (!loaded) {
    return (
      <div className="min-h-screen bg-[#F1EFE8] font-sans flex items-center justify-center">
        <p className="text-sm text-slate-400">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F1EFE8] font-sans md:max-w-md md:mx-auto md:border md:border-slate-200 md:my-4 md:rounded-2xl md:overflow-hidden">
      {view.screen === 'dashboard' && (
        <Dashboard
          records={records}
          onNewQA={newQA}
          onNewSA={newSA}
          onOpenPlantID={() => setView({ screen: 'plantid' })}
          onOpenRecord={openRecord}
          onOpenModuleStub={(key) => setView({ screen: 'stub', module: key })}
          onDeleteRecord={(id, siteName, status) => deleteRecord(id, siteName, status)}
          onImportRecords={(imported) => {
            const migrated = imported.map((r) => {
              try { return migrateRecord(r); } catch (e) { return r; }
            });
            setRecords((prev) => [...prev, ...migrated]);
          }}
        />
      )}
      {view.screen === 'qa' && (
        <QAFlow
          record={records.find((r) => r.id === view.id)}
          onChange={(updated) => updateRecord(view.id, updated)}
          onClose={() => setView({ screen: 'dashboard' })}
        />
      )}
      {view.screen === 'sa' && (
        <SAFlow
          record={records.find((r) => r.id === view.id)}
          onChange={(updated) => updateRecord(view.id, updated)}
          onClose={() => setView({ screen: 'dashboard' })}
        />
      )}
      {view.screen === 'plantid' && (
        <PlantIDFlow onClose={() => setView({ screen: 'dashboard' })} />
      )}
      {view.screen === 'stub' && (
        <ModuleStub moduleKey={view.module} onClose={() => setView({ screen: 'dashboard' })} />
      )}
    </div>
  );
}

