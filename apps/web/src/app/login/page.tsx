"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { api, ApiError } from "@/services/api";
import BrandLogo from "@/components/BrandLogo";
import PasswordInput from "@/components/PasswordInput";

const registrationEnabled = process.env.NEXT_PUBLIC_REGISTRATION_ENABLED === "true";

function registrationError(error: ApiError): string {
  if (error.status === 403) return "O cadastro não está liberado para este e-mail.";
  if (error.status === 400) {
    return error.message.includes("verification code")
      ? "Código inválido ou vencido. Confira o e-mail ou peça um novo código."
      : "Já existe uma conta para este e-mail.";
  }
  if (error.status === 422) return "Use ao menos 12 caracteres, com maiúscula, minúscula, número e símbolo.";
  if (error.status === 429) return "Muitas tentativas. Aguarde um minuto e tente de novo.";
  if (error.status === 502 || error.status === 503) {
    return "Não foi possível enviar o código por e-mail agora. Tente mais tarde ou escreva para contato@opspecta.com.br.";
  }
  return "Não foi possível criar a conta.";
}

export default function LoginPage() {
  const { login, register, isAuthenticated } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const isRegister = registrationEnabled && mode === "register";
  const isCodeStep = isRegister && codeSent;

  useEffect(() => {
    if (isAuthenticated) router.replace("/dashboard");
  }, [isAuthenticated, router]);

  const validateRegistrationFields = (): boolean => {
    const hasRequiredPasswordComplexity =
      password.length >= 12 &&
      /[A-Z]/.test(password) &&
      /[a-z]/.test(password) &&
      /\d/.test(password) &&
      /[^A-Za-z0-9]/.test(password);
    if (!hasRequiredPasswordComplexity) {
      setError("Use ao menos 12 caracteres, com maiúscula, minúscula, número e símbolo.");
      return false;
    }
    if (password !== confirmPassword) {
      setError("As senhas não coincidem.");
      return false;
    }
    return true;
  };

  const requestCode = async () => {
    await api.sendVerificationCode({ email });
    setCode("");
    setCodeSent(true);
    setNotice("Enviamos um código de 6 números para o seu e-mail. Ele vale por 10 minutos.");
  };

  const run = async (action: () => Promise<void>) => {
    setLoading(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (requestError) {
      if (!(requestError instanceof ApiError)) {
        setError("Não foi possível conectar à plataforma. Verifique sua conexão e tente novamente.");
      } else if (isRegister) {
        setError(registrationError(requestError));
      } else if (requestError.status === 401) {
        setError("Credenciais inválidas.");
      } else if (requestError.status >= 500) {
        setError("O serviço de autenticação está temporariamente indisponível.");
      } else {
        setError("Não foi possível entrar. Tente novamente.");
      }
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isRegister && !validateRegistrationFields()) return;
    void run(async () => {
      if (isCodeStep) {
        await register({ email, password, full_name: name, verification_code: code });
      } else if (isRegister) {
        await requestCode();
      } else {
        await login(email, password);
      }
    });
  };

  return (
    <div className="brand-surface grid min-h-[calc(100dvh-2rem)] place-items-center py-4">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-[#dfeae7] bg-white shadow-xl lg:grid-cols-2">
        <div className="marketing-hero flex min-h-60 flex-col justify-between bg-[#07172c] p-7 text-white sm:p-10 lg:min-h-[590px]">
          <Link href="/" aria-label="OPSPECTA"><BrandLogo inverse /></Link>
          <div className="mt-12 max-w-md">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8ce7dc]">Inteligência operacional</p>
            <p className="mt-4 font-[family-name:var(--font-brand-display)] text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">Mais contexto. Melhores decisões.</p>
            <p className="mt-4 max-w-sm leading-7 text-[#b8cbd3]">Informações organizadas para apoiar sua equipe em cada etapa da operação.</p>
          </div>
          <p className="mt-10 text-xs text-[#b8cbd3]">OPSPECTA · Tecnologia a serviço da saúde</p>
        </div>
      <form onSubmit={onSubmit} className="flex flex-col justify-center gap-4 bg-white p-7 sm:p-10">
        <div className="mb-2">
          <h1 className="text-2xl font-bold text-[#071a3d]">
            {isCodeStep ? "Confirme seu e-mail" : isRegister ? "Criar conta" : "Entrar"}
          </h1>
          <p className="text-sm text-gray-500 mt-2">
            {isCodeStep
              ? "Digite o código que chegou no e-mail informado."
              : isRegister
              ? "Crie sua conta autorizada para acessar a plataforma."
              : "Acesse a plataforma com sua conta autorizada."}
          </p>
        </div>
        {isCodeStep ? (
          <input
            className="min-h-12 w-full rounded-xl border border-[#d8e2e2] bg-[#f9fbfa] px-4 py-2 text-center text-xl tracking-[0.4em] outline-none focus:border-[#0a827b] focus:ring-2 focus:ring-[#0a827b]/20"
            type="text"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            aria-label="Código de confirmação"
            autoComplete="one-time-code"
            autoFocus
            required
          />
        ) : (
          <>
          {isRegister && (
            <input
              className="min-h-12 w-full rounded-xl border border-[#d8e2e2] bg-[#f9fbfa] px-4 py-2 outline-none focus:border-[#0a827b] focus:ring-2 focus:ring-[#0a827b]/20"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Nome"
              aria-label="Nome"
              autoComplete="name"
              required
            />
          )}
          <input
            className="min-h-12 w-full rounded-xl border border-[#d8e2e2] bg-[#f9fbfa] px-4 py-2 outline-none focus:border-[#0a827b] focus:ring-2 focus:ring-[#0a827b]/20"
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
            placeholder="Email"
            aria-label="Email"
            autoComplete="email"
            required
          />
          <PasswordInput
            className="min-h-12 w-full rounded-xl border border-[#d8e2e2] bg-[#f9fbfa] px-4 py-2 outline-none focus:border-[#0a827b] focus:ring-2 focus:ring-[#0a827b]/20"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Senha"
            aria-label="Senha"
            autoComplete={isRegister ? "new-password" : "current-password"}
            required
          />
          {isRegister && (
            <p className="text-xs text-slate-500">
              Use ao menos 12 caracteres, com maiúscula, minúscula, número e símbolo.
            </p>
          )}

          {isRegister && (
            <PasswordInput
              className="min-h-12 w-full rounded-xl border border-[#d8e2e2] bg-[#f9fbfa] px-4 py-2 outline-none focus:border-[#0a827b] focus:ring-2 focus:ring-[#0a827b]/20"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Confirmar senha"
              aria-label="Confirmar senha"
              autoComplete="new-password"
              required
            />
          )}
          </>
        )}
        {notice && <p role="status" className="rounded-lg bg-[#e8f5f3] p-3 text-sm text-[#0b554f]">{notice}</p>}
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button
          disabled={loading}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0b554f] px-4 py-2 font-bold text-white transition hover:bg-[#073e3b] disabled:opacity-60"
          type="submit"
        >
          {loading
            ? "Aguarde..."
            : isCodeStep
              ? "Confirmar e criar conta"
              : isRegister
                ? "Receber código por e-mail"
                : "Entrar"}
          {!loading && <ArrowRight size={18} aria-hidden="true" />}
        </button>
        {isCodeStep && (
          <button
            type="button"
            disabled={loading}
            onClick={() => void run(requestCode)}
            className="w-full text-sm text-[#0a7f86] hover:text-[#071a3d] disabled:opacity-60"
          >
            Enviar novo código
          </button>
        )}
        {isCodeStep && (
          <button
            type="button"
            onClick={() => {
              setCodeSent(false);
              setNotice("");
              setError("");
            }}
            className="w-full text-sm text-[#0a7f86] hover:text-[#071a3d]"
          >
            Corrigir meus dados
          </button>
        )}
        {registrationEnabled && !isCodeStep && (
          <button
            type="button"
            onClick={() => {
              setMode(isRegister ? "login" : "register");
              setError("");
            }}
            className="w-full text-sm text-[#0a7f86] hover:text-[#071a3d]"
          >
            {isRegister ? "Já tenho conta" : "Criar novo usuário"}
          </button>
        )}
        <div className="mt-3 flex items-center justify-center gap-2 border-t border-[#e1e9e7] pt-5 text-xs text-slate-500">
          <ShieldCheck size={16} aria-hidden="true" />
          <span>Acesso restrito a contas autorizadas</span>
        </div>
      </form>
      </div>
    </div>
  );
}
