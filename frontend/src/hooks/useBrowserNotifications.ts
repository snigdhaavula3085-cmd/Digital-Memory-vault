import { useCallback, useState } from "react";

export function useBrowserNotifications() {
  const supported = typeof window !== "undefined" && "Notification" in window;
  const [permission, setPermission] = useState<NotificationPermission>(
    supported ? window.Notification.permission : "denied"
  );

  const requestPermission = useCallback(async () => {
    if (!supported) return "denied" as NotificationPermission;
    const result = await window.Notification.requestPermission();
    setPermission(result);
    return result;
  }, [supported]);

  const sendBrowserNotification = useCallback(
    (title: string, body: string) => {
      if (!supported || permission !== "granted") return;
      try {
        new window.Notification(title, { body, icon: "/favicon.svg" });
      } catch {
        // Ignore browser notification errors in restricted contexts
      }
    },
    [supported, permission]
  );

  return { supported, permission, requestPermission, sendBrowserNotification };
}
