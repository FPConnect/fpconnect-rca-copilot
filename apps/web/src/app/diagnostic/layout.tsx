import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Diagnóstico da documentação dos equipamentos | OPSPECTA",
  description:
    "Inventário, situação de preventivas, calibrações e laudos e minuta do plano da RDC 509/2021 para clínicas, em até 7 dias úteis.",
  alternates: { canonical: "/diagnostic" },
  openGraph: {
    title: "Diagnóstico da documentação dos equipamentos | OPSPECTA",
    description: "O que a clínica tem, o que venceu e o que falta para a Vigilância Sanitária.",
    url: "/diagnostic",
  },
};

export default function DiagnosticLayout({ children }: { children: React.ReactNode }) {
  return children;
}
