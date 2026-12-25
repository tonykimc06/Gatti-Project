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

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string;
          username: string;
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
          avatar_url?: string | null;
          availability_status?: string;
          preferences?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          display_name?: string;
          username?: string;
          avatar_url?: string | null;
          availability_status?: string;
          preferences?: string[];
          updated_at?: string;
        };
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
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["events"]["Insert"]>;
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
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      friend_status: FriendStatus;
      promise_status: PromiseStatus;
      participant_response: ParticipantResponse;
      proposal_status: ProposalStatus;
      event_visibility: EventVisibility;
      message_sender_type: "user" | "system";
    };
    CompositeTypes: Record<string, never>;
  };
};
