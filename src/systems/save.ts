import type {
  DanmakuReplayRecord,
  DanmakuSaveData,
  DifficultyId,
  Locale,
  PlayableGirlId,
  ReplayInputEvent,
  ShotTypeId,
} from '../types/danmaku';

export const SAVE_STORAGE_KEY = 'pantheon_danmaku_save_v1';
export const SAVE_VERSION = 1;
export const MAX_SAVED_REPLAYS = 12;

// Public OAuth2 Web Client ID (PKCE / browser GIS implicit token flow — NEVER embed a client_secret!)
export const DEFAULT_GOOGLE_CLIENT_ID =
  '963564688649-l5ts761tpkccsi848hvdqppch5mnv7qo.apps.googleusercontent.com';

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';
const SAVE_FILENAME = 'pantheon-danmaku-save.json';

export type CloudSyncStatus =
  | 'idle'
  | 'loading'
  | 'connected'
  | 'uploading'
  | 'downloading'
  | 'success'
  | 'error';

const VALID_DIFFICULTIES: DifficultyId[] = [
  'easy',
  'normal',
  'hard',
  'lunatic',
];
const VALID_LOCALES: Locale[] = ['zh-TW', 'en', 'ja'];
const VALID_GIRL_IDS: PlayableGirlId[] = ['gemini', 'chatgpt', 'claude'];
const VALID_SHOT_TYPES: ShotTypeId[] = ['A', 'B'];
const MAX_REPLAY_EVENTS = 120_000;

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function nonNegInt(val: unknown): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.floor(num);
}

function clampStageReached(val: unknown): 1 | 2 | 3 | 4 | 5 {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return 1;
  return Math.max(1, Math.min(5, Math.floor(num))) as 1 | 2 | 3 | 4 | 5;
}

function clampStageCleared(val: unknown): 0 | 1 | 2 | 3 | 4 | 5 {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(5, Math.floor(num))) as 0 | 1 | 2 | 3 | 4 | 5;
}

function sanitizeReplayRecord(raw: unknown): DanmakuReplayRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  if (!id) return null;

  const characterId = VALID_GIRL_IDS.includes(obj.characterId as PlayableGirlId)
    ? (obj.characterId as PlayableGirlId)
    : 'gemini';
  const shotType = VALID_SHOT_TYPES.includes(obj.shotType as ShotTypeId)
    ? (obj.shotType as ShotTypeId)
    : 'A';
  const difficulty = VALID_DIFFICULTIES.includes(obj.difficulty as DifficultyId)
    ? (obj.difficulty as DifficultyId)
    : 'normal';

  const stageStart = clampStageReached(obj.stageStart);
  const stageReached = Math.max(
    stageStart,
    clampStageReached(obj.stageReached),
  ) as 1 | 2 | 3 | 4 | 5;

  const rawSeed = typeof obj.seed === 'number' ? obj.seed : Number(obj.seed);
  const seed = Number.isFinite(rawSeed) ? (Math.floor(rawSeed) >>> 0) || 1337 : 1337;

  const events: ReplayInputEvent[] = [];
  if (Array.isArray(obj.events)) {
    const limit = Math.min(obj.events.length, MAX_REPLAY_EVENTS);
    for (let i = 0; i < limit; i++) {
      const ev = obj.events[i];
      if (!ev || typeof ev !== 'object') continue;
      const eObj = ev as Record<string, unknown>;
      events.push({
        f: nonNegInt(eObj.f),
        mask: nonNegInt(eObj.mask) & 0xff,
      });
    }
  }

  return {
    id,
    savedAt: nonNegInt(obj.savedAt) || Date.now(),
    characterId,
    shotType,
    difficulty,
    stageStart,
    stageReached,
    score: nonNegInt(obj.score),
    cleared: Boolean(obj.cleared),
    seed,
    durationFrames: nonNegInt(obj.durationFrames),
    events,
  };
}

