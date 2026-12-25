"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ScanSearch } from "lucide-react";
import SearchBar from "@/components/SearchBar";
import FilterBar from "@/components/FilterBar";
import { useAuth } from "@/contexts/AuthContext";
import { useNotifications } from "@/contexts/NotificationContext";
import LoadState from "@/components/LoadState";
import { useLoad } from "@/hooks/useLoad";
import { api, TicketStatus } from "@/services/api";

const FILTERS = [
  {
    key: "priority",
    label: "Prioridade",
    options: [
      { label: "Crítico", value: "critical" },
      { label: "Alto", value: "high" },
      { label: "Médio", value: "medium" },
      { label: "Baixo", value: "low" },
    ],
  },
  {
    key: "status",
    label: "Status",
    options: [
      { label: "Aberto", value: "open" },
      { label: "Em Andamento", value: "in_progress" },
      { label: "Resolvido", value: "resolved" },
      { label: "Fechado", value: "closed" },
    ],
  },
];

const FIELD = "w-full min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal focus:outline-none focus:ring-2 focus:ring-[#0a7f86]";

export default function TicketsPage() {
  const { user } = useAuth();
  const { addNotification } = useNotifications();
  const canWrite = (user?.access_level ?? 0) >= 2;
  const { data, setData, failed, reload } = useLoad(api.getTickets);
  const machines = useLoad(api.getMachines);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [device, setDevice] = useState("");
  const [priority, setPriority] = useState("medium");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError("");
    try {
      const newTicket = await api.createTicket({
        title: title.trim(),
        priority,
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(device ? { device_id: device } : {}),
      });
      setData((current) => [newTicket, ...(current ?? [])]);
      setTitle("");
      setDescription("");
      setDevice("");
      setPriority("medium");
      addNotification("success", "Ticket criado", newTicket.title);
    } catch {
      setError("Não foi possível salvar. Confira os campos e tente de novo.");
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (id: number, status: TicketStatus) => {
    setError("");
    try {
      const updated = await api.updateTicketStatus(id, status);
      setData((current) => current?.map((ticket) => (ticket.id === id ? updated : ticket)) ?? null);
    } catch {
      setError("Não foi possível mudar o status. Tente de novo.");
    }
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return (data ?? []).filter((t) => {
      const matchSearch = !q || t.title.toLowerCase().includes(q) || (t.device_id ?? "").toLowerCase().includes(q);
      const matchPriority = !filters.priority || t.priority === filters.priority;
      const matchStatus = !filters.status || t.status === filters.status;
      return matchSearch && matchPriority && matchStatus;
    });
  }, [data, search, filters]);

  const priorityColors: Record<string, string> = {
    critical: "bg-red-100 text-red-800",
    high: "bg-orange-100 text-orange-800",
    medium: "bg-yellow-100 text-yellow-800",
    low: "bg-green-100 text-green-800",
  };
  const priorityLabels: Record<string, string> = {
    critical: "Crítico",
    high: "Alto",
    medium: "Médio",
    low: "Baixo",
  };
  const statusLabels: Record<string, string> = {
    open: "Aberto",
    in_progress: "Em Andamento",
    resolved: "Resolvido",
    closed: "Fechado",
  };

  return (
    <div className="mx-auto min-w-0 max-w-4xl">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Tickets</h1>
      {canWrite ? <form onSubmit={handleCreate} className="mb-6 rounded-lg bg-white p-4 shadow sm:p-6">
        <h2 className="mb-4 text-lg font-semibold">Abrir ticket</h2>
        <div className="grid grid-cols-1 gap-4 text-sm font-medium text-gray-700 sm:grid-cols-2">
          <label className="grid gap-1 sm:col-span-2"><span>O que aconteceu</span><input type="text" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} className={FIELD} /></label>
          <label className="grid gap-1"><span>Equipamento (opcional)</span>
            <select value={device} onChange={(e) => setDevice(e.target.value)} className={FIELD}>
              <option value="">Nenhum</option>
              {machines.data?.map((machine) => <option key={machine.id} value={machine.code}>{`${machine.code} ${machine.name}`}</option>)}
            </select>
          </label>
          <label className="grid gap-1"><span>Prioridade</span>
            <select value={priority} onChange={(e) => setPriority(e.target.value)} className={FIELD}>
              <option value="low">Baixo</option><option value="medium">Médio</option><option value="high">Alto</option><option value="critical">Crítico</option>
            </select>
          </label>
          <label className="grid gap-1 sm:col-span-2"><span>Detalhes (opcional)</span><textarea rows={3} maxLength={10000} value={description} onChange={(e) => setDescription(e.target.value)} className={FIELD} /></label>
          <button type="submit" disabled={saving} className="w-full rounded-lg bg-[#0b554f] px-5 py-2 font-semibold text-white hover:bg-[#073e3b] disabled:opacity-60 sm:w-auto sm:justify-self-start">Criar ticket</button>
        </div>
      </form> : (
        <p role="note" className="mb-6 rounded-lg border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm text-cyan-900">
          Acesso somente para consulta. Contas de usuário ou superiores podem criar e analisar tickets.
        </p>
      )}
      <div className="mb-4 flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap">
        <SearchBar placeholder="Pesquisar tickets..." value={search} onChange={setSearch} className="w-full sm:w-64" />
        <FilterBar filters={FILTERS} values={filters} onChange={(key, value) => setFilters((p) => ({ ...p, [key]: value }))} onClear={() => setFilters({})} />
      </div>
      {error && <p role="alert" className="mb-4 text-sm font-medium text-red-700">{error}</p>}
      {!data ? <LoadState failed={failed} onRetry={reload} /> : filtered.length === 0 ? <div className="bg-white rounded-xl shadow p-8 text-center text-gray-600">Nenhum ticket encontrado.</div> : (
        <div className="space-y-3">
          {filtered.map((t) => {
            const ticketId = Number(t.id);
            const canAnalyze = Number.isSafeInteger(ticketId) && ticketId > 0;
            return (
              <div key={t.id} className="flex min-w-0 flex-col gap-3 rounded-xl bg-white p-4 shadow sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0"><span className="break-words font-medium text-gray-900">{t.title}</span><span className="ml-2 text-sm text-gray-600">#{t.id}</span>{t.device_id && <p className="text-sm text-gray-600">{t.device_id}</p>}</div>
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
                  <span className={`text-xs font-semibold px-2 py-1 rounded-full ${priorityColors[t.priority]}`}>{priorityLabels[t.priority] ?? t.priority}</span>
                  {canWrite ? (
                    <select aria-label={`Status #${t.id}`} value={t.status} onChange={(e) => void changeStatus(t.id, e.target.value as TicketStatus)} className="rounded-lg border border-gray-300 bg-white px-2 py-1 text-sm">
                      {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  ) : <span className="text-xs font-semibold px-2 py-1 rounded-full bg-gray-100 text-gray-700">{statusLabels[t.status] ?? t.status}</span>}
                  {canWrite && canAnalyze && (
                    <Link
                      href={{ pathname: "/analyze", query: { ticket_id: ticketId } }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                    >
                      <ScanSearch size={14} aria-hidden="true" />
                      Analisar
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
