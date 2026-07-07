import { CheckCircle2, LoaderCircle, MapPin, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { api } from "../api/client";
import type {
  CreatePartyInvitationRequest,
  PartyInvitation,
  PartyInvitationStatus,
  PartyInvitationStatusFilter,
  UpdatePartyInvitationRequest,
  User,
} from "../api/types";
import { formatApiDateTime } from "../utils/date";
import { filterPartyInvitationsByStatus } from "../utils/partyInvitations";

interface PartyInvitationsPageProps {
  currentUser: User;
}

interface PartyFormState {
  title: string;
  location: string;
  party_time: string;
  host_name: string;
  status: PartyInvitationStatus;
  description: string;
}

const STATUS_LABELS: Record<PartyInvitationStatusFilter, string> = {
  all: "全部",
  planning: "筹备中",
  confirmed: "已确认",
  finished: "已结束",
  canceled: "已取消",
};

function emptyForm(currentUser: User): PartyFormState {
  return {
    title: "",
    location: "",
    party_time: "",
    host_name: currentUser.display_name,
    status: "planning",
    description: "",
  };
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "请求未能完成。";
}

function toDatetimeLocal(value: string | null): string {
  return value ? value.slice(0, 16) : "";
}

function toFormState(invitation: PartyInvitation): PartyFormState {
  return {
    title: invitation.title,
    location: invitation.location,
    party_time: toDatetimeLocal(invitation.party_time),
    host_name: invitation.host_name,
    status: invitation.status,
    description: invitation.description,
  };
}

function toRequest(form: PartyFormState): CreatePartyInvitationRequest {
  return {
    title: form.title.trim(),
    location: form.location.trim(),
    party_time: form.party_time || null,
    host_name: form.host_name.trim(),
    status: form.status,
    description: form.description,
  };
}

export default function PartyInvitationsPage({ currentUser }: PartyInvitationsPageProps) {
  const [records, setRecords] = useState<PartyInvitation[]>([]);
  const [filter, setFilter] = useState<PartyInvitationStatusFilter>("all");
  const [form, setForm] = useState<PartyFormState>(() => emptyForm(currentUser));
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const filteredRecords = useMemo(() => filterPartyInvitationsByStatus(records, filter), [records, filter]);

  const loadRecords = async () => {
    setIsLoading(true);
    setMessage(null);
    try {
      setRecords(await api<PartyInvitation[]>("/api/party-invitations"));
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
    if (!form.title.trim()) {
      setMessage("请输入聚会标题。");
      return;
    }

    setIsSaving(true);
    setMessage(null);
    try {
      if (editingId === null) {
        const created = await api<PartyInvitation>("/api/party-invitations", {
          method: "POST",
          body: toRequest(form) as unknown as BodyInit,
        });
        setRecords((current) => [created, ...current]);
      } else {
        const updated = await api<PartyInvitation>(`/api/party-invitations/${editingId}`, {
          method: "PATCH",
          body: toRequest(form) as UpdatePartyInvitationRequest as unknown as BodyInit,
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

  const handleConfirm = async (record: PartyInvitation) => {
    setMessage(null);
    try {
      const updated = await api<PartyInvitation>(`/api/party-invitations/${record.id}/confirm`, { method: "POST" });
      setRecords((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (error) {
      setMessage(getErrorMessage(error));
    }
  };

  const handleCancelConfirm = async (record: PartyInvitation) => {
    setMessage(null);
    try {
      const updated = await api<PartyInvitation>(`/api/party-invitations/${record.id}/confirm`, { method: "DELETE" });
      setRecords((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (error) {
      setMessage(getErrorMessage(error));
    }
  };

  const handleDelete = async (record: PartyInvitation) => {
    if (!window.confirm(`确定删除聚会“${record.title}”吗？`)) {
      return;
    }

    try {
      await api(`/api/party-invitations/${record.id}`, { method: "DELETE" });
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
          <p className="eyebrow">聚会邀请</p>
          <h2>团队聚会与活动</h2>
        </div>
        <button className="toolbar-button" type="button" onClick={() => void loadRecords()} disabled={isLoading}>
          <RefreshCw size={16} className={isLoading ? "is-spinning" : ""} />
          <span>刷新</span>
        </button>
      </section>

      {message ? <div className="form-message form-message--error">{message}</div> : null}

      <section className="goal-form">
        <div className="goal-form__row goal-form__row--primary">
          <label>
            <span className="eyebrow">标题</span>
            <input value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} maxLength={200} />
          </label>
          <label>
            <span className="eyebrow">地点</span>
            <input value={form.location} onChange={(event) => setForm((current) => ({ ...current, location: event.target.value }))} maxLength={200} />
          </label>
        </div>

        <div className="goal-form__row">
          <label>
            <span className="eyebrow">时间</span>
            <input type="datetime-local" value={form.party_time} onChange={(event) => setForm((current) => ({ ...current, party_time: event.target.value }))} />
          </label>
          <label>
            <span className="eyebrow">发起人</span>
            <input value={form.host_name} onChange={(event) => setForm((current) => ({ ...current, host_name: event.target.value }))} maxLength={80} />
          </label>
          <label>
            <span className="eyebrow">状态</span>
            <select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as PartyInvitationStatus }))}>
              <option value="planning">筹备中</option>
              <option value="confirmed">已确认</option>
              <option value="finished">已结束</option>
              <option value="canceled">已取消</option>
            </select>
          </label>
          <label>
            <span className="eyebrow">说明</span>
            <input value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} />
          </label>
        </div>

        <div className="goal-form__actions">
          <button className="primary-button" type="button" onClick={() => void handleSubmit()} disabled={isSaving}>
            <Plus size={16} />
            <span>{editingId === null ? "新增邀请" : "保存邀请"}</span>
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
          {(Object.keys(STATUS_LABELS) as PartyInvitationStatusFilter[]).map((status) => (
            <button key={status} className={filter === status ? "is-active" : ""} type="button" onClick={() => setFilter(status)}>
              {STATUS_LABELS[status]}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="workspace-empty workspace-empty--center">
            <LoaderCircle size={20} className="is-spinning" />
            <span>正在加载聚会邀请...</span>
          </div>
        ) : filteredRecords.length === 0 ? (
          <p className="workspace-empty">暂无聚会邀请。</p>
        ) : (
          <div className="goals-table">
            {filteredRecords.map((record) => (
              <article key={record.id} className="goal-row">
                <div className="goal-row__main">
                  <div className="goal-row__title">
                    <MapPin size={16} />
                    <strong>{record.title}</strong>
                    <span>{STATUS_LABELS[record.status]}</span>
                  </div>
                  <p>
                    {record.location || "地点待定"} · {record.party_time ? formatApiDateTime(record.party_time) : "时间待定"}
                  </p>
                  <div className="goal-row__meta">
                    <span>{record.host_name || "未指定发起人"}</span>
                    <span>{record.description || "暂无说明"}</span>
                    <span>{record.participant_count} 人确认参加</span>
                  </div>
                  {record.participants.length > 0 ? (
                    <div className="participant-list">
                      {record.participants.map((participant) => (
                        <span key={participant.id}>{participant.display_name}</span>
                      ))}
                    </div>
                  ) : null}
                </div>
                <div className="goal-row__actions">
                  <button
                    className={record.is_confirmed_by_me ? "secondary-button" : "primary-button"}
                    type="button"
                    onClick={() => void (record.is_confirmed_by_me ? handleCancelConfirm(record) : handleConfirm(record))}
                  >
                    <CheckCircle2 size={15} />
                    <span>{record.is_confirmed_by_me ? "取消参加" : "确认参加"}</span>
                  </button>
                  <button className="icon-button" type="button" onClick={() => { setEditingId(record.id); setForm(toFormState(record)); }} title="编辑">
                    <Pencil size={15} />
                  </button>
                  <button className="icon-button" type="button" onClick={() => void handleDelete(record)} title="删除">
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
