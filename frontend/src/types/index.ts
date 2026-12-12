export type UserRole = "USER" | "ADMIN";

export interface User {
  id: number;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  full_name?: string;
  role: UserRole;
  bio: string;
  phone?: string;
  location?: string;
  avatar_url?: string | null;
  theme_preference?: "light" | "dark";
  two_factor_enabled?: boolean;
  storage_quota_bytes: number;
  encrypt_sensitive_notes: boolean;
  allow_memory_sharing: boolean;
  enable_on_this_day_notifications: boolean;
  enable_reminder_notifications: boolean;
  enable_email_notifications: boolean;
  auto_ai_enrichment: boolean;
  is_active?: boolean;
  date_joined: string;
}

export type MemoryType = "photo" | "video" | "audio" | "document" | "diary" | "note";

export interface Memory {
  id: number;
  title: string;
  memory_type: MemoryType;
  description: string;
  content_text: string;
  is_encrypted: boolean;
  file: string | null;
  file_url: string | null;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  collection: number | null;
  collection_name?: string;
  collection_color?: string;
  tag_names: string[];
  captured_date: string;
  captured_time: string | null;
  exif_metadata: Record<string, string | number>;
  location: string;
  category: string;
  mood: string;
  is_favorite: boolean;
  is_archived: boolean;
  is_hidden_from_rewind: boolean;
  is_deleted: boolean;
  ai_caption: string;
  ai_summary: string;
  ocr_text: string;
  ai_suggested_tags: string[];
  ai_model_info: string;
  created_at: string;
  updated_at: string;
  relevance_score?: number;
  match_reasons?: string[];
  search_mode?: string;
}

export type CollectionCategory =
  | "childhood"
  | "family"
  | "friends"
  | "college"
  | "travel"
  | "birthdays"
  | "custom";

export interface Collection {
  id: number;
  name: string;
  category_type: CollectionCategory;
  description: string;
  color: string;
  icon: string;
  is_favorite: boolean;
  memory_count: number;
  cover_image_url: string | null;
  created_at: string;
  updated_at: string;
}

export type ReminderCategory =
  | "birthday"
  | "anniversary"
  | "family"
  | "friends"
  | "college"
  | "milestone"
  | "event"
  | "reunion"
  | "custom";
export type ReminderRecurrence = "none" | "daily" | "weekly" | "monthly" | "yearly";

export interface Reminder {
  id: number;
  memory: number | null;
  memory_title?: string;
  title: string;
  notes: string;
  category: ReminderCategory;
  remind_date: string;
  remind_time: string | null;
  recurrence: ReminderRecurrence;
  notify_days_before: number;
  send_email: boolean;
  is_completed: boolean;
  next_occurrence_date: string;
  days_until: number;
  created_at: string;
  updated_at: string;
}

export interface CalendarReminderEvent {
  id: number;
  title: string;
  category: ReminderCategory;
  recurrence: ReminderRecurrence;
  remind_time: string | null;
  is_completed: boolean;
  notify_days_before: number;
}

export interface AppNotification {
  id: number;
  memory: number | null;
  reminder: number | null;
  kind: "on_this_day" | "reminder" | "system";
  title: string;
  message: string;
  is_read: boolean;
  email_sent: boolean;
  created_at: string;
}

export interface FlashbackGroup {
  years_ago: number;
  label: string;
  year: number;
  memories: Memory[];
}

export interface OnThisDayResponse {
  reference_date: string;
  total_flashbacks: number;
  hidden_count: number;
  flashbacks: FlashbackGroup[];
}

export interface ShareLink {
  id: number;
  memory: number;
  memory_title: string;
  token: string;
  permission: "view" | "download";
  has_passcode: boolean;
  expires_at: string | null;
  is_active: boolean;
  view_count: number;
  created_at: string;
}

export interface AnalyticsOverview {
  total_memories: number;
  favorites_count: number;
  archived_count: number;
  total_collections: number;
  total_reminders: number;
  upcoming_reminders: number;
  unread_notifications: number;
  on_this_day_count: number;
  type_counts: Record<MemoryType, number>;
  storage_used_bytes: number;
  storage_quota_bytes: number;
  storage_by_type: Record<string, number>;
  monthly_uploads: Array<{ month: string; key: string; uploads: number; captured: number }>;
  yearly_activity: Array<{ year: string; count: number }>;
  category_breakdown: Array<{ name: string; color: string; count: number }>;
  mood_distribution: Array<{ mood: string; count: number }>;
  recent_memories: Memory[];
  on_this_day_preview: Memory[];
  favorite_collections: Collection[];
  recent_notifications?: AppNotification[];
}

export interface AIStatus {
  semantic_search: {
    engine: string;
    model: string;
    sentence_transformers_enabled: boolean;
  };
  vision: {
    provider: string;
    model: string;
    external_configured: boolean;
  };
  summarization: {
    provider: string;
    model: string;
    external_configured: boolean;
  };
  ocr: {
    tesseract_available: boolean;
    pdf_extraction: boolean;
  };
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
