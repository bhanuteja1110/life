import type {
  ReminderCategory,
  ReminderItem,
  ReminderLinkedEntityType,
  RoutineItem,
  Weekday,
} from "@/types";

export interface PushEnvironment {
  isIOS: boolean;
  isStandalone: boolean;
  isSecureContext: boolean;
  supportsServiceWorker: boolean;
  supportsPushManager: boolean;
  supportsNotifications: boolean;
  permission: NotificationPermission | "unsupported";
  timezone: string;
  iosInstallRequired: boolean;
  canSubscribe: boolean;
  platform: "ios_pwa" | "web";
}

export interface ServerReminderPayload {
  clientReminderId: string;
  title: string;
  body: string;
  category: ReminderCategory;
  frequency: "daily" | "weekly";
  timeHHMM: string;
  daysOfWeek: Weekday[];
  targetPath: string;
  targetEntityType: ReminderLinkedEntityType | null;
  targetEntityId: string | null;
  enabled: boolean;
}

export interface RecentDeliveryLog {
  id: string;
  title: string;
  status: string;
  http_status: number | null;
  error_message: string | null;
  sent_at: string | null;
  created_at: string;
}

export interface PushServerStatus {
  configured: boolean;
  subscribed: boolean;
  isActive: boolean;
  timezone?: string;
  platform?: string;
  lastSuccessAt?: string | null;
  lastError?: string | null;
  syncedReminderCount: number;
  recentDeliveries: RecentDeliveryLog[];
  error?: string;
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";
const ENV_VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

export function isPushBackendConfigured(): boolean {
  return Boolean(SUPABASE_URL && ENV_VAPID_PUBLIC_KEY);
}

function getPushManageUrl(): string {
  return `${SUPABASE_URL.replace(/\/+$/, "")}/functions/v1/push-manage`;
}

export function detectLocalTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function detectPushEnvironment(): PushEnvironment {
  if (typeof window === "undefined") {
    return {
      isIOS: false,
      isStandalone: false,
      isSecureContext: false,
      supportsServiceWorker: false,
      supportsPushManager: false,
      supportsNotifications: false,
      permission: "unsupported",
      timezone: "UTC",
      iosInstallRequired: false,
      canSubscribe: false,
      platform: "web",
    };
  }

  const ua = navigator.userAgent || "";
  const isIOS =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const isSecureContext = window.isSecureContext === true;
  const supportsServiceWorker = "serviceWorker" in navigator;
  const supportsPushManager = "PushManager" in window;
  const supportsNotifications = "Notification" in window;
  const permission: NotificationPermission | "unsupported" = supportsNotifications
    ? Notification.permission
    : "unsupported";
  const iosInstallRequired = isIOS && !isStandalone;
  const canSubscribe =
    isSecureContext &&
    supportsServiceWorker &&
    supportsPushManager &&
    supportsNotifications &&
    !iosInstallRequired;

  return {
    isIOS,
    isStandalone,
    isSecureContext,
    supportsServiceWorker,
    supportsPushManager,
    supportsNotifications,
    permission,
    timezone: detectLocalTimezone(),
    iosInstallRequired,
    canSubscribe,
    platform: isIOS && isStandalone ? "ios_pwa" : "web",
  };
}

export function generateDeviceId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // RFC 4122 v4 fallback
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function generateDeviceToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function resolveReminderTarget(reminder: {
  category: ReminderCategory;
  title: string;
  linkedEntityType?: ReminderLinkedEntityType;
  linkedEntityId?: string;
}): {
  targetPath: string;
  targetEntityType: ReminderLinkedEntityType;
  targetEntityId: string | null;
} {
  const params = new URLSearchParams();
  params.set("fromNotification", "1");
  params.set("category", reminder.category);
  params.set("title", reminder.title);

  if (reminder.linkedEntityType && reminder.linkedEntityId) {
    params.set("entityType", reminder.linkedEntityType);
    params.set("entityId", reminder.linkedEntityId);
    if (reminder.linkedEntityType === "habit") {
      return {
        targetPath: `/habits?${params.toString()}`,
        targetEntityType: "habit",
        targetEntityId: reminder.linkedEntityId,
      };
    }
    return {
      targetPath: `/?${params.toString()}`,
      targetEntityType: reminder.linkedEntityType,
      targetEntityId: reminder.linkedEntityId,
    };
  }

  switch (reminder.category) {
    case "water":
      params.set("tab", "water");
      params.set("entityType", "water");
      return {
        targetPath: `/activity?${params.toString()}`,
        targetEntityType: "water",
        targetEntityId: null,
      };
    case "walking":
    case "exercise":
      params.set("tab", "fitness");
      params.set("entityType", "activity");
      return {
        targetPath: `/activity?${params.toString()}`,
        targetEntityType: "activity",
        targetEntityId: null,
      };
    case "meditation":
      params.set("tab", "meditation");
      params.set("entityType", "meditation");
      return {
        targetPath: `/activity?${params.toString()}`,
        targetEntityType: "meditation",
        targetEntityId: null,
      };
    case "sleep":
      params.set("tab", "sleep");
      params.set("entityType", "sleep");
      return {
        targetPath: `/activity?${params.toString()}`,
        targetEntityType: "sleep",
        targetEntityId: null,
      };
    case "habit":
      params.set("entityType", "habit");
      return {
        targetPath: `/habits?${params.toString()}`,
        targetEntityType: "habit",
        targetEntityId: null,
      };
    case "study":
    case "work":
      params.set("entityType", "task");
      return {
        targetPath: `/?${params.toString()}`,
        targetEntityType: "task",
        targetEntityId: null,
      };
    default:
      params.set("entityType", "reminder");
      return {
        targetPath: `/?${params.toString()}`,
        targetEntityType: "reminder",
        targetEntityId: null,
      };
  }
}

function routineCategoryToReminderCategory(category: RoutineItem["category"]): ReminderCategory {
  switch (category) {
    case "morning":
      return "wakeup";
    case "hydration":
      return "water";
    case "fitness":
      return "exercise";
    case "meditation":
      return "meditation";
    case "study":
      return "study";
    case "work":
      return "work";
    case "sleep":
    case "evening":
      return "sleep";
    default:
      return "custom";
  }
}

function routineRepeatDays(routine: RoutineItem): Weekday[] {
  if (routine.repeatType === "daily") return [0, 1, 2, 3, 4, 5, 6];
  if (routine.repeatType === "weekdays") return [1, 2, 3, 4, 5];
  if (routine.repeatType === "weekends") return [0, 6];
  return routine.customDays.length > 0 ? routine.customDays : [0, 1, 2, 3, 4, 5, 6];
}

/**
 * Serializes ONLY minimal reminder scheduling fields for server delivery.
 * No water totals, sleep durations, workouts, or health history are ever sent.
 */
export function buildServerReminderPayloads(
  reminders: ReminderItem[],
  routines: RoutineItem[]
): ServerReminderPayload[] {
  const list: ServerReminderPayload[] = [];

  for (const rem of reminders) {
    if (!rem.days || rem.days.length === 0) continue;
    const target = resolveReminderTarget(rem);
    const freq = rem.frequency ?? (rem.days.length === 7 ? "daily" : "weekly");
    list.push({
      clientReminderId: rem.id,
      title: rem.title,
      body: rem.message?.trim() || rem.title,
      category: rem.category,
      frequency: freq,
      timeHHMM: rem.time,
      daysOfWeek: rem.days,
      targetPath: target.targetPath,
      targetEntityType: target.targetEntityType,
      targetEntityId: target.targetEntityId,
      enabled: rem.enabled,
    });
  }

  for (const rtn of routines) {
    if (!rtn.reminderEnabled) continue;
    const days = routineRepeatDays(rtn);
    const remCat = routineCategoryToReminderCategory(rtn.category);
    const target = resolveReminderTarget({
      category: remCat,
      title: rtn.title,
      linkedEntityType: "routine",
      linkedEntityId: rtn.id,
    });
    list.push({
      clientReminderId: `routine__${rtn.id}`,
      title: rtn.title,
      body: rtn.description?.trim() || `Scheduled routine: ${rtn.title}`,
      category: remCat,
      frequency: days.length === 7 ? "daily" : "weekly",
      timeHHMM: rtn.reminderTime || rtn.startTime,
      daysOfWeek: days,
      targetPath: target.targetPath,
      targetEntityType: "routine",
      targetEntityId: rtn.id,
      enabled: rtn.isActive && rtn.reminderEnabled,
    });
  }

  return list;
}

async function callPushManage<T extends Record<string, unknown>>(
  deviceToken: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; status: number; data: T }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "x-device-token": deviceToken,
  };
  if (SUPABASE_PUBLISHABLE_KEY) {
    headers.apikey = SUPABASE_PUBLISHABLE_KEY;
  }

  const res = await fetch(getPushManageUrl(), {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, data };
}