function sanitizeReplays(raw: unknown): DanmakuReplayRecord[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, DanmakuReplayRecord>();
  for (const item of raw) {
    const clean = sanitizeReplayRecord(item);
    if (!clean) continue;
    const prev = byId.get(clean.id);
    if (!prev || clean.savedAt >= prev.savedAt) {
      byId.set(clean.id, clean);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => b.savedAt - a.savedAt)
    .slice(0, MAX_SAVED_REPLAYS);
}

export function createDefaultSave(): DanmakuSaveData {
  return {
    version: SAVE_VERSION,
    updatedAt: Date.now(),
    hiScores: {},
    clears: {},
    capturedSpells: {},
    highestStageReached: 1,
    highestStageCleared: 0,
    exCleared: 0,
    replays: [],
    settings: {
      locale: 'zh-TW',
      muted: false,
      volume: 0.65,
      bgmMuted: false,
      bgmVolume: 0.45,
      autoFire: true,
      playerBulletAlpha: 0.42,
    },
  };
}

export function sanitizeDanmakuSave(raw: unknown): DanmakuSaveData {
  const fallback = createDefaultSave();
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }

  const obj = raw as Record<string, unknown>;
  const hiScores: Partial<Record<DifficultyId, number>> = {};
  const clears: Partial<Record<DifficultyId, number>> = {};
  const capturedSpells: Record<string, number> = {};

  if (obj.hiScores && typeof obj.hiScores === 'object') {
    const src = obj.hiScores as Record<string, unknown>;
    for (const diff of VALID_DIFFICULTIES) {
      const val = nonNegInt(src[diff]);
      if (val > 0) hiScores[diff] = val;
    }
  }

  if (obj.clears && typeof obj.clears === 'object') {
    const src = obj.clears as Record<string, unknown>;
    for (const diff of VALID_DIFFICULTIES) {
      const val = nonNegInt(src[diff]);
      if (val > 0) clears[diff] = val;
    }
  }

  if (obj.capturedSpells && typeof obj.capturedSpells === 'object') {
    const src = obj.capturedSpells as Record<string, unknown>;
    for (const [spellId, count] of Object.entries(src)) {
      const cleanId = spellId.trim();
      const val = nonNegInt(count);
      if (cleanId && val > 0) {
        capturedSpells[cleanId] = val;
      }
    }
  }

  const hasAnyClear = Object.values(clears).some((v) => (v ?? 0) > 0);
  let highestStageCleared = clampStageCleared(obj.highestStageCleared);
  if (hasAnyClear) {
    highestStageCleared = 5;
  }
  let highestStageReached = clampStageReached(obj.highestStageReached);
  if (highestStageCleared > highestStageReached) {
    highestStageReached = highestStageCleared as 1 | 2 | 3 | 4 | 5;
  }

  const replays = sanitizeReplays(obj.replays);

  const rawSettings =
    obj.settings && typeof obj.settings === 'object'
      ? (obj.settings as Record<string, unknown>)
      : {};

  const locale = VALID_LOCALES.includes(rawSettings.locale as Locale)
    ? (rawSettings.locale as Locale)
    : fallback.settings.locale;

  return {
    version: SAVE_VERSION,
    updatedAt: nonNegInt(obj.updatedAt) || Date.now(),
    hiScores,
    clears,
    capturedSpells,
    highestStageReached,
    highestStageCleared,
    exCleared: nonNegInt(obj.exCleared),
    replays,
    settings: {
      locale,
      muted: Boolean(rawSettings.muted),
      volume: clampNum(rawSettings.volume, 0, 1, fallback.settings.volume),
      bgmMuted: Boolean(rawSettings.bgmMuted),
      bgmVolume: clampNum(
        rawSettings.bgmVolume,
        0,
        1,
        fallback.settings.bgmVolume,
      ),
      autoFire:
        rawSettings.autoFire === undefined
          ? fallback.settings.autoFire
          : Boolean(rawSettings.autoFire),
      playerBulletAlpha: clampNum(
        rawSettings.playerBulletAlpha,
        0.15,
        1,
        fallback.settings.playerBulletAlpha,
      ),
    },
  };
}

export function loadDanmakuSave(): DanmakuSaveData {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultSave();
  }
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createDefaultSave();
    return sanitizeDanmakuSave(JSON.parse(raw));
  } catch {
    return createDefaultSave();
  }
}

export function saveDanmakuSave(save: DanmakuSaveData): DanmakuSaveData {
  const sanitized = sanitizeDanmakuSave({
    ...save,
    updatedAt: save.updatedAt || Date.now(),
  });
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignore storage quota / private mode failures gracefully
    }
  }
  return sanitized;
}

export function exportDanmakuSaveJson(save: DanmakuSaveData): string {
  return JSON.stringify(sanitizeDanmakuSave(save), null, 2);
}

