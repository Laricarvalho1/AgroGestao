"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AgButton from "@/components/AgButton";
import * as api from "@/lib/api";

export default function Login() {
  const router = useRouter();
  const [acessKey, setAcessKey] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function handleSubmit(e: React.SubmitEvent) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    try {
      const user = await api.login({ email: acessKey.trim(), password });
      const destino =
        user.role === "ADMIN"
          ? "/dashboard"
          : user.role === "FIELD_MANAGER"
            ? "/safras"
            : "/manejo";
      router.replace(destino);
    } catch (error) {
      setErro(
        error instanceof TypeError
          ? "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente."
          : error instanceof Error && error.message
            ? error.message
            : "Não foi possível entrar. Tente novamente.",
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="flex flex-col bg-white">
      <div className="mb-6">
        <p className="mb-2 inline-block rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-primary">
          Acesso corporativo seguro
        </p>

        <h1 className="text-2xl font-bold text-neutral-900">
          Acesse sua conta
        </h1>

        <p className="mt-1 text-sm text-neutral-600">
          Insira suas credenciais corporativas para gerenciar operações
          agrícolas e telemetria.
        </p>
      </div>

      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <div>
          <label
            htmlFor="access-key"
            className="mb-2 block text-sm text-neutral-700"
          >
            E-mail
          </label>

          <input
            id="access-key"
            type="email"
            autoComplete="username"
            className="w-full rounded-lg border border-neutral-200 px-3 py-3 text-sm outline-none transition focus:border-primary"
            placeholder="operacoes.campo@agrogestao.com.br"
            value={acessKey}
            onChange={(e) => {
              setAcessKey(e.target.value);
              setErro("");
            }}
            required
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-2 block text-sm text-neutral-700"
          >
            Senha Corporativa
          </label>

          <div className="flex rounded-lg border border-neutral-200 focus-within:border-primary">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              className="min-w-0 flex-1 rounded-lg px-3 py-3 text-sm outline-none"
              placeholder="Sua senha"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErro("");
              }}
              required
            />

            <button
              type="button"
              className="px-3 text-sm text-neutral-500 hover:text-neutral-800"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? "Ocultar" : "Mostrar"}
            </button>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            className="cursor-pointer text-sm text-orange-700 hover:text-orange-600"
            onClick={() => setErro("A recuperação de senha ainda não está disponível. Contate o administrador.")}
          >
            Esqueceu a senha?
          </button>
        </div>

        {erro && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {erro}
          </p>
        )}

        <AgButton disabled={enviando}>
          {enviando ? "Entrando..." : "Entrar no Sistema →"}
        </AgButton>

        <div className="flex items-center gap-3">
          <hr className="flex-1 border-neutral-200" />
          <span className="text-xs text-neutral-500">OU CONTINUE COM</span>
          <hr className="flex-1 border-neutral-200" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            className="rounded-lg border border-neutral-200 px-2 py-3 text-sm text-neutral-700 transition hover:bg-neutral-50"
            onClick={() => setErro("O acesso por SSO ainda não está disponível.")}
          >
            SSO Corporativo
          </button>

          <button
            type="button"
            className="rounded-lg border border-neutral-200 px-2 py-3 text-sm text-neutral-700 transition hover:bg-neutral-50"
            onClick={() => setErro("O acesso por chave de token ainda não está disponível.")}
          >
            Chave de Token
          </button>
        </div>

        <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-4 text-center text-sm text-neutral-600">
          Não tem uma conta corporativa?{" "}
          <Link
            href="/auth/register"
            className="font-medium text-orange-700 hover:text-orange-600"
          >
            Cadastre sua fazenda
          </Link>
        </div>
      </form>

      <footer className="mt-6 border-t border-neutral-200 pt-4 text-sm text-neutral-500">
        <Link href="/privacy" className="hover:text-neutral-700">
          Privacidade e Segurança
        </Link>
      </footer>
    </div>
  );
}
