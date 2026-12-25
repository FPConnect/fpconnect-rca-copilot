"use client";

import { FormEvent, useState } from "react";
import { Download, FileSpreadsheet, Loader2, ShieldCheck } from "lucide-react";
import AccessGuard from "@/components/AccessGuard";
import { api, ApiError, type ServiceOrderAnalysis } from "@/services/api";

const MAX_FILE_BYTES = 4 * 1024 * 1024;
const FAILURE_MESSAGE = "Não foi possível analisar a planilha. Tente de novo.";

type ListName = keyof ServiceOrderAnalysis["totals"];
type Cell = string | number;

const LISTS: {
  name: ListName;
  label: string;
  help: string;
  headers: string[];
  rows: (result: ServiceOrderAnalysis) => Cell[][];
}[] = [
  {
    name: "incomplete",
    label: "OS incompletas",
    help: "Falta algum campo mínimo do registro de assistência técnica (RDC 665/2022, art. 129).",
    headers: ["OS", "Linha", "Falta"],
    rows: (r) => r.incomplete.map((i) => [i.order, i.line, i.missing.join(", ")]),
  },
  {
    name: "repeated_failures",
    label: "Falhas repetidas",
    help: "Mesmo código ou defeito em mais de uma OS do mesmo modelo.",
    headers: ["Modelo", "Código ou defeito", "Quantidade", "Equipamentos", "OS"],
    rows: (r) =>
      r.repeated_failures.map((i) => [i.model, i.failure, i.count, i.devices, i.orders.join(", ")]),
  },
  {
    name: "returns",
    label: "Retornos",
    help: "Mesmo equipamento, mesmo código ou defeito, dentro do prazo escolhido.",
    headers: ["Modelo", "Série", "Código ou defeito", "Primeira OS", "OS do retorno", "Dias"],
    rows: (r) =>
      r.returns.map((i) => [i.model, i.serial, i.failure, i.first_order, i.return_order, i.days]),
  },
  {
    name: "needs_review",
    label: "Para avaliar",
    help: "O texto traz palavras como choque, fumaça ou paciente. A busca pode deixar passar casos.",
    headers: ["OS", "Linha", "Modelo", "Palavras"],
    rows: (r) => r.needs_review.map((i) => [i.order, i.line, i.model, i.words.join(", ")]),
  },
  {
    name: "duplicates",
    label: "OS duplicadas",
    help: "O mesmo número de OS aparece em mais de uma linha.",
    headers: ["OS", "Linhas"],
    rows: (r) => r.duplicates.map((i) => [i.order, i.lines.join(", ")]),
  },
];

function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return FAILURE_MESSAGE;
  if (error.status === 401) return "Sua sessão expirou. Entre de novo.";
  if (error.status === 413) return "O arquivo passa de 4 MB.";
  if (error.status === 429) return "Muitas análises seguidas. Aguarde um minuto e tente de novo.";
  return error.status === 400 && error.message ? error.message : FAILURE_MESSAGE;
}

function formatDay(day: string): string {
  return day.split("-").reverse().join("/");
}

