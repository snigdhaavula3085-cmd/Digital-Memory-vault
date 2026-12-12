import { Memory, OnThisDayResponse, PaginatedResponse, ShareLink } from "../types";
import { api } from "./api";

export interface MemoryFilterParams {
  q?: string;
  type?: string;
  collection?: number | string;
  tag?: string;
  favorite?: boolean;
  archived?: "true" | "false" | "all";
  deleted?: boolean;
  ordering?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
}

export const memoryService = {
  async list(params: MemoryFilterParams = {}): Promise<PaginatedResponse<Memory>> {
    const { data } = await api.get<PaginatedResponse<Memory>>("/memories/", { params });
    return data;
  },

  async get(id: number | string): Promise<Memory> {
    const { data } = await api.get<Memory>(`/memories/${id}/`);
    return data;
  },

  async create(formData: FormData): Promise<Memory> {
    const { data } = await api.post<Memory>("/memories/", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  async update(id: number, payload: Partial<Memory> & { tags?: string[]; encrypt_content?: boolean }): Promise<Memory> {
    const { data } = await api.patch<Memory>(`/memories/${id}/`, payload);
    return data;
  },

  async remove(id: number, permanent = false): Promise<void> {
    await api.delete(`/memories/${id}/`, { params: permanent ? { permanent: "true" } : undefined });
  },

  async restore(id: number): Promise<Memory> {
    const { data } = await api.post<Memory>(`/memories/${id}/restore/`);
    return data;
  },

  async toggleFavorite(id: number): Promise<{ id: number; is_favorite: boolean }> {
    const { data } = await api.post<{ id: number; is_favorite: boolean }>(`/memories/${id}/toggle-favorite/`);
    return data;
  },

  async toggleArchive(id: number): Promise<{ id: number; is_archived: boolean }> {
    const { data } = await api.post<{ id: number; is_archived: boolean }>(`/memories/${id}/toggle-archive/`);
    return data;
  },

  async toggleRewindHide(id: number): Promise<{ id: number; is_hidden_from_rewind: boolean }> {
    const { data } = await api.post<{ id: number; is_hidden_from_rewind: boolean }>(
      `/memories/${id}/toggle-rewind-hide/`
    );
    return data;
  },

  async getOnThisDay(date?: string, includeHidden = false): Promise<OnThisDayResponse> {
    const { data } = await api.get<OnThisDayResponse>("/memories/on-this-day/", {
      params: { ...(date ? { date } : {}), ...(includeHidden ? { include_hidden: "true" } : {}) },
    });
    return data;
  },

  async getTimeline(year: number, month: number, date?: string): Promise<{
    year: number;
    month: number;
    calendar_counts: Record<string, number>;
    memories: Memory[];
  }> {
    const { data } = await api.get("/memories/timeline/", {
      params: { year, month, ...(date ? { date } : {}) },
    });
    return data;
  },

  async listTags(): Promise<Array<{ id: number; name: string }>> {
    const { data } = await api.get("/memories/tags/");
    return data.results || data;
  },

  async listShareLinks(memoryId: number): Promise<ShareLink[]> {
    const { data } = await api.get<ShareLink[]>(`/memories/${memoryId}/share/`);
    return data;
  },

  async createShareLink(
    memoryId: number,
    payload: { permission: "view" | "download"; passcode?: string; expires_at?: string | null }
  ): Promise<ShareLink> {
    const { data } = await api.post<ShareLink>(`/memories/${memoryId}/share/`, payload);
    return data;
  },

  async revokeShareLink(linkId: number): Promise<void> {
    await api.delete(`/memories/share-links/${linkId}/`);
  },

  async getSharedPublic(token: string, passcode?: string): Promise<{
    permission: "view" | "download";
    expires_at: string | null;
    view_count: number;
    memory: Partial<Memory> & { tag_names: string[] };
  }> {
    const { data } = await api.get(`/memories/shared/${token}/`, {
      params: passcode ? { passcode } : undefined,
    });
    return data;
  },

  async exportBackup(): Promise<Record<string, unknown>> {
    const { data } = await api.get("/memories/backup/export/");
    return data;
  },

  async restoreBackup(payload: Record<string, unknown>): Promise<{
    detail: string;
    restored: { collections: number; memories: number; reminders: number };
  }> {
    const { data } = await api.post("/memories/backup/restore/", payload);
    return data;
  },
};
