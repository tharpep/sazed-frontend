import { apiFetch } from "./client";

export interface RawSession {
  session_id: string;
  message_count: number;
  last_activity: string;
  title?: string;
}

export interface RawMessage {
  role: string;
  content: string | RawContentBlock[];
  timestamp: string;
}

export interface RawContentBlock {
  type: string;
  text?: string;
  id?: string;
  name?: string;
  input?: Record<string, unknown>;
  tool_use_id?: string;
  content?: string;
  component?: string;
  props?: Record<string, unknown>;
}

export interface ListConversationsResponse {
  conversations: RawSession[];
}

export interface GetConversationResponse {
  session_id: string;
  messages: RawMessage[];
  message_count: number;
}

export async function listConversations(): Promise<ListConversationsResponse> {
  const data = await apiFetch("/conversations");
  return data as ListConversationsResponse;
}

export async function getConversation(
  id: string
): Promise<GetConversationResponse> {
  const data = await apiFetch(`/conversations/${encodeURIComponent(id)}`);
  return data as GetConversationResponse;
}

export interface CurrentConversation {
  session_id: string | null;
  open: boolean;
  started_at: string | null;
  messages: RawMessage[];
}

export const MOCK_CONVERSATION_KEY = "sazed-mock-conversation";

export function mockingConversation(): boolean {
  try {
    return localStorage.getItem(MOCK_CONVERSATION_KEY) !== null;
  } catch {
    return false;
  }
}

export async function getCurrentConversation(): Promise<CurrentConversation> {
  if (import.meta.env.DEV && mockingConversation()) return (await import("@/mock/conversation")).mockCurrentConversation();
  const data = (await apiFetch("/conversations/current")) as Partial<CurrentConversation>;
  return {
    session_id: data.session_id ?? null,
    open: data.open === true,
    started_at: data.started_at ?? null,
    messages: Array.isArray(data.messages) ? data.messages : [],
  };
}

export async function freshStart(device: string): Promise<void> {
  if (import.meta.env.DEV && mockingConversation()) return (await import("@/mock/conversation")).mockFreshStart();
  await apiFetch("/conversations/fresh", { method: "POST", body: JSON.stringify({ device }) });
}

export interface ArchiveResponse {
  sessions_archived: number;
  messages_archived: number;
  kb_summaries_written?: number;
  kb_failures?: number;
  kb_errors?: string[];
}

export async function archiveSessions(
  olderThanDays: number
): Promise<ArchiveResponse> {
  const data = await apiFetch(
    `/conversations/archive?older_than_days=${olderThanDays}`,
    { method: "POST" }
  );
  return data as ArchiveResponse;
}
