import { apiClient, ApiResponse } from './apiClient';
import type {
  IEvent,
  IEventAvailability,
  IRegistrationListItem,
  ILiveAttendanceToken,
  ReviewPaymentInput,
  IRegistration,
} from 'shared';

export interface AdminEventDetailResponse {
  event: IEvent;
  registeredCount: number;
  availability: IEventAvailability;
}

export interface ListAdminEventsParams {
  search?: string;
  page?: number;
  limit?: number;
}

export interface ListRegistrationsParams {
  eventId?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface AdminRegistrationDetailResponse {
  registration: IRegistration;
  event: IEvent | null;
}

export const adminApi = {
  createEvent: async (formData: FormData): Promise<ApiResponse<IEvent>> => {
    const response = await apiClient.post<ApiResponse<IEvent>>('/admin/events', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  updateEvent: async (id: string, formData: FormData): Promise<ApiResponse<IEvent>> => {
    const response = await apiClient.put<ApiResponse<IEvent>>(`/admin/events/${id}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  listAdminEvents: async (params?: ListAdminEventsParams): Promise<ApiResponse<IEvent[]>> => {
    const response = await apiClient.get<ApiResponse<IEvent[]>>('/admin/events', { params });
    return response.data;
  },

  togglePublish: async (id: string): Promise<ApiResponse<IEvent>> => {
    const response = await apiClient.patch<ApiResponse<IEvent>>(`/admin/events/${id}/publish`);
    return response.data;
  },

  listRegistrations: async (
    params?: ListRegistrationsParams
  ): Promise<ApiResponse<IRegistrationListItem[]>> => {
    const response = await apiClient.get<ApiResponse<IRegistrationListItem[]>>(
      '/admin/registrations',
      { params }
    );
    return response.data;
  },

  getRegistrationDetail: async (
    id: string
  ): Promise<ApiResponse<AdminRegistrationDetailResponse>> => {
    const response = await apiClient.get<ApiResponse<AdminRegistrationDetailResponse>>(
      `/admin/registrations/${id}`
    );
    return response.data;
  },

  reviewPayment: async (
    id: string,
    data: ReviewPaymentInput
  ): Promise<ApiResponse<IRegistration>> => {
    const response = await apiClient.patch<ApiResponse<IRegistration>>(
      `/admin/registrations/${id}/review`,
      data
    );
    return response.data;
  },

  getLiveAttendanceToken: async (id: string): Promise<ApiResponse<ILiveAttendanceToken>> => {
    const response = await apiClient.get<ApiResponse<ILiveAttendanceToken>>(
      `/attendance/events/${id}/live-attendance-token`
    );
    return response.data;
  },

  getAdminEventDetail: async (id: string): Promise<ApiResponse<AdminEventDetailResponse>> => {
    const response = await apiClient.get<ApiResponse<AdminEventDetailResponse>>(
      `/admin/events/${id}`
    );
    return response.data;
  },

  fetchReceiptBlobUrl: async (
    registrationId: string
  ): Promise<{ url: string; mimeType: string }> => {
    const response = await apiClient.get(`/admin/registrations/${registrationId}/receipt`, {
      responseType: 'blob',
    });
    const blob = response.data as Blob;
    const url = URL.createObjectURL(blob);
    return { url, mimeType: blob.type || 'image/png' };
  },
};

export default adminApi;
