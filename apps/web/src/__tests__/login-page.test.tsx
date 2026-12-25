import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { api, ApiError } from "@/services/api";

const mockLogin = jest.fn();
const mockRegister = jest.fn();
const mockReplace = jest.fn();
let mockAuthenticated = false;

jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ login: mockLogin, register: mockRegister, isAuthenticated: mockAuthenticated }),
}));

// The form reads the registration flag when the module loads.
process.env.NEXT_PUBLIC_REGISTRATION_ENABLED = "true";
const LoginPage = require("@/app/login/page").default;

beforeEach(() => {
  mockAuthenticated = false;
  mockReplace.mockReset();
  mockLogin.mockReset();
  mockRegister.mockReset();
});

it("submits the entered credentials through the existing authentication flow", async () => {
  mockLogin.mockResolvedValue(undefined);
  render(<LoginPage />);
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "user@example.test" } });
  fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "synthetic-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
  await waitFor(() => expect(mockLogin).toHaveBeenCalledWith("user@example.test", "synthetic-password"));
});

it("announces rejected credentials without exposing backend details", async () => {
  mockLogin.mockRejectedValue(new ApiError(401, "backend details"));
  render(<LoginPage />);
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "user@example.test" } });
  fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "synthetic-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Credenciais inválidas.");
  expect(screen.queryByText("backend details")).not.toBeInTheDocument();
});

it("sends people who are already signed in to the platform", () => {
  mockAuthenticated = true;
  render(<LoginPage />);
  expect(mockReplace).toHaveBeenCalledWith("/dashboard");
});

describe("registration", () => {
  const type = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

  function fillForm() {
    render(<LoginPage />);
    click("Criar novo usuário");
    type("Nome", "Pessoa Teste");
    type("Email", "user@example.test");
    type("Senha", "Synthetic-pass1");
    type("Confirmar senha", "Synthetic-pass1");
    click("Receber código por e-mail");
  }

  it("creates the account only with the code sent by e-mail", async () => {
    const send = jest.spyOn(api, "sendVerificationCode").mockResolvedValue({
      status: "sent", to: "u***@example.test", provider: "smtp", expires_in_seconds: 600,
    });
    mockRegister
      .mockRejectedValueOnce(new ApiError(400, '{"detail":"Invalid or expired verification code"}'))
      .mockResolvedValueOnce(undefined);
    fillForm();

    await screen.findByLabelText("Código de confirmação");
    expect(send).toHaveBeenCalledWith({ email: "user@example.test" });
    expect(mockRegister).not.toHaveBeenCalled();

    type("Código de confirmação", "12a3456");
    click("Confirmar e criar conta");
    expect(await screen.findByRole("alert")).toHaveTextContent("Código inválido ou vencido.");
    click("Confirmar e criar conta");
    await waitFor(() => expect(mockRegister).toHaveBeenCalledTimes(2));
    expect(mockRegister).toHaveBeenLastCalledWith({
      email: "user@example.test",
      password: "Synthetic-pass1",
      full_name: "Pessoa Teste",
      verification_code: "123456",
    });
  });

  it("explains when the code cannot be sent", async () => {
    jest.spyOn(api, "sendVerificationCode").mockRejectedValue(new ApiError(503, ""));
    fillForm();
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível enviar o código por e-mail agora.");
    expect(screen.queryByLabelText("Código de confirmação")).not.toBeInTheDocument();
  });
});
