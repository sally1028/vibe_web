export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type HouseholdRole = "owner" | "member";

type Timestamp = string;

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; display_name: string; created_at: Timestamp };
        Insert: { id: string; display_name: string; created_at?: Timestamp };
        Update: { display_name?: string };
        Relationships: [];
      };
      households: {
        Row: { id: string; name: string; timezone: "Asia/Shanghai"; created_at: Timestamp };
        Insert: { id?: string; name: string; timezone?: "Asia/Shanghai"; created_at?: Timestamp };
        Update: { name?: string };
        Relationships: [];
      };
      household_members: {
        Row: { id: string; household_id: string; user_id: string; role: HouseholdRole; slot: 1 | 2; joined_at: Timestamp };
        Insert: { id?: string; household_id: string; user_id: string; role: HouseholdRole; slot: 1 | 2; joined_at?: Timestamp };
        Update: never;
        Relationships: [];
      };
      chores: {
        Row: { id: string; household_id: string; name: string; category: string; icon: string; points: number; created_at: Timestamp; updated_at: Timestamp };
        Insert: { id?: string; household_id: string; name: string; category: string; icon?: string; points: number; created_at?: Timestamp; updated_at?: Timestamp };
        Update: { name?: string; category?: string; icon?: string; points?: number };
        Relationships: [];
      };
      chore_records: {
        Row: { id: string; household_id: string; chore_id: string | null; chore_name_snapshot: string; chore_category_snapshot: string; total_points_snapshot: number; completed_at: Timestamp; created_by: string; created_at: Timestamp; updated_at: Timestamp };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      chore_record_members: {
        Row: { record_id: string; household_id: string; household_member_id: string; points_snapshot: number };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      household_invites: {
        Row: { id: string; household_id: string; code_hash: string; created_by: string; created_at: Timestamp; expires_at: Timestamp; used_at: Timestamp | null; revoked_at: Timestamp | null };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      household_join_attempts: {
        Row: { id: number; user_id: string; attempted_at: Timestamp; succeeded: boolean };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_household: { Args: { household_name: string }; Returns: string };
      create_household_invite: { Args: Record<string, never>; Returns: { code: string; expires_at: string }[] };
      revoke_household_invite: { Args: Record<string, never>; Returns: undefined };
      join_household: { Args: { invite_code: string }; Returns: string | null };
      create_chore_record: { Args: { chore_id: string; member_ids: string[]; completed_at?: string }; Returns: string };
      update_chore_record: { Args: { record_id: string; chore_id: string; member_ids: string[]; completed_at: string }; Returns: undefined };
      delete_chore_record: { Args: { record_id: string }; Returns: undefined };
      get_score_report: { Args: { start_at: string; end_at: string; member_id?: string | null }; Returns: { household_member_id: string; display_name: string; slot: 1 | 2; score: number }[] };
    };
    Enums: { household_role: HouseholdRole };
    CompositeTypes: Record<string, never>;
  };
}
