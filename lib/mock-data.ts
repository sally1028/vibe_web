export type MemberId = "chenghui" | "partner";
export type ChoreIcon = "kitchen" | "clean" | "laundry" | "trash" | "tidy" | "water";

export interface Member {
  id: MemberId;
  name: string;
  shortName: string;
  color: string;
}

export interface Chore {
  id: string;
  name: string;
  category: string;
  points: number;
  icon: ChoreIcon;
}

export interface ChoreRecord {
  id: string;
  choreId: string;
  choreName: string;
  choreCategory: string;
  memberIds: MemberId[];
  totalPoints: number;
  time: string;
  daysAgo: number;
}

export const members: Member[] = [
  { id: "chenghui", name: "程慧", shortName: "慧", color: "#c75f4b" },
  { id: "partner", name: "搭档", shortName: "伴", color: "#556fa6" },
];

export const initialChores: Chore[] = [
  { id: "dishes", name: "洗碗", category: "厨房", points: 3, icon: "kitchen" },
  { id: "floor", name: "拖地", category: "清洁", points: 5, icon: "clean" },
  { id: "laundry", name: "洗衣服", category: "衣物", points: 4, icon: "laundry" },
  { id: "trash", name: "倒垃圾", category: "日常", points: 2, icon: "trash" },
  { id: "living-room", name: "整理客厅", category: "整理", points: 3, icon: "tidy" },
  { id: "bathroom", name: "清洁卫生间", category: "清洁", points: 6, icon: "water" },
];

export const initialRecords: ChoreRecord[] = [
  { id: "r1", choreId: "dishes", choreName: "洗碗", choreCategory: "厨房", memberIds: ["chenghui", "partner"], totalPoints: 3, time: "19:42", daysAgo: 0 },
  { id: "r2", choreId: "trash", choreName: "倒垃圾", choreCategory: "日常", memberIds: ["partner"], totalPoints: 2, time: "18:16", daysAgo: 0 },
  { id: "r3", choreId: "laundry", choreName: "洗衣服", choreCategory: "衣物", memberIds: ["chenghui"], totalPoints: 4, time: "09:20", daysAgo: 0 },
  { id: "r4", choreId: "floor", choreName: "拖地", choreCategory: "清洁", memberIds: ["partner"], totalPoints: 5, time: "20:08", daysAgo: 1 },
  { id: "r5", choreId: "living-room", choreName: "整理客厅", choreCategory: "整理", memberIds: ["chenghui", "partner"], totalPoints: 3, time: "16:35", daysAgo: 1 },
  { id: "r6", choreId: "bathroom", choreName: "清洁卫生间", choreCategory: "清洁", memberIds: ["chenghui"], totalPoints: 6, time: "11:10", daysAgo: 3 },
  { id: "r7", choreId: "dishes", choreName: "洗碗", choreCategory: "厨房", memberIds: ["partner"], totalPoints: 3, time: "20:26", daysAgo: 4 },
  { id: "r8", choreId: "laundry", choreName: "洗衣服", choreCategory: "衣物", memberIds: ["chenghui", "partner"], totalPoints: 4, time: "10:05", daysAgo: 6 },
  { id: "r9", choreId: "trash", choreName: "倒垃圾", choreCategory: "日常", memberIds: ["chenghui"], totalPoints: 2, time: "19:02", daysAgo: 12 },
];
