"use client";

import { useEffect, useMemo, useState } from "react";
import SemAcesso from "@/components/ui/SemAcesso";
import type { UserRole } from "@/modules/users/user.entity";

interface UsuarioItem {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  created_at: string;
  updated_at?: string;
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

  // Estados do formulário de cadastro
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("OPERATOR");

  // Estados de filtro da listagem
  const [busca, setBusca] = useState("");
  const [filtroPerfil, setFiltroPerfil] = useState<"ALL" | UserRole>("ALL");
  const [filtroStatus, setFiltroStatus] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");

  // Estados do modal de edição
  const [editando, setEditando] = useState<UsuarioItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRole, setEditRole] = useState<UserRole>("OPERATOR");
  const [editActive, setEditActive] = useState(true);
  const [editPassword, setEditPassword] = useState("");
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);
  const [erroEdicao, setErroEdicao] = useState<string | null>(null);

  // Estados do modal de confirmação de inativação/reativação
  const [confirmandoStatus, setConfirmandoStatus] = useState<UsuarioItem | null>(null);
  const [alterandoStatus, setAlterandoStatus] = useState(false);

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

  const usuariosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return usuarios.filter((u) => {
      const correspondePerfil =
        filtroPerfil === "ALL" || u.role === filtroPerfil;
      const correspondeStatus =
        filtroStatus === "ALL" ||
        (filtroStatus === "ACTIVE" && u.active) ||
        (filtroStatus === "INACTIVE" && !u.active);
      const correspondeTexto =
        !termo ||
        u.name.toLowerCase().includes(termo) ||
        u.email.toLowerCase().includes(termo);
      return correspondePerfil && correspondeStatus && correspondeTexto;
    });
  }, [usuarios, busca, filtroPerfil, filtroStatus]);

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

  function abrirEdicao(usuario: UsuarioItem) {
    setEditando(usuario);
    setEditName(usuario.name);
    setEditEmail(usuario.email);
    setEditRole(usuario.role);
    setEditActive(usuario.active);
    setEditPassword("");
    setErroEdicao(null);
    setSucesso(null);
  }

  function fecharEdicao() {
    setEditando(null);
    setEditPassword("");
    setErroEdicao(null);
  }

  async function handleSalvarEdicao(e: React.FormEvent) {
    e.preventDefault();
    if (!editando) return;

    setErroEdicao(null);
    setSalvandoEdicao(true);

    try {
      const payload: {
        name: string;
        email: string;
        role: UserRole;
        active: boolean;
        password?: string;
      } = {
        name: editName,
        email: editEmail,
        role: editRole,
        active: editActive,
      };

      if (editPassword.trim().length > 0) {
        payload.password = editPassword;
      }

      const res = await fetch(`/api/users/${editando.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.status === 401 || res.status === 403) {
        fecharEdicao();
        setAcessoNegado(true);
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao atualizar usuário.");
      }

      setUsuarios((prev) =>
        prev
          .map((item) => (item.id === data.id ? data : item))
          .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
      );
      fecharEdicao();
      setSucesso("Dados do usuário atualizados com sucesso.");
    } catch (err) {
      setErroEdicao(
        err instanceof Error ? err.message : "Erro ao atualizar usuário.",
      );
    } finally {
      setSalvandoEdicao(false);
    }
  }

  async function handleConfirmarToggleStatus() {
    if (!confirmandoStatus) return;

    setErro(null);
    setSucesso(null);
    setAlterandoStatus(true);

    const novoStatus = !confirmandoStatus.active;

    try {
      const res = await fetch(`/api/users/${confirmandoStatus.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: novoStatus }),
      });

      if (res.status === 401 || res.status === 403) {
        setConfirmandoStatus(null);
        setAcessoNegado(true);
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao alterar status do usuário.");
      }

      setUsuarios((prev) =>
        prev.map((item) => (item.id === data.id ? data : item)),
      );
      setSucesso(
        novoStatus
          ? `Conta de ${data.name} reativada com sucesso.`
          : `Conta de ${data.name} inativada. O histórico de ações foi preservado.`,
      );
      setConfirmandoStatus(null);
    } catch (err) {
      setErro(
        err instanceof Error
          ? err.message
          : "Erro ao alterar status do usuário.",
      );
      setConfirmandoStatus(null);
    } finally {
      setAlterandoStatus(false);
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
          Cadastre, consulte, edite perfis e gerencie o status de acesso da equipe.
        </p>
      </div>

      {sucesso && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {sucesso}
        </div>
      )}

      {erro && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {erro}
        </div>
      )}

      {/* Formulário de Cadastro */}
      <form
        onSubmit={handleSubmit}
        autoComplete="off"
        className="space-y-4 rounded-xl border border-neutral-200 bg-white p-6 shadow-sm"
      >
        <h2 className="text-lg font-semibold text-neutral-800">Novo Usuário</h2>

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

      {/* Listagem e Filtros */}
      <div className="space-y-4 rounded-xl border border-neutral-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-neutral-800">
              Usuários Cadastrados
            </h2>
            <p className="text-xs text-neutral-500">
              Exibindo {usuariosFiltrados.length} de {usuarios.length} usuários
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome ou e-mail..."
              className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm outline-none focus:border-emerald-700"
            />
            <select
              value={filtroPerfil}
              onChange={(e) =>
                setFiltroPerfil(e.target.value as "ALL" | UserRole)
              }
              className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-emerald-700"
            >
              <option value="ALL">Todos os perfis</option>
              <option value="ADMIN">Admin</option>
              <option value="FIELD_MANAGER">Gerente de Campo</option>
              <option value="OPERATOR">Operador de Campo</option>
            </select>
            <select
              value={filtroStatus}
              onChange={(e) =>
                setFiltroStatus(
                  e.target.value as "ALL" | "ACTIVE" | "INACTIVE",
                )
              }
              className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-emerald-700"
            >
              <option value="ALL">Todos os status</option>
              <option value="ACTIVE">Ativos</option>
              <option value="INACTIVE">Inativos</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-neutral-200">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-neutral-600">
              <tr>
                <th className="px-4 py-3 font-medium">Nome</th>
                <th className="px-4 py-3 font-medium">E-mail</th>
                <th className="px-4 py-3 font-medium">Perfil</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Cadastrado em</th>
                <th className="px-4 py-3 text-right font-medium">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {usuariosFiltrados.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-6 text-center text-neutral-500"
                  >
                    Nenhum usuário encontrado.
                  </td>
                </tr>
              ) : (
                usuariosFiltrados.map((u) => (
                  <tr
                    key={u.id}
                    className={
                      u.active
                        ? "hover:bg-neutral-50/70"
                        : "bg-neutral-50/80 text-neutral-500"
                    }
                  >
                    <td className="px-4 py-3 font-medium text-neutral-900">
                      {u.name}
                    </td>
                    <td className="px-4 py-3 text-neutral-600">{u.email}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${CORES_PERFIL[u.role]}`}
                      >
                        {ROTULOS_PERFIL[u.role]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${
                          u.active
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {u.active ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-neutral-500">
                      {new Date(u.created_at).toLocaleDateString("pt-BR")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => abrirEdicao(u)}
                          className="rounded-lg border border-neutral-300 px-3 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmandoStatus(u)}
                          className={`rounded-lg border px-3 py-1 text-xs font-medium ${
                            u.active
                              ? "border-red-200 text-red-700 hover:bg-red-50"
                              : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                          }`}
                        >
                          {u.active ? "Inativar" : "Reativar"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Edição */}
      {editando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-neutral-900">
                Editar Usuário
              </h3>
              <button
                type="button"
                onClick={fecharEdicao}
                className="text-sm text-neutral-500 hover:text-neutral-800"
              >
                Fechar
              </button>
            </div>

            <form
              onSubmit={handleSalvarEdicao}
              autoComplete="off"
              className="space-y-4"
            >
              {erroEdicao && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {erroEdicao}
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-medium text-neutral-700">
                  Nome completo <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-emerald-700"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-neutral-700">
                  E-mail <span className="text-red-600">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-emerald-700"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-neutral-700">
                    Perfil <span className="text-red-600">*</span>
                  </label>
                  <select
                    required
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-700"
                  >
                    <option value="ADMIN">Admin</option>
                    <option value="FIELD_MANAGER">Gerente de Campo</option>
                    <option value="OPERATOR">Operador de Campo</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-neutral-700">
                    Status da conta <span className="text-red-600">*</span>
                  </label>
                  <select
                    required
                    value={editActive ? "true" : "false"}
                    onChange={(e) => setEditActive(e.target.value === "true")}
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-700"
                  >
                    <option value="true">Ativo</option>
                    <option value="false">Inativo</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-neutral-700">
                  Nova senha (opcional)
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Deixe em branco para manter a senha atual"
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-emerald-700"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={fecharEdicao}
                  disabled={salvandoEdicao}
                  className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvandoEdicao}
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {salvandoEdicao ? "Salvando..." : "Salvar Alterações"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Confirmação de Inativação / Reativação */}
      {confirmandoStatus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-neutral-900">
              {confirmandoStatus.active ? "Inativar conta" : "Reativar conta"}
            </h3>

            <p className="text-sm text-neutral-600">
              {confirmandoStatus.active ? (
                <>
                  Deseja inativar o acesso de{" "}
                  <strong>{confirmandoStatus.name}</strong> (
                  {confirmandoStatus.email})? O usuário não poderá mais fazer
                  login no sistema, mas todo o seu histórico de ações será
                  preservado.
                </>
              ) : (
                <>
                  Deseja reativar o acesso de{" "}
                  <strong>{confirmandoStatus.name}</strong> (
                  {confirmandoStatus.email}) ao sistema?
                </>
              )}
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmandoStatus(null)}
                disabled={alterandoStatus}
                className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarToggleStatus}
                disabled={alterandoStatus}
                className={`rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50 ${
                  confirmandoStatus.active
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-emerald-700 hover:bg-emerald-800"
                }`}
              >
                {alterandoStatus
                  ? "Processando..."
                  : confirmandoStatus.active
                    ? "Confirmar Inativação"
                    : "Confirmar Reativação"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}