export async function subscribeDeviceToPush(params: {
  deviceId: string;
  deviceToken: string;
  reminders: ServerReminderPayload[];
}): Promise<{
  ok: boolean;
  permission: NotificationPermission | "unsupported";
  syncedCount?: number;
  timezone?: string;
  error?: string;
}> {
  const env = detectPushEnvironment();

  if (!isPushBackendConfigured()) {
    return {
      ok: false,
      permission: env.permission,
      error: "Push notification backend environment variables are not configured.",
    };
  }

  if (env.iosInstallRequired) {
    return {
      ok: false,
      permission: env.permission,
      error: "Add Cadence to your iPhone Home Screen in Safari first, then open it from the Home Screen icon.",
    };
  }

  if (!env.canSubscribe) {
    return {
      ok: false,
      permission: env.permission,
      error: !env.isSecureContext
        ? "Web Push requires a secure HTTPS connection."
        : "This browser does not support Web Push notifications.",
    };
  }

  // Only request permission in response to explicit user button click
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return {
      ok: false,
      permission,
      error:
        permission === "denied"
          ? "Notification permission is blocked. Enable notifications in your iPhone or browser settings."
          : "Notification permission was dismissed.",
    };
  }

  try {
    const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(ENV_VAPID_PUBLIC_KEY),
      });
    }

    const subJson = subscription.toJSON();
    if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) {
      return {
        ok: false,
        permission,
        error: "Browser returned an incomplete push subscription.",
      };
    }

    const res = await callPushManage<{
      ok?: boolean;
      syncedCount?: number;
      timezone?: string;
      error?: string;
    }>(params.deviceToken, {
      action: "subscribe",
      deviceId: params.deviceId,
      subscription: {
        endpoint: subJson.endpoint,
        keys: {
          p256dh: subJson.keys.p256dh,
          auth: subJson.keys.auth,
        },
      },
      timezone: env.timezone,
      platform: env.platform,
      reminders: params.reminders,
    });

    if (!res.ok) {
      return {
        ok: false,
        permission,
        error: res.data.error || `Server returned HTTP ${res.status}.`,
      };
    }

    return {
      ok: true,
      permission,
      syncedCount: res.data.syncedCount ?? params.reminders.length,
      timezone: res.data.timezone ?? env.timezone,
    };
  } catch (err) {
    return {
      ok: false,
      permission,
      error: err instanceof Error ? err.message : "Failed to subscribe to push notifications.",
    };
  }
}

