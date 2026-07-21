"use client";

import {
  ArrowLeft, CalendarBlank, ChartBar, Check, CheckCircle, CheckSquare, Clock, Drop, ForkKnife,
  Gear, House, HouseLine, PencilSimple, Plus, SignOut, Sparkle, TShirt, Trash, Users, X,
} from "@phosphor-icons/react";
import { FormEvent, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "@/app/actions";
import {
  createInvite, createRecord, loadMoreRecords, removeChore, removeRecord, revokeInvite, saveChore, updateRecord,
} from "@/lib/data/browser";
import type { Chore, ChoreIcon, ChoreRecord, HouseholdAppData, HouseholdMember } from "@/lib/domain";
import { createClient } from "@/lib/supabase/client";

type Tab = "today" | "chores" | "history";
type Period = "week" | "month" | "all";
type ChoreEditor = { mode: "create" } | { mode: "edit"; chore: Chore };

const tabItems = [
  { id: "today" as const, label: "今日", icon: House },
  { id: "chores" as const, label: "家务", icon: CheckSquare },
  { id: "history" as const, label: "历史", icon: ChartBar },
];

function formatPoints(value: number) { return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0$/, ""); }
function shanghaiDay(value: string | Date) { return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date(value)); }
function formatTime(value: string) { return new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(value)); }
function datetimeInputValue(value = new Date().toISOString()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(value));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}
function toShanghaiIso(value: string) { return new Date(`${value}:00+08:00`).toISOString(); }

function ChoreGlyph({ icon, size = 22 }: { icon: ChoreIcon; size?: number }) {
  const props = { size, weight: "bold" as const };
  if (icon === "kitchen") return <ForkKnife {...props} />;
  if (icon === "laundry") return <TShirt {...props} />;
  if (icon === "trash") return <Trash {...props} />;
  if (icon === "water") return <Drop {...props} />;
  if (icon === "tidy") return <HouseLine {...props} />;
  return <Sparkle {...props} />;
}

export function HouseholdApp({ initialData }: { initialData: HouseholdAppData }) {
  const router = useRouter();
  const client = useMemo(() => createClient(), []);
  const [data, setData] = useState(initialData);
  const [tab, setTab] = useState<Tab>("today");
  const [recordEditor, setRecordEditor] = useState<ChoreRecord | "create" | null>(null);
  const [choreEditor, setChoreEditor] = useState<ChoreEditor | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let disposed = false;
    let channel: ReturnType<typeof client.channel> | null = null;
    const refresh = () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      refreshTimer.current = setTimeout(() => router.refresh(), 220);
    };
    void client.realtime.setAuth().then(() => {
      if (disposed) return;
      channel = client.channel(`household:${data.household.id}`, { config: { private: true } })
        .on("broadcast", { event: "household_changed" }, refresh)
        .subscribe((status) => { if (status === "SUBSCRIBED") refresh(); });
    });
    return () => {
      disposed = true;
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      if (channel) void client.removeChannel(channel);
    };
  }, [client, data.household.id, router]);

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2400);
  };
  const currentMember = data.members.find((member) => member.id === data.currentMemberId)!;

  return (
    <main className="site-stage">
      <section className="app-shell" aria-label={`${data.household.name}家务协作`}>
        <div className="app-content">
          {recordEditor ? (
            <RecordEditor data={data} record={recordEditor === "create" ? null : recordEditor} client={client}
              onBack={() => setRecordEditor(null)} onSaved={(message) => { setRecordEditor(null); notify(message); router.refresh(); }} />
          ) : (
            <>
              {tab === "today" && <TodayView data={data} onSettings={() => setSettingsOpen(true)} onHistory={() => setTab("history")} onEditRecord={setRecordEditor} />}
              {tab === "chores" && <ChoresView data={data} onCreate={() => setChoreEditor({ mode: "create" })} onEdit={(chore) => setChoreEditor({ mode: "edit", chore })} />}
              {tab === "history" && <HistoryView data={data} client={client} setData={setData} onEditRecord={setRecordEditor} />}
            </>
          )}
        </div>
        {!recordEditor && <button className="record-fab" type="button" onClick={() => setRecordEditor("create")} aria-label="记一笔"><Plus size={27} weight="bold" /></button>}
        {!recordEditor && <nav className="bottom-nav" aria-label="主要导航">{tabItems.map((item) => {
          const Icon = item.icon; const selected = tab === item.id;
          return <button className={selected ? "nav-item active" : "nav-item"} key={item.id} type="button" aria-current={selected ? "page" : undefined} onClick={() => setTab(item.id)}><Icon size={23} weight={selected ? "fill" : "regular"} /><span>{item.label}</span></button>;
        })}</nav>}
        {toast && <div className="toast" role="status"><Check size={18} weight="bold" /><span>{toast}</span></div>}
        {choreEditor && <ChoreSheet state={choreEditor} householdId={data.household.id} client={client} onClose={() => setChoreEditor(null)} onSaved={(message) => { setChoreEditor(null); notify(message); router.refresh(); }} />}
        {settingsOpen && <SettingsSheet household={data.household} member={currentMember} client={client} onClose={() => setSettingsOpen(false)} />}
      </section>
    </main>
  );
}

