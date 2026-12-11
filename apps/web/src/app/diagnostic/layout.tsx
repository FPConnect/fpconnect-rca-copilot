import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Diagnóstico de falhas a partir de OS e logs | OPSPECTA",
  description:
    "A OPSPECTA organiza ordens de serviço, logs e códigos de erro para revelar recorrências e padrões de falha em equipamentos médicos, com revisão da equipe técnica.",
  alternates: { canonical: "/diagnostic" },
  openGraph: {
    title: "Diagnóstico de falhas a partir de OS e logs | OPSPECTA",
    description: "Recorrências, gargalos e padrões de falha encontrados no histórico que a sua equipe já tem.",
    url: "/diagnostic",
  },
};

export default function DiagnosticLayout({ children }: { children: React.ReactNode }) {
  return children;
}
