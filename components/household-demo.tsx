"use client";

import {
  ArrowLeft,
  CalendarBlank,
  ChartBar,
  Check,
  CheckCircle,
  CheckSquare,
  Clock,
  Drop,
  ForkKnife,
  House,
  HouseLine,
  PencilSimple,
  Plus,
  Sparkle,
  TShirt,
  Trash,
  X,
} from "@phosphor-icons/react";
import { FormEvent, useMemo, useState } from "react";
import {
  Chore,
  ChoreIcon,
  ChoreRecord,
  initialChores,
  initialRecords,
  MemberId,
  members,
} from "@/lib/mock-data";

export type TabId = "today" | "chores" | "history";
type Period = "本周" | "本月" | "全部";
type ChoreSheetState = { mode: "create" } | { mode: "edit"; chore: Chore };

const tabs: Array<{ id: TabId; label: string; icon: typeof House }> = [
  { id: "today", label: "今日", icon: House },
  { id: "chores", label: "家务", icon: CheckSquare },
  { id: "history", label: "历史", icon: ChartBar },
];

const formatPoints = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));

function pointsForMember(record: ChoreRecord) {
  return record.totalPoints / record.memberIds.length;
}

function memberTotalsFor(records: ChoreRecord[]) {
  return records.reduce<Record<MemberId, number>>(
    (totals, record) => {
      const share = pointsForMember(record);
      record.memberIds.forEach((memberId) => {
        totals[memberId] += share;
      });
      return totals;
    },
    { chenghui: 0, partner: 0 },
  );
}

function dayLabel(daysAgo: number) {
  if (daysAgo === 0) return "今天";
  if (daysAgo === 1) return "昨天";
  return `${daysAgo} 天前`;
}

function ChoreGlyph({ icon, size = 22 }: { icon: ChoreIcon; size?: number }) {
  const props = { size, weight: "bold" as const };
  if (icon === "kitchen") return <ForkKnife {...props} />;
  if (icon === "laundry") return <TShirt {...props} />;
  if (icon === "trash") return <Trash {...props} />;
  if (icon === "water") return <Drop {...props} />;
  if (icon === "tidy") return <HouseLine {...props} />;
  return <Sparkle {...props} />;
}

