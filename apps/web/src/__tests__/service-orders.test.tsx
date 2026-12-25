import { fireEvent, render, screen, within } from "@testing-library/react";
import ServiceOrdersPage from "@/app/service-orders/page";
import { api, ApiError, type ServiceOrderAnalysis } from "@/services/api";

let accessLevel = 2;
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: 1, access_level: accessLevel }, isLoading: false }),
}));

const RESULT: ServiceOrderAnalysis = {
  window_days: 90,
  orders: 6,
  first_day: "2026-01-10",
  last_day: "2026-09-01",
  missing_columns: ["quem executou"],
  invalid_dates: 0,
  incomplete: [{ order: "104", line: 5, missing: ["número de controle"] }],
  repeated_failures: [],
  returns: [
    { model: "Monitor X", serial: "S1", failure: "E10", first_order: "101", return_order: "102", days: 41 },
  ],
  needs_review: [],
  duplicates: [],
  totals: { incomplete: 1, repeated_failures: 0, returns: 1, needs_review: 0, duplicates: 0 },
};

function choose(file = new File(["OS;Data"], "os.csv")) {
  fireEvent.change(screen.getByLabelText(/Planilha de OS/), { target: { files: [file] } });
  fireEvent.click(screen.getByRole("button", { name: "Analisar planilha" }));
}

describe("service-order analysis page", () => {
  beforeEach(() => { accessLevel = 2; });
  afterEach(() => jest.restoreAllMocks());

  it("shows the totals and switches between lists", async () => {
    const analyze = jest.spyOn(api, "analyzeServiceOrders").mockResolvedValue(RESULT);
    render(<ServiceOrdersPage />);
    expect(screen.getByRole("button", { name: "Analisar planilha" })).toBeDisabled();
    choose();

    expect(await screen.findByText("quem executou")).toBeInTheDocument();
    expect(analyze).toHaveBeenCalledWith(expect.any(File), 90);
    expect(within(screen.getByRole("table")).getByText("104")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Retornos/ }));
    expect(within(screen.getByRole("table")).getByText("41")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Falhas repetidas/ }));
    expect(screen.getByText("Nenhum item encontrado.")).toBeInTheDocument();
  });

  it("shows the reason sent by the server", async () => {
    jest.spyOn(api, "analyzeServiceOrders").mockRejectedValue(new ApiError(400, "O arquivo está vazio."));
    render(<ServiceOrdersPage />);
    choose();
    expect(await screen.findByRole("alert")).toHaveTextContent("O arquivo está vazio.");
  });

  it("refuses a large file before sending it", async () => {
    const analyze = jest.spyOn(api, "analyzeServiceOrders");
    const file = new File(["x"], "os.xlsx");
    Object.defineProperty(file, "size", { value: 5 * 1024 * 1024 });
    render(<ServiceOrdersPage />);
    choose(file);
    expect(await screen.findByRole("alert")).toHaveTextContent("O arquivo passa de 4 MB.");
    expect(analyze).not.toHaveBeenCalled();
  });

  it("is closed to visitor accounts", () => {
    accessLevel = 1;
    render(<ServiceOrdersPage />);
    expect(screen.getByRole("alert")).toHaveTextContent("Acesso restrito");
  });
});
