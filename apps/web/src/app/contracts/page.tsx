"use client";

import { FormEvent, useState } from "react";
import LoadState from "@/components/LoadState";
import Modal from "@/components/Modal";
import { useAuth } from "@/contexts/AuthContext";
import { useLoad } from "@/hooks/useLoad";
import { api, SLAContract } from "@/services/api";

const FIELD = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal focus:outline-none focus:ring-2 focus:ring-[#0a7f86]";
const EMPTY = { equipment: "", vendor: "", response: "24", compliance: "100", expires: "" };

function Expiry({ days }: { days: number | null | undefined }) {
  if (days === null || days === undefined) return <span>Sem data</span>;
  if (days < 0) return <span>Vencido</span>;
  return <><span>{days}</span> <span>dias</span></>;
}

function alertText({ days_to_expire: days, sla_compliance: compliance }: SLAContract): string | null {
  if (days !== null && days !== undefined && days <= 30) return days < 0 ? "Contrato vencido" : "Vence em breve";
  return compliance < 95 ? "SLA cumprido abaixo de 95%" : null;
}

export default function ContractsPage() {
  const { user } = useAuth();
  const canManage = (user?.access_level ?? 0) >= 3;
  const { data, setData, failed, reload } = useLoad(api.getContracts);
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
      const created = await api.createContract({
        equipment: form.equipment.trim(),
        vendor: form.vendor.trim(),
        response_time_hours: Number(form.response),
        sla_compliance: Number(form.compliance),
        expires_at: form.expires ? `${form.expires}T12:00:00Z` : null,
      });
      setData((current) => [created, ...(current ?? [])]);
      setForm(EMPTY);
      setOpen(false);
    } catch {
      setError("Não foi possível salvar. Confira os campos e tente de novo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">Governança</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-950">Contratos e SLA</h1>
          <p className="mt-2 text-sm text-slate-600">Prazos de resposta, cumprimento e vencimento informados pela sua equipe.</p>
        </div>
        {canManage && (
          <button type="button" onClick={() => { setError(""); setOpen(true); }} className="w-full shrink-0 rounded-lg bg-[#0b554f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#073e3b] sm:w-auto">
            Cadastrar contrato
          </button>
        )}
      </section>

      {!data ? <LoadState failed={failed} onRetry={reload} /> : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600"><tr>{["Equipamento", "Fornecedor", "Resposta", "SLA cumprido", "Vencimento", "Alerta"].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-600">Nenhum contrato encontrado.</td></tr>
              )}
              {data.map((contract) => {
                const alert = alertText(contract);
                return (
                  <tr key={contract.id}>
                    <td className="px-4 py-3 font-semibold text-slate-900">{contract.equipment}</td>
                    <td className="px-4 py-3 text-slate-600">{contract.vendor}</td>
                    <td className="px-4 py-3 text-slate-600">{contract.response_time_hours}h</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{contract.sla_compliance}%</td>
                    <td className="px-4 py-3 text-slate-600"><Expiry days={contract.days_to_expire} /></td>
                    <td className="px-4 py-3">{alert ? <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800">{alert}</span> : <span className="text-slate-500">Sem alerta</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={open} title="Cadastrar contrato" onClose={() => setOpen(false)}>
        <form onSubmit={submit} className="grid grid-cols-1 gap-4 text-sm font-medium text-gray-700 sm:grid-cols-2">
          <label className="grid gap-1 sm:col-span-2"><span>Equipamento</span><input required maxLength={120} value={form.equipment} onChange={set("equipment")} className={FIELD} /></label>
          <label className="grid gap-1 sm:col-span-2"><span>Fornecedor</span><input required maxLength={120} value={form.vendor} onChange={set("vendor")} className={FIELD} /></label>
          <label className="grid gap-1"><span>Prazo de resposta (horas)</span><input required type="number" min={1} max={720} value={form.response} onChange={set("response")} className={FIELD} /></label>
          <label className="grid gap-1"><span>SLA cumprido (%)</span><input required type="number" min={0} max={100} value={form.compliance} onChange={set("compliance")} className={FIELD} /></label>
          <label className="grid gap-1 sm:col-span-2"><span>Vencimento (opcional)</span><input type="date" value={form.expires} onChange={set("expires")} className={FIELD} /></label>
          {error && <p role="alert" className="text-red-700 sm:col-span-2">{error}</p>}
          <div className="flex justify-end gap-3 sm:col-span-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-gray-300 px-4 py-2 hover:bg-gray-50">Cancelar</button>
            <button type="submit" disabled={saving} className="rounded-lg bg-[#0b554f] px-4 py-2 font-semibold text-white hover:bg-[#073e3b] disabled:opacity-60">Salvar</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
