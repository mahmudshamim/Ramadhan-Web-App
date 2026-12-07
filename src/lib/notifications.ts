/**
 * Browser Notification System for Iftar Reminders
 */

const REMINDER_STORAGE_KEY = "rramadhan_active_reminder";

export type ReminderStatus = {
  isActive: boolean;
  scheduledFor?: string; // ISO timestamp
  timeoutId?: number;
};

export type ScheduleReminderResult = {
  success: boolean;
  scheduledFor?: string;
  isTomorrow?: boolean;
  reason?: "unsupported" | "denied" | "invalid";
};

/**
 * Request notification permission from the browser
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }

  if (Notification.permission === "granted") {
    return true;
  }

  if (Notification.permission !== "denied") {
    const permission = await Notification.requestPermission();
    return permission === "granted";
  }

  return false;
}

/**
 * Show a notification (uses Service Worker when available for better mobile support)
 */
export async function showNotification(title: string, options?: NotificationOptions) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  const payload: NotificationOptions = {
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    ...options
  };

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, payload);
        return;
      }
    }
  } catch {
    // Fallback to standard Notification API
  }

  new Notification(title, payload);
}

/**
 * Schedule an Iftar reminder notification (automatically rolls over to tomorrow if today's has passed)
 */
export async function scheduleIftarReminder(
  iftarTime: string,
  lang: "en" | "bn",
  reminderMinutes: number = 15,
  tomorrowIftarTime?: string,
  showConfirmation: boolean = true
): Promise<ScheduleReminderResult> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return { success: false, reason: "unsupported" };
  }

  const hasPermission = await requestNotificationPermission();
  if (!hasPermission) {
    return { success: false, reason: "denied" };
  }

  const now = new Date();
  let targetIftar = parseTimeToDate(iftarTime, 0);
  let isTomorrow = false;

  if (!targetIftar) {
    return { success: false, reason: "invalid" };
  }

  let reminderTime = new Date(targetIftar.getTime() - reminderMinutes * 60 * 1000);

  // If today's reminder time already passed, schedule for tomorrow's Iftar
  if (reminderTime.getTime() <= now.getTime()) {
    const nextTimeStr = tomorrowIftarTime || iftarTime;
    const tomorrowTarget = parseTimeToDate(nextTimeStr, 1);
    if (!tomorrowTarget) {
      return { success: false, reason: "invalid" };
    }
    targetIftar = tomorrowTarget;
    reminderTime = new Date(targetIftar.getTime() - reminderMinutes * 60 * 1000);
    isTomorrow = true;
  }

  const timeUntilReminder = reminderTime.getTime() - now.getTime();
  if (timeUntilReminder <= 0) {
    return { success: false, reason: "invalid" };
  }

  cancelReminder();

  const formattedIftar = targetIftar.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit"
  });

  const timeoutId = window.setTimeout(() => {
    const title =
      lang === "bn" ? "ইফতারের সময় হয়ে এসেছে!" : "Iftar Time Approaching!";
    const body =
      lang === "bn"
        ? `${reminderMinutes} মিনিটের মধ্যে ইফতার (${formattedIftar})`
        : `Iftar in ${reminderMinutes} minutes (${formattedIftar})`;

    void showNotification(title, {
      body,
      tag: "iftar-reminder",
      requireInteraction: true
    });

    localStorage.removeItem(REMINDER_STORAGE_KEY);
  }, timeUntilReminder);

  const reminderState: ReminderStatus = {
    isActive: true,
    scheduledFor: reminderTime.toISOString(),
    timeoutId
  };
  localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(reminderState));

  if (showConfirmation) {
    const formattedReminder = reminderTime.toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit"
    });
    const confirmTitle =
      lang === "bn" ? "ইফতার রিমাইন্ডার চালু হয়েছে" : "Iftar Reminder Set";
    const confirmBody =
      lang === "bn"
        ? `${isTomorrow ? "আগামীকাল " : "আজ "}${formattedReminder}-এ আপনাকে জানানো হবে।`
        : `You'll be notified ${isTomorrow ? "tomorrow " : "today "}at ${formattedReminder}.`;

    void showNotification(confirmTitle, {
      body: confirmBody,
      tag: "iftar-reminder-confirm"
    });
  }

  return {
    success: true,
    scheduledFor: reminderTime.toISOString(),
    isTomorrow
  };
}

/**
 * Cancel active reminder
 */
export function cancelReminder(): void {
  if (typeof window === "undefined") return;
  const stored = localStorage.getItem(REMINDER_STORAGE_KEY);
  if (stored) {
    try {
      const state: ReminderStatus = JSON.parse(stored);
      if (state.timeoutId) {
        window.clearTimeout(state.timeoutId);
      }
    } catch (e) {
      console.error("Failed to parse reminder state", e);
    }
  }
  localStorage.removeItem(REMINDER_STORAGE_KEY);
}

/**
 * Check if a reminder is currently active
 */
export function getReminderStatus(): ReminderStatus {
  if (typeof window === "undefined") return { isActive: false };
  const stored = localStorage.getItem(REMINDER_STORAGE_KEY);
  if (!stored) {
    return { isActive: false };
  }

  try {
    const state: ReminderStatus = JSON.parse(stored);
    if (state.scheduledFor) {
      const scheduledTime = new Date(state.scheduledFor);
      if (scheduledTime <= new Date()) {
        cancelReminder();
        return { isActive: false };
      }
    }
    return state;
  } catch (e) {
    console.error("Failed to parse reminder state", e);
    cancelReminder();
    return { isActive: false };
  }
}

/**
 * Restore reminder on page load (if still valid)
 */
export async function restoreReminder(
  iftarTime: string,
  lang: "en" | "bn",
  reminderMinutes: number = 15,
  tomorrowIftarTime?: string
): Promise<boolean> {
  const status = getReminderStatus();

  if (status.isActive && status.scheduledFor) {
    const scheduledTime = new Date(status.scheduledFor);
    if (scheduledTime > new Date()) {
      const result = await scheduleIftarReminder(
        iftarTime,
        lang,
        reminderMinutes,
        tomorrowIftarTime,
        false
      );
      return result.success;
    }
    cancelReminder();
  }
  return false;
}

/**
 * Parse time string (e.g., "5:55 PM" or "17:55") to a Date object with optional dayOffset
 */
function parseTimeToDate(timeStr: string, dayOffset: number = 0): Date | null {
  try {
    const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)?/i);
    if (!match) return null;

    let hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    const period = match[3] ? match[3].toUpperCase() : null;

    if (period) {
      if (period === "PM" && hours !== 12) {
        hours += 12;
      } else if (period === "AM" && hours === 12) {
        hours = 0;
      }
    }

    const date = new Date();
    date.setDate(date.getDate() + dayOffset);
    date.setHours(hours, minutes, 0, 0);

    return date;
  } catch (e) {
    console.error("Failed to parse time", e);
    return null;
  }
}
