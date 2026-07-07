export type UserRole = "admin" | "member";

export interface User {
  id: number;
  username: string;
  display_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: "bearer";
  user: User;
}

export interface CreateUserRequest {
  username: string;
  display_name: string;
  password: string;
  role?: UserRole;
}

export interface UpdateUserRequest {
  display_name?: string;
  role?: UserRole;
  is_active?: boolean;
}

export interface ResetPasswordRequest {
  password: string;
}

export interface KnowledgeBase {
  id: number;
  name: string;
  description: string;
  created_by: number;
  created_at: string;
  updated_at: string;
  archived_at?: string | null;
}

export interface CreateKnowledgeBaseRequest {
  name: string;
  description?: string;
}

export interface UpdateKnowledgeBaseRequest {
  name?: string;
  description?: string;
}

export interface Group {
  id: number;
  knowledge_base_id: number;
  name: string;
  sort_order: number;
  created_by: number;
  created_at: string;
  updated_at: string;
}

export interface CreateGroupRequest {
  knowledge_base_id: number;
  name: string;
}

export interface UpdateGroupRequest {
  name?: string;
  sort_order?: number;
}

export type RichTextContent = Record<string, unknown>;

export interface Note {
  id: number;
  knowledge_base_id: number;
  group_id: number;
  title: string;
  content_json: RichTextContent;
  content_text: string;
  version: number;
  created_by: number;
  updated_by: number;
  created_at: string;
  updated_at: string;
}

export interface Page extends Note {
  parent_note_id: number | null;
  sort_order: number;
  is_pinned: boolean;
  icon: string | null;
  cover_url: string | null;
  source_group_id: number | null;
  archived_at: string | null;
}

export interface PageTreeNode extends Page {
  children: PageTreeNode[];
}

export interface CreateNoteRequest {
  knowledge_base_id: number;
  group_id: number;
  title: string;
  content_json?: RichTextContent;
}

export interface UpdateNoteRequest {
  title: string;
  content_json: RichTextContent;
  version: number;
}

export interface UpdateNoteTitleRequest {
  title: string;
  version: number;
}

export interface MoveNoteRequest {
  group_id: number;
  version: number;
}

export interface ListNotesParams {
  knowledge_base_id: number;
  group_id?: number;
  keyword?: string;
}

export interface CreatePageRequest {
  knowledge_base_id: number;
  parent_note_id?: number | null;
  title: string;
}

export interface UpdatePageRequest {
  title: string;
  content_json: RichTextContent;
  version: number;
}

export interface MovePageRequest {
  parent_note_id?: number | null;
  sort_order: number;
  version: number;
}

export interface ArchivePageRequest {
  version: number;
}

export interface UploadResult {
  id: number;
  filename: string;
  original_filename?: string | null;
  url: string;
  download_url?: string | null;
  mime_type: string;
  size: number;
}

export type GoalItemType = "goal" | "schedule";
export type GoalStatus = "not_started" | "in_progress" | "completed" | "delayed";
export type GoalStatusFilter = GoalStatus | "all";

export interface Goal {
  id: number;
  title: string;
  owner_name: string;
  item_type: GoalItemType;
  status: GoalStatus;
  start_date: string | null;
  due_date: string | null;
  description: string;
  created_by: number;
  updated_by: number;
  created_at: string;
  updated_at: string;
}

export interface CreateGoalRequest {
  title: string;
  owner_name?: string;
  item_type?: GoalItemType;
  status?: GoalStatus;
  start_date?: string | null;
  due_date?: string | null;
  description?: string;
}

export interface UpdateGoalRequest {
  title?: string;
  owner_name?: string;
  item_type?: GoalItemType;
  status?: GoalStatus;
  start_date?: string | null;
  due_date?: string | null;
  description?: string;
}

export type SportType = "running" | "fitness" | "cycling" | "swimming" | "yoga" | "other";
export type SportTypeFilter = SportType | "all";

export interface SportsCheckin {
  id: number;
  member_name: string;
  sport_type: SportType;
  checkin_date: string;
  duration_minutes: number;
  distance_km: number | null;
  note: string;
  created_by: number;
  updated_by: number;
  created_at: string;
  updated_at: string;
}

export interface CreateSportsCheckinRequest {
  member_name: string;
  sport_type: SportType;
  checkin_date: string;
  duration_minutes: number;
  distance_km?: number | null;
  note?: string;
}

export interface UpdateSportsCheckinRequest {
  member_name?: string;
  sport_type?: SportType;
  checkin_date?: string;
  duration_minutes?: number;
  distance_km?: number | null;
  note?: string;
}

export type PartyInvitationStatus = "planning" | "confirmed" | "finished" | "canceled";
export type PartyInvitationStatusFilter = PartyInvitationStatus | "all";

export interface PartyInvitation {
  id: number;
  title: string;
  location: string;
  party_time: string | null;
  host_name: string;
  status: PartyInvitationStatus;
  description: string;
  created_by: number;
  updated_by: number;
  created_at: string;
  updated_at: string;
}

export interface CreatePartyInvitationRequest {
  title: string;
  location?: string;
  party_time?: string | null;
  host_name?: string;
  status?: PartyInvitationStatus;
  description?: string;
}

export interface UpdatePartyInvitationRequest {
  title?: string;
  location?: string;
  party_time?: string | null;
  host_name?: string;
  status?: PartyInvitationStatus;
  description?: string;
}