export function HouseholdDemo({ initialTab = "today" }: { initialTab?: TabId }) {
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);
  const [isRecording, setIsRecording] = useState(false);
  const [chores, setChores] = useState<Chore[]>(initialChores);
  const [records, setRecords] = useState<ChoreRecord[]>(initialRecords);
  const [sheet, setSheet] = useState<ChoreSheetState | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2200);
  };

  const saveChore = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const category = String(form.get("category") ?? "").trim();
    const points = Number(form.get("points"));
    if (!name || !category || !Number.isFinite(points) || points <= 0) return;

    if (sheet?.mode === "edit") {
      const updated = { ...sheet.chore, name, category, points };
      setChores((current) => current.map((chore) => (chore.id === updated.id ? updated : chore)));
      showToast(`已更新家务：${name}`);
    } else {
      setChores((current) => [
        ...current,
        { id: `chore-${Date.now()}`, name, category, points, icon: "tidy" },
      ]);
      showToast(`已添加家务：${name}`);
    }
    setSheet(null);
  };

  const deleteChore = (chore: Chore) => {
    setChores((current) => current.filter((item) => item.id !== chore.id));
    setSheet(null);
    showToast(`已移除家务：${chore.name}，历史记录保持不变`);
  };

  const addRecord = (chore: Chore, memberIds: MemberId[]) => {
    if (memberIds.length === 0) return;
    const now = new Date();
    const record: ChoreRecord = {
      id: `record-${Date.now()}`,
      choreId: chore.id,
      choreName: chore.name,
      choreCategory: chore.category,
      memberIds,
      totalPoints: chore.points,
      time: now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false }),
      daysAgo: 0,
    };
    setRecords((current) => [record, ...current]);
    setIsRecording(false);
    setActiveTab("today");
    const names = memberIds.map((id) => members.find((member) => member.id === id)?.name).join("、");
    showToast(`${names}完成${chore.name}，每人 ${formatPoints(chore.points / memberIds.length)} 分`);
  };

  return (
    <main className="site-stage">
      <section className="app-shell" aria-label="一起做家务前端演示">
        <div className="app-content">
          {isRecording ? (
            <RecordView chores={chores} onBack={() => setIsRecording(false)} onComplete={addRecord} />
          ) : (
            <>
              {activeTab === "today" && <TodayView records={records} onShowHistory={() => setActiveTab("history")} />}
              {activeTab === "chores" && (
                <ChoresView chores={chores} onAdd={() => setSheet({ mode: "create" })} onEdit={(chore) => setSheet({ mode: "edit", chore })} />
              )}
              {activeTab === "history" && <HistoryView records={records} />}
            </>
          )}
        </div>

        {!isRecording && (
          <button className="record-fab" type="button" onClick={() => setIsRecording(true)} aria-label="记一笔">
            <Plus size={27} weight="bold" />
          </button>
        )}

        {!isRecording && (
          <nav className="bottom-nav" aria-label="主要导航">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  className={selected ? "nav-item active" : "nav-item"}
                  key={tab.id}
                  type="button"
                  aria-current={selected ? "page" : undefined}
                  onClick={() => setActiveTab(tab.id)}
                >
                  <Icon size={23} weight={selected ? "fill" : "regular"} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {toast && (
          <div className="toast" role="status">
            <Check size={18} weight="bold" />
            <span>{toast}</span>
          </div>
        )}

        {sheet && (
          <ChoreSheet
            state={sheet}
            onClose={() => setSheet(null)}
            onSubmit={saveChore}
            onDelete={deleteChore}
          />
        )}
      </section>
    </main>
  );
}

function TodayView({ records, onShowHistory }: { records: ChoreRecord[]; onShowHistory: () => void }) {
  const todayRecords = records.filter((record) => record.daysAgo === 0);
  const totals = memberTotalsFor(todayRecords);
  const date = new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", weekday: "long" }).format(new Date());

  return (
    <div className="screen screen-enter">
      <header className="topbar">
        <div>
          <p className="date-line">{date}</p>
          <h1>今日</h1>
        </div>
        <div className="household-mark" aria-label="当前家庭：程慧和搭档">
          <span>慧</span><span>伴</span>
        </div>
      </header>

      <section className="score-panel" aria-labelledby="today-score-title">
        <div className="panel-heading">
          <div>
            <p className="section-kicker">今日积分</p>
            <h2 id="today-score-title">{todayRecords.length} 笔完成记录</h2>
          </div>
          <CalendarBlank size={22} />
        </div>
        <div className="score-grid">
          {members.map((member) => (
            <div className={`member-score member-${member.id}`} key={member.id}>
              <span className="member-name"><i>{member.shortName}</i>{member.name}</span>
              <strong>{formatPoints(totals[member.id])}</strong>
              <small>分</small>
            </div>
          ))}
        </div>
        <p className="score-note">共同完成的家务按参与人数平均分配，保留半分。</p>
      </section>

      <section className="section-block today-records">
        <div className="section-title-row compact">
          <div><h2>今日记录</h2><p>按完成时间排列</p></div>
          <button className="text-button" type="button" onClick={onShowHistory}>查看历史</button>
        </div>
        {todayRecords.length > 0 ? (
          <RecordList records={todayRecords} />
        ) : (
          <EmptyState title="今天还没有记录" description="点击右下角加号，记录第一项家务。" />
        )}
      </section>
    </div>
  );
}

function RecordView({ chores, onBack, onComplete }: { chores: Chore[]; onBack: () => void; onComplete: (chore: Chore, memberIds: MemberId[]) => void }) {
  const [selectedChoreId, setSelectedChoreId] = useState<string | null>(null);
  const [selectedMemberIds, setSelectedMemberIds] = useState<MemberId[]>(["chenghui"]);
  const selectedChore = chores.find((chore) => chore.id === selectedChoreId);

  const toggleMember = (memberId: MemberId) => {
    setSelectedMemberIds((current) => current.includes(memberId) ? current.filter((id) => id !== memberId) : [...current, memberId]);
  };

  return (
    <div className="screen record-screen screen-enter">
      <header className="record-header">
        <button className="icon-button" type="button" onClick={onBack} aria-label="返回">
          <ArrowLeft size={21} />
        </button>
        <div><p className="section-kicker">记一笔</p><h1>谁完成了什么</h1></div>
      </header>

      <section className="record-step" aria-labelledby="member-step-title">
        <div className="step-heading"><span>1</span><div><h2 id="member-step-title">选择成员</h2><p>可以选择多人，积分会平均分配</p></div></div>
        <div className="member-picker">
          {members.map((member) => {
            const selected = selectedMemberIds.includes(member.id);
            return (
              <button className={selected ? `selected member-${member.id}` : `member-${member.id}`} type="button" key={member.id} onClick={() => toggleMember(member.id)} aria-pressed={selected}>
                <i>{member.shortName}</i><span><strong>{member.name}</strong><small>{selected ? "已选择" : "点击选择"}</small></span>
                <CheckCircle size={22} weight={selected ? "fill" : "regular"} />
              </button>
            );
          })}
        </div>
      </section>

      <section className="record-step" aria-labelledby="chore-step-title">
        <div className="step-heading"><span>2</span><div><h2 id="chore-step-title">选择家务</h2><p>显示当前维护的全部家务</p></div></div>
        {chores.length > 0 ? (
          <div className="record-chore-list">
            {chores.map((chore) => {
              const selected = selectedChoreId === chore.id;
              return (
                <button className={selected ? "record-chore selected" : "record-chore"} type="button" key={chore.id} onClick={() => setSelectedChoreId(chore.id)} aria-pressed={selected}>
                  <span className="chore-icon"><ChoreGlyph icon={chore.icon} /></span>
                  <span className="record-chore-copy"><strong>{chore.name}</strong><small>{chore.category}</small></span>
                  <strong className="chore-points">{chore.points}<small> 分</small></strong>
                  <Check size={18} weight="bold" />
                </button>
              );
            })}
          </div>
        ) : (
          <EmptyState title="还没有可记录的家务" description="先回到家务模块添加一项家务。" />
        )}
      </section>

      <div className="complete-dock">
        <div>
          <span>{selectedChore ? selectedChore.name : "请选择一项家务"}</span>
          <strong>
            {selectedChore && selectedMemberIds.length > 0
              ? `${selectedMemberIds.length} 人 · 每人 ${formatPoints(selectedChore.points / selectedMemberIds.length)} 分`
              : "至少选择一位成员"}
          </strong>
        </div>
        <button className="primary-button" type="button" disabled={!selectedChore || selectedMemberIds.length === 0} onClick={() => selectedChore && onComplete(selectedChore, selectedMemberIds)}>
          完成记录
        </button>
      </div>
    </div>
  );
}

function ChoresView({ chores, onAdd, onEdit }: { chores: Chore[]; onAdd: () => void; onEdit: (chore: Chore) => void }) {
  return (
    <div className="screen screen-enter">
      <PageHeader kicker="家务维护" title="所有家务" description="维护名称、分类和积分。修改或删除不会影响历史记录。" />
      <div className="page-action-row">
        <span>共 {chores.length} 项</span>
        <button className="secondary-button" type="button" onClick={onAdd}><Plus size={18} weight="bold" />新增家务</button>
      </div>
      {chores.length > 0 ? (
        <div className="chore-list">
          {chores.map((chore) => (
            <button className="chore-row" type="button" key={chore.id} onClick={() => onEdit(chore)}>
              <span className="chore-icon large"><ChoreGlyph icon={chore.icon} size={23} /></span>
              <span className="chore-row-copy"><strong>{chore.name}</strong><small>{chore.category}</small></span>
              <strong className="chore-points">{chore.points}<small> 分</small></strong>
              <PencilSimple size={18} />
            </button>
          ))}
        </div>
      ) : (
        <EmptyState title="家务列表为空" description="新增一项家务后，就可以开始记录。" />
      )}
    </div>
  );
}

function HistoryView({ records }: { records: ChoreRecord[] }) {
  const [period, setPeriod] = useState<Period>("本周");
  const [memberFilter, setMemberFilter] = useState<"全部" | MemberId>("全部");
  const periodRecords = useMemo(() => records.filter((record) => period === "本周" ? record.daysAgo <= 6 : period === "本月" ? record.daysAgo <= 29 : true), [period, records]);
  const filteredRecords = memberFilter === "全部" ? periodRecords : periodRecords.filter((record) => record.memberIds.includes(memberFilter));
  const totals = memberTotalsFor(filteredRecords);
  const groupedDays = [...new Set(filteredRecords.map((record) => record.daysAgo))].sort((a, b) => a - b);

  return (
    <div className="screen screen-enter">
      <PageHeader kicker="记录与报表" title="历史" description="从总分回到每一笔具体劳动，筛选结果会同步更新图表。" />
      <div className="history-filters">
        <div className="period-switch" aria-label="时间范围">
          {(["本周", "本月", "全部"] as Period[]).map((item) => <button key={item} type="button" className={period === item ? "active" : ""} onClick={() => setPeriod(item)}>{item}</button>)}
        </div>
        <div className="filter-tabs" aria-label="成员筛选">
          {(["全部", "chenghui", "partner"] as const).map((value) => {
            const label = value === "全部" ? "全部成员" : members.find((member) => member.id === value)?.name;
            return <button key={value} className={memberFilter === value ? "active" : ""} type="button" onClick={() => setMemberFilter(value)}>{label}</button>;
          })}
        </div>
      </div>

      <section className="report-summary" aria-label="成员积分汇总">
        {members.map((member) => (
          <div className={`report-number member-${member.id}`} key={member.id}>
            <span>{member.name}</span><strong>{formatPoints(totals[member.id])}</strong><small>积分</small>
          </div>
        ))}
      </section>

      <WeeklyChart records={filteredRecords} />

      <section className="history-list-section">
        <div className="section-title-row compact"><div><h2>全部记录</h2><p>{filteredRecords.length} 笔符合筛选</p></div></div>
        {filteredRecords.length > 0 ? (
          <div className="record-groups">
            {groupedDays.map((daysAgo) => {
              const dayRecords = filteredRecords.filter((record) => record.daysAgo === daysAgo);
              return <section key={daysAgo}><h3 className="day-heading">{dayLabel(daysAgo)}<span>{dayRecords.length} 笔</span></h3><RecordList records={dayRecords} /></section>;
            })}
          </div>
        ) : (
          <EmptyState title="没有符合条件的记录" description="调整时间或成员筛选后再看。" />
        )}
      </section>
    </div>
  );
}

function WeeklyChart({ records }: { records: ChoreRecord[] }) {
  const days = [6, 5, 4, 3, 2, 1, 0].map((daysAgo) => {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    const totals = memberTotalsFor(records.filter((record) => record.daysAgo === daysAgo));
    return { daysAgo, label: "日一二三四五六"[date.getDay()], totals };
  });
  const max = Math.max(1, ...days.flatMap((day) => members.map((member) => day.totals[member.id])));

  return (
    <section className="chart-card" aria-labelledby="trend-title">
      <div className="chart-heading"><div><h2 id="trend-title">近 7 天趋势</h2><p>按成员实际获得积分</p></div><ChartBar size={23} /></div>
      <div className="bar-chart" aria-label="近七天双人积分柱状图">
        {days.map((day) => (
          <div className="bar-column" key={day.daysAgo}>
            <div className="bars">
              {members.map((member) => <i className={`bar member-${member.id}`} key={member.id} style={{ height: `${Math.max(4, day.totals[member.id] / max * 76)}px` }} />)}
            </div>
            <span>{day.daysAgo === 0 ? "今" : day.label}</span>
          </div>
        ))}
      </div>
      <div className="chart-legend">{members.map((member) => <span key={member.id} className={`member-${member.id}`}><i />{member.name}</span>)}</div>
    </section>
  );
}

function ChoreSheet({ state, onClose, onSubmit, onDelete }: { state: ChoreSheetState; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onDelete: (chore: Chore) => void }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const chore = state.mode === "edit" ? state.chore : null;
  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="bottom-sheet" role="dialog" aria-modal="true" aria-labelledby="chore-sheet-title" onMouseDown={(event) => event.stopPropagation()}>
        <header className="sheet-header">
          <div><p className="section-kicker">家务维护</p><h2 id="chore-sheet-title">{chore ? "编辑家务" : "新增家务"}</h2></div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="关闭"><X size={21} /></button>
        </header>
        <form className="chore-form" onSubmit={onSubmit}>
          <label><span>家务名称</span><input name="name" defaultValue={chore?.name} placeholder="例如：擦窗户" autoFocus required /></label>
          <label><span>分类</span><input name="category" defaultValue={chore?.category} placeholder="例如：清洁" required /></label>
          <label><span>积分</span><input name="points" type="number" min="0.5" max="99" step="0.5" defaultValue={chore?.points ?? 3} required /></label>
          <button className="primary-button" type="submit">保存家务</button>
          {chore && !confirmDelete && <button className="danger-text-button" type="button" onClick={() => setConfirmDelete(true)}>删除这项家务</button>}
          {chore && confirmDelete && (
            <div className="delete-confirm"><p>历史记录不会被删除。确定移除“{chore.name}”吗？</p><div><button type="button" onClick={() => setConfirmDelete(false)}>取消</button><button className="danger-button" type="button" onClick={() => onDelete(chore)}>确认删除</button></div></div>
          )}
        </form>
      </section>
    </div>
  );
}

