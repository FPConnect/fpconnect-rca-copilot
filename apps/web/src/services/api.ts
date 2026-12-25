import { getAccessToken, renewAccess } from "@/services/session";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const PREVIEW_MODE = process.env.NEXT_PUBLIC_PREVIEW_MODE === "true";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// Sends the access token and, if it has expired, renews the session and tries once more.
async function apiFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const send = (token: string | null) =>
    fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers as Record<string, string> | undefined),
      },
    });
  const token = getAccessToken();
  const response = await send(token);
  if (response.status !== 401 || !token) return response;
  return (await renewAccess()) === "active" ? send(getAccessToken()) : response;
}

function getLanguagePreference(): "pt-BR" | "en-US" {
  if (typeof window === "undefined") return "pt-BR";
  try {
    const raw = localStorage.getItem("fpconnect_system_preferences");
    return raw && JSON.parse(raw).language === "en-US" ? "en-US" : "pt-BR";
  } catch {
    return "pt-BR";
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await apiFetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers as Record<string, string> | undefined),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new ApiError(res.status, text);
  }
  return res.json() as Promise<T>;
}

async function requestFile(
  path: string,
): Promise<{ blob: Blob; filename: string }> {
  const res = await apiFetch(path, { headers: { Accept: "application/pdf" } });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new ApiError(res.status, text);
  }
  const disposition = res.headers.get("content-disposition") ?? "";
  const filename =
    disposition.match(/filename="?([^";]+)"?/i)?.[1] ??
    "opspecta-relatorio-equipamento.pdf";
  return { blob: await res.blob(), filename };
}

async function sendSpreadsheet(
  action: "analyze" | "report",
  file: File,
  windowDays: number,
): Promise<Response> {
  const body = new FormData();
  body.append("file", file);
  // No Content-Type here: the browser adds it with the multipart boundary.
  const res = await apiFetch(
    `/service-orders/${action}?window_days=${windowDays}`,
    { method: "POST", body },
  );
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new ApiError(
      res.status,
      typeof data?.detail === "string" ? data.detail : "",
    );
  }
  return res;
}

export interface ServiceOrderAnalysis {
  window_days: number;
  orders: number;
  first_day: string | null;
  last_day: string | null;
  missing_columns: string[];
  invalid_dates: number;
  incomplete: { order: string; line: number; missing: string[] }[];
  repeated_failures: {
    model: string;
    failure: string;
    count: number;
    devices: number;
    orders: string[];
  }[];
  returns: {
    model: string;
    serial: string;
    failure: string;
    first_order: string;
    return_order: string;
    days: number;
  }[];
  needs_review: { order: string; line: number; model: string; words: string[] }[];
  duplicates: { order: string; lines: number[] }[];
  totals: Record<
    "incomplete" | "repeated_failures" | "returns" | "needs_review" | "duplicates",
    number
  >;
}

export interface Machine {
  id: number;
  code: string;
  name: string;
  location: string;
  status: "online" | "offline" | "warning";
  type: string;
  last_check: string;
}

export interface Ticket {
  id: number;
  title: string;
  status: string;
  priority: string;
}

export interface CreateTicketPayload {
  title: string;
  priority: string;
}

export interface HealthStatus {
  status: string;
  version?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  refresh_token?: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  full_name?: string;
  phone_number?: string;
  verification_code: string;
}

export interface VerificationCodePayload {
  email: string;
}

export interface VerificationCodeResponse {
  status: string;
  to: string;
  provider: string;
  expires_in_seconds: number;
  verification_code?: string | null;
}

export interface UserProfile {
  id: number;
  email: string;
  full_name?: string | null;
  phone_number?: string | null;
  role: string;
  access_level?: number;
  is_active?: boolean;
  created_at?: string | null;
}

export type ManagedRole = "master" | "admin" | "manager" | "user" | "visitor";

export interface ManagedUser extends UserProfile {
  role: ManagedRole;
  access_level: number;
  is_active: boolean;
}

export interface CreateManagedUserPayload {
  email: string;
  password: string;
  full_name?: string;
  phone_number?: string;
  role: Exclude<ManagedRole, "master">;
}

export interface UpdateManagedUserPayload {
  role?: Exclude<ManagedRole, "master">;
  is_active?: boolean;
}

export interface UpdateProfilePayload {
  email?: string;
  full_name?: string;
  phone_number?: string;
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
}

export interface Playbook {
  id: number;
  title: string;
  equipment: string;
  steps: string;
  files?: string | null;
}

export interface CreatePlaybookPayload {
  title: string;
  equipment: string;
  steps: string;
  files?: string | null;
}

export interface SLAContract {
  id: number;
  equipment: string;
  vendor: string;
  response_time_hours: number;
  sla_compliance: number;
  days_to_expire?: number | null;
  alert?: string | null;
}

