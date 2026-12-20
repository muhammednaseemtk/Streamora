import type {
  IntroExportHistoryItem,
  IntroProject,
  TimelineTrackConfig,
} from '../types/intro';
import { createDefaultIntroProject } from '../data/introTemplates';

const INTRO_KEYS = {
  ACTIVE_PROJECT: 'streamora_intro_active_project_v1',
  SAVED_PROJECTS: 'streamora_intro_saved_projects_v1',
  EXPORT_HISTORY: 'streamora_intro_export_history_v1',
} as const;

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function normalizeIntroProject(saved: IntroProject): IntroProject {
  const base = createDefaultIntroProject(
    saved.templateId || 'neon-green-gaming',
    saved.name
  );
  const timelineMap = new Map<string, TimelineTrackConfig>();
  for (const t of base.timeline) timelineMap.set(t.id, t);
  if (Array.isArray(saved.timeline)) {
    for (const t of saved.timeline) {
      const existing = timelineMap.get(t.id);
      if (existing) {
        timelineMap.set(t.id, { ...existing, ...t });
      }
    }
  }

  return {
    ...base,
    ...saved,
    duration:
      Number.isFinite(saved.duration) && saved.duration >= 1
        ? saved.duration
        : base.duration,
    branding: {
      ...base.branding,
      ...saved.branding,
      socials: {
        ...base.branding.socials,
        ...saved.branding?.socials,
      },
    },
    logo: {
      ...base.logo,
      ...saved.logo,
      animation: {
        ...base.logo.animation,
        ...saved.logo?.animation,
      },
    },
    texts: {
      mainTitle: {
        ...base.texts.mainTitle,
        ...saved.texts?.mainTitle,
        animation: {
          ...base.texts.mainTitle.animation,
          ...saved.texts?.mainTitle?.animation,
        },
      },
      subtitle: {
        ...base.texts.subtitle,
        ...saved.texts?.subtitle,
        animation: {
          ...base.texts.subtitle.animation,
          ...saved.texts?.subtitle?.animation,
        },
      },
      additionalText: {
        ...base.texts.additionalText,
        ...saved.texts?.additionalText,
        animation: {
          ...base.texts.additionalText.animation,
          ...saved.texts?.additionalText?.animation,
        },
      },
      socialText: {
        ...base.texts.socialText,
        ...saved.texts?.socialText,
        animation: {
          ...base.texts.socialText.animation,
          ...saved.texts?.socialText?.animation,
        },
      },
    },
    effects: {
      ...base.effects,
      ...saved.effects,
    },
    background: {
      ...base.background,
      ...saved.background,
    },
    audio: {
      ...base.audio,
      ...saved.audio,
      music: {
        ...base.audio.music,
        ...saved.audio?.music,
      },
      sfx: Array.isArray(saved.audio?.sfx) ? saved.audio.sfx : base.audio.sfx,
    },
    timeline: Array.from(timelineMap.values()),
  };
}

export function loadActiveIntroProject(): IntroProject {
  if (typeof localStorage === 'undefined') {
    return createDefaultIntroProject();
  }
  const saved = safeParse<IntroProject | null>(
    localStorage.getItem(INTRO_KEYS.ACTIVE_PROJECT),
    null
  );
  if (!saved || !saved.templateId) {
    return createDefaultIntroProject();
  }
  return normalizeIntroProject(saved);
}

export function saveActiveIntroProject(project: IntroProject): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(INTRO_KEYS.ACTIVE_PROJECT, JSON.stringify(project));
    return true;
  } catch {
    return false;
  }
}

export function loadSavedIntroProjects(): IntroProject[] {
  if (typeof localStorage === 'undefined') return [];
  const list = safeParse<IntroProject[]>(
    localStorage.getItem(INTRO_KEYS.SAVED_PROJECTS),
    []
  );
  return Array.isArray(list) ? list.map(normalizeIntroProject) : [];
}

export function saveIntroProjectsList(projects: IntroProject[]): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(INTRO_KEYS.SAVED_PROJECTS, JSON.stringify(projects));
    return true;
  } catch {
    return false;
  }
}

export function loadIntroExportHistory(): IntroExportHistoryItem[] {
  if (typeof localStorage === 'undefined') return [];
  const list = safeParse<IntroExportHistoryItem[]>(
    localStorage.getItem(INTRO_KEYS.EXPORT_HISTORY),
    []
  );
  return Array.isArray(list) ? list : [];
}

export function saveIntroExportHistory(
  history: IntroExportHistoryItem[]
): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(
      INTRO_KEYS.EXPORT_HISTORY,
      JSON.stringify(history.slice(0, 50))
    );
    return true;
  } catch {
    return false;
  }
}

export function clearIntroStoredData(): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(INTRO_KEYS.ACTIVE_PROJECT);
  localStorage.removeItem(INTRO_KEYS.SAVED_PROJECTS);
  localStorage.removeItem(INTRO_KEYS.EXPORT_HISTORY);
}
