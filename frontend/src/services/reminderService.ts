import { CalendarReminderEvent, Reminder } from "../types";
import { api } from "./api";

export const reminderService = {
  async list(params?: { category?: string; completed?: string }): Promise<Reminder[]> {
    const { data } = await api.get("/reminders/", { params });
    return data.results || data;
  },

  async create(payload: Partial<Reminder>): Promise<Reminder> {
    const { data } = await api.post<Reminder>("/reminders/", payload);
    return data;
  },

  async update(id: number, payload: Partial<Reminder>): Promise<Reminder> {
    const { data } = await api.patch<Reminder>(`/reminders/${id}/`, payload);
    return data;
  },

  async remove(id: number): Promise<void> {
    await api.delete(`/reminders/${id}/`);
  },

  async toggleComplete(id: number): Promise<Reminder> {
    const { data } = await api.post<Reminder>(`/reminders/${id}/toggle-complete/`);
    return data;
  },

  async postpone(id: number, payload: { days?: number; new_date?: string; new_time?: string }): Promise<Reminder> {
    const { data } = await api.post<Reminder>(`/reminders/${id}/postpone/`, payload);
    return data;
  },

  async getCalendar(year: number, month: number): Promise<{
    year: number;
    month: number;
    events: Record<string, CalendarReminderEvent[]>;
  }> {
    const { data } = await api.get("/reminders/calendar/", { params: { year, month } });
    return data;
  },
};
