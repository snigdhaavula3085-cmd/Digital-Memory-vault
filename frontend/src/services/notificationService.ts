import { AppNotification } from "../types";
import { api } from "./api";

export const notificationService = {
  async list(): Promise<AppNotification[]> {
    const { data } = await api.get("/notifications/");
    return data.results || data;
  },

  async markRead(id: number): Promise<AppNotification> {
    const { data } = await api.post<AppNotification>(`/notifications/${id}/read/`);
    return data;
  },

  async markAllRead(): Promise<void> {
    await api.post("/notifications/mark-all-read/");
  },
};
