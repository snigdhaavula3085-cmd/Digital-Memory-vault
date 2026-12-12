import { AnalyticsOverview } from "../types";
import { api } from "./api";

export const analyticsService = {
  async getDashboard(): Promise<AnalyticsOverview> {
    const { data } = await api.get<AnalyticsOverview>("/analytics/dashboard/");
    return data;
  },

  async getOverview(): Promise<AnalyticsOverview> {
    const { data } = await api.get<AnalyticsOverview>("/analytics/overview/");
    return data;
  },
};
