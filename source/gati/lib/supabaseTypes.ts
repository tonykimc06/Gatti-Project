export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type FriendStatus = "pending" | "accepted" | "blocked";
export type PromiseStatus =
  | "needs_response"
  | "coordinating"
  | "change_requested"
  | "confirmed"
  | "cancelled";
export type ParticipantResponse = "pending" | "accepted" | "declined";
export type ProposalStatus = "active" | "accepted" | "declined" | "superseded";
export type EventVisibility =
  | "public"
  | "followers"
  | "mutuals"
  | "close_friends";
export type LightningStatus = "open" | "confirmed" | "cancelled" | "closed";
export type LightningVisibility = "friends" | "selected_group" | "interest_tag";
export type LightningConfirmMode =
  | "first_come"
  | "creator_approval"
  | "full_capacity";
export type LightningParticipantStatus =
  | "interested"
  | "requested"
  | "accepted"
  | "declined";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string;
          username: string;
          auth_identifier: string | null;
          avatar_url: string | null;
          availability_status: string;
          preferences: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name: string;
          username: string;
          auth_identifier?: string | null;
          avatar_url?: string | null;
          availability_status?: string;
          preferences?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          display_name?: string;
          username?: string;
          auth_identifier?: string | null;
          avatar_url?: string | null;
          availability_status?: string;
          preferences?: string[];
          updated_at?: string;
        };
        Relationships: [];
      };
      friendships: {
        Row: {
          id: string;
          requester_id: string;
          addressee_id: string;
          status: FriendStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          requester_id: string;
          addressee_id: string;
          status?: FriendStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["friendships"]["Insert"]>;
        Relationships: [];
      };
      events: {
        Row: {
          id: string;
          owner_id: string;
          title: string;
          start_at: string;
          end_at: string;
          all_day: boolean;
          visibility: EventVisibility;
          external_calendar_id: string | null;
          external_event_id: string | null;
          promise_id: string | null;
          lightning_id: string | null;
          google_calendar_id: string | null;
          google_event_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          title: string;
          start_at: string;
          end_at: string;
          all_day?: boolean;
          visibility?: EventVisibility;
          external_calendar_id?: string | null;
          external_event_id?: string | null;
          promise_id?: string | null;
          lightning_id?: string | null;
          google_calendar_id?: string | null;
          google_event_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["events"]["Insert"]>;
        Relationships: [];
      };
      promises: {
        Row: {
          id: string;
          title: string;
          creator_id: string;
          status: PromiseStatus;
          place_text: string;
          response_deadline_at: string | null;
          confirmed_proposal_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          creator_id: string;
          status?: PromiseStatus;
          place_text?: string;
          response_deadline_at?: string | null;
          confirmed_proposal_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["promises"]["Insert"]>;
        Relationships: [];
      };
      promise_participants: {
        Row: {
          id: string;
          promise_id: string;
          user_id: string;
          response: ParticipantResponse;
          responded_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          promise_id: string;
          user_id: string;
          response?: ParticipantResponse;
          responded_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["promise_participants"]["Insert"]
        >;
        Relationships: [];
      };
      promise_proposals: {
        Row: {
          id: string;
          promise_id: string;
          proposer_id: string;
          start_at: string;
          end_at: string;
          place_text: string;
          note: string | null;
          status: ProposalStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          promise_id: string;
          proposer_id: string;
          start_at: string;
          end_at: string;
          place_text?: string;
          note?: string | null;
          status?: ProposalStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["promise_proposals"]["Insert"]
        >;
        Relationships: [];
      };
      messages: {
        Row: {
          id: string;
          promise_id: string;
          sender_id: string | null;
          sender_type: "user" | "system";
          body: string | null;
          event_card: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          promise_id: string;
          sender_id?: string | null;
          sender_type?: "user" | "system";
          body?: string | null;
          event_card?: Json | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["messages"]["Insert"]>;
        Relationships: [];
      };
      device_push_tokens: {
        Row: {
          id: string;
          user_id: string;
          token: string;
          platform: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          token: string;
          platform: string;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["device_push_tokens"]["Insert"]
        >;
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          promise_id: string | null;
          title: string;
          body: string;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          promise_id?: string | null;
          title: string;
          body: string;
          read_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["notifications"]["Insert"]>;
        Relationships: [];
      };
      lightning_promises: {
        Row: {
          id: string;
          creator_id: string;
          title: string;
          category: string;
          start_at: string;
          end_at: string;
          place_text: string;
          capacity: number;
          visibility: LightningVisibility;
          confirm_mode: LightningConfirmMode;
          status: LightningStatus;
          message: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          creator_id: string;
          title: string;
          category: string;
          start_at: string;
          end_at: string;
          place_text?: string;
          capacity?: number;
          visibility?: LightningVisibility;
          confirm_mode?: LightningConfirmMode;
          status?: LightningStatus;
          message?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["lightning_promises"]["Insert"]
        >;
        Relationships: [];
      };
      lightning_participants: {
        Row: {
          id: string;
          lightning_id: string;
          user_id: string;
          status: LightningParticipantStatus;
          is_creator: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          lightning_id: string;
          user_id: string;
          status?: LightningParticipantStatus;
          is_creator?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["lightning_participants"]["Insert"]
        >;
        Relationships: [];
      };
      lightning_groups: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          name: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["lightning_groups"]["Insert"]
        >;
        Relationships: [];
      };
      clubs: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          description: string;
          tags: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          name: string;
          description?: string;
          tags?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["clubs"]["Insert"]>;
        Relationships: [];
      };
      club_members: {
        Row: {
          id: string;
          club_id: string;
          user_id: string;
          role: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          user_id: string;
          role?: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["club_members"]["Insert"]>;
        Relationships: [];
      };
      circles: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          description: string;
          tags: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          name: string;
          description?: string;
          tags?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["circles"]["Insert"]>;
        Relationships: [];
      };
      circle_members: {
        Row: {
          id: string;
          circle_id: string;
          user_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          circle_id: string;
          user_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["circle_members"]["Insert"]>;
        Relationships: [];
      };
      lightning_group_members: {
        Row: {
          id: string;
          group_id: string;
          user_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          user_id: string;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["lightning_group_members"]["Insert"]
        >;
        Relationships: [];
      };
      lightning_interest_tags: {
        Row: {
          id: string;
          name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["lightning_interest_tags"]["Insert"]
        >;
        Relationships: [];
      };
      profile_interest_tags: {
        Row: {
          id: string;
          profile_id: string;
          tag_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          profile_id: string;
          tag_id: string;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["profile_interest_tags"]["Insert"]
        >;
        Relationships: [];
      };
      lightning_promise_groups: {
        Row: {
          id: string;
          lightning_id: string;
          group_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          lightning_id: string;
          group_id: string;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["lightning_promise_groups"]["Insert"]
        >;
        Relationships: [];
      };
      lightning_promise_tags: {
        Row: {
          id: string;
          lightning_id: string;
          tag_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          lightning_id: string;
          tag_id: string;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["lightning_promise_tags"]["Insert"]
        >;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      get_profile_auth_identifier: {
        Args: { lookup_username: string };
        Returns: string | null;
      };
      confirm_lightning_and_create_events: {
        Args: { target_lightning_id: string };
        Returns: void;
      };
    };
    Enums: {
      friend_status: FriendStatus;
      promise_status: PromiseStatus;
      participant_response: ParticipantResponse;
      proposal_status: ProposalStatus;
      event_visibility: EventVisibility;
      message_sender_type: "user" | "system";
      lightning_status: LightningStatus;
      lightning_visibility: LightningVisibility;
      lightning_confirm_mode: LightningConfirmMode;
      lightning_participant_status: LightningParticipantStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