function PageHeader({ kicker, title, description }: { kicker: string; title: string; description: string }) {
  return <header className="page-header"><p className="section-kicker">{kicker}</p><h1>{title}</h1><p>{description}</p></header>;
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="empty-state"><CheckSquare size={30} /><h2>{title}</h2><p>{description}</p></div>;
}

function RecordList({ records }: { records: ChoreRecord[] }) {
  return (
    <div className="record-list">
      {records.map((record) => {
        const share = pointsForMember(record);
        const recordMembers = record.memberIds.map((id) => members.find((member) => member.id === id) ?? members[0]);
        return (
          <article className="record-row" key={record.id}>
            <span className="record-people" aria-label={recordMembers.map((member) => member.name).join("和")}>
              {recordMembers.map((member) => <i className={`member-${member.id}`} key={member.id}>{member.shortName}</i>)}
            </span>
            <span className="record-copy"><strong>{record.choreName}</strong><small><Clock size={14} />{record.time} · {recordMembers.map((member) => member.name).join("、")}</small></span>
            <span className="record-points"><strong>{formatPoints(record.totalPoints)}</strong><small>{recordMembers.length > 1 ? `每人 ${formatPoints(share)}` : "积分"}</small></span>
          </article>
        );
      })}
    </div>
  );
}
