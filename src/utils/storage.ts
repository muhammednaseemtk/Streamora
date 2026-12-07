import type {
  ExportHistoryItem,
  OverlayProject,
  PreviewBackdropMode,
  UserSettings,
} from '../types/overlay';
import { createDefaultProject, DEFAULT_USER_SETTINGS } from '../data/templates';

const KEYS = {
  ACTIVE_PROJECT: 'streamfx_active_project_v1',
  SAVED_DESIGNS: 'streamfx_saved_designs_v1',
  EXPORT_HISTORY: 'streamfx_export_history_v1',
  SETTINGS: 'streamfx_settings_v1',
  BACKDROP: 'streamfx_preview_backdrop_v1',
} as const;

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function normalizeProject(saved: OverlayProject): OverlayProject {
  const base = createDefaultProject(saved.templateId || 'kick-classic', saved.name);
  return {
    ...base,
    ...saved,
    profile: { ...base.profile, ...saved.profile },
    username: {
      ...base.username,
      ...saved.username,
      offsetX: Number.isFinite(saved.username?.offsetX) ? saved.username.offsetX : 0,
      offsetY: Number.isFinite(saved.username?.offsetY) ? saved.username.offsetY : 0,
    },
    followers: { ...base.followers, ...saved.followers },
    followButton: { ...base.followButton, ...saved.followButton },
    subscribeButton: {
      ...base.subscribeButton,
      ...saved.subscribeButton,
      enabled: Boolean(saved.subscribeButton?.enabled),
      size: Number.isFinite(saved.subscribeButton?.size)
        ? saved.subscribeButton.size
        : base.subscribeButton.size,
      borderRadius: Number.isFinite(saved.subscribeButton?.borderRadius)
        ? saved.subscribeButton.borderRadius
        : base.subscribeButton.borderRadius,
      spacing: Number.isFinite(saved.subscribeButton?.spacing)
        ? saved.subscribeButton.spacing
        : base.subscribeButton.spacing,
    },
    alternating: {
      ...base.alternating,
      ...saved.alternating,
      enabled: Boolean(saved.alternating?.enabled),
      followDuration: Number.isFinite(saved.alternating?.followDuration)
        ? saved.alternating.followDuration
        : base.alternating.followDuration,
      subscribeDuration: Number.isFinite(saved.alternating?.subscribeDuration)
        ? saved.alternating.subscribeDuration
        : base.alternating.subscribeDuration,
      transitionDuration: Number.isFinite(saved.alternating?.transitionDuration)
        ? saved.alternating.transitionDuration
        : base.alternating.transitionDuration,
      loop:
        typeof saved.alternating?.loop === 'boolean'
          ? saved.alternating.loop
          : base.alternating.loop,
    },
    details: { ...base.details, ...saved.details },
    animation: {
      ...base.animation,
      ...saved.animation,
      effects: { ...base.animation.effects, ...saved.animation?.effects },
    },
    appearance: { ...base.appearance, ...saved.appearance },
  };
}

export function loadActiveProject(): OverlayProject {
  const saved = safeParse<OverlayProject | null>(
    localStorage.getItem(KEYS.ACTIVE_PROJECT),
    null
  );
  if (!saved || !saved.templateId) {
    return createDefaultProject();
  }
  return normalizeProject(saved);
}

export function saveActiveProject(project: OverlayProject): boolean {
  try {
    localStorage.setItem(KEYS.ACTIVE_PROJECT, JSON.stringify(project));
    return true;
  } catch {
    return false;
  }
}

export function loadSavedDesigns(): OverlayProject[] {
  const list = safeParse<OverlayProject[]>(
    localStorage.getItem(KEYS.SAVED_DESIGNS),
    []
  );
  return Array.isArray(list) ? list.map(normalizeProject) : [];
}

export function saveDesignsList(designs: OverlayProject[]): boolean {
  try {
    localStorage.setItem(KEYS.SAVED_DESIGNS, JSON.stringify(designs));
    return true;
  } catch {
    return false;
  }
}

export function loadExportHistory(): ExportHistoryItem[] {
  const items = safeParse<ExportHistoryItem[]>(
    localStorage.getItem(KEYS.EXPORT_HISTORY),
    []
  );
  if (!Array.isArray(items)) return [];
  // Drop stale blob URLs from previous sessions
  return items.map((item) => ({ ...item, downloadUrl: undefined }));
}

export function saveExportHistory(items: ExportHistoryItem[]): boolean {
  try {
    const serializable = items.slice(0, 40).map(({ downloadUrl: _url, ...rest }) => rest);
    localStorage.setItem(KEYS.EXPORT_HISTORY, JSON.stringify(serializable));
    return true;
  } catch {
    return false;
  }
}

export function loadUserSettings(): UserSettings {
  const saved = safeParse<Partial<UserSettings> | null>(
    localStorage.getItem(KEYS.SETTINGS),
    null
  );
  return { ...DEFAULT_USER_SETTINGS, ...(saved ?? {}) };
}

export function saveUserSettings(settings: UserSettings): boolean {
  try {
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function loadBackdropPreference(): {
  mode: PreviewBackdropMode;
  customColor: string;
} {
  return safeParse(localStorage.getItem(KEYS.BACKDROP), {
    mode: 'checkerboard' as PreviewBackdropMode,
    customColor: '#1E293B',
  });
}

export function saveBackdropPreference(pref: {
  mode: PreviewBackdropMode;
  customColor: string;
}): void {
  try {
    localStorage.setItem(KEYS.BACKDROP, JSON.stringify(pref));
  } catch {
    // ignore
  }
}

export function clearAllStoredData(): void {
  Object.values(KEYS).forEach((key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  });
}