function TodayView({ data, onSettings, onHistory, onEditRecord }: { data: HouseholdAppData; onSettings: () => void; onHistory: () => void; onEditRecord: (record: ChoreRecord) => void }) {
  const today = shanghaiDay(new Date());
  const records = data.records.filter((record) => shanghaiDay(record.completedAt) === today);
  const scores = new Map(data.scores.today.map((row) => [row.memberId, row.score]));
  const date = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", month: "long", day: "numeric", weekday: "long" }).format(new Date());
  return <div className="screen screen-enter">
    <header className="topbar"><div><p className="date-line">{date}</p><h1>今日</h1></div><button className="household-button" type="button" onClick={onSettings} aria-label="家庭设置"><span>{data.members.map((member) => member.shortName).join("")}</span><Gear size={19} /></button></header>
    <section className="score-panel"><div className="panel-heading"><div><p className="section-kicker">今日积分</p><h2>{records.length} 笔完成记录</h2></div><CalendarBlank size={22} /></div>
      <div className="score-grid">{data.members.map((member) => <div className={`member-score member-slot-${member.slot}`} key={member.id}><span className="member-name"><i>{member.shortName}</i>{member.name}</span><strong>{formatPoints(scores.get(member.id) ?? 0)}</strong><small>分</small></div>)}</div>
      <p className="score-note">共同完成的家务按参与人数平均分配。</p>
    </section>
    <section className="section-block today-records"><div className="section-title-row compact"><div><h2>今日记录</h2><p>按完成时间排列</p></div><button className="text-button" type="button" onClick={onHistory}>查看历史</button></div>
      {records.length ? <RecordList records={records} members={data.members} onEdit={onEditRecord} /> : <EmptyState title="今天还没有记录" description="点击右下角加号，记录第一项家务。" />}
    </section>
  </div>;
}

function ChoresView({ data, onCreate, onEdit }: { data: HouseholdAppData; onCreate: () => void; onEdit: (chore: Chore) => void }) {
  return <div className="screen screen-enter"><PageHeader kicker="家务维护" title="所有家务" description="名称、分类和积分的修改不会改变历史快照。" />
    <div className="page-action-row"><span>共 {data.chores.length} 项</span><button className="secondary-button" type="button" onClick={onCreate}><Plus size={18} weight="bold" />新增家务</button></div>
    <div className="chore-list">{data.chores.map((chore) => <button className="chore-row" type="button" key={chore.id} onClick={() => onEdit(chore)}><span className="chore-icon large"><ChoreGlyph icon={chore.icon} size={23} /></span><span className="chore-row-copy"><strong>{chore.name}</strong><small>{chore.category}</small></span><strong className="chore-points">{formatPoints(chore.points)}<small> 分</small></strong><PencilSimple size={18} /></button>)}</div>
  </div>;
}

