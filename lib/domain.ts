export type MemberSlot = 1 | 2;
export type ChoreIcon = "kitchen" | "clean" | "laundry" | "trash" | "tidy" | "water";

export interface HouseholdMember {
  id: string;
  userId: string;
  name: string;
  shortName: string;
  slot: MemberSlot;
  role: "owner" | "member";
}

export interface Chore {
  id: string;
  householdId: string;
  name: string;
  category: string;
  points: number;
  icon: ChoreIcon;
}

export interface ChoreRecordMember {
  memberId: string;
  points: number;
}

export interface ChoreRecord {
  id: string;
  choreId: string | null;
  choreName: string;
  choreCategory: string;
  totalPoints: number;
  completedAt: string;
  members: ChoreRecordMember[];
}

export interface ScoreReport {
  memberId: string;
  score: number;
}

export interface HouseholdAppData {
  household: { id: string; name: string; timezone: "Asia/Shanghai" };
  currentMemberId: string;
  members: HouseholdMember[];
  chores: Chore[];
  records: ChoreRecord[];
  hasMoreRecords: boolean;
  scores: Record<"today" | "week" | "month" | "all", ScoreReport[]>;
}
