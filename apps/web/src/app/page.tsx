"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Check,
  Clock3,
  Languages,
  MessageCircle,
  FileSearch,
  Server,
  ShieldCheck,
  Stethoscope,
  Target,
} from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import {
  setLanguagePreference,
  useLanguagePreference,
} from "@/components/LanguageRuntime";
import { APP_NAME } from "@/lib/brand";

type Locale = "pt" | "en";
type PlanKey = "basic" | "premium" | "vip" | "consultoria";

const planOrder: PlanKey[] = ["basic", "premium", "vip", "consultoria"];

const copy = {
  pt: {
    languageLabel: "Selecionar idioma",
    brandTagline: "Documentação dos equipamentos pronta para inspeções",
    heroAlt: "Profissional de tecnologia em saúde analisando indicadores operacionais anonimizados",
    badge: "Para clínicas, laboratórios e hospitais",
    headline: "Documentação dos equipamentos pronta para inspeções",
    subtitle:
      "A OPSPECTA faz o inventário, confere preventivas, calibrações e laudos e prepara a minuta do plano de gerenciamento, conforme as normas aplicáveis no seu país. O serviço vale para equipamentos médicos e de laboratório de qualquer tipo, marca ou modelo.",
    cta: "Falar com a OPSPECTA",
    secondaryCta: "Acessar plataforma",
    resourceCta: "Checklist gratuito de OS",
    resourceHeading: "Antes de medir, qualifique os registros.",
    resourceDescription: "Use oito perguntas práticas para identificar lacunas em históricos de manutenção, sem expor dados sensíveis.",
    resourceLink: "Ver checklist gratuito",
    solutionsLink: "Conhecer soluções",
    pilotReference: "Diagnóstico da documentação",
    kpis: [
      { label: "Médicos e de laboratório", value: "Todos os tipos", icon: Server },
      { label: "Pessoa de contato na equipe", value: "1", icon: Stethoscope },
      { label: "Prazo-alvo, até 30 equipamentos", value: "7 dias úteis", icon: Clock3 },
    ],
    sectionEyebrow: "Conforme as normas de cada país",
    sectionTitle: "Saiba o que vocês têm, o que venceu e o que falta.",
    highlights: [
      {
        icon: Activity,
        title: "Inventário completo",
        description: "Marca, modelo, número de série, local e idade de cada equipamento.",
      },
      {
        icon: Target,
        title: "Situação de cada equipamento",
        description: "Preventiva, calibração, segurança elétrica e laudos: o que está em dia, vencido ou sem registro.",
      },
      {
        icon: ShieldCheck,
        title: "Plano de gerenciamento",
        description: "Minuta do plano, para revisão e assinatura do responsável da instituição.",
      },
    ],
    pilotEyebrow: "Diagnóstico da documentação",
    pilotTitle: "O que vocês recebem",
    pilotIntro:
      "O trabalho é feito por profissionais capacitados e certificados, a partir de fotos das etiquetas e dos laudos que já existem. Nenhum dado de paciente é usado.",
    pilotOutcomes: [
      {
        title: "Pasta organizada",
        description: "Laudos e registros existentes separados por equipamento, prontos para consulta.",
      },
      {
        title: "Lista do que falta",
        description: "Pendências em ordem de prioridade para os próximos 90 dias.",
      },
      {
        title: "Alertas de segurança",
        description: "Pesquisa de alertas e recolhimentos publicados por fabricantes e autoridades de saúde para os modelos do inventário.",
      },
    ],
    pilotCta: "Conhecer o diagnóstico",
    processTitle: "Como funciona",
    process: [
      { number: "01", title: "Reunir", text: "Vocês enviam fotos das etiquetas, laudos e notas que já existem." },
      { number: "02", title: "Conferir", text: "Montamos o inventário e verificamos o que está em dia, vencido ou sem registro." },
      { number: "03", title: "Entregar", text: "Apresentamos o resultado em 30 minutos, com a minuta do plano e as prioridades." },
    ],
    plansTitle: "Escolha pela quantidade de equipamentos",
    plansText: "Manutenção, calibração e laudos novos não estão incluídos. Quando faltar algum, indicamos quem pode executar. A decisão da inspeção é sempre da autoridade de saúde local.",
    chooseTitle: "Selecione um serviço",
    planHint: "O valor é informado na proposta, depois de confirmar a quantidade de equipamentos. Emitimos nota fiscal.",
    plans: {
      basic: {
        name: "Até 30 equipamentos",
        label: "Diagnóstico",
        cta: "Pedir proposta",
        description: "Diagnóstico da documentação para até 30 equipamentos, de qualquer tipo. Prazo-alvo: 7 dias úteis.",
        included: ["Inventário e situação de cada equipamento", "Minuta do plano de gerenciamento", "Lista de prioridades para 90 dias"],
      },
      premium: {
        name: "Mais de 30 equipamentos",
        label: "Diagnóstico ampliado",
        cta: "Pedir proposta",
        description: "O mesmo diagnóstico para parques maiores, por setor ou completo. O prazo é combinado na proposta.",
        included: ["Inventário e situação de cada equipamento", "Minuta do plano de gerenciamento", "Lista de prioridades para 90 dias"],
      },
      vip: {
        name: "Acompanhamento mensal",
        label: "Depois do diagnóstico",
        cta: "Conversar sobre o acompanhamento",
        description: "Inventário, agenda e registros atualizados todo mês, para quem já fez o diagnóstico.",
        included: ["Agenda de preventivas e calibrações", "Registros atualizados", "Relatório mensal"],
      },
      consultoria: {
        name: "Análise de OS e códigos de erro",
        label: "Serviço extra",
        cta: "Conversar sobre a análise",
        description: "Estudamos ordens de serviço e códigos de erro para apontar falhas que se repetem.",
        included: ["Leitura dos registros enviados", "Falhas repetidas e hipóteses para revisão técnica"],
      },
    },
  },
  en: {
    languageLabel: "Select language",
    brandTagline: "Equipment records ready for health inspections",
    heroAlt: "Healthcare technology professional reviewing anonymized operational indicators",
    badge: "For clinics, laboratories and hospitals",
    headline: "Equipment records ready for health inspections",
    subtitle:
      "OPSPECTA builds the inventory, checks maintenance, calibration and reports, and drafts the management plan, following the rules that apply in your country. The service covers medical and laboratory equipment of any type, brand or model.",
    cta: "Talk to OPSPECTA",
    secondaryCta: "Access platform",
    resourceCta: "Free work-order checklist (PT)",
    resourceHeading: "Check your records before measuring.",
    resourceDescription: "Eight practical questions to uncover service-record gaps before analytics. The resource is currently in Portuguese.",
    resourceLink: "Open free checklist (PT)",
    solutionsLink: "Explore solutions",
    pilotReference: "Records assessment",
    kpis: [
      { label: "Medical and laboratory", value: "All types", icon: Server },
      { label: "Contact person on your team", value: "1", icon: Stethoscope },
      { label: "Target for up to 30 devices", value: "7 business days", icon: Clock3 },
    ],
    sectionEyebrow: "Based on each country's rules",
    sectionTitle: "Know what you have, what is overdue and what is missing.",
    highlights: [
      {
        icon: Activity,
        title: "Full inventory",
        description: "Brand, model, serial number, location and age of each device.",
      },
      {
        icon: Target,
        title: "Status of each device",
        description: "Maintenance, calibration, electrical safety and reports: up to date, overdue or without records.",
      },
      {
        icon: ShieldCheck,
        title: "Management plan",
        description: "Draft plan, for review and signature by your responsible professional.",
      },
    ],
    pilotEyebrow: "Records assessment",
    pilotTitle: "What you receive",
    pilotIntro:
      "The work is done by trained and certified professionals, using photos of the device labels and the reports you already have. No patient data is used.",
    pilotOutcomes: [
      {
        title: "Organized folder",
        description: "Existing reports and records filed by device, ready to consult.",
      },
      {
        title: "List of gaps",
        description: "Open items in order of priority for the next 90 days.",
      },
      {
        title: "Safety alerts",
        description: "A search of alerts and recalls published by manufacturers and health authorities for the models in the inventory.",
      },
    ],
    pilotCta: "Explore the assessment",
    processTitle: "How it works",
    process: [
      { number: "01", title: "Collect", text: "You send photos of labels, reports and invoices you already have." },
      { number: "02", title: "Check", text: "We build the inventory and check what is up to date, overdue or without records." },
      { number: "03", title: "Deliver", text: "We present the result in 30 minutes, with the draft plan and priorities." },
    ],
    plansTitle: "Choose by number of devices",
    plansText: "Maintenance, calibration and new reports are not included. When one is missing, we indicate who can perform it. Inspection decisions always rest with the local health authority.",
    chooseTitle: "Select a service",
    planHint: "The price is stated in the proposal once the number of devices is confirmed. We issue an invoice.",
    plans: {
      basic: {
        name: "Up to 30 devices",
        label: "Assessment",
        cta: "Request a proposal",
        description: "Records assessment for up to 30 devices of any type. Target: 7 business days.",
        included: ["Inventory and status of each device", "Draft management plan", "90-day priority list"],
      },
      premium: {
        name: "More than 30 devices",
        label: "Extended assessment",
        cta: "Request a proposal",
        description: "The same assessment for larger fleets, by department or in full. The timeline is agreed in the proposal.",
        included: ["Inventory and status of each device", "Draft management plan", "90-day priority list"],
      },
      vip: {
        name: "Monthly follow-up",
        label: "After the assessment",
        cta: "Discuss the follow-up",
        description: "Inventory, schedule and records updated every month, for customers who completed the assessment.",
        included: ["Maintenance and calibration schedule", "Updated records", "Monthly report"],
      },
      consultoria: {
        name: "Work-order and error-code review",
        label: "Extra service",
        cta: "Discuss the review",
        description: "We study work orders and error codes to point out recurring failures.",
        included: ["Review of the records provided", "Recurring failures and hypotheses for technical review"],
      },
    },
  },
} as const;

