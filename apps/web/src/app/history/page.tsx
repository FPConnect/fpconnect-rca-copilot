"use client";

import { useCallback, useState } from "react";
import FilterBar from "@/components/FilterBar";
import LoadState from "@/components/LoadState";
import Pagination from "@/components/Pagination";
import SearchBar from "@/components/SearchBar";
import { useLoad } from "@/hooks/useLoad";
import { formatDay, formatMoment } from "@/lib/format";
import { api } from "@/services/api";

const ACTIONS: Record<string, string> = {
  ticket_created: "Ticket criado",
  ticket_updated: "Ticket alterado",
  ticket_status_changed: "Status do ticket alterado",
  ticket_deleted: "Ticket excluído",
  ticket_analysis_confirmed: "Causa confirmada por responsável",
  machine_created: "Equipamento cadastrado",
  machine_updated: "Equipamento alterado",
  machine_deleted: "Equipamento excluído",
  maintenance_scheduled: "Manutenção agendada",
  maintenance_status_changed: "Status da manutenção alterado",
  playbook_created: "Playbook criado",
  playbook_updated: "Playbook alterado",
  playbook_deleted: "Playbook excluído",
  contract_created: "Contrato cadastrado",
  contract_updated: "Contrato alterado",
  contract_deleted: "Contrato excluído",
  user_created: "Usuário criado",
  user_access_updated: "Acesso de usuário alterado",
  organization_created: "Cliente cadastrado",
};

const VALUES: Record<string, string> = {
  open: "Aberto",
  in_progress: "Em Andamento",
  resolved: "Resolvido",
  closed: "Fechado",
  scheduled: "Agendada",
  completed: "Concluída",
  cancelled: "Cancelada",
  online: "Em uso",
  warning: "Atenção",
  offline: "Parado",
  preventive: "Preventiva",
  corrective: "Corretiva",
  calibration: "Calibração",
  admin: "Administrador",
  manager: "Gerente",
  user: "Usuário",
  visitor: "Visitante",
};

const FILTERS = [
  {
    key: "kind",
    label: "Tipo",
    options: [
      { label: "Ticket", value: "ticket" },
      { label: "Equipamento", value: "machine" },
      { label: "Manutenção", value: "maintenance" },
      { label: "Playbook", value: "playbook" },
      { label: "Contrato", value: "contract" },
      { label: "Usuário", value: "user" },
    ],
  },
];

const PAGE_SIZE = 20;

function show(value: string): string {
  return VALUES[value] ?? value.replace(/\d{4}-\d{2}-\d{2}/, formatDay);
}

function Detail({ detail }: { detail: string | null }) {
  if (!detail) return null;
  const [before, after] = detail.split(">");
  return (
    <span className="block text-xs font-normal text-gray-600">
      {after && <span>de</span>} <span>{show(before)}</span>
      {after && <> <span>para</span> <span>{show(after)}</span></>}
    </span>
  );
}

export default function HistoryPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const kind = filters.kind;
  const { data, failed, reload } = useLoad(
    useCallback(
      () => api.getHistory({ kind, search: search.trim(), skip: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE }),
      [kind, search, page],
    ),
  );
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="mb-6 text-3xl font-bold text-gray-900">Histórico</h1>
      <div className="mb-4 flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap">
        <SearchBar placeholder="Pesquisar histórico..." value={search} onChange={(value) => { setSearch(value); setPage(1); }} className="w-full sm:w-64" />
        <FilterBar
          filters={FILTERS}
          values={filters}
          onChange={(key, value) => { setFilters((current) => ({ ...current, [key]: value })); setPage(1); }}
          onClear={() => { setFilters({}); setPage(1); }}
        />
      </div>
      {!data || failed ? <LoadState failed={failed} onRetry={reload} /> : (
        <>
          <div className="overflow-x-auto rounded-xl bg-white shadow">
            <table className="w-full min-w-[600px] text-sm">
              <thead className="border-b border-gray-200 bg-gray-50">
                <tr>
                  {["Ação", "Usuário", "Registro", "Data e hora"].map((heading) => (
                    <th key={heading} className="px-4 py-3 text-left font-semibold text-gray-600">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.items.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-600">Nenhum evento registrado.</td></tr>
                ) : data.items.map((event) => (
                  <tr key={event.id}>
                    <td className="px-4 py-3 font-medium text-gray-900">
                      <span>{ACTIONS[event.action] ?? event.action}</span>
                      <Detail detail={event.detail} />
                    </td>
                    <td className="px-4 py-3 text-gray-600">{event.user}</td>
                    <td className="px-4 py-3 text-gray-600">{show(event.resource)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600">{formatMoment(event.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} onPrev={() => setPage((current) => Math.max(1, current - 1))} onNext={() => setPage((current) => Math.min(totalPages, current + 1))} />
        </>
      )}
    </div>
  );
}