function HistoryView({ data, client, setData, onEditRecord }: { data: HouseholdAppData; client: ReturnType<typeof createClient>; setData: (value: HouseholdAppData) => void; onEditRecord: (record: ChoreRecord) => void }) {
  const [period, setPeriod] = useState<Period>("week");
  const [memberId, setMemberId] = useState<string>("all");
  const [loading, startTransition] = useTransition();
  const now = new Date();
  const visible = data.records.filter((record) => {
    const date = new Date(record.completedAt);
    const inPeriod = period === "all" || (period === "month" ? shanghaiDay(date).slice(0, 7) === shanghaiDay(now).slice(0, 7) : now.getTime() - date.getTime() <= 7 * 86400000);
    return inPeriod && (memberId === "all" || record.members.some((member) => member.memberId === memberId));
  });
  const scores = new Map(data.scores[period].map((row) => [row.memberId, row.score]));
  const loadMore = () => startTransition(async () => {
    const cursor = data.records.at(-1); if (!cursor) return;
    const result = await loadMoreRecords(client, data.household.id, cursor);
    if (result.ok) setData({ ...data, records: [...data.records, ...result.records], hasMoreRecords: result.hasMore });
  });
  return <div className="screen screen-enter"><PageHeader kicker="记录与报表" title="历史" description="积分由数据库对完整筛选范围汇总。" />
    <div className="history-filters"><div className="period-switch">{(["week", "month", "all"] as Period[]).map((value) => <button key={value} type="button" className={period === value ? "active" : ""} onClick={() => setPeriod(value)}>{{ week: "本周", month: "本月", all: "全部" }[value]}</button>)}</div>
      <div className="filter-tabs"><button className={memberId === "all" ? "active" : ""} type="button" onClick={() => setMemberId("all")}>全部成员</button>{data.members.map((member) => <button key={member.id} className={memberId === member.id ? "active" : ""} type="button" onClick={() => setMemberId(member.id)}>{member.name}</button>)}</div></div>
    <section className="report-summary">{data.members.filter((member) => memberId === "all" || member.id === memberId).map((member) => <div className={`report-number member-slot-${member.slot}`} key={member.id}><span>{member.name}</span><strong>{formatPoints(scores.get(member.id) ?? 0)}</strong><small>积分</small></div>)}</section>
    <section className="history-list-section"><div className="section-title-row compact"><div><h2>完成记录</h2><p>{visible.length} 笔已加载记录符合筛选</p></div></div>{visible.length ? <RecordList records={visible} members={data.members} onEdit={onEditRecord} /> : <EmptyState title="没有符合条件的记录" description="调整时间或成员筛选后再看。" />}
      {data.hasMoreRecords && period === "all" && <button className="secondary-button load-more" type="button" disabled={loading} onClick={loadMore}>{loading ? "加载中…" : "加载更多"}</button>}
    </section>
  </div>;
}

