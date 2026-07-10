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
  memberId: MemberId;
  points: number;
  time: string;
  day: "今天" | "昨天";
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
  { id: "r1", choreId: "dishes", choreName: "洗碗", memberId: "chenghui", points: 3, time: "19:42", day: "今天" },
  { id: "r2", choreId: "trash", choreName: "倒垃圾", memberId: "partner", points: 2, time: "18:16", day: "今天" },
  { id: "r3", choreId: "laundry", choreName: "洗衣服", memberId: "chenghui", points: 4, time: "09:20", day: "今天" },
  { id: "r4", choreId: "floor", choreName: "拖地", memberId: "partner", points: 5, time: "20:08", day: "昨天" },
  { id: "r5", choreId: "living-room", choreName: "整理客厅", memberId: "chenghui", points: 3, time: "16:35", day: "昨天" },
];

export const weeklyScores = [
  { label: "一", chenghui: 5, partner: 3 },
  { label: "二", chenghui: 3, partner: 6 },
  { label: "三", chenghui: 8, partner: 4 },
  { label: "四", chenghui: 4, partner: 7 },
  { label: "五", chenghui: 7, partner: 2 },
  { label: "六", chenghui: 10, partner: 8 },
  { label: "日", chenghui: 7, partner: 2 },
];
