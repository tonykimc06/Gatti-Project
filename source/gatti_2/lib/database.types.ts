export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type CircleVisibility = 'private';
export type ClubVisibility = 'public' | 'private' | 'invite_only';
export type MemberRole = 'owner' | 'admin' | 'member';
export type AppointmentStatus = 'needs_response' | 'coordinating' | 'confirmed' | 'cancelled' | 'completed';
export type ParticipantStatus = 'pending' | 'accepted' | 'declined' | 'tentative';
export type CandidateStatus = 'proposed' | 'selected' | 'rejected';
export type CalendarProvider = 'apple' | 'google';

export type ProfileRow = {
  id: string;
  display_name: string;
  subtitle: string | null;
  avatar_url: string | null;
  university: string | null;
  department: string | null;
  created_at: string;
  updated_at: string;
};

export type ProfileInsert = {
  id: string;
  display_name: string;
  subtitle?: string | null;
  avatar_url?: string | null;
  university?: string | null;
  department?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type ProfileUpdate = Partial<Omit<ProfileInsert, 'id'>>;

export type CircleRow = {
  id: string;
  owner_id: string;
  title: string;
  icon_name: string | null;
  visibility: CircleVisibility;
  created_at: string;
  updated_at: string;
};

export type CircleInsert = {
  id?: string;
  owner_id: string;
  title: string;
  icon_name?: string | null;
  visibility?: CircleVisibility;
  created_at?: string;
  updated_at?: string;
};

export type CircleUpdate = Partial<Omit<CircleInsert, 'id' | 'owner_id'>>;

export type CirclePersonRow = {
  id: string;
  circle_id: string;
  person_id: string;
  note: string | null;
  created_at: string;
};

export type CirclePersonInsert = {
  id?: string;
  circle_id: string;
  person_id: string;
  note?: string | null;
  created_at?: string;
};

export type CirclePersonUpdate = Partial<Omit<CirclePersonInsert, 'id' | 'circle_id' | 'person_id'>>;

export type ClubRow = {
  id: string;
  owner_id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  visibility: ClubVisibility;
  member_count: number;
  created_at: string;
  updated_at: string;
};

export type ClubInsert = {
  id?: string;
  owner_id: string;
  title: string;
  description?: string | null;
  image_url?: string | null;
  visibility?: ClubVisibility;
  member_count?: number;
  created_at?: string;
  updated_at?: string;
};

export type ClubUpdate = Partial<Omit<ClubInsert, 'id' | 'owner_id'>>;

export type ClubMemberRow = {
  id: string;
  club_id: string;
  user_id: string;
  role: MemberRole;
  joined_at: string;
};

export type ClubMemberInsert = {
  id?: string;
  club_id: string;
  user_id: string;
  role?: MemberRole;
  joined_at?: string;
};

export type ClubMemberUpdate = Partial<Omit<ClubMemberInsert, 'id' | 'club_id' | 'user_id'>>;

export type AppointmentRow = {
  id: string;
  creator_id: string;
  circle_id: string | null;
  club_id: string | null;
  title: string;
  topic: string | null;
  place: string | null;
  message: string | null;
  status: AppointmentStatus;
  selected_candidate_id: string | null;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  updated_at: string;
};

export type AppointmentInsert = {
  id?: string;
  creator_id: string;
  circle_id?: string | null;
  club_id?: string | null;
  title: string;
  topic?: string | null;
  place?: string | null;
  message?: string | null;
  status?: AppointmentStatus;
  selected_candidate_id?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type AppointmentUpdate = Partial<Omit<AppointmentInsert, 'id' | 'creator_id'>>;

export type AppointmentParticipantRow = {
  id: string;
  appointment_id: string;
  user_id: string;
  status: ParticipantStatus;
  response_message: string | null;
  responded_at: string | null;
  created_at: string;
};

export type AppointmentParticipantInsert = {
  id?: string;
  appointment_id: string;
  user_id: string;
  status?: ParticipantStatus;
  response_message?: string | null;
  responded_at?: string | null;
  created_at?: string;
};

export type AppointmentParticipantUpdate = Partial<
  Omit<AppointmentParticipantInsert, 'id' | 'appointment_id' | 'user_id'>
>;

export type AppointmentCandidateRow = {
  id: string;
  appointment_id: string;
  starts_at: string;
  ends_at: string;
  place: string | null;
  status: CandidateStatus;
  score: number | null;
  reason: string | null;
  created_at: string;
};

export type AppointmentCandidateInsert = {
  id?: string;
  appointment_id: string;
  starts_at: string;
  ends_at: string;
  place?: string | null;
  status?: CandidateStatus;
  score?: number | null;
  reason?: string | null;
  created_at?: string;
};

export type AppointmentCandidateUpdate = Partial<
  Omit<AppointmentCandidateInsert, 'id' | 'appointment_id'>
>;

export type CalendarEventRow = {
  id: string;
  owner_id: string;
  appointment_id: string | null;
  title: string;
  place: string | null;
  starts_at: string;
  ends_at: string;
  all_day: boolean;
  source: string;
  external_provider: CalendarProvider | null;
  external_event_id: string | null;
  sync_status: string;
  created_at: string;
  updated_at: string;
};

export type CalendarEventInsert = {
  id?: string;
  owner_id: string;
  appointment_id?: string | null;
  title: string;
  place?: string | null;
  starts_at: string;
  ends_at: string;
  all_day?: boolean;
  source?: string;
  external_provider?: CalendarProvider | null;
  external_event_id?: string | null;
  sync_status?: string;
  created_at?: string;
  updated_at?: string;
};

export type CalendarEventUpdate = Partial<Omit<CalendarEventInsert, 'id' | 'owner_id'>>;

export type CalendarSyncAccountRow = {
  id: string;
  owner_id: string;
  provider: CalendarProvider;
  provider_account_id: string | null;
  display_name: string | null;
  is_connected: boolean;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CalendarSyncAccountInsert = {
  id?: string;
  owner_id: string;
  provider: CalendarProvider;
  provider_account_id?: string | null;
  display_name?: string | null;
  is_connected?: boolean;
  last_synced_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type CalendarSyncAccountUpdate = Partial<
  Omit<CalendarSyncAccountInsert, 'id' | 'owner_id' | 'provider'>
>;

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: ProfileInsert;
        Update: ProfileUpdate;
      };
      circles: {
        Row: CircleRow;
        Insert: CircleInsert;
        Update: CircleUpdate;
      };
      circle_people: {
        Row: CirclePersonRow;
        Insert: CirclePersonInsert;
        Update: CirclePersonUpdate;
      };
      clubs: {
        Row: ClubRow;
        Insert: ClubInsert;
        Update: ClubUpdate;
      };
      club_members: {
        Row: ClubMemberRow;
        Insert: ClubMemberInsert;
        Update: ClubMemberUpdate;
      };
      appointments: {
        Row: AppointmentRow;
        Insert: AppointmentInsert;
        Update: AppointmentUpdate;
      };
      appointment_participants: {
        Row: AppointmentParticipantRow;
        Insert: AppointmentParticipantInsert;
        Update: AppointmentParticipantUpdate;
      };
      appointment_candidates: {
        Row: AppointmentCandidateRow;
        Insert: AppointmentCandidateInsert;
        Update: AppointmentCandidateUpdate;
      };
      calendar_events: {
        Row: CalendarEventRow;
        Insert: CalendarEventInsert;
        Update: CalendarEventUpdate;
      };
      calendar_sync_accounts: {
        Row: CalendarSyncAccountRow;
        Insert: CalendarSyncAccountInsert;
        Update: CalendarSyncAccountUpdate;
      };
    };
    Enums: {
      circle_visibility: CircleVisibility;
      club_visibility: ClubVisibility;
      member_role: MemberRole;
      appointment_status: AppointmentStatus;
      participant_status: ParticipantStatus;
      candidate_status: CandidateStatus;
      calendar_provider: CalendarProvider;
    };
    Functions: {
      is_club_member: {
        Args: { target_club_id: string; target_user_id: string };
        Returns: boolean;
      };
      is_club_admin: {
        Args: { target_club_id: string; target_user_id: string };
        Returns: boolean;
      };
      is_appointment_participant: {
        Args: { target_appointment_id: string; target_user_id: string };
        Returns: boolean;
      };
    };
  };
};
