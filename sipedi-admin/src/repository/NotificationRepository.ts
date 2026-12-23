import api from "@/api/api";
import { toApiError } from "@/repository/AuthRepository";

// Bentuk data sama dengan respons GetAdminNotifications di backend
export interface AdminNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  params: Record<string, unknown> | null;
  route: string; // nama halaman tujuan, mis. "dashboard"
  is_read: boolean;
  createdAt: string;
}

export interface NotificationPagination {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface AdminNotificationListResponse {
  status: number;
  message: string;
  data: AdminNotification[];
  unread_count: number;
  pagination: NotificationPagination;
}

export interface AdminNotificationListParams {
  page?: number;
  limit?: number;
  lang?: string; // kosong = backend pakai header Accept-Language dari browser
}

const NOTIFICATION_ENDPOINT = "api/admin/notifications";

export const NotificationRepository = {
  async getAll(params: AdminNotificationListParams = {}): Promise<AdminNotificationListResponse> {
    const { page = 1, limit = 20, lang } = params;
    try {
      const res = await api.get<AdminNotificationListResponse>(NOTIFICATION_ENDPOINT, {
        params: { page, limit, ...(lang ? { lang } : {}) },
      });
      return res.data;
    } catch (error) {
      throw toApiError(error, "Failed to load notifications");
    }
  },

  // Ringan, aman di-polling untuk badge lonceng
  async getUnreadCount(): Promise<number> {
    try {
      const res = await api.get(`${NOTIFICATION_ENDPOINT}/unread-count`);
      return res.data.data.unread_count;
    } catch (error) {
      throw toApiError(error, "Failed to load unread count");
    }
  },

  async markAsRead(id: string) {
    try {
      const res = await api.put(`${NOTIFICATION_ENDPOINT}/${id}/read`);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Failed to mark notification as read");
    }
  },

  async markAllAsRead() {
    try {
      const res = await api.put(`${NOTIFICATION_ENDPOINT}/read-all`);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Failed to mark all notifications as read");
    }
  },
};