export default function LandingPage() {
  const languagePreference = useLanguagePreference();
  const locale: Locale = languagePreference === "en-US" ? "en" : "pt";
  const brandBannerSrc = locale === "en"
    ? "/brand/opspecta-brand-banner-en.png"
    : "/brand/opspecta-brand-banner.jpg";
  const [activePlan, setActivePlan] = useState<PlanKey>("basic");
  const t = copy[locale];
  const active = useMemo(() => t.plans[activePlan], [activePlan, t.plans]);

  const handleLocaleChange = (nextLocale: Locale) => {
    setLanguagePreference(nextLocale === "pt" ? "pt-BR" : "en-US");
  };

  useEffect(() => {
    const previousLanguage = document.documentElement.lang;
    document.documentElement.lang = locale === "pt" ? "pt-BR" : "en-US";

    return () => {
      document.documentElement.lang = previousLanguage;
    };
  }, [locale]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion || typeof IntersectionObserver === "undefined") return;

    document.documentElement.classList.add("motion-enabled");
    const elements = Array.from(document.querySelectorAll<HTMLElement>("[data-motion]"));
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("motion-visible");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8%", threshold: 0.12 },
    );

    elements.forEach((element) => observer.observe(element));
    return () => {
      observer.disconnect();
      document.documentElement.classList.remove("motion-enabled");
    };
  }, []);

  return (
    <main className="brand-surface app-viewport bg-white text-[#07172c]" data-no-translate>
      <section className="landing-hero relative overflow-hidden bg-[#07172c] text-white">
        <div className="landing-orbits pointer-events-none absolute inset-0" aria-hidden="true">
          <span /><span /><span />
        </div>
        <div className="relative mx-auto flex w-full max-w-[1440px] flex-col px-5 sm:px-8 lg:px-12">
          <nav data-motion="fade" className="flex min-h-24 items-center justify-between gap-4 border-b border-white/10">
            <BrandLogo compact className="sm:hidden" inverse />
            <BrandLogo inverse className="hidden sm:inline-flex" />
            <div
              className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 p-1 text-sm font-bold"
              aria-label={t.languageLabel}
            >
              <Languages size={16} className="ml-2 hidden text-[#81dbd4] sm:block" aria-hidden="true" />
              <button
                type="button"
                aria-pressed={locale === "pt"}
                onClick={() => handleLocaleChange("pt")}
                className={`min-h-9 rounded-full px-3 sm:px-4 ${locale === "pt" ? "bg-white text-[#07172c]" : "text-slate-300 hover:text-white"}`}
              >
                Português
              </button>
              <button
                type="button"
                aria-pressed={locale === "en"}
                onClick={() => handleLocaleChange("en")}
                className={`min-h-9 rounded-full px-3 sm:px-4 ${locale === "en" ? "bg-white text-[#07172c]" : "text-slate-300 hover:text-white"}`}
              >
                English
              </button>
            </div>
          </nav>

          <div className="grid items-center gap-12 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-24">
            <div className="max-w-2xl">
              <div data-motion className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.16em] text-[#8ce7dc]">
                <span className="h-2 w-2 rounded-full bg-[#70e8da]" aria-hidden="true" />
                {t.badge}
              </div>
              <h1 data-motion className="mt-6 max-w-2xl text-[2.4rem] font-semibold leading-[1.12] tracking-[-0.035em] text-white sm:text-5xl lg:text-[3.6rem]">{t.headline}</h1>
              <p data-motion className="mt-6 max-w-xl text-base leading-7 text-[#b8cbd3] sm:text-lg sm:leading-8">{t.subtitle}</p>
              <div data-motion className="mt-8 flex flex-wrap gap-3">
                <Link
                  href={`https://wa.me/5547996789861?text=${encodeURIComponent(locale === "pt" ? "Olá! Quero conversar sobre a documentação dos meus equipamentos." : "Hello! I would like to discuss my equipment records.")}`}
                  className="motion-arrow motion-lift inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#18c8c0] px-6 font-bold text-[#07172c] transition hover:bg-[#39ddd5]"
                >
                  <MessageCircle size={19} aria-hidden="true" />
                  {t.cta}
                </Link>
                <Link
                  href="/login"
                  className="motion-arrow motion-lift inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/25 px-6 font-bold text-white transition hover:border-[#8ce7dc] hover:bg-white/5"
                >
                  {t.secondaryCta}
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
                <Link
                  href="/recursos"
                  className="motion-arrow inline-flex min-h-12 items-center justify-center gap-2 px-2 font-bold text-[#a2dcd7] transition hover:text-white"
                >
                  <FileSearch size={18} aria-hidden="true" />
                  {t.resourceCta}
                </Link>
              </div>

              <div data-motion className="mt-10 border-t border-white/15 pt-5">
                <p className="mb-4 text-xs font-bold uppercase tracking-[0.14em] text-[#93aebb]">{t.pilotReference}</p>
                <div className="grid gap-4 sm:grid-cols-3">
                  {t.kpis.map(({ label, value, icon: Icon }) => (
                    <div key={label} className="flex items-center gap-3 border-white/15 sm:border-r sm:last:border-r-0">
                      <Icon size={19} className="shrink-0 text-[#8ce7dc]" aria-hidden="true" />
                      <span>
                        <strong className="block text-base text-white">{value}</strong>
                        <span className="block text-xs text-[#b8cbd3]">{label}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div data-motion="scale" className="relative mx-auto w-full max-w-[620px]">
              <div className="landing-image relative overflow-hidden rounded-[1.75rem] border border-white/20">
                <Image src="/brand/opspecta-hero.png" alt={t.heroAlt} width={1672} height={941} priority sizes="(max-width: 660px) calc(133.34vw - 53.34px), 827px" className="aspect-[16/9] w-full object-cover object-[72%_center]" />
              </div>
              <div className="relative mx-auto -mt-7 aspect-[22/5] w-[88%] overflow-hidden rounded-xl border border-white/70 bg-white shadow-xl" data-brand-banner>
                <Image src={brandBannerSrc} alt={`${APP_NAME} - ${t.brandTagline}`} fill sizes="(max-width: 660px) 88vw, 546px" className="object-contain" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#f5f8f7] py-20 sm:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <p data-motion className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#087a72]">{t.sectionEyebrow}</p>
          <h2 data-motion className="mt-4 max-w-3xl text-3xl font-semibold leading-tight tracking-tight text-[#10293a] sm:text-4xl">{t.sectionTitle}</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {t.highlights.map(({ icon: Icon, title, description }, index) => (
              <article key={title} data-motion className="motion-lift rounded-2xl border border-[#dfeae7] bg-white p-8" style={{ transitionDelay: `${index * 80}ms` }}>
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#e1f5f0] text-[#087a72]">
                  <Icon size={22} aria-hidden="true" />
                </span>
                <h3 className="mt-7 text-xl font-semibold text-[#10293a]">{title}</h3>
                <p className="mt-3 leading-7 text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-pilot relative overflow-hidden bg-[#07172c] py-20 text-white sm:py-24" aria-labelledby="pilot-learning-heading">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div data-motion className="max-w-3xl">
            <BarChart3 size={34} className="text-[#22d7cf]" aria-hidden="true" />
            <p className="mt-5 text-sm font-black uppercase tracking-wide text-[#66efe5]">{t.pilotEyebrow}</p>
            <h2 id="pilot-learning-heading" className="mt-3 text-3xl font-black leading-tight">{t.pilotTitle}</h2>
            <p className="mt-4 text-lg leading-8 text-slate-100">{t.pilotIntro}</p>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {t.pilotOutcomes.map((outcome, index) => (
              <article key={outcome.title} data-motion className="rounded-2xl border border-white/15 bg-white/5 p-7" style={{ transitionDelay: `${index * 80}ms` }}>
                <h3 className="text-lg font-black text-white">{outcome.title}</h3>
                <p className="mt-3 leading-7 text-slate-200">{outcome.description}</p>
              </article>
            ))}
          </div>
          <Link
            href="/diagnostic"
            className="motion-arrow motion-lift mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#18c8c0] px-6 font-black text-[#07172c] transition hover:bg-[#39ddd5]"
          >
            {t.pilotCta}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="py-20 sm:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <h2 data-motion className="text-4xl font-black text-[#07172c]">{t.processTitle}</h2>
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {t.process.map((step, index) => (
              <article key={step.number} data-motion className="border-t border-[#92d9d0] pt-6" style={{ transitionDelay: `${index * 80}ms` }}>
                <span className="text-sm font-black text-[#0a7f86]">{step.number}</span>
                <h3 className="mt-3 text-2xl font-black text-[#07172c]">{step.title}</h3>
                <p className="mt-3 leading-7 text-slate-600">{step.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-[#dfeae7] bg-[#eff8f5] py-16" aria-labelledby="resources-heading">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-5 px-5 sm:px-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-3xl">
            <p className="text-sm font-black uppercase tracking-wide text-[#0a7f86]">{t.resourceCta}</p>
            <h2 id="resources-heading" className="mt-3 text-3xl font-black">{t.resourceHeading}</h2>
            <p className="mt-3 leading-7 text-slate-700">{t.resourceDescription}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/recursos" className="inline-flex min-h-12 w-full sm:w-auto sm:min-w-[210px] shrink-0 items-center justify-center gap-2 rounded-lg border border-transparent bg-[#07172c] px-5 py-3 font-bold text-white hover:bg-[#0a7f86]">
              {t.resourceLink}<ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link href="/solucoes" className="inline-flex min-h-12 w-full sm:w-auto sm:min-w-[210px] shrink-0 items-center justify-center gap-2 rounded-lg border border-[#07172c] px-5 py-3 font-bold text-[#07172c] hover:bg-[#e8fbf9]">
              {t.solutionsLink}<ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section id="plans" className="border-y border-slate-200 bg-[#f5f8f7] py-20 sm:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div data-motion className="max-w-4xl">
            <p className="text-sm font-black uppercase text-[#0a7f86]">{t.chooseTitle}</p>
            <h2 className="mt-3 text-4xl font-black text-[#07172c]">{t.plansTitle}</h2>
            <p className="mt-5 text-lg leading-8 text-slate-600">{t.plansText}</p>
          </div>

          <div className="mt-10 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            {planOrder.map((planKey) => {
              const plan = t.plans[planKey];
              const selected = activePlan === planKey;
              return (
                <button
                  key={plan.name}
                  type="button"
                  data-motion
                  aria-pressed={selected}
                  onClick={() => setActivePlan(planKey)}
                  style={{ transitionDelay: `${planOrder.indexOf(planKey) * 70}ms` }}
                  className={`motion-lift min-h-28 rounded-2xl border p-5 text-left transition ${
                    selected
                      ? "border-[#0a7f86] bg-[#07172c] text-white shadow-md"
                      : "border-slate-300 bg-white text-[#07172c] hover:border-[#0a7f86]"
                  }`}
                >
                  <span className="block font-black">{plan.name}</span>
                  <span className={`mt-2 block text-sm ${selected ? "text-[#9df3ee]" : "text-slate-500"}`}>{plan.label}</span>
                </button>
              );
            })}
          </div>

          <div data-motion className="mt-8 grid gap-8 rounded-2xl border border-[#dfeae7] bg-white p-7 lg:grid-cols-[1fr_0.8fr] lg:p-9">
            <div>
              <p className="text-sm font-bold uppercase text-[#0a7f86]">{active.label}</p>
              <h3 className="mt-3 text-3xl font-black text-[#07172c]">{active.name}</h3>
              <p className="mt-4 max-w-2xl leading-7 text-slate-600">{active.description}</p>
              <div className="mt-7 space-y-3">
                {active.included.map((item) => (
                  <div key={item} className="flex items-start gap-3 text-slate-700">
                    <Check size={19} className="mt-0.5 shrink-0 text-[#0a7f86]" aria-hidden="true" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-col justify-between border-t border-slate-200 pt-7 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
              <p className="max-w-md text-base leading-7 text-slate-600">{t.planHint}</p>
              <Link
                href={`https://wa.me/5547996789861?text=${encodeURIComponent(locale === "pt" ? `Olá! Quero conversar com a OPSPECTA sobre: ${active.name}.` : `Hello! I would like to discuss ${active.name} with OPSPECTA.`)}`}
                className="motion-arrow motion-lift mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#18c8c0] px-6 font-black text-[#07172c] transition hover:bg-[#39ddd5]"
              >
                {active.cta}
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-white py-10">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-6 px-5 sm:px-8">
          <BrandLogo />
          <p className="text-sm text-slate-500">© {new Date().getFullYear()} {APP_NAME}. {t.brandTagline}.</p>
        </div>
      </footer>
    </main>
  );
}