export function importDanmakuSaveJson(
  raw: string,
): { ok: true; save: DanmakuSaveData } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Save JSON must be an object.' };
    }
    return { ok: true, save: sanitizeDanmakuSave(parsed) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid JSON format.',
    };
  }
}

export function mergeDanmakuSaves(
  local: DanmakuSaveData,
  remote: DanmakuSaveData,
): DanmakuSaveData {
  const a = sanitizeDanmakuSave(local);
  const b = sanitizeDanmakuSave(remote);

  const hiScores: Partial<Record<DifficultyId, number>> = {};
  const clears: Partial<Record<DifficultyId, number>> = {};

  for (const diff of VALID_DIFFICULTIES) {
    const bestScore = Math.max(a.hiScores[diff] ?? 0, b.hiScores[diff] ?? 0);
    if (bestScore > 0) hiScores[diff] = bestScore;

    const bestClears = Math.max(a.clears[diff] ?? 0, b.clears[diff] ?? 0);
    if (bestClears > 0) clears[diff] = bestClears;
  }

  const capturedSpells: Record<string, number> = { ...a.capturedSpells };
  for (const [spellId, count] of Object.entries(b.capturedSpells)) {
    capturedSpells[spellId] = Math.max(capturedSpells[spellId] ?? 0, count);
  }

  const newerSettings = b.updatedAt > a.updatedAt ? b.settings : a.settings;

  const highestStageCleared = Math.max(
    a.highestStageCleared ?? 0,
    b.highestStageCleared ?? 0,
  ) as 0 | 1 | 2 | 3 | 4 | 5;
  const highestStageReached = Math.max(
    a.highestStageReached ?? 1,
    b.highestStageReached ?? 1,
    highestStageCleared,
  ) as 1 | 2 | 3 | 4 | 5;

  const replays = sanitizeReplays([...(a.replays ?? []), ...(b.replays ?? [])]);

  return {
    version: SAVE_VERSION,
    updatedAt: Math.max(a.updatedAt, b.updatedAt, Date.now()),
    hiScores,
    clears,
    capturedSpells,
    highestStageReached,
    highestStageCleared,
    exCleared: Math.max(a.exCleared ?? 0, b.exCleared ?? 0),
    replays,
    settings: { ...newerSettings },
  };
}

export function isExStageUnlocked(save: DanmakuSaveData): boolean {
  const anyDifficultyClear = Object.values(save.clears ?? {}).some(
    (count) => (count ?? 0) > 0,
  );
  return anyDifficultyClear || (save.highestStageCleared ?? 0) >= 5;
}

export function recordRunResult(
  save: DanmakuSaveData,
  result: {
    difficulty: DifficultyId;
    score: number;
    cleared?: boolean;
    capturedSpells?: string[];
    isExtra?: boolean;
  },
): DanmakuSaveData {
  const next = sanitizeDanmakuSave(save);
  const prevHi = next.hiScores[result.difficulty] ?? 0;
  if (result.score > prevHi) {
    next.hiScores[result.difficulty] = Math.floor(result.score);
  }
  if (result.cleared) {
    if (result.isExtra) {
      next.exCleared = (next.exCleared ?? 0) + 1;
    } else {
      next.clears[result.difficulty] = (next.clears[result.difficulty] ?? 0) + 1;
      next.highestStageReached = 5;
      next.highestStageCleared = 5;
    }
  }
  if (result.capturedSpells && result.capturedSpells.length > 0) {
    for (const spellId of result.capturedSpells) {
      if (spellId) {
        next.capturedSpells[spellId] = (next.capturedSpells[spellId] ?? 0) + 1;
      }
    }
  }
  next.updatedAt = Date.now();
  return saveDanmakuSave(next);
}

export function recordStageProgress(
  save: DanmakuSaveData,
  reached: number,
  cleared: number,
): DanmakuSaveData {
  const next = sanitizeDanmakuSave(save);
  const prevReached = next.highestStageReached ?? 1;
  const prevCleared = next.highestStageCleared ?? 0;
  const clampedCleared = Math.max(
    prevCleared,
    clampStageCleared(cleared),
  ) as 0 | 1 | 2 | 3 | 4 | 5;
  const clampedReached = Math.max(
    prevReached,
    clampStageReached(reached),
    clampedCleared,
  ) as 1 | 2 | 3 | 4 | 5;

  if (clampedReached === prevReached && clampedCleared === prevCleared) {
    return next;
  }

  next.highestStageReached = clampedReached;
  next.highestStageCleared = clampedCleared;
  next.updatedAt = Date.now();
  return saveDanmakuSave(next);
}

