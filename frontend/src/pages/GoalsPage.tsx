import {
  CalendarDays,
  CheckCircle2,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { api } from "../api/client";
import type {
  CreateGoalRequest,
  Goal,
  GoalItemType,
  GoalStatus,
  GoalStatusFilter,
  UpdateGoalRequest,
  User,
} from "../api/types";
import { formatApiDateTime } from "../utils/date";
import { filterGoalsByStatus } from "../utils/goals";

interface GoalsPageProps {
  currentUser: User;
}

interface GoalFormState {
  title: string;
  owner_name: string;
  item_type: GoalItemType;
  status: GoalStatus;
  start_date: string;
  due_date: string;
  description: string;
}

const EMPTY_FORM: GoalFormState = {
  title: "",
  owner_name: "",
  item_type: "goal",
  status: "not_started",
  start_date: "",
  due_date: "",
  description: "",
};

const STATUS_LABELS: Record<GoalStatusFilter, string> = {
  all: "全部",
  not_started: "未开始",
  in_progress: "进行中",
  completed: "已完成",
  delayed: "延期",
};

const TYPE_LABELS: Record<GoalItemType, string> = {
  goal: "目标",
  schedule: "日程",
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "请求未能完成。";
}

function toFormState(goal: Goal): GoalFormState {
  return {
    title: goal.title,
    owner_name: goal.owner_name,
    item_type: goal.item_type,
    status: goal.status,
    start_date: goal.start_date ?? "",
    due_date: goal.due_date ?? "",
    description: goal.description,
  };
}

function toRequest(form: GoalFormState): CreateGoalRequest {
  return {
    title: form.title.trim(),
    owner_name: form.owner_name.trim(),
    item_type: form.item_type,
    status: form.status,
    start_date: form.start_date || null,
    due_date: form.due_date || null,
    description: form.description,
  };
}

export default function GoalsPage({ currentUser }: GoalsPageProps) {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [statusFilter, setStatusFilter] = useState<GoalStatusFilter>("all");
  const [form, setForm] = useState<GoalFormState>({
    ...EMPTY_FORM,
    owner_name: currentUser.display_name,
  });
  const [editingGoalId, setEditingGoalId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const filteredGoals = useMemo(() => filterGoalsByStatus(goals, statusFilter), [goals, statusFilter]);

  const loadGoals = async () => {
    setIsLoading(true);
    setMessage(null);
    try {
      setGoals(await api<Goal[]>("/api/goals"));
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadGoals();
  }, []);

  const resetForm = () => {
    setEditingGoalId(null);
    setForm({ ...EMPTY_FORM, owner_name: currentUser.display_name });
  };

  const handleSubmit = async () => {
    if (!form.title.trim()) {
      setMessage("请输入目标或日程标题。");
      return;
    }

    setIsSaving(true);
    setMessage(null);
    try {
      if (editingGoalId === null) {
        const created = await api<Goal>("/api/goals", {
          method: "POST",
          body: toRequest(form) as unknown as BodyInit,
        });
        setGoals((current) => [created, ...current]);
      } else {
        const updated = await api<Goal>(`/api/goals/${editingGoalId}`, {
          method: "PATCH",
          body: toRequest(form) as UpdateGoalRequest as unknown as BodyInit,
        });
        setGoals((current) => current.map((goal) => (goal.id === updated.id ? updated : goal)));
      }
      resetForm();
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (goal: Goal) => {
    setEditingGoalId(goal.id);
    setForm(toFormState(goal));
    setMessage(null);
  };

  const handleDelete = async (goal: Goal) => {
    const shouldDelete = window.confirm(`确定删除“${goal.title}”吗？`);
    if (!shouldDelete) {
      return;
    }

    try {
      await api(`/api/goals/${goal.id}`, { method: "DELETE" });
      setGoals((current) => current.filter((item) => item.id !== goal.id));
      if (editingGoalId === goal.id) {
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
          <p className="eyebrow">目标规划</p>
          <h2>团队目标与日程</h2>
        </div>
        <button className="toolbar-button" type="button" onClick={() => void loadGoals()} disabled={isLoading}>
          <RefreshCw size={16} className={isLoading ? "is-spinning" : ""} />
          <span>刷新</span>
        </button>
      </section>

      {message ? (
        <div className="form-message form-message--error" role="alert">
          {message}
        </div>
      ) : null}

      <section className="goal-form">
        <div className="goal-form__row goal-form__row--primary">
          <label>
            <span className="eyebrow">标题</span>
            <input
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              placeholder="例如：完成 Q3 知识库治理"
              maxLength={200}
            />
          </label>
          <label>
            <span className="eyebrow">负责人</span>
            <input
              value={form.owner_name}
              onChange={(event) => setForm((current) => ({ ...current, owner_name: event.target.value }))}
              placeholder="成员或小组"
              maxLength={80}
            />
          </label>
        </div>

        <div className="goal-form__row">
          <label>
            <span className="eyebrow">类型</span>
            <select
              value={form.item_type}
              onChange={(event) =>
                setForm((current) => ({ ...current, item_type: event.target.value as GoalItemType }))
              }
            >
              <option value="goal">目标</option>
              <option value="schedule">日程</option>
            </select>
          </label>
          <label>
            <span className="eyebrow">状态</span>
            <select
              value={form.status}
              onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as GoalStatus }))}
            >
              <option value="not_started">未开始</option>
              <option value="in_progress">进行中</option>
              <option value="completed">已完成</option>
              <option value="delayed">延期</option>
            </select>
          </label>
          <label>
            <span className="eyebrow">开始日期</span>
            <input
              type="date"
              value={form.start_date}
              onChange={(event) => setForm((current) => ({ ...current, start_date: event.target.value }))}
            />
          </label>
          <label>
            <span className="eyebrow">截止日期</span>
            <input
              type="date"
              value={form.due_date}
              onChange={(event) => setForm((current) => ({ ...current, due_date: event.target.value }))}
            />
          </label>
        </div>

        <label className="goal-form__description">
          <span className="eyebrow">描述</span>
          <textarea
            value={form.description}
            onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
            placeholder="记录目标说明、关键节点或日程安排。"
            rows={3}
          />
        </label>

        <div className="goal-form__actions">
          <button className="primary-button" type="button" onClick={() => void handleSubmit()} disabled={isSaving}>
            {editingGoalId === null ? <Plus size={16} /> : <CheckCircle2 size={16} />}
            <span>{editingGoalId === null ? "新增" : "保存"}</span>
          </button>
          {editingGoalId !== null ? (
            <button className="secondary-button" type="button" onClick={resetForm}>
              <X size={16} />
              <span>取消</span>
            </button>
          ) : null}
        </div>
      </section>

      <section className="goals-list">
        <div className="goals-list__toolbar">
          <div className="segmented-control" role="tablist" aria-label="目标状态筛选">
            {(Object.keys(STATUS_LABELS) as GoalStatusFilter[]).map((status) => (
              <button
                key={status}
                className={statusFilter === status ? "is-active" : ""}
                type="button"
                onClick={() => setStatusFilter(status)}
              >
                {STATUS_LABELS[status]}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="workspace-empty workspace-empty--center">
            <LoaderCircle size={20} className="is-spinning" />
            <span>正在加载目标规划...</span>
          </div>
        ) : filteredGoals.length === 0 ? (
          <p className="workspace-empty">暂无目标或日程。</p>
        ) : (
          <div className="goals-table">
            {filteredGoals.map((goal) => (
              <article key={goal.id} className="goal-row">
                <div className="goal-row__main">
                  <div className="goal-row__title">
                    <CalendarDays size={16} />
                    <strong>{goal.title}</strong>
                    <span>{TYPE_LABELS[goal.item_type]}</span>
                  </div>
                  <p>{goal.description || "暂无描述"}</p>
                  <div className="goal-row__meta">
                    <span>{goal.owner_name || "未指定负责人"}</span>
                    <span>{STATUS_LABELS[goal.status]}</span>
                    <span>{goal.due_date ? `截止 ${goal.due_date}` : "无截止日期"}</span>
                    <span>更新 {formatApiDateTime(goal.updated_at)}</span>
                  </div>
                </div>
                <div className="goal-row__actions">
                  <button className="icon-button" type="button" onClick={() => handleEdit(goal)} title="编辑">
                    <Pencil size={15} />
                  </button>
                  <button className="icon-button" type="button" onClick={() => void handleDelete(goal)} title="删除">
                    <Trash2 size={15} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