export interface AnalyzeResponse {
  ticket_id: number;
  root_cause: string;
  explanation: string;
  recommendation: string;
  review_required?: boolean;
  review_status?: "pending";
  analysis_kind?: "technical_hypothesis";
  confidence_is_probability?: false;
}

export interface ConfirmIncidentAnalysisPayload {
  root_cause: string;
  recommendation: string;
  evidence_refs: string[];
  confirmed: true;
}

export interface ConfirmIncidentAnalysisResponse {
  ticket_id: number;
  status: "human_confirmed";
  reviewer_id: number;
  review_required: false;
}

export interface SmsResponse {
  status: string;
  to: string;
  provider: string;
  delivered: boolean;
}

const TICKETS_STORAGE_KEY = "fpconnect_preview_tickets";
const LEGACY_PREVIEW_USERS_KEY = "fpconnect_preview_users";

const FALLBACK_MACHINES: Machine[] = [
  {
    id: 1,
    code: "MRI-01",
    name: "MRI Scanner",
    location: "Radiologia",
    status: "online",
    type: "imaging",
    last_check: "2026-04-15T08:30:00-03:00",
  },
  {
    id: 2,
    code: "ECG-02",
    name: "ECG Monitor",
    location: "UTI",
    status: "warning",
    type: "monitoring",
    last_check: "2026-04-15T08:26:00-03:00",
  },
  {
    id: 3,
    code: "VENT-03",
    name: "Ventilator",
    location: "UTI 2",
    status: "online",
    type: "life-support",
    last_check: "2026-04-15T08:31:00-03:00",
  },
  {
    id: 4,
    code: "DEF-04",
    name: "Defibrillator",
    location: "Emergência",
    status: "offline",
    type: "life-support",
    last_check: "2026-04-15T07:45:00-03:00",
  },
];


const FALLBACK_PLAYBOOKS: Playbook[] = [
  { id: 1, title: "Troca e validação de sensor SpO2", equipment: "Monitor Multiparamétrico", steps: "1. Isolar leito.\n2. Trocar cabo/sensor.\n3. Validar curva e alarmes.\n4. Registrar evento.", files: null },
  { id: 2, title: "Diagnóstico de circuito ventilatório obstruído", equipment: "Ventilador Pulmonar", steps: "1. Verificar circuito.\n2. Inspecionar filtro HME.\n3. Rodar autoteste.\n4. Liberar com checklist.", files: null },
];

const FALLBACK_CONTRACTS: SLAContract[] = [
  { id: 1, equipment: "Ventilador Pulmonar", vendor: "MedTech Care", response_time_hours: 4, sla_compliance: 97.5, days_to_expire: 20, alert: "Vencimento próximo" },
  { id: 2, equipment: "Ressonância Magnética 1.5T", vendor: "Imagem Prime", response_time_hours: 8, sla_compliance: 94, days_to_expire: 75, alert: null },
];

const FALLBACK_TICKETS: Ticket[] = [
  { id: 101, title: "Ventilador UTI com alarmes intermitentes", status: "open", priority: "critical" },
  { id: 102, title: "Monitor ECG com latência alta", status: "in_progress", priority: "high" },
  { id: 103, title: "Calibração preventiva do MRI Scanner", status: "resolved", priority: "medium" },
];

function readPreviewTickets(): Ticket[] {
  if (typeof window === "undefined") return FALLBACK_TICKETS;
  try {
    const raw = localStorage.getItem(TICKETS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Ticket[]) : FALLBACK_TICKETS;
  } catch {
    return FALLBACK_TICKETS;
  }
}

function writePreviewTickets(tickets: Ticket[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(tickets));
}

function clearLegacyPreviewCredentials() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(LEGACY_PREVIEW_USERS_KEY);
  localStorage.removeItem("auth_token");
}