export function addSavedReplay(
  save: DanmakuSaveData,
  replay: DanmakuReplayRecord,
): DanmakuSaveData {
  const next = sanitizeDanmakuSave(save);
  const clean = sanitizeReplayRecord(replay);
  if (!clean) return next;

  const filtered = (next.replays ?? []).filter((r) => r.id !== clean.id);
  next.replays = [clean, ...filtered]
    .sort((a, b) => b.savedAt - a.savedAt)
    .slice(0, MAX_SAVED_REPLAYS);
  next.updatedAt = Date.now();
  return saveDanmakuSave(next);
}

export function deleteSavedReplay(
  save: DanmakuSaveData,
  id: string,
): DanmakuSaveData {
  const next = sanitizeDanmakuSave(save);
  const before = next.replays ?? [];
  const after = before.filter((r) => r.id !== id);
  if (after.length === before.length) {
    return next;
  }
  next.replays = after;
  next.updatedAt = Date.now();
  return saveDanmakuSave(next);
}

// ===========================================================================
// Google Drive `drive.appdata` 1-Click Cloud Save
// ===========================================================================

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (config?: { prompt?: string }) => void;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: GoogleTokenResponse) => void;
    error_callback?: (err: { type?: string; message?: string }) => void;
  }) => GoogleTokenClient;
  revoke?: (token: string, done?: () => void) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOAuth2;
      };
    };
  }
}

let gisLoadPromise: Promise<void> | null = null;

export function resolveGoogleClientId(override?: string | null): string {
  const trimmed = override?.trim();
  return trimmed ? trimmed : DEFAULT_GOOGLE_CLIENT_ID;
}

export function loadGisScript(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(
      new Error('Google Identity Services requires a browser environment.'),
    );
  }

  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }

  if (gisLoadPromise) {
    return gisLoadPromise;
  }

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GIS_SCRIPT_URL}"]`,
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          gisLoadPromise = null;
          reject(new Error('Failed to load Google Identity Services script.'));
        },
        { once: true },
      );
      return;
    }

    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.accounts?.oauth2) {
        resolve();
      } else {
        gisLoadPromise = null;
        reject(
          new Error(
            'Google Identity Services loaded but oauth2 client is unavailable.',
          ),
        );
      }
    };
    script.onerror = () => {
      gisLoadPromise = null;
      reject(
        new Error(
          'Unable to load Google Identity Services. Check network or ad-blocker settings.',
        ),
      );
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

export async function requestDriveToken(
  clientId?: string,
  options?: { prompt?: '' | 'consent' | 'select_account' },
): Promise<string> {
  const resolvedId = resolveGoogleClientId(clientId);
  if (!resolvedId) {
    throw new Error('Google OAuth Web Client ID is missing.');
  }

  await loadGisScript();

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google OAuth2 client failed to initialize.');
  }

  return new Promise<string>((resolve, reject) => {
    try {
      const tokenClient = oauth2.initTokenClient({
        client_id: resolvedId,
        scope: DRIVE_SCOPE,
        callback: (response) => {
          if (response.error) {
            reject(
              new Error(
                response.error_description ||
                  `Google OAuth error: ${response.error}`,
              ),
            );
            return;
          }
          if (!response.access_token) {
            reject(new Error('No access token returned by Google OAuth.'));
            return;
          }
          resolve(response.access_token);
        },
        error_callback: (err) => {
          reject(
            new Error(
              err?.message ||
                `Google Sign-In popup closed or failed (${err?.type ?? 'unknown'}).`,
            ),
          );
        },
      });

      tokenClient.requestAccessToken({ prompt: options?.prompt ?? '' });
    } catch (err) {
      reject(
        err instanceof Error
          ? err
          : new Error('Failed to launch Google OAuth sign-in.'),
      );
    }
  });
}

export function revokeDriveToken(accessToken: string): Promise<void> {
  return new Promise<void>((resolve) => {
    const revoke = window.google?.accounts?.oauth2?.revoke;
    if (!accessToken || !revoke) {
      resolve();
      return;
    }
    try {
      revoke(accessToken, () => resolve());
    } catch {
      resolve();
    }
  });
}

