"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import LoadState from "@/components/LoadState";
import Modal from "@/components/Modal";
import { useAuth } from "@/contexts/AuthContext";
import { useLoad } from "@/hooks/useLoad";
import { formatDay } from "@/lib/format";
import { api, Maintenance, MaintenanceStatus } from "@/services/api";

const KINDS: Record<string, string> = { preventive: "Preventiva", corrective: "Corretiva", calibration: "Calibração" };
const STATUSES: Record<MaintenanceStatus, string> = {
  scheduled: "Agendada",
  in_progress: "Em Andamento",
  completed: "Concluída",
  cancelled: "Cancelada",
};
const FIELD = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal focus:outline-none focus:ring-2 focus:ring-[#0a7f86]";
const EMPTY = { machine_id: "", kind: "preventive", scheduled_for: "", technician: "" };

export default function MaintenancePage() {
  const { user } = useAuth();
  const canWrite = (user?.access_level ?? 0) >= 2;
  const { data, setData, failed, reload } = useLoad(api.getMaintenance);
  const machines = useLoad(api.getMachines);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof EMPTY) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const created = await api.scheduleMaintenance({
        machine_id: Number(form.machine_id),
        kind: form.kind,
        scheduled_for: form.scheduled_for,
        technician: form.technician.trim() || null,
      });
      setData((current) => [created, ...(current ?? [])].sort((a, b) => b.scheduled_for.localeCompare(a.scheduled_for)));
      setForm(EMPTY);
      setOpen(false);
    } catch {
      setError("Não foi possível salvar. Tente de novo.");
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (item: Maintenance, status: MaintenanceStatus) => {
    setError("");
    try {
      const updated = await api.updateMaintenanceStatus(item.id, status);
      setData((current) => current?.map((entry) => (entry.id === updated.id ? updated : entry)) ?? null);
    } catch {
      setError("Não foi possível salvar. Tente de novo.");
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-3xl font-bold text-gray-900">Manutenção</h1>
        {canWrite && Boolean(machines.data?.length) && (
          <button type="button" onClick={() => { setError(""); setOpen(true); }} className="w-full rounded-lg bg-[#0b554f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#073e3b] sm:w-auto">
            Agendar Manutenção
          </button>
        )}
      </div>
      {canWrite && machines.data?.length === 0 && (
        <p role="note" className="mb-4 rounded-lg border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm text-cyan-900">
          <span>Para agendar, primeiro cadastre o equipamento.</span>{" "}
          <Link href="/machines" className="font-semibold underline">Ir para Máquinas</Link>
        </p>
      )}
      {error && !open && <p role="alert" className="mb-4 text-sm font-medium text-red-700">{error}</p>}

      {!data ? <LoadState failed={failed} onRetry={reload} /> : (
        <div className="overflow-x-auto rounded-xl bg-white shadow">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr>{["Equipamento", "Tipo", "Data prevista", "Técnico", "Status"].map((heading) => <th key={heading} className="px-4 py-3 text-left font-semibold text-gray-600">{heading}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-600">Nenhuma manutenção registrada.</td></tr>}
              {data.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-medium text-gray-900">{`${item.machine_code} ${item.machine_name}`}</td>
                  <td className="px-4 py-3 text-gray-600">{KINDS[item.kind] ?? item.kind}</td>
                  <td className="px-4 py-3 text-gray-600">{formatDay(item.scheduled_for)}</td>
                  <td className="px-4 py-3 text-gray-600">{item.technician ?? "Não informado"}</td>
                  <td className="px-4 py-3">
                    {canWrite ? (
                      <select
                        aria-label={`Status ${item.machine_code} ${item.scheduled_for}`}
                        value={item.status}
                        onChange={(event) => void changeStatus(item, event.target.value as MaintenanceStatus)}
                        className="rounded-lg border border-gray-300 bg-white px-2 py-1"
                      >
                        {Object.entries(STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    ) : <span>{STATUSES[item.status]}</span>}
                    {item.completed_on && <span className="mt-1 block text-xs text-gray-600">{formatDay(item.completed_on)}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={open} title="Agendar Manutenção" onClose={() => setOpen(false)}>
        <form onSubmit={submit} className="grid gap-4 text-sm font-medium text-gray-700">
          <label className="grid gap-1"><span>Equipamento</span>
            <select required value={form.machine_id} onChange={set("machine_id")} className={FIELD}>
              <option value="">Escolha</option>
              {machines.data?.map((machine) => <option key={machine.id} value={machine.id}>{`${machine.code} ${machine.name}`}</option>)}
            </select>
          </label>
          <label className="grid gap-1"><span>Tipo</span>
            <select value={form.kind} onChange={set("kind")} className={FIELD}>
              {Object.entries(KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-1"><span>Data prevista</span><input type="date" required value={form.scheduled_for} onChange={set("scheduled_for")} className={FIELD} /></label>
          <label className="grid gap-1"><span>Técnico (opcional)</span><input maxLength={120} value={form.technician} onChange={set("technician")} className={FIELD} /></label>
          {error && <p role="alert" className="text-red-700">{error}</p>}
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-gray-300 px-4 py-2 hover:bg-gray-50">Cancelar</button>
            <button type="submit" disabled={saving} className="rounded-lg bg-[#0b554f] px-4 py-2 font-semibold text-white hover:bg-[#073e3b] disabled:opacity-60">Agendar</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
