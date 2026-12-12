import { Collection, CollectionCategory } from "../types";
import { api } from "./api";

export const collectionService = {
  async list(): Promise<Collection[]> {
    const { data } = await api.get("/collections/");
    return data.results || data;
  },

  async create(payload: {
    name: string;
    category_type?: CollectionCategory;
    description?: string;
    color?: string;
    icon?: string;
    is_favorite?: boolean;
  }): Promise<Collection> {
    const { data } = await api.post<Collection>("/collections/", payload);
    return data;
  },

  async update(id: number, payload: Partial<Collection>): Promise<Collection> {
    const { data } = await api.patch<Collection>(`/collections/${id}/`, payload);
    return data;
  },

  async remove(id: number): Promise<void> {
    await api.delete(`/collections/${id}/`);
  },

  async addMemory(collectionId: number, memoryId: number): Promise<{ detail: string }> {
    const { data } = await api.post(`/collections/${collectionId}/add-memory/`, { memory_id: memoryId });
    return data;
  },

  async removeMemory(collectionId: number, memoryId: number): Promise<{ detail: string }> {
    const { data } = await api.post(`/collections/${collectionId}/remove-memory/`, { memory_id: memoryId });
    return data;
  },
};