function RecordEditor({ data, record, client, onBack, onSaved }: { data: HouseholdAppData; record: ChoreRecord | null; client: ReturnType<typeof createClient>; onBack: () => void; onSaved: (message: string) => void }) {
  const [choreId, setChoreId] = useState(record?.choreId ?? "");
  const [memberIds, setMemberIds] = useState<string[]>(record?.members.map((member) => member.memberId) ?? [data.currentMemberId]);
  const [completedAt, setCompletedAt] = useState(datetimeInputValue(record?.completedAt));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const toggle = (id: string) => setMemberIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  const submit = () => startTransition(async () => {
    setError(null);
    if (!choreId || !memberIds.length) return setError("请选择家务和至少一位成员");
    const iso = toShanghaiIso(completedAt);
    if (new Date(iso).getTime() > Date.now() + 5 * 60_000) return setError("完成时间不能晚于当前时间");
    const result = record ? await updateRecord(client, record.id, choreId, memberIds, iso) : await createRecord(client, choreId, memberIds, iso);
    if (!result.ok) return setError(result.message);
    onSaved(record ? "记录已更新" : "家务已记录");
  });
  const deleteCurrent = () => record && startTransition(async () => { const result = await removeRecord(client, record.id); if (!result.ok) setError(result.message); else onSaved("记录已删除"); });
  return <div className="screen record-screen screen-enter"><header className="record-header"><button className="icon-button" type="button" onClick={onBack}><ArrowLeft size={21} /></button><div><p className="section-kicker">{record ? "编辑记录" : "记一笔"}</p><h1>谁完成了什么？</h1></div></header>
    <section className="record-step"><div className="step-heading"><span>1</span><div><h2>选择成员</h2><p>可选择一位或两位成员</p></div></div><div className="member-picker">{data.members.map((member) => { const selected = memberIds.includes(member.id); return <button className={selected ? `selected member-slot-${member.slot}` : `member-slot-${member.slot}`} type="button" key={member.id} onClick={() => toggle(member.id)} aria-pressed={selected}><i>{member.shortName}</i><span><strong>{member.name}</strong><small>{selected ? "已选择" : "点击选择"}</small></span><CheckCircle size={22} weight={selected ? "fill" : "regular"} /></button>; })}</div></section>
    <section className="record-step"><div className="step-heading"><span>2</span><div><h2>选择家务</h2><p>历史记录会保存当前快照</p></div></div><div className="record-chore-list">{data.chores.map((chore) => <button className={choreId === chore.id ? "record-chore selected" : "record-chore"} type="button" key={chore.id} onClick={() => setChoreId(chore.id)}><span className="chore-icon"><ChoreGlyph icon={chore.icon} /></span><span className="record-chore-copy"><strong>{chore.name}</strong><small>{chore.category}</small></span><strong className="chore-points">{formatPoints(chore.points)}<small> 分</small></strong></button>)}</div></section>
    <section className="record-step"><div className="step-heading"><span>3</span><div><h2>完成时间</h2><p>使用上海时区，可补记历史</p></div></div><label className="datetime-field"><span>日期与时间</span><input type="datetime-local" value={completedAt} onChange={(event) => setCompletedAt(event.target.value)} max={datetimeInputValue()} /></label></section>
    {error && <p className="form-error record-error">{error}</p>}<div className="complete-dock"><button className="primary-button" type="button" disabled={pending || !choreId || !memberIds.length} onClick={submit}>{pending ? "保存中…" : record ? "保存修改" : "完成记录"}</button>{record && <button className="danger-text-button" type="button" disabled={pending} onClick={deleteCurrent}>删除记录</button>}</div>
  </div>;
}

function ChoreSheet({ state, householdId, client, onClose, onSaved }: { state: ChoreEditor; householdId: string; client: ReturnType<typeof createClient>; onClose: () => void; onSaved: (message: string) => void }) {
  const chore = state.mode === "edit" ? state.chore : null;
  const [error, setError] = useState<string | null>(null); const [pending, startTransition] = useTransition();
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const form = new FormData(event.currentTarget); startTransition(async () => {
    const result = await saveChore(client, householdId, { id: chore?.id ?? "", name: String(form.get("name") ?? "").trim(), category: String(form.get("category") ?? "").trim(), points: Number(form.get("points")), icon: (chore?.icon ?? "tidy") });
    if (!result.ok) setError(result.message); else onSaved(chore ? "家务已更新" : "家务已新增");
  }); };
  const remove = () => chore && startTransition(async () => { const result = await removeChore(client, householdId, chore.id); if (!result.ok) setError(result.message); else onSaved("家务已删除，历史快照保留"); });
  return <div className="sheet-backdrop" onMouseDown={onClose}><section className="bottom-sheet" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}><header className="sheet-header"><div><p className="section-kicker">家务维护</p><h2>{chore ? "编辑家务" : "新增家务"}</h2></div><button className="icon-button" type="button" onClick={onClose}><X size={21} /></button></header><form className="chore-form" onSubmit={submit}><label><span>家务名称</span><input name="name" defaultValue={chore?.name} required maxLength={40} /></label><label><span>分类</span><input name="category" defaultValue={chore?.category} required maxLength={30} /></label><label><span>积分</span><input name="points" type="number" min="0.5" max="99" step="0.5" defaultValue={chore?.points ?? 3} required /></label>{error && <p className="form-error">{error}</p>}<button className="primary-button" type="submit" disabled={pending}>{pending ? "保存中…" : "保存家务"}</button>{chore && <button className="danger-text-button" type="button" disabled={pending} onClick={remove}>删除这项家务</button>}</form></section></div>;
}