function ServiceOrderAnalysisPanel() {
  const [file, setFile] = useState<File | null>(null);
  const [windowDays, setWindowDays] = useState(90);
  const [result, setResult] = useState<ServiceOrderAnalysis | null>(null);
  const [selected, setSelected] = useState<ListName>("incomplete");
  const [busy, setBusy] = useState<"analyze" | "report" | null>(null);
  const [error, setError] = useState("");

  const analyze = async (event: FormEvent) => {
    event.preventDefault();
    if (!file || busy) return;
    setError("");
    setResult(null);
    if (file.size > MAX_FILE_BYTES) {
      setError("O arquivo passa de 4 MB.");
      return;
    }
    setBusy("analyze");
    try {
      setResult(await api.analyzeServiceOrders(file, windowDays));
      setSelected("incomplete");
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(null);
    }
  };

  const download = async () => {
    if (!file || !result || busy) return;
    setError("");
    setBusy("report");
    try {
      const url = URL.createObjectURL(await api.getServiceOrderReport(file, result.window_days));
      const link = document.createElement("a");
      link.href = url;
      link.download = "opspecta-analise-de-os.xlsx";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(null);
    }
  };

  const list = LISTS.find(({ name }) => name === selected) ?? LISTS[0];
  const rows = result ? list.rows(result) : [];

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="mb-2 text-3xl font-bold text-gray-900">Análise de OS</h1>
      <p className="mb-6 text-gray-600">
        Envie a exportação de ordens de serviço e veja o que falta nos registros, o que se repete e o que voltou pelo mesmo defeito.
      </p>

      <form onSubmit={analyze} className="mb-6 rounded-xl bg-white p-5 shadow sm:p-6">
        <label htmlFor="os-file" className="mb-1 block text-sm font-semibold text-gray-700">
          Planilha de OS (.xlsx ou .csv, até 4 MB)
        </label>
        <input
          id="os-file"
          type="file"
          accept=".xlsx,.csv"
          disabled={busy !== null}
          aria-describedby="os-file-help"
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
            setResult(null);
            setError("");
          }}
          className="block w-full min-w-0 rounded-lg border border-gray-300 p-2 text-sm text-gray-700"
        />
        <p id="os-file-help" className="mt-2 text-sm text-gray-500">
          A tabela precisa das colunas OS e Data. Modelo, série, técnico, defeito, código de erro, serviço e teste melhoram o resultado.
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div>
            <label htmlFor="os-window" className="mb-1 block text-sm font-semibold text-gray-700">
              Contar como retorno até
            </label>
            <select
              id="os-window"
              value={windowDays}
              disabled={busy !== null}
              onChange={(event) => setWindowDays(Number(event.target.value))}
              className="w-full rounded-lg border border-gray-300 bg-white p-2 text-sm text-gray-700"
            >
              <option value={30}>30 dias</option>
              <option value={60}>60 dias</option>
              <option value={90}>90 dias</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={!file || busy !== null}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0a7f86] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy === "analyze" ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <FileSpreadsheet size={18} aria-hidden="true" />}
            <span>{busy === "analyze" ? "Analisando..." : "Analisar planilha"}</span>
          </button>
        </div>
        <p className="mt-4 flex gap-2 text-sm text-gray-600">
          <ShieldCheck size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>A planilha não é salva. Ela é lida para montar o resultado e descartada em seguida. Retire nomes e dados de pacientes antes de enviar.</span>
        </p>
      </form>

      {error && <p role="alert" className="mb-6 rounded-lg bg-red-50 p-4 text-sm text-red-900">{error}</p>}

      {result && (
        <section aria-labelledby="os-result" className="rounded-xl bg-white p-5 shadow sm:p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 id="os-result" className="text-xl font-semibold text-gray-800">Resultado</h2>
              <p className="text-sm text-gray-600">
                <span>OS analisadas</span>: <strong>{result.orders}</strong>
                {result.first_day && result.last_day && (
                  <span className="ml-2 whitespace-nowrap">({formatDay(result.first_day)} – {formatDay(result.last_day)})</span>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={download}
              disabled={busy !== null}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 disabled:opacity-50"
            >
              <Download size={18} aria-hidden="true" />
              <span>{busy === "report" ? "Preparando..." : "Baixar resultado em Excel"}</span>
            </button>
          </div>

          <p role="note" className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
            Resultado automático. Ele não indica a causa da falha e precisa da revisão do responsável técnico.
          </p>
          {result.missing_columns.length > 0 && (
            <p className="mb-4 text-sm text-gray-600">
              <span className="font-semibold">Colunas que não vieram na planilha</span>: <span>{result.missing_columns.join(", ")}</span>
            </p>
          )}
          {result.invalid_dates > 0 && (
            <p className="mb-4 text-sm text-gray-600">
              <span className="font-semibold">Datas que não puderam ser lidas</span>: <span>{result.invalid_dates}</span>
            </p>
          )}

          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
            {LISTS.map(({ name, label }) => (
              <button
                key={name}
                type="button"
                aria-pressed={selected === name}
                onClick={() => setSelected(name)}
                className={`rounded-lg border p-3 text-left ${selected === name ? "border-[#0a7f86] ring-1 ring-[#0a7f86]" : "border-gray-200"}`}
              >
                <span className="block text-2xl font-bold text-gray-900">{result.totals[name]}</span>
                <span className="block text-sm text-gray-600">{label}</span>
              </button>
            ))}
          </div>

          <p className="mb-3 text-sm text-gray-600">{list.help}</p>
          {rows.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-500">Nenhum item encontrado.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-sm">
                <thead className="border-b border-gray-200 bg-gray-50">
                  <tr>
                    {list.headers.map((header) => (
                      <th key={header} scope="col" className="px-3 py-2 text-left font-semibold text-gray-600">{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody data-no-translate className="divide-y divide-gray-100">
                  {rows.map((row, index) => (
                    <tr key={index}>
                      {row.map((cell, column) => (
                        <td key={column} className="px-3 py-2 align-top text-gray-700">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {result.totals[selected] > rows.length && (
            <p className="mt-3 text-sm text-gray-600">A tela mostra os primeiros 200 itens. O arquivo em Excel traz todos.</p>
          )}
        </section>
      )}
    </div>
  );
}

export default function ServiceOrdersPage() {
  return (
    <AccessGuard minimum={2}>
      <ServiceOrderAnalysisPanel />
    </AccessGuard>
  );
}
