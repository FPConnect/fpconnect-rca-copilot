"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  ArrowRight,
  Check,
  Clock3,
  FileSearch,
  Languages,
  MessageCircle,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import { setLanguagePreference, useLanguagePreference } from "@/components/LanguageRuntime";
import { APP_NAME } from "@/lib/brand";

type Locale = "pt" | "en";

const copy = {
  pt: {
    badge: "Para clínicas, laboratórios e hospitais · remoto",
    title: "Documentação dos equipamentos pronta para inspeções.",
    subtitle: "Vocês recebem o inventário dos equipamentos, o que está em dia, vencido ou sem laudo e a minuta do plano de gerenciamento.",
    commercialLabel: "Valor",
    commercialTitle: "Conforme a quantidade de equipamentos",
    commercialText: "O valor é informado na proposta. Manutenção, calibração e laudos novos não estão incluídos.",
    cta: "Pedir proposta",
    secondary: "Voltar ao início",
    deliverableTitle: "O que você recebe",
    deliverables: [
      "Inventário com marca, modelo, número de série, local e idade",
      "Situação de preventiva, calibração, segurança elétrica e laudos",
      "Pesquisa de alertas e recolhimentos publicados para os modelos do inventário",
      "Minuta do plano de gerenciamento, para revisão do responsável",
      "Pasta digital organizada por equipamento",
      "Lista de prioridades para 90 dias e reunião de 30 minutos",
    ],
    inputTitle: "O que precisamos",
    inputs: [
      "Fotos das etiquetas dos equipamentos",
      "Laudos, notas e contratos que já existem",
      "Uma pessoa de contato na equipe",
    ],
    timelineTitle: "Prazo-alvo",
    timeline: "7 dias úteis após o envio das fotos e dos registros, para até 30 equipamentos. Acima disso, o prazo é combinado na proposta.",
    scopeTitle: "Escopo",
    scope: "Equipamentos de qualquer tipo, marca ou modelo · trabalho remoto · visita opcional",
    privacyTitle: "Dados e confidencialidade",
    privacy: "Não envie dados de pacientes nem senhas. Combinamos o canal, o acesso e o prazo de guarda dos arquivos antes do envio.",
    nextTitle: "Depois do diagnóstico",
    nextText: "Se vocês quiserem, mantemos o inventário, a agenda e os registros atualizados todo mês. Também podemos analisar ordens de serviço e códigos de erro como serviço extra.",
    nextCta: "Falar com a OPSPECTA",
    fitTitle: "Ideal para",
    fit: "Clínicas, laboratórios e hospitais com equipamentos médicos ou de laboratório.",
    note: "O diagnóstico não substitui manutenção, laudo técnico ou responsável técnico. A decisão da inspeção é da autoridade de saúde local.",
  },
  en: {
    badge: "For clinics, laboratories and hospitals · remote",
    title: "Equipment records ready for health inspections.",
    subtitle: "You receive your equipment inventory, what is up to date, overdue or without a report, and a draft of the management plan.",
    commercialLabel: "Price",
    commercialTitle: "Based on the number of devices",
    commercialText: "The price is stated in the proposal. Maintenance, calibration and new reports are not included.",
    cta: "Request a proposal",
    secondary: "Back to home",
    deliverableTitle: "What you receive",
    deliverables: [
      "Inventory with brand, model, serial number, location and age",
      "Status of maintenance, calibration, electrical safety and reports",
      "Search of published alerts and recalls for the models in the inventory",
      "Draft management plan, for review by the responsible professional",
      "Digital folder organized by device",
      "90-day priority list and a 30-minute meeting",
    ],
    inputTitle: "What we need",
    inputs: [
      "Photos of the device labels",
      "Existing reports, invoices and contracts",
      "One contact person on your team",
    ],
    timelineTitle: "Target timeline",
    timeline: "7 business days after receiving the photos and records, for up to 30 devices. Above that, the timeline is agreed in the proposal.",
    scopeTitle: "Scope",
    scope: "Equipment of any type, brand or model · remote work · optional visit",
    privacyTitle: "Data and confidentiality",
    privacy: "Do not send patient data or passwords. We agree on the channel, access and retention period before any files are sent.",
    nextTitle: "After the assessment",
    nextText: "If you wish, we keep the inventory, schedule and records updated every month. We can also review work orders and error codes as an extra service.",
    nextCta: "Talk to OPSPECTA",
    fitTitle: "Best fit",
    fit: "Clinics, laboratories and hospitals with medical or laboratory equipment.",
    note: "The assessment does not replace maintenance, technical reports or a responsible professional. Inspection decisions rest with the local health authority.",
  },
} as const;