function SettingsSheet({ household, member, client, onClose }: { household: HouseholdAppData["household"]; member: HouseholdMember; client: ReturnType<typeof createClient>; onClose: () => void }) {
  const [invite, setInvite] = useState<{ code: string; expires_at: string } | null>(null); const [error, setError] = useState<string | null>(null); const [pending, startTransition] = useTransition();
  const generate = () => startTransition(async () => { const result = await createInvite(client); if (!result.ok) setError(result.message); else { setInvite(result.invite); setError(null); } });
  const revoke = () => startTransition(async () => { const result = await revokeInvite(client); if (!result.ok) setError(result.message); else setInvite(null); });
  return <div className="sheet-backdrop" onMouseDown={onClose}><section className="bottom-sheet" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}><header className="sheet-header"><div><p className="section-kicker">家庭设置</p><h2>{household.name}</h2></div><button className="icon-button" type="button" onClick={onClose}><X size={21} /></button></header><div className="settings-content"><p><Users size={19} />你是{member.role === "owner" ? "创建者" : "家庭成员"}</p>{member.role === "owner" && <div className="invite-panel"><h3>邀请第二位成员</h3><p>邀请码只能使用一次，24 小时后失效。生成新码会撤销旧码。</p>{invite && <div className="invite-code"><strong>{invite.code}</strong><small>有效至 {new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", dateStyle: "medium", timeStyle: "short" }).format(new Date(invite.expires_at))}</small></div>}{error && <p className="form-error">{error}</p>}<button className="secondary-button" type="button" disabled={pending} onClick={generate}>{invite ? "重新生成" : "生成邀请码"}</button>{invite && <button className="danger-text-button" type="button" disabled={pending} onClick={revoke}>撤销邀请码</button>}</div>}<form action={signOut}><button className="secondary-button signout-button" type="submit"><SignOut size={18} />退出登录</button></form></div></section></div>;
}

function RecordList({ records, members, onEdit }: { records: ChoreRecord[]; members: HouseholdMember[]; onEdit: (record: ChoreRecord) => void }) {
  return <div className="record-list">{records.map((record) => { const people = record.members.map((entry) => members.find((member) => member.id === entry.memberId)).filter((member): member is HouseholdMember => Boolean(member)); return <button className="record-row record-row-button" type="button" key={record.id} onClick={() => onEdit(record)}><span className="record-people">{people.map((member) => <i className={`member-slot-${member.slot}`} key={member.id}>{member.shortName}</i>)}</span><span className="record-copy"><strong>{record.choreName}</strong><small><Clock size={14} />{formatTime(record.completedAt)} · {people.map((member) => member.name).join("、")}</small></span><span className="record-points"><strong>{formatPoints(record.totalPoints)}</strong><small>{people.length > 1 ? `每人 ${formatPoints(record.totalPoints / people.length)}` : "积分"}</small></span></button>; })}</div>;
}
function PageHeader({ kicker, title, description }: { kicker: string; title: string; description: string }) { return <header className="page-header"><p className="section-kicker">{kicker}</p><h1>{title}</h1><p>{description}</p></header>; }
function EmptyState({ title, description }: { title: string; description: string }) { return <div className="empty-state"><CheckSquare size={30} /><h2>{title}</h2><p>{description}</p></div>; }
