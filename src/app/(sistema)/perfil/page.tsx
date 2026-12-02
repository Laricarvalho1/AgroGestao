"use client";

import { useEffect, useState } from "react";
import type { UserRole } from "@/modules/users/user.entity";

interface PerfilUsuario {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  created_at: string;
}

const ROTULOS_PERFIL: Record<UserRole, string> = {
  ADMIN: "Admin",
  FIELD_MANAGER: "Gerente de Campo",
  OPERATOR: "Operador de Campo",
};

const CORES_PERFIL: Record<UserRole, string> = {
  ADMIN: "bg-purple-100 text-purple-800",
  FIELD_MANAGER: "bg-blue-100 text-blue-800",
  OPERATOR: "bg-emerald-100 text-emerald-800",
};

export default function PerfilPage() {
  const [perfil, setPerfil] = useState<PerfilUsuario | null>(null);
  const [carregando, setCarregando] = useState(true);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [mostrarSenhas, setMostrarSenhas] = useState(false);

  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  useEffect(() => {
    async function carregarPerfil() {
      try {
        const res = await fetch("/api/users/me");
        if (res.ok) {
          const data = await res.json();
          setPerfil(data);
        }
      } finally {
        setCarregando(false);
      }
    }
    carregarPerfil();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setSucesso(null);

    if (newPassword !== confirmPassword) {
      setErro("A nova senha e a confirmação não coincidem.");
      return;
    }

    if (currentPassword === newPassword) {
      setErro("A nova senha deve ser diferente da senha atual.");
      return;
    }

    setSalvando(true);
    try {
      const res = await fetch("/api/users/me/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível atualizar a senha.");
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSucesso(data.message || "Senha atualizada com sucesso.");
    } catch (err) {
      setErro(
        err instanceof Error ? err.message : "Não foi possível atualizar a senha.",
      );
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Minha Conta</h1>
        <p className="text-sm text-neutral-600">
          Consulte os dados do seu perfil e atualize sua senha de acesso.
        </p>
      </div>

      {/* Dados da Conta */}
      <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-neutral-800">
          Dados do Usuário
        </h2>

        {carregando ? (
          <p className="text-sm text-neutral-500">Carregando dados...</p>
        ) : perfil ? (
          <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <span className="block text-xs font-medium text-neutral-500">
                Nome
              </span>
              <span className="font-medium text-neutral-900">{perfil.name}</span>
            </div>

            <div>
              <span className="block text-xs font-medium text-neutral-500">
                E-mail
              </span>
              <span className="text-neutral-800">{perfil.email}</span>
            </div>

            <div>
              <span className="block text-xs font-medium text-neutral-500">
                Perfil de acesso
              </span>
              <span
                className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${CORES_PERFIL[perfil.role]}`}
              >
                {ROTULOS_PERFIL[perfil.role]}
              </span>
            </div>

            <div>
              <span className="block text-xs font-medium text-neutral-500">
                Status
              </span>
              <span className="mt-1 inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                {perfil.active ? "Ativo" : "Inativo"}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-sm text-red-600">
            Não foi possível carregar os dados da conta.
          </p>
        )}
      </div>

      {/* Alteração de Senha */}
      <form
        onSubmit={handleSubmit}
        autoComplete="off"
        className="space-y-4 rounded-xl border border-neutral-200 bg-white p-6 shadow-sm"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-neutral-800">
            Alterar Senha
          </h2>
          <button
            type="button"
            onClick={() => setMostrarSenhas((prev) => !prev)}
            className="text-xs font-medium text-emerald-700 hover:underline"
          >
            {mostrarSenhas ? "Ocultar senhas" : "Mostrar senhas"}
          </button>
        </div>

        {erro && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {erro}
          </div>
        )}

        {sucesso && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {sucesso}
          </div>
        )}

        <div>
          <label className="mb-1 block text-sm font-medium text-neutral-700">
            Senha atual <span className="text-red-600">*</span>
          </label>
          <input
            type={mostrarSenhas ? "text" : "password"}
            name="current-password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Digite sua senha atual"
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-emerald-700"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-neutral-700">
              Nova senha <span className="text-red-600">*</span>
            </label>
            <input
              type={mostrarSenhas ? "text" : "password"}
              name="new-password"
              autoComplete="new-password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-emerald-700"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-neutral-700">
              Confirmar nova senha <span className="text-red-600">*</span>
            </label>
            <input
              type={mostrarSenhas ? "text" : "password"}
              name="confirm-new-password"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repita a nova senha"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-emerald-700"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={salvando}
            className="rounded-lg bg-emerald-700 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            {salvando ? "Atualizando..." : "Atualizar Senha"}
          </button>
        </div>
      </form>
    </div>
  );
}