export async function syncRemindersToPushServer(params: {
  deviceId: string;
  deviceToken: string;
  reminders: ServerReminderPayload[];
}): Promise<{ ok: boolean; expired?: boolean; syncedCount?: number; error?: string }> {
  if (!isPushBackendConfigured()) {
    return { ok: false, error: "Backend not configured" };
  }
  try {
    const res = await callPushManage<{
      ok?: boolean;
      subscribed?: boolean;
      syncedCount?: number;
      error?: string;
    }>(params.deviceToken, {
      action: "sync_reminders",
      deviceId: params.deviceId,
      timezone: detectLocalTimezone(),
      reminders: params.reminders,
    });

    if (res.status === 404) {
      return { ok: false, expired: true, error: res.data.error || "Subscription inactive" };
    }
    if (!res.ok) {
      return { ok: false, error: res.data.error || `Sync failed (${res.status})` };
    }
    return { ok: true, syncedCount: res.data.syncedCount };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Network error syncing reminders" };
  }
}

export async function sendTestPushToDevice(params: {
  deviceId: string;
  deviceToken: string;
}): Promise<{ delivered: boolean; expired?: boolean; httpStatus?: number; error?: string }> {
  if (!isPushBackendConfigured()) {
    return { delivered: false, error: "Push backend is not configured." };
  }
  try {
    const res = await callPushManage<{
      delivered?: boolean;
      expired?: boolean;
      httpStatus?: number;
      error?: string;
    }>(params.deviceToken, {
      action: "send_test",
      deviceId: params.deviceId,
    });

    return {
      delivered: Boolean(res.data.delivered),
      expired: Boolean(res.data.expired || res.status === 410),
      httpStatus: res.data.httpStatus ?? res.status,
      error: res.data.error,
    };
  } catch (err) {
    return {
      delivered: false,
      error: err instanceof Error ? err.message : "Network error sending test notification.",
    };
  }
}