export default function DiagnosticPage() {
  const locale: Locale = useLanguagePreference() === "en-US" ? "en" : "pt";
  const t = useMemo(() => copy[locale], [locale]);
  const whatsappHref =
    "https://wa.me/5547996789861?text=" +
    encodeURIComponent(
      locale === "pt"
        ? "Olá! Quero uma proposta para organizar a documentação dos meus equipamentos."
        : "Hi! I would like a proposal to organize my equipment records."
    );

  return (
    <main className="brand-surface app-viewport marketing-page bg-white text-[#071a3d]" data-no-translate>
      <section className="border-b border-slate-200 bg-[#f4f8fa]">
        <div className="mx-auto max-w-[1180px] px-5 py-5 sm:px-8">
          <nav className="flex items-center justify-between gap-4">
            <Link href="/" aria-label={APP_NAME}>
              <BrandLogo compact className="sm:hidden" />
              <BrandLogo className="hidden sm:inline-flex" />
            </Link>
            <div className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white p-1 text-sm font-bold">
              <Languages size={16} className="ml-2 hidden text-[#0a7f86] sm:block" aria-hidden="true" />
              <button
                type="button"
                aria-pressed={locale === "pt"}
                onClick={() => setLanguagePreference("pt-BR")}
                className={`min-h-9 rounded-md px-3 ${locale === "pt" ? "bg-[#071a3d] text-white" : "text-slate-600"}`}
              >
                PT
              </button>
              <button
                type="button"
                aria-pressed={locale === "en"}
                onClick={() => setLanguagePreference("en-US")}
                className={`min-h-9 rounded-md px-3 ${locale === "en" ? "bg-[#071a3d] text-white" : "text-slate-600"}`}
              >
                EN
              </button>
            </div>
          </nav>
        </div>
      </section>

      <section className="marketing-resource-hero bg-white py-16 sm:py-20">
        <div className="mx-auto grid max-w-[1180px] gap-12 px-5 sm:px-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#18c8c0]/40 bg-[#e9fbfa] px-4 py-2 text-sm font-black text-[#075c63]">
              <FileSearch size={16} aria-hidden="true" />
              {t.badge}
            </span>
            <h1 className="mt-6 max-w-3xl text-4xl font-black leading-tight text-[#071a3d] sm:text-5xl">
              {t.title}
            </h1>
            <p className="mt-6 max-w-3xl text-lg leading-8 text-slate-600">{t.subtitle}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={whatsappHref}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#071a3d] px-6 font-black text-white transition hover:bg-[#0a7f86]"
              >
                <MessageCircle size={19} aria-hidden="true" />
                {t.cta}
              </Link>
              <Link
                href="/"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[#071a3d] bg-white px-6 font-black text-[#071a3d] transition hover:border-[#0a7f86] hover:text-[#0a7f86]"
              >
                {t.secondary}
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <aside className="rounded-2xl border border-slate-200 bg-[#071a33] p-8 text-white shadow-xl">
            <p className="text-sm font-black uppercase tracking-wide text-[#8eece7]">{t.commercialLabel}</p>
            <p className="mt-3 text-3xl font-black">{t.commercialTitle}</p>
            <p className="mt-3 text-sm leading-6 text-slate-300">{t.commercialText}</p>
            <div className="mt-8 space-y-5 border-t border-slate-600 pt-6">
              <div className="flex gap-3">
                <Clock3 size={20} className="mt-0.5 shrink-0 text-[#22d7cf]" aria-hidden="true" />
                <div>
                  <p className="font-black">{t.timelineTitle}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-300">{t.timeline}</p>
                </div>
              </div>
              <div className="flex gap-3">
                <Stethoscope size={20} className="mt-0.5 shrink-0 text-[#22d7cf]" aria-hidden="true" />
                <div>
                  <p className="font-black">{t.scopeTitle}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-300">{t.scope}</p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <section className="border-y border-slate-200 bg-[#f4f8fa] py-16">
        <div className="mx-auto grid max-w-[1180px] gap-10 px-5 sm:px-8 lg:grid-cols-2">
          <article className="rounded-xl border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-black">{t.deliverableTitle}</h2>
            <div className="mt-6 space-y-4">
              {t.deliverables.map((item) => (
                <div key={item} className="flex gap-3 text-slate-700">
                  <Check size={19} className="mt-0.5 shrink-0 text-[#0a7f86]" aria-hidden="true" />
                  <span className="leading-6">{item}</span>
                </div>
              ))}
            </div>
          </article>

          <article className="rounded-xl border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-black">{t.inputTitle}</h2>
            <div className="mt-6 space-y-4">
              {t.inputs.map((item) => (
                <div key={item} className="flex gap-3 text-slate-700">
                  <Check size={19} className="mt-0.5 shrink-0 text-[#0a7f86]" aria-hidden="true" />
                  <span className="leading-6">{item}</span>
                </div>
              ))}
            </div>
            <div className="mt-8 rounded-lg border border-[#18c8c0]/40 bg-[#e9fbfa] p-5">
              <div className="flex gap-3">
                <ShieldCheck size={21} className="mt-0.5 shrink-0 text-[#0a7f86]" aria-hidden="true" />
                <div>
                  <h3 className="font-black text-[#071a3d]">{t.privacyTitle}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{t.privacy}</p>
                </div>
              </div>
            </div>
          </article>
        </div>
      </section>

      <section className="marketing-hero bg-[#071a33] py-16 text-white">
        <div className="mx-auto max-w-[900px] px-5 text-center sm:px-8">
          <h2 className="text-3xl font-black sm:text-4xl">{t.nextTitle}</h2>
          <p className="mx-auto mt-5 max-w-3xl text-lg leading-8 text-slate-200">{t.nextText}</p>
          <Link
            href={whatsappHref}
            className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#18c8c0] px-7 font-black text-[#071a3d] transition hover:bg-[#39ddd5]"
          >
            {t.nextCta}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="bg-white py-12">
        <div className="mx-auto max-w-[1180px] px-5 sm:px-8">
          <h2 className="text-2xl font-black">{t.fitTitle}</h2>
          <p className="mt-3 max-w-4xl leading-7 text-slate-600">{t.fit}</p>
          <p className="mt-6 border-t border-slate-200 pt-5 text-sm leading-6 text-slate-500">{t.note}</p>
        </div>
      </section>
    </main>
  );
}
