import { getAccessToken, getChosenClient, renewAccess } from "@/services/session";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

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
  const client = getChosenClient();
  const send = (token: string | null) =>
    fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(token && client ? { "X-Organization-Id": client } : {}),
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
  return (res.status === 204 ? undefined : await res.json()) as T;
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
  model?: string | null;
  criticality?: string;
  last_check: string;
}

export interface Ticket {
  id: number;
  title: string;
  status: string;
  priority: string;
  device_id?: string | null;
  created_at?: string | null;
}

export interface CreateTicketPayload {
  title: string;
  priority: string;
  description?: string;
  device_id?: string;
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
  organization_id?: number | null;
  organization_name?: string | null;
  organization_is_demo?: boolean;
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
  organization_id?: number;
}

export interface UpdateManagedUserPayload {
  role?: Exclude<ManagedRole, "master">;
  organization_id?: number;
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

const LEGACY_PREVIEW_USERS_KEY = "fpconnect_preview_users";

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

async function analyzeIncident(ticketId: number, context?: string): Promise<AnalyzeResponse> {
  return request<AnalyzeResponse>("/analyze", {
    method: "POST",
    body: JSON.stringify({
      ticket_id: ticketId,
      context: context?.trim() || null,
      language: getLanguagePreference(),
    }),
  });
}

async function confirmIncidentAnalysis(
  ticketId: number,
  data: ConfirmIncidentAnalysisPayload,
): Promise<ConfirmIncidentAnalysisResponse> {
  return request<ConfirmIncidentAnalysisResponse>(
    `/analyze/${encodeURIComponent(ticketId)}/confirm`,
    { method: "POST", body: JSON.stringify(data) },
  );
}

async function getEquipmentReport(
  equipmentCode: string,
  periodDays = 90,
): Promise<{ blob: Blob; filename: string }> {
  const params = new URLSearchParams({ period_days: String(periodDays) });
  return requestFile(
    `/enterprise/reports/equipment/${encodeURIComponent(equipmentCode)}?${params}`,
  );
}

async function analyzeServiceOrders(file: File, windowDays: number): Promise<ServiceOrderAnalysis> {
  return (await sendSpreadsheet("analyze", file, windowDays)).json();
}

async function getServiceOrderReport(file: File, windowDays: number): Promise<Blob> {
  return (await sendSpreadsheet("report", file, windowDays)).blob();
}

const send = <T>(method: "POST" | "PATCH" | "DELETE", path: string, data?: object) =>
  request<T>(path, { method, ...(data ? { body: JSON.stringify(data) } : {}) });

export const api = {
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
  getPlaybooks: () => request<Playbook[]>("/playbooks/"),
  createPlaybook: (data: CreatePlaybookPayload) => send<Playbook>("POST", "/playbooks/", data),
  getContracts: () => request<SLAContract[]>("/contracts/"),
  createContract: (data: CreateContractPayload) => send<SLAContract>("POST", "/contracts/", data),
  deleteContract: (id: number) => send<void>("DELETE", `/contracts/${id}`),
  getMachines: () => request<Machine[]>("/machines/"),
  createMachine: (data: MachinePayload) => send<Machine>("POST", "/machines/", data),
  updateMachine: (id: number, data: Partial<Omit<MachinePayload, "code">>) =>
    send<Machine>("PATCH", `/machines/${id}`, data),
  deleteMachine: (id: number) => send<void>("DELETE", `/machines/${id}`),
  getEquipmentReport,
  analyzeServiceOrders,
  getServiceOrderReport,
  getTickets: () => request<Ticket[]>("/tickets/"),
  createTicket: (data: CreateTicketPayload) => send<Ticket>("POST", "/tickets/", data),
  updateTicketStatus: (id: number, status: TicketStatus) =>
    send<Ticket>("PATCH", `/tickets/${id}`, { status }),
  getMaintenance: () => request<Maintenance[]>("/maintenance"),
  scheduleMaintenance: (data: MaintenancePayload) => send<Maintenance>("POST", "/maintenance", data),
  updateMaintenanceStatus: (id: number, status: MaintenanceStatus) =>
    send<Maintenance>("PATCH", `/maintenance/${id}`, { status }),
  getOverview: (days = 30) => request<Overview>(`/overview?days=${days}`),
  getAlerts: () => request<Alert[]>("/overview/alerts"),
  getHistory: (params: { kind?: string; search?: string; skip: number; limit: number }) => {
    const query = new URLSearchParams({ skip: String(params.skip), limit: String(params.limit) });
    if (params.kind) query.set("kind", params.kind);
    if (params.search) query.set("search", params.search);
    return request<HistoryPage>(`/overview/history?${query}`);
  },
  getOrganizations: () => request<Organization[]>("/organizations"),
  createOrganization: (name: string) => send<Organization>("POST", "/organizations", { name }),
};

export interface Organization {
  id: number;
  name: string;
  is_demo: boolean;
}

export interface MachinePayload {
  code: string;
  name: string;
  location: string;
  type: string;
  model?: string | null;
  criticality: string;
  status: string;
}

export interface CreateContractPayload {
  equipment: string;
  vendor: string;
  response_time_hours: number;
  sla_compliance: number;
  expires_at: string | null;
}

export type TicketStatus = "open" | "in_progress" | "resolved" | "closed";
export type MaintenanceStatus = "scheduled" | "in_progress" | "completed" | "cancelled";

export interface MaintenancePayload {
  machine_id: number;
  kind: string;
  scheduled_for: string;
  technician: string | null;
}

export interface Maintenance {
  id: number;
  machine_id: number;
  machine_code: string;
  machine_name: string;
  kind: string;
  scheduled_for: string;
  technician: string | null;
  status: MaintenanceStatus;
  completed_on: string | null;
}

export interface Overview {
  days: number;
  own_tickets_only: boolean;
  open: number;
  in_progress: number;
  critical_open: number;
  opened_in_period: number;
  resolved_in_period: number;
  resolved_today: number;
  average_resolution_hours: number | null;
  devices: number;
  devices_attention: number;
  maintenance_overdue: number;
  maintenance_next_30_days: number;
  tickets_by_device: { code: string; name: string; tickets: number; open: number }[];
}

export interface Alert {
  severity: "critical" | "high" | "medium" | "low";
  kind: "ticket" | "device" | "maintenance" | "contract";
  reason: string;
  subject: string;
  on: string | null;
}

export interface HistoryPage {
  total: number;
  items: {
    id: number;
    kind: string;
    action: string;
    resource: string;
    detail: string | null;
    user: string | null;
    created_at: string;
  }[];
}
