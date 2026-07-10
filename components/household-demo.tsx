"use client";

import {
  CalendarBlank,
  ChartBar,
  Check,
  CheckSquare,
  Clock,
  Drop,
  ForkKnife,
  House,
  HouseLine,
  ListBullets,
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
  weeklyScores,
} from "@/lib/mock-data";

export type TabId = "today" | "chores" | "records" | "reports";
type Period = "本周" | "本月" | "今年";

const tabs: Array<{ id: TabId; label: string; icon: typeof House }> = [
  { id: "today", label: "今日", icon: House },
  { id: "chores", label: "家务", icon: CheckSquare },
  { id: "records", label: "记录", icon: ListBullets },
  { id: "reports", label: "报表", icon: ChartBar },
];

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
  const [activeMember, setActiveMember] = useState<MemberId>("chenghui");
  const [chores, setChores] = useState<Chore[]>(initialChores);
  const [records, setRecords] = useState<ChoreRecord[]>(initialRecords);
  const [period, setPeriod] = useState<Period>("本周");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const todayTotals = useMemo(() => {
    const today = records.filter((record) => record.day === "今天");
    return {
      chenghui: today.filter((record) => record.memberId === "chenghui").reduce((sum, record) => sum + record.points, 0),
      partner: today.filter((record) => record.memberId === "partner").reduce((sum, record) => sum + record.points, 0),
    };
  }, [records]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2200);
  };

  const addRecord = (chore: Chore) => {
    const now = new Date();
    const time = now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
    setRecords((current) => [
      {
        id: `r-${Date.now()}`,
        choreId: chore.id,
        choreName: chore.name,
        memberId: activeMember,
        points: chore.points,
        time,
        day: "今天",
      },
      ...current,
    ]);
    const member = members.find((item) => item.id === activeMember);
    showToast(`${member?.name ?? "成员"}完成了${chore.name}，增加 ${chore.points} 分`);
  };

  const deleteRecord = (recordId: string) => {
    setRecords((current) => current.filter((record) => record.id !== recordId));
    showToast("这条记录已删除");
  };

  const addChore = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const points = Number(form.get("points"));
    if (!name || !Number.isFinite(points) || points < 1) return;
    setChores((current) => [
      ...current,
      { id: `chore-${Date.now()}`, name, category: "自定义", points, icon: "tidy" },
    ]);
    setSheetOpen(false);
    showToast(`已添加家务：${name}`);
  };

  return (
    <main className="site-stage">
      <section className="app-shell" aria-label="一起做家务前端演示">
        <div className="app-content">
          {activeTab === "today" && (
            <TodayView
              activeMember={activeMember}
              chores={chores}
              records={records}
              totals={todayTotals}
              onMemberChange={setActiveMember}
              onAddRecord={addRecord}
              onShowRecords={() => setActiveTab("records")}
            />
          )}
          {activeTab === "chores" && <ChoresView chores={chores} onAdd={() => setSheetOpen(true)} onRecord={addRecord} />}
          {activeTab === "records" && <RecordsView records={records} onDelete={deleteRecord} />}
          {activeTab === "reports" && <ReportsView period={period} onPeriodChange={setPeriod} />}
        </div>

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

        {toast && (
          <div className="toast" role="status">
            <Check size={18} weight="bold" />
            <span>{toast}</span>
          </div>
        )}

        {sheetOpen && (
          <div className="sheet-backdrop" role="presentation" onMouseDown={() => setSheetOpen(false)}>
            <section className="bottom-sheet" role="dialog" aria-modal="true" aria-labelledby="new-chore-title" onMouseDown={(event) => event.stopPropagation()}>
              <header className="sheet-header">
                <div>
                  <p className="section-kicker">家务模块</p>
                  <h2 id="new-chore-title">添加一项家务</h2>
                </div>
                <button className="icon-button" type="button" onClick={() => setSheetOpen(false)} aria-label="关闭">
                  <X size={21} />
                </button>
              </header>
              <form className="chore-form" onSubmit={addChore}>
                <label>
                  <span>家务名称</span>
                  <input name="name" placeholder="例如：擦窗户" autoFocus required />
                </label>
                <label>
                  <span>默认积分</span>
                  <input name="points" type="number" min="1" max="99" defaultValue="3" required />
                </label>
                <button className="primary-button" type="submit">保存家务</button>
              </form>
            </section>
          </div>
        )}
      </section>
    </main>
  );
}

