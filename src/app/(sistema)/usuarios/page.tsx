"use client";

import { useEffect, useState } from "react";
import SemAcesso from "@/components/ui/SemAcesso";
import type { UserRole } from "@/modules/users/user.entity";

interface UsuarioItem {
  id: string;
  name: string;
  email: string;
  role: UserRole;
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

export default function UsuariosPage() {
  const [usuarios, setUsuarios] = useState<UsuarioItem[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [acessoNegado, setAcessoNegado] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("OPERATOR");

  async function carregarUsuarios() {
    try {
      setCarregando(true);
      setErro(null);

      const res = await fetch("/api/users");

      if (res.status === 401 || res.status === 403) {
        setAcessoNegado(true);
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao carregar usuários.");
      }

      setUsuarios(data);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao carregar usuários.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarUsuarios();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setSucesso(null);
    setSalvando(true);

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });

      if (res.status === 401 || res.status === 403) {
        setAcessoNegado(true);
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao cadastrar usuário.");
      }

      setUsuarios((prev) =>
        [...prev, data].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
      );
      setName("");
      setEmail("");
      setPassword("");
      setRole("OPERATOR");
      setSucesso("Usuário cadastrado com sucesso.");
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao cadastrar usuário.");
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) {
    return (
      <div className="mx-auto max-w-5xl py-12 text-center text-sm text-neutral-500">
        Verificando permissões e carregando usuários...
      </div>
    );
  }

  if (acessoNegado) {
  return <SemAcesso tela="a gestão de usuários" />;
}

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Usuários</h1>
        <p className="text-sm text-neutral-600">
          Cadastre e gerencie os acessos de administradores, gerentes e operadores de campo.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        autoComplete="off"
        className="space-y-4 rounded-xl border border-neutral-200 bg-white p-6 shadow-sm"
      >
        <h2 className="text-lg font-semibold text-neutral-800">Novo Usuário</h2>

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

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-neutral-700">
              Nome completo <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              name="new-user-name"
              autoComplete="off"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Maria Silva"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-emerald-700"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-neutral-700">
              E-mail <span className="text-red-600">*</span>
            </label>
            <input
              type="email"
              name="new-user-email"
              autoComplete="off"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="usuario@agrogestao.com"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-emerald-700"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-neutral-700">
              Senha <span className="text-red-600">*</span>
            </label>
            <input
              type="password"
              name="new-user-password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-emerald-700"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-neutral-700">
              Perfil <span className="text-red-600">*</span>
            </label>
            <select
              name="new-user-role"
              required
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-700"
            >
              <option value="ADMIN">Admin</option>
              <option value="FIELD_MANAGER">Gerente de Campo</option>
              <option value="OPERATOR">Operador de Campo</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={salvando}
            className="rounded-lg bg-emerald-700 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            {salvando ? "Cadastrando..." : "Cadastrar Usuário"}
          </button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-neutral-200 bg-neutral-50 text-neutral-600">
            <tr>
              <th className="px-4 py-3 font-medium">Nome</th>
              <th className="px-4 py-3 font-medium">E-mail</th>
              <th className="px-4 py-3 font-medium">Perfil</th>
              <th className="px-4 py-3 font-medium">Cadastrado em</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {usuarios.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-neutral-500">
                  Nenhum usuário cadastrado.
                </td>
              </tr>
            ) : (
              usuarios.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-medium text-neutral-900">{u.name}</td>
                  <td className="px-4 py-3 text-neutral-600">{u.email}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${CORES_PERFIL[u.role]}`}
                    >
                      {ROTULOS_PERFIL[u.role]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-neutral-500">
                    {new Date(u.created_at).toLocaleDateString("pt-BR")}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}