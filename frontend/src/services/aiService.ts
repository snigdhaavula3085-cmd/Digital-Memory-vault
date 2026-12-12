import { AIStatus, Memory } from "../types";
import { api } from "./api";

export const aiService = {
  async getStatus(): Promise<AIStatus> {
    const { data } = await api.get<AIStatus>("/ai/status/");
    return data;
  },

  async semanticSearch(query: string): Promise<{ query: string; count: number; results: Memory[] }> {
    const { data } = await api.get("/ai/search/", { params: { q: query } });
    return data;
  },

  async summarizeMemory(memoryId: number): Promise<{
    result: { summary: string; mood: string; suggested_tags: string[]; provider: string };
    memory: Memory;
  }> {
    const { data } = await api.post("/ai/summarize/", { memory_id: memoryId });
    return data;
  },

  async describeImage(memoryId: number): Promise<{
    result: { caption: string; provider: string; ocr_text: string };
    memory: Memory;
  }> {
    const { data } = await api.post("/ai/describe-image/", { memory_id: memoryId });
    return data;
  },

  async extractOCR(memoryId: number): Promise<{ ocr_text: string; memory: Memory }> {
    const { data } = await api.post("/ai/extract-ocr/", { memory_id: memoryId });
    return data;
  },

  async categorize(payload: { memory_id?: number; text?: string; memory_type?: string }): Promise<{
    result: { category: string; confidence: number; suggested_tags: string[] };
    memory?: Memory;
  }> {
    const { data } = await api.post("/ai/categorize/", payload);
    return data;
  },
};
