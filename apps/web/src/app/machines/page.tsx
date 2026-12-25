"use client";

import { FormEvent, useMemo, useState } from "react";
import { Download, LoaderCircle, Pencil } from "lucide-react";
import Pagination from "@/components/Pagination";
import SearchBar from "@/components/SearchBar";
import FilterBar from "@/components/FilterBar";
import LoadState from "@/components/LoadState";
import Modal from "@/components/Modal";
import { useAuth } from "@/contexts/AuthContext";
import { useLoad } from "@/hooks/useLoad";
import { formatMoment } from "@/lib/format";
import { api, ApiError, Machine, MachinePayload } from "@/services/api";

const STATUS_COLORS: Record<string, string> = {
  online: "bg-green-100 text-green-700",
  warning: "bg-yellow-100 text-yellow-700",
  offline: "bg-red-100 text-red-700",
};

const STATUS_LABELS: Record<string, string> = {
  online: "Em uso",
  warning: "Atenção",
  offline: "Parado",
};

const CRITICALITIES = ["Baixa", "Média", "Alta", "Crítica"];
const FIELD = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal focus:outline-none focus:ring-2 focus:ring-[#0a7f86]";
const EMPTY: MachinePayload = { code: "", name: "", location: "", type: "", model: "", criticality: "Média", status: "online" };

const PAGE_SIZE = 10;

export default function MachinesPage() {
  const { user } = useAuth();
  const canManage = (user?.access_level ?? 0) >= 3;
  const { data, setData, failed, reload } = useLoad(api.getMachines);
  const machines = useMemo(() => data ?? [], [data]);
  const [editing, setEditing] = useState<Machine | "new" | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [reportingCode, setReportingCode] = useState<string | null>(null);
  const [reportError, setReportError] = useState("");

  const filterOptions = [
    { key: "status", label: "Status", options: Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })) },
    { key: "type", label: "Tipo", options: [...new Set(machines.map((machine) => machine.type))].sort().map((type) => ({ value: type, label: type })) },
  ];

  const openForm = (machine: Machine | "new") => {
    setForm(machine === "new" ? EMPTY : {
      code: machine.code,
      name: machine.name,
      location: machine.location,
      type: machine.type,
      model: machine.model ?? "",
      criticality: machine.criticality ?? "Média",
      status: machine.status,
    });
    setFormError("");
    setConfirmDelete(false);
    setEditing(machine);
  };

  const set = (key: keyof MachinePayload) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    setFormError("");
    const { code, ...rest } = { ...form, model: form.model?.trim() || null };
    try {
      if (editing === "new") {
        const created = await api.createMachine({ code: code.trim(), ...rest });
        setData((current) => [...(current ?? []), created]);
      } else {
        const updated = await api.updateMachine(editing.id, rest);
        setData((current) => current?.map((machine) => (machine.id === updated.id ? updated : machine)) ?? null);
      }
      setEditing(null);
    } catch (error) {
      setFormError(error instanceof ApiError && error.status === 409
        ? "Já existe um equipamento com esse código."
        : "Não foi possível salvar. Confira os campos e tente de novo.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (machine: Machine) => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await api.deleteMachine(machine.id);
      setData((current) => current?.filter((item) => item.id !== machine.id) ?? null);
      setEditing(null);
    } catch (error) {
      setFormError(error instanceof ApiError && error.status === 409
        ? "Este equipamento tem tickets ou manutenções e não pode ser excluído."
        : "Não foi possível excluir. Tente de novo.");
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return machines.filter((m) => {
      const matchSearch = !q || m.name.toLowerCase().includes(q) || m.code.toLowerCase().includes(q) || m.location.toLowerCase().includes(q);
      const matchStatus = !filters.status || m.status === filters.status;
      const matchType = !filters.type || m.type === filters.type;
      return matchSearch && matchStatus && matchType;
    });
  }, [machines, search, filters]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const downloadReport = async (machine: Machine) => {
    setReportingCode(machine.code);
    setReportError("");
    try {
      const { blob, filename } = await api.getEquipmentReport(machine.code);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      setReportError("Não foi possível gerar o relatório. Tente novamente.");
    } finally {
      setReportingCode(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-3xl font-bold text-gray-900">Máquinas</h1>
        {canManage && (
          <button type="button" onClick={() => openForm("new")} className="w-full rounded-lg bg-[#0b554f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#073e3b] sm:w-auto">
            Cadastrar equipamento
          </button>
        )}
      </div>
      <div className="mb-4 flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap">
        <SearchBar placeholder="Pesquisar máquinas..." value={search} onChange={(v) => { setSearch(v); setPage(1); }} className="w-full sm:w-64" />
        <FilterBar filters={filterOptions} values={filters} onChange={(key, value) => { setFilters((prev) => ({ ...prev, [key]: value })); setPage(1); }} onClear={() => { setFilters({}); setPage(1); }} />
      </div>
      {reportError ? (
        <p role="alert" className="mb-4 text-sm font-medium text-red-700">
          {reportError}
        </p>
      ) : null}
      {!data ? <LoadState failed={failed} onRetry={reload} /> : <>
      <div className="bg-white rounded-xl shadow overflow-x-auto">
        <table className="w-full text-sm min-w-[720px]"><thead className="bg-gray-50 border-b border-gray-200"><tr>{["Código", "Nome", "Localização", "Status", "Atualizado em", "Ações"].map((h) => <th key={h} className="px-4 py-3 text-left font-semibold text-gray-600">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-gray-100">
            {paginated.length === 0 ? <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-600">Nenhuma máquina encontrada.</td></tr> : paginated.map((m) => (
              <tr key={m.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-gray-600">{m.code}</td>
                <td className="px-4 py-3 font-medium text-gray-900">{m.name}</td>
                <td className="px-4 py-3 text-gray-600">{m.location}</td>
                <td className="px-4 py-3"><span className={`px-2 py-1 rounded-full text-xs font-semibold ${STATUS_COLORS[m.status]}`}>{STATUS_LABELS[m.status] ?? m.status}</span></td>
                <td className="px-4 py-3 text-gray-600">{formatMoment(m.last_check)}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    title={`Gerar relatório de ${m.name}`}
                    aria-label={`Gerar relatório de ${m.name}`}
                    disabled={reportingCode !== null}
                    onClick={() => downloadReport(m)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-gray-200 bg-white text-[#0B6CF2] shadow-sm transition hover:border-[#0B6CF2] hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {reportingCode === m.code ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Download className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                  {canManage && (
                    <button type="button" aria-label={`Editar ${m.name}`} onClick={() => openForm(m)} className="ml-2 inline-flex h-9 w-9 items-center justify-center rounded-md border border-gray-200 bg-white text-gray-700 shadow-sm hover:bg-gray-50">
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={safePage} totalPages={totalPages} onPrev={() => setPage((p) => Math.max(1, p - 1))} onNext={() => setPage((p) => Math.min(totalPages, p + 1))} />
      </>}

      <Modal open={editing !== null} title={editing === "new" ? "Cadastrar equipamento" : "Editar equipamento"} onClose={() => setEditing(null)}>
        <form onSubmit={save} className="grid grid-cols-1 gap-4 text-sm font-medium text-gray-700 sm:grid-cols-2">
          <label className="grid gap-1"><span>Código</span><input required maxLength={48} pattern="[^\/\\?#%]+" disabled={editing !== "new"} value={form.code} onChange={set("code")} className={`${FIELD} disabled:bg-gray-100`} /></label>
          <label className="grid gap-1"><span>Tipo</span><input required maxLength={120} value={form.type} onChange={set("type")} className={FIELD} /></label>
          <label className="grid gap-1 sm:col-span-2"><span>Nome</span><input required maxLength={120} value={form.name} onChange={set("name")} className={FIELD} /></label>
          <label className="grid gap-1"><span>Localização</span><input required maxLength={120} value={form.location} onChange={set("location")} className={FIELD} /></label>
          <label className="grid gap-1"><span>Modelo (opcional)</span><input maxLength={120} value={form.model ?? ""} onChange={set("model")} className={FIELD} /></label>
          <label className="grid gap-1"><span>Criticidade</span>
            <select value={form.criticality} onChange={set("criticality")} className={FIELD}>{CRITICALITIES.map((item) => <option key={item} value={item}>{item}</option>)}</select>
          </label>
          <label className="grid gap-1"><span>Status</span>
            <select value={form.status} onChange={set("status")} className={FIELD}>{Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          </label>
          {formError && <p role="alert" className="text-red-700 sm:col-span-2">{formError}</p>}
          <div className="flex flex-wrap justify-end gap-3 sm:col-span-2">
            {editing && editing !== "new" && (
              <button type="button" disabled={saving} onClick={() => void remove(editing)} className="mr-auto rounded-lg border border-red-200 px-4 py-2 text-red-700 hover:bg-red-50 disabled:opacity-60">
                {confirmDelete ? "Confirmar exclusão" : "Excluir"}
              </button>
            )}
            <button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-gray-300 px-4 py-2 hover:bg-gray-50">Cancelar</button>
            <button type="submit" disabled={saving} className="rounded-lg bg-[#0b554f] px-4 py-2 font-semibold text-white hover:bg-[#073e3b] disabled:opacity-60">Salvar</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