function TodayView({
  activeMember,
  chores,
  records,
  totals,
  onMemberChange,
  onAddRecord,
  onShowRecords,
}: {
  activeMember: MemberId;
  chores: Chore[];
  records: ChoreRecord[];
  totals: Record<MemberId, number>;
  onMemberChange: (id: MemberId) => void;
  onAddRecord: (chore: Chore) => void;
  onShowRecords: () => void;
}) {
  const todayCount = records.filter((record) => record.day === "今天").length;
  const difference = Math.abs(totals.chenghui - totals.partner);
  const leader = totals.chenghui === totals.partner ? null : totals.chenghui > totals.partner ? "程慧" : "搭档";
  return (
    <div className="screen screen-enter">
      <header className="topbar">
        <div>
          <p className="date-line">7 月 10 日 · 星期五</p>
          <h1>今天的家，一起维护</h1>
        </div>
        <button className="avatar-button" type="button" aria-label="当前用户：程慧">慧</button>
      </header>

      <section className="score-panel" aria-labelledby="today-score-title">
        <div className="panel-heading">
          <div>
            <p className="section-kicker">今日积分</p>
            <h2 id="today-score-title">已经完成 {todayCount} 项家务</h2>
          </div>
          <CalendarBlank size={22} />
        </div>
        <div className="score-grid">
          {members.map((member) => (
            <div className="member-score" key={member.id}>
              <span className="member-name"><i style={{ backgroundColor: member.color }}>{member.shortName}</i>{member.name}</span>
              <strong style={{ color: member.color }}>{totals[member.id]}</strong>
              <small>分</small>
            </div>
          ))}
        </div>
        <p className="score-note">{leader ? `${leader}今天暂时多 ${difference} 分，每一项劳动都已经记下。` : "今天积分相同，每一项劳动都已经记下。"}</p>
      </section>

      <section className="section-block">
        <div className="section-title-row">
          <div>
            <h2>记一笔</h2>
            <p>先选择这项家务是谁完成的</p>
          </div>
          <div className="member-switch" aria-label="选择记录人">
            {members.map((member) => (
              <button
                key={member.id}
                type="button"
                className={activeMember === member.id ? "selected" : ""}
                onClick={() => onMemberChange(member.id)}
              >
                {member.name}
              </button>
            ))}
          </div>
        </div>
        <div className="quick-grid">
          {chores.slice(0, 4).map((chore) => (
            <button className="quick-chore" type="button" key={chore.id} onClick={() => onAddRecord(chore)}>
              <span className="chore-icon"><ChoreGlyph icon={chore.icon} /></span>
              <span className="quick-copy"><strong>{chore.name}</strong><small>{chore.category}</small></span>
              <span className="point-value">+{chore.points}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="section-block recent-section">
        <div className="section-title-row compact">
          <div><h2>最近记录</h2><p>两个人都能看到</p></div>
          <button className="text-button" type="button" onClick={onShowRecords}>全部记录</button>
        </div>
        <RecordList records={records.filter((record) => record.day === "今天").slice(0, 3)} />
      </section>
    </div>
  );
}

function ChoresView({ chores, onAdd, onRecord }: { chores: Chore[]; onAdd: () => void; onRecord: (chore: Chore) => void }) {
  return (
    <div className="screen screen-enter">
      <PageHeader kicker="家务模块" title="家里的事情，拆清楚" description="积分只是参考，先让每一份劳动都被看见。" />
      <button className="primary-button add-button" type="button" onClick={onAdd}><Plus size={19} weight="bold" />添加家务</button>
      <div className="chore-list">
        {chores.map((chore) => (
          <article className="chore-row" key={chore.id}>
            <span className="chore-icon large"><ChoreGlyph icon={chore.icon} size={23} /></span>
            <div className="chore-row-copy"><strong>{chore.name}</strong><span>{chore.category} · 中等频率</span></div>
            <strong className="chore-points">{chore.points}<small> 分</small></strong>
            <button className="small-action" type="button" onClick={() => onRecord(chore)}>记录</button>
          </article>
        ))}
      </div>
    </div>
  );
}

function RecordsView({ records, onDelete }: { records: ChoreRecord[]; onDelete: (id: string) => void }) {
  const [filter, setFilter] = useState<"全部" | MemberId>("全部");
  const filtered = filter === "全部" ? records : records.filter((record) => record.memberId === filter);
  return (
    <div className="screen screen-enter">
      <PageHeader kicker="家务记录" title="每一笔，都有时间" description="查看、筛选和管理已经完成的家务。" />
      <div className="filter-tabs" aria-label="筛选记录">
        {(["全部", "chenghui", "partner"] as const).map((value) => {
          const label = value === "全部" ? "全部" : members.find((member) => member.id === value)?.name;
          return <button key={value} className={filter === value ? "active" : ""} type="button" onClick={() => setFilter(value)}>{label}</button>;
        })}
      </div>
      {filtered.length === 0 ? (
        <div className="empty-state"><CheckSquare size={32} /><h2>这里还没有记录</h2><p>完成一项家务后，它会出现在这里。</p></div>
      ) : (
        <div className="record-groups">
          {(["今天", "昨天"] as const).map((day) => {
            const dayRecords = filtered.filter((record) => record.day === day);
            if (dayRecords.length === 0) return null;
            return (
              <section key={day}>
                <h2 className="day-heading">{day}<span>{dayRecords.length} 条</span></h2>
                <RecordList records={dayRecords} editable onDelete={onDelete} />
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ReportsView({ period, onPeriodChange }: { period: Period; onPeriodChange: (period: Period) => void }) {
  const multiplier = period === "本周" ? 1 : period === "本月" ? 4 : 28;
  const chenghui = 44 * multiplier;
  const partner = 32 * multiplier;
  return (
    <div className="screen screen-enter">
      <PageHeader kicker="积分报表" title="这一段时间，谁做了什么" description="积分和次数一起看，不让一张总分盖住具体劳动。" />
      <div className="period-switch" aria-label="报表周期">
        {(["本周", "本月", "今年"] as Period[]).map((item) => (
          <button key={item} type="button" className={period === item ? "active" : ""} onClick={() => onPeriodChange(item)}>{item}</button>
        ))}
      </div>
      <section className="report-summary">
        <div className="report-number"><span>程慧</span><strong style={{ color: members[0].color }}>{chenghui}</strong><small>积分</small></div>
        <div className="report-divider" />
        <div className="report-number"><span>搭档</span><strong style={{ color: members[1].color }}>{partner}</strong><small>积分</small></div>
      </section>
      <section className="chart-card" aria-labelledby="trend-title">
        <div className="chart-heading"><div><h2 id="trend-title">每日趋势</h2><p>按完成日期统计</p></div><ChartBar size={23} /></div>
        <div className="bar-chart" aria-label="本周双人积分柱状图">
          {weeklyScores.map((day) => (
            <div className="bar-column" key={day.label}>
              <div className="bars">
                <i style={{ height: `${day.chenghui * 7}px`, backgroundColor: members[0].color }} />
                <i style={{ height: `${day.partner * 7}px`, backgroundColor: members[1].color }} />
              </div>
              <span>{day.label}</span>
            </div>
          ))}
        </div>
        <div className="chart-legend"><span><i style={{ backgroundColor: members[0].color }} />程慧</span><span><i style={{ backgroundColor: members[1].color }} />搭档</span></div>
      </section>
      <section className="breakdown-section">
        <div className="section-title-row compact"><div><h2>家务分布</h2><p>按累计积分排序</p></div></div>
        {[{ name: "厨房", value: 14 }, { name: "清洁", value: 12 }, { name: "衣物", value: 8 }, { name: "整理", value: 6 }].map((item, index) => (
          <div className="breakdown-row" key={item.name}><span>{index + 1}</span><strong>{item.name}</strong><small>{item.value} 分</small></div>
        ))}
      </section>
    </div>
  );
}

function PageHeader({ kicker, title, description }: { kicker: string; title: string; description: string }) {
  return <header className="page-header"><p className="section-kicker">{kicker}</p><h1>{title}</h1><p>{description}</p></header>;
}

function RecordList({ records, editable = false, onDelete }: { records: ChoreRecord[]; editable?: boolean; onDelete?: (id: string) => void }) {
  return (
    <div className="record-list">
      {records.map((record) => {
        const member = members.find((item) => item.id === record.memberId) ?? members[0];
        return (
          <article className="record-row" key={record.id}>
            <span className="record-initial" style={{ backgroundColor: `${member.color}18`, color: member.color }}>{member.shortName}</span>
            <div className="record-copy"><strong>{record.choreName}</strong><span><Clock size={14} />{record.time} · {member.name}</span></div>
            <strong className="record-points" style={{ color: member.color }}>+{record.points}</strong>
            {editable && <button className="delete-button" type="button" aria-label={`删除${record.choreName}记录`} onClick={() => onDelete?.(record.id)}><Trash size={18} /></button>}
          </article>
        );
      })}
    </div>
  );
}
