"use client";

import Link from "next/link";
import { useCallback } from "react";
import { BarChart2, Bell, FileSpreadsheet, Monitor, Ticket, Wrench } from "lucide-react";
import LoadState from "@/components/LoadState";
import { useLoad } from "@/hooks/useLoad";
import { formatNumber } from "@/lib/format";
import { api, Overview } from "@/services/api";

const TICKET_CARDS: { label: string; key: keyof Overview; color: string; accent: string }[] = [
  { label: "Tickets Abertos", key: "open", color: "border-amber-200 bg-amber-50 text-amber-950", accent: "text-amber-700" },
  { label: "Em Progresso", key: "in_progress", color: "border-sky-200 bg-sky-50 text-sky-950", accent: "text-sky-700" },
  { label: "Resolvidos Hoje", key: "resolved_today", color: "border-emerald-200 bg-emerald-50 text-emerald-950", accent: "text-emerald-700" },
  { label: "Críticos", key: "critical_open", color: "border-rose-200 bg-rose-50 text-rose-950", accent: "text-rose-700" },
];

const STEPS = [
  { href: "/machines", icon: Monitor, title: "Cadastre suas máquinas", description: "Código, nome, local e criticidade de cada equipamento." },
  { href: "/maintenance", icon: Wrench, title: "Agende as manutenções", description: "Preventivas, corretivas e calibrações por equipamento." },
  { href: "/tickets", icon: Ticket, title: "Gerencie tickets", description: "Abra chamados e mude o status até a solução." },
  { href: "/alerts", icon: Bell, title: "Veja o que pede atenção", description: "Chamados urgentes, equipamentos parados e prazos vencidos." },
  { href: "/service-orders", icon: FileSpreadsheet, title: "Analise sua planilha de OS", description: "Ordens incompletas, falhas repetidas e retornos." },
  { href: "/metrics", icon: BarChart2, title: "Acompanhe métricas", description: "Calculadas somente com os registros da plataforma." },
];

function Stat({ title, value, note, href }: { title: string; value: string; note: string; href: string }) {
  return (
    <Link href={href} className="rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-lg shadow-slate-900/40">
      <p className="text-sm font-medium text-slate-300">{title}</p>
      <p className="mt-2 text-3xl font-bold text-white">{value}</p>
      <p className="mt-3 text-xs text-slate-300">{note}</p>
    </Link>
  );
}

export function DashboardContent() {
  const { data, failed, reload } = useLoad(useCallback(() => api.getOverview(30), []));

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <section className="rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-cyan-900 p-6 text-white shadow-xl">
        <h1 className="text-3xl font-black tracking-tight">Dashboard Operacional</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-200">
          Todos os números desta tela vêm dos registros feitos na plataforma.
        </p>
      </section>

      {!data ? <LoadState failed={failed} onRetry={reload} /> : (
        <>
          {data.own_tickets_only && (
            <p role="note" className="text-sm text-gray-600">Os números de tickets consideram somente os que você abriu.</p>
          )}
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {TICKET_CARDS.map((card) => (
              <Link key={card.key} href="/tickets" className={`rounded-2xl border ${card.color} p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md`}>
                <div className={`text-4xl font-black ${card.accent}`}>{formatNumber(Number(data[card.key]))}</div>
                <div className="mt-2 text-sm font-semibold">{card.label}</div>
              </Link>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <Stat title="Equipamentos cadastrados" value={formatNumber(data.devices)} note="Total do cadastro" href="/machines" />
            <Stat title="Equipamentos que pedem atenção" value={formatNumber(data.devices_attention)} note="Em atenção ou parados" href="/machines" />
            <Stat title="Manutenções atrasadas" value={formatNumber(data.maintenance_overdue)} note="Data prevista já passou" href="/maintenance" />
          </div>
        </>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-5 text-xl font-semibold text-gray-900">Primeiros Passos</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map(({ href, icon: Icon, title, description }) => (
            <Link key={href} href={href} className="flex items-start gap-3 rounded-xl border border-gray-100 p-4 transition hover:border-cyan-200 hover:bg-cyan-50">
              <Icon size={20} className="mt-0.5 shrink-0 text-cyan-700" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-800">{title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-gray-600">{description}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