async function findCloudSaveFileId(accessToken: string): Promise<string | null> {
  const query = encodeURIComponent(
    `name='${SAVE_FILENAME}' and trashed=false`,
  );
  const url = `${DRIVE_FILES_API}?spaces=appDataFolder&fields=files(id,name,modifiedTime)&q=${query}&pageSize=5`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    if (response.status === 401) {
      throw new Error('Google Drive token expired. Please reconnect.');
    }
    throw new Error(
      `Drive lookup failed (${response.status}): ${detail || response.statusText}`,
    );
  }

  const data = (await response.json()) as {
    files?: Array<{ id?: string; modifiedTime?: string }>;
  };

  if (!data.files || data.files.length === 0) {
    return null;
  }

  const sorted = [...data.files].sort((a, b) =>
    (b.modifiedTime ?? '').localeCompare(a.modifiedTime ?? ''),
  );
  return sorted[0]?.id ?? null;
}

export async function uploadSaveToDrive(
  accessToken: string,
  save: DanmakuSaveData,
): Promise<{ fileId: string; syncedAt: number }> {
  if (!accessToken) {
    throw new Error('Not connected to Google Drive.');
  }

  const existingFileId = await findCloudSaveFileId(accessToken);
  const syncedAt = Date.now();
  const payload = exportDanmakuSaveJson({ ...save, updatedAt: syncedAt });

  if (existingFileId) {
    const patchUrl = `${DRIVE_UPLOAD_API}/${encodeURIComponent(existingFileId)}?uploadType=media`;
    const res = await fetch(patchUrl, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: payload,
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error(
        `Drive upload failed (${res.status}): ${detail || res.statusText}`,
      );
    }

    const updated = (await res.json()) as { id?: string };
    return { fileId: updated.id ?? existingFileId, syncedAt };
  }

  const boundary = `pantheon_danmaku_boundary_${Date.now()}`;
  const metadata = JSON.stringify({
    name: SAVE_FILENAME,
    parents: ['appDataFolder'],
    mimeType: 'application/json',
  });

  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    metadata,
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    payload,
    `--${boundary}--`,
  ].join('\r\n');

  const createRes = await fetch(
    `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    },
  );

  if (!createRes.ok) {
    const detail = await createRes.text().catch(() => '');
    throw new Error(
      `Drive file creation failed (${createRes.status}): ${detail || createRes.statusText}`,
    );
  }

  const created = (await createRes.json()) as { id?: string };
  if (!created.id) {
    throw new Error('Google Drive did not return a file ID after upload.');
  }

  return { fileId: created.id, syncedAt };
}

export async function downloadSaveFromDrive(
  accessToken: string,
): Promise<{ save: DanmakuSaveData | null; fileId: string | null }> {
  if (!accessToken) {
    throw new Error('Not connected to Google Drive.');
  }

  const fileId = await findCloudSaveFileId(accessToken);
  if (!fileId) {
    return { save: null, fileId: null };
  }

  const res = await fetch(
    `${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?alt=media`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    if (res.status === 401) {
      throw new Error('Google Drive token expired. Please reconnect.');
    }
    throw new Error(
      `Drive download failed (${res.status}): ${detail || res.statusText}`,
    );
  }

  const raw = await res.text();
  const parsed = importDanmakuSaveJson(raw);
  if (!parsed.ok) {
    throw new Error(`Cloud save file is corrupted: ${parsed.error}`);
  }

  return { save: parsed.save, fileId };
}

export async function syncSaveWithDrive(
  accessToken: string,
  localSave: DanmakuSaveData,
): Promise<{
  save: DanmakuSaveData;
  fileId: string;
  syncedAt: number;
  hadRemote: boolean;
}> {
  const { save: remoteSave } = await downloadSaveFromDrive(accessToken);
  const merged = remoteSave
    ? mergeDanmakuSaves(localSave, remoteSave)
    : sanitizeDanmakuSave(localSave);
  const savedLocal = saveDanmakuSave(merged);
  const uploaded = await uploadSaveToDrive(accessToken, savedLocal);
  return {
    save: savedLocal,
    fileId: uploaded.fileId,
    syncedAt: uploaded.syncedAt,
    hadRemote: remoteSave !== null,
  };
}
