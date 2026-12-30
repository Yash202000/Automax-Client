import { apiClient } from "./client";
import type { IncidentDraft, IncidentDraftSaveRequest } from "./incidentDrafts";
import type { ApiResponse } from "../types";

export type MailboxScope = "mine" | "team";

export interface MailboxEmail {
  id: number;
  em_ref: string;
  from_address: string;
  from_name: string | null;
  subject: string | null;
  status: "waiting" | "assigned" | "closed";
  received_at: string;
  last_message_at: string;
  assignee: { id: number; name: string } | null;
  attachment_count: number;
}

export interface MailboxList {
  items: MailboxEmail[];
  waiting_count: number;
  oldest_waiting_since: string | null;
}

export interface MailboxAttachment {
  id: number;
  file_name: string;
  size: number;
  content_id: string | null;
}

export interface MailboxMessage {
  id: number;
  from_address: string;
  from_name: string | null;
  to_addresses: string | null;
  cc_addresses: string | null;
  body_text: string | null;
  body_html: string | null;
  received_at: string;
  attachments: MailboxAttachment[];
}

export interface MailboxConversation extends MailboxEmail {
  messages: MailboxMessage[];
  can_act: boolean;
  can_release: boolean;
}

export interface MailboxLink {
  /** Null once published. */
  draft_id: string | null;
  draft_number: string;
  incident_id: string | null;
  incident_number: string;
  can_open_draft: boolean;
}

export interface EarlierEmail {
  id: number;
  em_ref: string;
  received_at: string;
  subject: string | null;
  outcome: string | null;
  reference: string | null;
  handled_by: { id: number; name: string } | null;
}

export interface RejectReason {
  code: string;
  label: string;
}

export type CloseEmailRequest =
  | { outcome: "converted" }
  | { outcome: "not_relevant" }
  | {
      outcome: "rejected";
      reason_code: string;
      related_to?: number;
    };

export const EMAIL_INTAKE_QUERY_KEY = ["email-intake"] as const;

const BASE = "/email-intake";

const get = async <T>(path: string): Promise<T> => {
  const response = await apiClient.get<ApiResponse<T>>(`${BASE}${path}`);
  return response.data.data!;
};

export const emailIntakeApi = {
  list: (scope: MailboxScope) =>
    get<MailboxList>(`/conversations?scope=${scope}`),

  /** Audited by Cintrix: don't refetch in the background. */
  open: (id: number) =>
    get<{ conversation: MailboxConversation; link: MailboxLink | null }>(
      `/conversations/${id}`,
    ),

  earlier: (id: number) => get<EarlierEmail[]>(`/conversations/${id}/earlier`),

  rejectReasons: () => get<RejectReason[]>("/reject-reasons"),

  downloadAttachment: async (id: number): Promise<Blob> => {
    const response = await apiClient.get(`${BASE}/attachments/${id}/download`, {
      responseType: "blob",
    });
    return response.data as Blob;
  },

  createDraft: async (
    id: number,
    body: IncidentDraftSaveRequest,
  ): Promise<IncidentDraft> => {
    const response = await apiClient.post<ApiResponse<IncidentDraft>>(
      `${BASE}/conversations/${id}/draft`,
      body,
    );
    return response.data.data!;
  },

  close: async (id: number, body: CloseEmailRequest): Promise<void> => {
    await apiClient.post(`${BASE}/conversations/${id}/close`, body);
  },

  release: async (id: number): Promise<void> => {
    await apiClient.post(`${BASE}/conversations/${id}/release`);
  },

  returnAll: async (): Promise<void> => {
    await apiClient.post(`${BASE}/return-all`);
  },
};