export async function disableDevicePush(params: {
  deviceId: string;
  deviceToken: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await sub.unsubscribe().catch(() => undefined);
      }
    }

    if (isPushBackendConfigured() && params.deviceId && params.deviceToken) {
      const res = await callPushManage<{ ok?: boolean; error?: string }>(params.deviceToken, {
        action: "unsubscribe",
        deviceId: params.deviceId,
      });
      if (!res.ok && res.status !== 404) {
        return { ok: false, error: res.data.error || "Could not remove server subscription." };
      }
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to disable push notifications.",
    };
  }
}

export async function fetchPushStatus(params: {
  deviceId?: string;
  deviceToken?: string;
}): Promise<PushServerStatus> {
  if (!isPushBackendConfigured()) {
    return {
      configured: false,
      subscribed: false,
      isActive: false,
      syncedReminderCount: 0,
      recentDeliveries: [],
    };
  }
  if (!params.deviceId || !params.deviceToken) {
    return {
      configured: true,
      subscribed: false,
      isActive: false,
      syncedReminderCount: 0,
      recentDeliveries: [],
    };
  }

  try {
    const res = await callPushManage<{
      subscribed?: boolean;
      isActive?: boolean;
      timezone?: string;
      platform?: string;
      lastSuccessAt?: string | null;
      lastError?: string | null;
      syncedReminderCount?: number;
      recentDeliveries?: RecentDeliveryLog[];
      error?: string;
    }>(params.deviceToken, {
      action: "status",
      deviceId: params.deviceId,
    });

    if (!res.ok) {
      return {
        configured: true,
        subscribed: false,
        isActive: false,
        syncedReminderCount: 0,
        recentDeliveries: [],
        error: res.data.error || `Status check failed (${res.status})`,
      };
    }

    return {
      configured: true,
      subscribed: Boolean(res.data.subscribed),
      isActive: Boolean(res.data.isActive),
      timezone: res.data.timezone,
      platform: res.data.platform,
      lastSuccessAt: res.data.lastSuccessAt,
      lastError: res.data.lastError,
      syncedReminderCount: res.data.syncedReminderCount ?? 0,
      recentDeliveries: res.data.recentDeliveries ?? [],
    };
  } catch (err) {
    return {
      configured: true,
      subscribed: false,
      isActive: false,
      syncedReminderCount: 0,
      recentDeliveries: [],
      error: err instanceof Error ? err.message : "Offline — unable to reach notification server",
    };
  }
}
