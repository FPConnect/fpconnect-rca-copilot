import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DashboardContent } from "@/app/dashboard/DashboardContent";
import AlertsPage from "@/app/alerts/page";
import HistoryPage from "@/app/history/page";
import MetricsPage from "@/app/metrics/page";
import { ClientBar, ClientGate } from "@/components/ClientBar";
import { api, Overview, UserProfile } from "@/services/api";

let user: UserProfile | null = null;
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user }) }));

const fetchMock = jest.fn();
const answer = (body: unknown, status = 200) =>
  Promise.resolve({ ok: status < 400, status, json: async () => body, text: async () => JSON.stringify(body) });

const overview: Overview = {
  days: 30,
  own_tickets_only: false,
  open: 7,
  in_progress: 0,
  critical_open: 0,
  opened_in_period: 7,
  resolved_in_period: 0,
  resolved_today: 0,
  average_resolution_hours: null,
  devices: 0,
  devices_attention: 0,
  maintenance_overdue: 0,
  maintenance_next_30_days: 0,
  tickets_by_device: [],
};

const account: UserProfile = { id: 1, email: "a@example.org", role: "user", access_level: 2 };

describe("screens with the client's own records", () => {
  beforeEach(() => {
    sessionStorage.clear();
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    user = { ...account, organization_id: 4, organization_name: "Clínica A" };
  });

  it("shows the figures sent by the server and no invented ones", async () => {
    fetchMock.mockImplementation(() => answer(overview));
    render(<DashboardContent />);
    expect(await screen.findByText("7")).toBeInTheDocument();
    expect(screen.queryByText(/MTBF|vs mês anterior|demonstrativ/i)).not.toBeInTheDocument();
  });

  it("says when there is no data for an average", async () => {
    fetchMock.mockImplementation(() => answer(overview));
    render(<MetricsPage />);
    expect(await screen.findByText("Sem dados")).toBeInTheDocument();
  });

  it.each([["dashboard", DashboardContent], ["metrics", MetricsPage], ["alerts", AlertsPage], ["history", HistoryPage]])(
    "reports a failure on %s instead of showing sample data",
    async (_name, Page) => {
      fetchMock.mockImplementation(() => answer({}, 500));
      render(<Page />);
      expect(await screen.findByText("Não foi possível carregar os dados.")).toBeInTheDocument();
      fetchMock.mockImplementation(() => answer({ ...overview, total: 0, items: [] }));
    },
  );

  it("sends the client chosen by the master account with every signed request", async () => {
    sessionStorage.setItem("auth_token", "t");
    sessionStorage.setItem("opspecta_client", "9");
    fetchMock.mockImplementation(() => answer([]));
    await api.getMachines();
    expect(fetchMock.mock.calls[0][1].headers["X-Organization-Id"]).toBe("9");
  });

  it("marks demonstration records", () => {
    user = { ...account, organization_id: 5, organization_name: "Demonstração", organization_is_demo: true };
    render(<ClientBar />);
    expect(screen.getByRole("note")).toHaveTextContent(/dados fictícios/);
  });

  it("lets only the master account choose a client", async () => {
    render(<ClientBar />);
    expect(screen.getByText("Clínica A")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("lists the clients for the master account", async () => {
    user = { ...account, role: "master", access_level: 5, organization_id: 4, organization_name: "OPSPECTA" };
    fetchMock.mockImplementation(() => answer([{ id: 4, name: "OPSPECTA", is_demo: false }, { id: 6, name: "Clínica B", is_demo: false }]));
    render(<ClientBar />);
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(2));
    expect(screen.getByRole("combobox")).toHaveValue("4");
  });

  it("explains the situation to an account without a client", () => {
    user = account;
    render(<ClientGate><p>dados</p></ClientGate>);
    expect(screen.queryByText("dados")).not.toBeInTheDocument();
    expect(screen.getByRole("heading")).toHaveTextContent(/ainda não está ligada/);
  });

  it("filters the history on the server", async () => {
    fetchMock.mockImplementation(() => answer({ total: 0, items: [] }));
    render(<HistoryPage />);
    fireEvent.change(await screen.findByLabelText("Tipo:"), { target: { value: "ticket" } });
    await waitFor(() => expect(String(fetchMock.mock.lastCall?.[0])).toContain("kind=ticket"));
  });
});
