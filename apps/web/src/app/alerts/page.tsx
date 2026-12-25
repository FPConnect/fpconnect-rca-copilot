"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertOctagon, AlertTriangle, Info } from "lucide-react";
import FilterBar from "@/components/FilterBar";
import LoadState from "@/components/LoadState";
import { useLoad } from "@/hooks/useLoad";
import { formatDay } from "@/lib/format";
import { api, Alert } from "@/services/api";

const SEVERITY: Record<Alert["severity"], { icon: typeof Info; box: string; text: string }> = {
  critical: { icon: AlertOctagon, box: "bg-red-50 border-red-200", text: "text-red-800" },
  high: { icon: AlertTriangle, box: "bg-orange-50 border-orange-200", text: "text-orange-800" },
  medium: { icon: AlertTriangle, box: "bg-yellow-50 border-yellow-200", text: "text-yellow-800" },
  low: { icon: Info, box: "bg-blue-50 border-blue-200", text: "text-blue-800" },
};

const REASONS: Record<string, string> = {
  ticket_open: "Ticket urgente em aberto desde",
  device_offline: "Equipamento parado",
  device_warning: "Equipamento em atenção",
  maintenance_overdue: "Manutenção atrasada, prevista para",
  maintenance_soon: "Manutenção nos próximos 7 dias, em",
  contract_expired: "Contrato vencido em",
  contract_soon: "Contrato vence em",
  contract_sla: "SLA cumprido abaixo de 95%",
};

const PAGES: Record<Alert["kind"], string> = {
  ticket: "/tickets",
  device: "/machines",
  maintenance: "/maintenance",
  contract: "/contracts",
};

const FILTERS = [
  {
    key: "severity",
    label: "Severidade",
    options: [
      { label: "Crítico", value: "critical" },
      { label: "Alto", value: "high" },
      { label: "Médio", value: "medium" },
      { label: "Baixo", value: "low" },
    ],
  },
  {
    key: "kind",
    label: "Tipo",
    options: [
      { label: "Ticket", value: "ticket" },
      { label: "Equipamento", value: "device" },
      { label: "Manutenção", value: "maintenance" },
      { label: "Contrato", value: "contract" },
    ],
  },
];

export default function AlertsPage() {
  const { data, failed, reload } = useLoad(api.getAlerts);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const visible = data?.filter(
    (alert) => (!filters.severity || alert.severity === filters.severity) && (!filters.kind || alert.kind === filters.kind),
  );

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-3xl font-bold text-gray-900">Alertas</h1>
      <p className="mb-6 mt-2 text-sm text-gray-600">Cada alerta some quando a causa é resolvida no registro de origem.</p>
      <div className="mb-4">
        <FilterBar filters={FILTERS} values={filters} onChange={(key, value) => setFilters((current) => ({ ...current, [key]: value }))} onClear={() => setFilters({})} />
      </div>
      {!visible ? <LoadState failed={failed} onRetry={reload} /> : visible.length === 0 ? (
        <p className="rounded-xl bg-white p-8 text-center text-gray-600 shadow">Nada pede atenção agora.</p>
      ) : (
        <ul className="space-y-3">
          {visible.map((alert) => {
            const { icon: Icon, box, text } = SEVERITY[alert.severity];
            return (
              <li key={`${alert.reason}-${alert.subject}-${alert.on}`} className={`flex items-start gap-3 rounded-xl border p-4 ${box}`}>
                <Icon size={20} className={`shrink-0 ${text}`} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className={`break-words font-medium ${text}`}>{alert.subject}</p>
                  <p className="mt-0.5 text-sm text-gray-700">
                    <span>{REASONS[alert.reason] ?? alert.reason}</span>{alert.on && <> <span>{formatDay(alert.on)}</span></>}
                  </p>
                </div>
                <Link href={PAGES[alert.kind]} className="shrink-0 text-sm font-semibold text-[#0b554f] hover:underline">Abrir</Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
