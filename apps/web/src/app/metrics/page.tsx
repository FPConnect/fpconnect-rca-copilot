"use client";

import { useCallback, useState } from "react";
import LoadState from "@/components/LoadState";
import { useLoad } from "@/hooks/useLoad";
import { formatNumber } from "@/lib/format";
import { api } from "@/services/api";

export default function MetricsPage() {
  const [days, setDays] = useState(30);
  const { data, failed, reload } = useLoad(useCallback(() => api.getOverview(days), [days]));
  const most = Math.max(1, ...(data?.tickets_by_device.map((item) => item.tickets) ?? []));

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Métricas</h1>
          <p className="mt-2 text-sm text-gray-600">Calculadas somente com os registros da plataforma.</p>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-gray-600">
          Período
          <select value={days} onChange={(event) => setDays(Number(event.target.value))} className="rounded-lg border border-gray-300 bg-white px-2 py-1.5">
            <option value={30}>Últimos 30 dias</option>
            <option value={90}>Últimos 90 dias</option>
            <option value={365}>Últimos 12 meses</option>
          </select>
        </label>
      </div>

      {!data ? <LoadState failed={failed} onRetry={reload} /> : (
        <>
          {data.own_tickets_only && (
            <p role="note" className="mb-4 text-sm text-gray-600">Os números de tickets consideram somente os que você abriu.</p>
          )}
          <dl className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
            {[
              ["Tickets abertos no período", formatNumber(data.opened_in_period)],
              ["Tickets resolvidos no período", formatNumber(data.resolved_in_period)],
              ["Tempo médio até resolver (horas)", data.average_resolution_hours === null ? "Sem dados" : formatNumber(data.average_resolution_hours)],
              ["Manutenções nos próximos 30 dias", formatNumber(data.maintenance_next_30_days)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-white p-5 shadow">
                <dt className="text-sm text-gray-600">{label}</dt>
                <dd className="mt-1 text-3xl font-bold text-gray-900">{value}</dd>
              </div>
            ))}
          </dl>

          <section className="rounded-xl bg-white p-6 shadow">
            <h2 className="mb-4 text-xl font-semibold text-gray-800">Tickets por equipamento</h2>
            {data.tickets_by_device.length === 0 ? (
              <p className="text-gray-600">Nenhum ticket ligado a um equipamento neste período.</p>
            ) : (
              <ul className="space-y-4">
                {data.tickets_by_device.map((item) => (
                  <li key={item.code}>
                    <div className="mb-1 flex flex-col gap-0.5 text-sm sm:flex-row sm:justify-between">
                      <span className="font-medium text-gray-800">{`${item.code} ${item.name}`}</span>
                      <span className="text-gray-600">
                        <span>{formatNumber(item.tickets)}</span> <span>no período</span>, <span>{formatNumber(item.open)}</span> <span>em aberto</span>
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-gray-100">
                      <div className="h-2.5 rounded-full bg-[#0a7f86]" style={{ width: `${(item.tickets / most) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <p className="mt-4 text-sm text-gray-600">
            Disponibilidade e tempo entre falhas não aparecem aqui porque a plataforma não recebe dados automáticos dos equipamentos.
          </p>
        </>
      )}
    </div>
  );
}