async function login(data: LoginPayload): Promise<LoginResponse> {
  clearLegacyPreviewCredentials();
  return request<LoginResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

async function sendVerificationCode(data: VerificationCodePayload): Promise<VerificationCodeResponse> {
  return request<VerificationCodeResponse>("/auth/verification-code", {
    method: "POST",
    body: JSON.stringify({ ...data, language: getLanguagePreference() }),
  });
}

async function register(data: RegisterPayload): Promise<UserProfile> {
  return request<UserProfile>("/auth/register/verify", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

async function getMe(): Promise<UserProfile> {
  return request<UserProfile>("/auth/me");
}

async function updateMe(data: UpdateProfilePayload): Promise<UserProfile> {
  return request<UserProfile>("/auth/me", {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

async function changePassword(data: ChangePasswordPayload): Promise<{ status: string }> {
  return request<{ status: string }>("/auth/password", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

async function getUsers(): Promise<ManagedUser[]> {
  return request<ManagedUser[]>("/users");
}

async function createManagedUser(data: CreateManagedUserPayload): Promise<ManagedUser> {
  return request<ManagedUser>("/users", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

async function updateManagedUser(id: number, data: UpdateManagedUserPayload): Promise<ManagedUser> {
  return request<ManagedUser>(`/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

async function sendSmsNotification(message: string): Promise<SmsResponse> {
  return request<SmsResponse>("/notifications/sms", {
    method: "POST",
    body: JSON.stringify({ message }),
  });
}

async function withFallback<T>(requestFn: () => Promise<T>, fallbackFn: () => T): Promise<T> {
  try {
    return await requestFn();
  } catch (error) {
    if (!PREVIEW_MODE) throw error;
    return fallbackFn();
  }
}

async function createPlaybook(data: CreatePlaybookPayload): Promise<Playbook> {
  return withFallback(
    () => request<Playbook>("/playbooks/", { method: "POST", body: JSON.stringify(data) }),
    () => ({ id: Date.now(), ...data }),
  );
}

async function analyzeIncident(ticketId: number, context?: string): Promise<AnalyzeResponse> {
  return withFallback(
    () =>
      request<AnalyzeResponse>("/analyze", {
        method: "POST",
        body: JSON.stringify({
          ticket_id: ticketId,
          context: context?.trim() || null,
          language: getLanguagePreference(),
        }),
      }),
    () => ({
      ticket_id: ticketId,
      root_cause: "Hipótese ilustrativa sem confirmação",
      explanation: "Modo de demonstração com dados fictícios; não há diagnóstico, evidência real nem probabilidade validada. Nenhuma causa raiz foi confirmada.",
      recommendation: "Encaminhar os registros à equipe técnica responsável e seguir os procedimentos autorizados pelo fabricante.",
      review_required: true,
      review_status: "pending",
      analysis_kind: "technical_hypothesis",
      confidence_is_probability: false,
    }),
  );
}

async function confirmIncidentAnalysis(
  ticketId: number,
  data: ConfirmIncidentAnalysisPayload,
): Promise<ConfirmIncidentAnalysisResponse> {
  // Human confirmation never uses preview fallback: only server approval counts.
  return request<ConfirmIncidentAnalysisResponse>(
    `/analyze/${encodeURIComponent(ticketId)}/confirm`,
    { method: "POST", body: JSON.stringify(data) },
  );
}

async function createTicket(data: CreateTicketPayload): Promise<Ticket> {
  return withFallback(
    () => request<Ticket>("/tickets", { method: "POST", body: JSON.stringify(data) }),
    () => {
      const tickets = readPreviewTickets();
      const ticket: Ticket = {
        id: Date.now(),
        title: data.title,
        priority: data.priority,
        status: "open",
      };
      writePreviewTickets([ticket, ...tickets]);
      return ticket;
    },
  );
}

async function getEquipmentReport(
  equipmentCode: string,
  periodDays = 90,
): Promise<{ blob: Blob; filename: string }> {
  const params = new URLSearchParams({
    period_days: String(periodDays),
    demonstration: "true",
  });
  return requestFile(
    `/enterprise/reports/equipment/${encodeURIComponent(equipmentCode)}?${params}`,
  );
}

// Never falls back to preview data: the result must come from the user's own file.
async function analyzeServiceOrders(file: File, windowDays: number): Promise<ServiceOrderAnalysis> {
  return (await sendSpreadsheet("analyze", file, windowDays)).json();
}

async function getServiceOrderReport(file: File, windowDays: number): Promise<Blob> {
  return (await sendSpreadsheet("report", file, windowDays)).blob();
}

export const api = {
  health: () => withFallback(() => request<HealthStatus>("/health"), () => ({ status: "ok", version: "preview" })),
  login,
  register,
  sendVerificationCode,
  getMe,
  updateMe,
  changePassword,
  getUsers,
  createManagedUser,
  updateManagedUser,
  clearLegacyPreviewCredentials,
  sendSmsNotification,
  analyzeIncident,
  confirmIncidentAnalysis,
  getPlaybooks: () => withFallback(() => request<Playbook[]>("/playbooks/"), () => FALLBACK_PLAYBOOKS),
  createPlaybook,
  getContracts: () => withFallback(() => request<SLAContract[]>("/contracts/"), () => FALLBACK_CONTRACTS),
  getMachines: () => withFallback(() => request<Machine[]>("/machines"), () => FALLBACK_MACHINES),
  getEquipmentReport,
  analyzeServiceOrders,
  getServiceOrderReport,
  getTickets: () => withFallback(() => request<Ticket[]>("/tickets"), readPreviewTickets),
  createTicket,
};
