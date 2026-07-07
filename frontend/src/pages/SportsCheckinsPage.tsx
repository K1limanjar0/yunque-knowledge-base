import { Dumbbell, LoaderCircle, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { api } from "../api/client";
import InteractionPanel from "../components/InteractionPanel";
import type {
  CreateSportsCheckinRequest,
  SportsCheckin,
  SportType,
  SportTypeFilter,
  UpdateSportsCheckinRequest,
  User,
} from "../api/types";
import { formatApiDateTime } from "../utils/date";
import { filterSportsCheckinsByType } from "../utils/sportsCheckins";

interface SportsCheckinsPageProps {
  currentUser: User;
}

interface SportsFormState {
  member_name: string;
  sport_type: SportType;
  checkin_date: string;
  duration_minutes: string;
  distance_km: string;
  note: string;
}

const SPORT_LABELS: Record<SportTypeFilter, string> = {
  all: "全部",
  running: "跑步",
  fitness: "健身",
  cycling: "骑行",
  swimming: "游泳",
  yoga: "瑜伽",
  other: "其他",
};

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function emptyForm(currentUser: User): SportsFormState {
  return {
    member_name: currentUser.display_name,
    sport_type: "running",
    checkin_date: today(),
    duration_minutes: "30",
    distance_km: "",
    note: "",
  };
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "请求未能完成。";
}

function toFormState(record: SportsCheckin): SportsFormState {
  return {
    member_name: record.member_name,
    sport_type: record.sport_type,
    checkin_date: record.checkin_date,
    duration_minutes: String(record.duration_minutes),
    distance_km: record.distance_km === null ? "" : String(record.distance_km),
    note: record.note,
  };
}

function toRequest(form: SportsFormState): CreateSportsCheckinRequest {
  return {
    member_name: form.member_name.trim(),
    sport_type: form.sport_type,
    checkin_date: form.checkin_date,
    duration_minutes: Number(form.duration_minutes || 0),
    distance_km: form.distance_km ? Number(form.distance_km) : null,
    note: form.note,
  };
}

export default function SportsCheckinsPage({ currentUser }: SportsCheckinsPageProps) {
  const [records, setRecords] = useState<SportsCheckin[]>([]);
  const [filter, setFilter] = useState<SportTypeFilter>("all");
  const [form, setForm] = useState<SportsFormState>(() => emptyForm(currentUser));
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const filteredRecords = useMemo(() => filterSportsCheckinsByType(records, filter), [records, filter]);

  const loadRecords = async () => {
    setIsLoading(true);
    setMessage(null);
    try {
      setRecords(await api<SportsCheckin[]>("/api/sports-checkins"));
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadRecords();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyForm(currentUser));
  };

  const handleSubmit = async () => {
    if (!form.member_name.trim()) {
      setMessage("请输入成员名称。");
      return;
    }

    setIsSaving(true);
    setMessage(null);
    try {
      if (editingId === null) {
        const created = await api<SportsCheckin>("/api/sports-checkins", {
          method: "POST",
          body: toRequest(form) as unknown as BodyInit,
        });
        setRecords((current) => [created, ...current]);
      } else {
        const updated = await api<SportsCheckin>(`/api/sports-checkins/${editingId}`, {
          method: "PATCH",
          body: toRequest(form) as UpdateSportsCheckinRequest as unknown as BodyInit,
        });
        setRecords((current) => current.map((record) => (record.id === updated.id ? updated : record)));
      }
      resetForm();
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (record: SportsCheckin) => {
    if (!window.confirm(`确定删除“${record.member_name}”的运动打卡吗？`)) {
      return;
    }

    try {
      await api(`/api/sports-checkins/${record.id}`, { method: "DELETE" });
      setRecords((current) => current.filter((item) => item.id !== record.id));
      if (editingId === record.id) {
        resetForm();
      }
    } catch (error) {
      setMessage(getErrorMessage(error));
    }
  };

  return (
    <div className="goals-page">
      <section className="goals-page__header">
        <div>
          <p className="eyebrow">运动打卡</p>
          <h2>团队运动记录</h2>
        </div>
        <button className="toolbar-button" type="button" onClick={() => void loadRecords()} disabled={isLoading}>
          <RefreshCw size={16} className={isLoading ? "is-spinning" : ""} />
          <span>刷新</span>
        </button>
      </section>

      {message ? <div className="form-message form-message--error">{message}</div> : null}

      <section className="goal-form">
        <div className="goal-form__row">
          <label>
            <span className="eyebrow">成员</span>
            <input
              value={form.member_name}
              onChange={(event) => setForm((current) => ({ ...current, member_name: event.target.value }))}
              maxLength={80}
            />
          </label>
          <label>
            <span className="eyebrow">项目</span>
            <select
              value={form.sport_type}
              onChange={(event) => setForm((current) => ({ ...current, sport_type: event.target.value as SportType }))}
            >
              <option value="running">跑步</option>
              <option value="fitness">健身</option>
              <option value="cycling">骑行</option>
              <option value="swimming">游泳</option>
              <option value="yoga">瑜伽</option>
              <option value="other">其他</option>
            </select>
          </label>
          <label>
            <span className="eyebrow">日期</span>
            <input
              type="date"
              value={form.checkin_date}
              onChange={(event) => setForm((current) => ({ ...current, checkin_date: event.target.value }))}
            />
          </label>
          <label>
            <span className="eyebrow">时长</span>
            <input
              type="number"
              min="0"
              value={form.duration_minutes}
              onChange={(event) => setForm((current) => ({ ...current, duration_minutes: event.target.value }))}
            />
          </label>
        </div>

        <div className="goal-form__row goal-form__row--primary">
          <label>
            <span className="eyebrow">距离（公里）</span>
            <input
              type="number"
              min="0"
              step="0.1"
              value={form.distance_km}
              onChange={(event) => setForm((current) => ({ ...current, distance_km: event.target.value }))}
            />
          </label>
          <label>
            <span className="eyebrow">备注</span>
            <input
              value={form.note}
              onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))}
              placeholder="今天状态如何？"
            />
          </label>
        </div>

        <div className="goal-form__actions">
          <button className="primary-button" type="button" onClick={() => void handleSubmit()} disabled={isSaving}>
            <Plus size={16} />
            <span>{editingId === null ? "新增打卡" : "保存打卡"}</span>
          </button>
          {editingId !== null ? (
            <button className="secondary-button" type="button" onClick={resetForm}>
              <X size={16} />
              <span>取消</span>
            </button>
          ) : null}
        </div>
      </section>

      <section className="goals-list">
        <div className="segmented-control">
          {(Object.keys(SPORT_LABELS) as SportTypeFilter[]).map((type) => (
            <button key={type} className={filter === type ? "is-active" : ""} type="button" onClick={() => setFilter(type)}>
              {SPORT_LABELS[type]}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="workspace-empty workspace-empty--center">
            <LoaderCircle size={20} className="is-spinning" />
            <span>正在加载运动打卡...</span>
          </div>
        ) : filteredRecords.length === 0 ? (
          <p className="workspace-empty">暂无运动打卡。</p>
        ) : (
          <div className="goals-table">
            {filteredRecords.map((record) => (
              <article key={record.id} className="goal-row">
                <div className="goal-row__main">
                  <div className="goal-row__title">
                    <Dumbbell size={16} />
                    <strong>{record.member_name}</strong>
                    <span>{SPORT_LABELS[record.sport_type]}</span>
                  </div>
                  <p>
                    {record.checkin_date} · {record.duration_minutes} 分钟
                    {record.distance_km !== null ? ` · ${record.distance_km} 公里` : ""}
                  </p>
                  <div className="goal-row__meta">
                    <span>{record.note || "暂无备注"}</span>
                    <span>更新 {formatApiDateTime(record.updated_at)}</span>
                  </div>
                </div>
                <div className="goal-row__actions">
                  <button className="icon-button" type="button" onClick={() => { setEditingId(record.id); setForm(toFormState(record)); }} title="编辑">
                    <Pencil size={15} />
                  </button>
                  <button className="icon-button" type="button" onClick={() => void handleDelete(record)} title="删除">
                    <Trash2 size={15} />
                  </button>
                </div>
                <InteractionPanel targetType="sports_checkin" targetId={record.id} compact />
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
