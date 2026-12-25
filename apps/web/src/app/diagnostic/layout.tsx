import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Diagnóstico da documentação dos equipamentos | OPSPECTA",
  description:
    "Inventário, situação de preventivas, calibrações e laudos e minuta do plano de gerenciamento para clínicas, laboratórios e hospitais.",
  alternates: { canonical: "/diagnostic" },
  openGraph: {
    title: "Diagnóstico da documentação dos equipamentos | OPSPECTA",
    description: "O que vocês têm, o que venceu e o que falta para uma inspeção.",
    url: "/diagnostic",
  },
};

export default function DiagnosticLayout({ children }: { children: React.ReactNode }) {
  return children;
}
