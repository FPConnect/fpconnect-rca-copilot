import { fireEvent, render, screen } from "@testing-library/react";
import PasswordInput from "@/components/PasswordInput";

test("shows and hides the password without submitting the form", () => {
  const submit = jest.fn((event) => event.preventDefault());
  render(<form onSubmit={submit}><PasswordInput aria-label="Senha" defaultValue="abc" /></form>);
  const input = screen.getByLabelText("Senha");
  expect(input).toHaveAttribute("type", "password");
  fireEvent.click(screen.getByRole("button", { name: "Mostrar o que foi digitado" }));
  expect(input).toHaveAttribute("type", "text");
  fireEvent.click(screen.getByRole("button", { name: "Ocultar o que foi digitado" }));
  expect(input).toHaveAttribute("type", "password");
  expect(submit).not.toHaveBeenCalled();
});
