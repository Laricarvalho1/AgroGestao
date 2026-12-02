"use client";

import { useState } from "react";
import { formatDocument } from "@/modules/purchases/purchase";
import type { FeedbackState, Supplier } from "./tipos";

interface Props {
  suppliers: Supplier[];
  loading: boolean;
  filtroBusca: string;
  setFiltroBusca: (v: string) => void;
  filtroStatus: string;
  setFiltroStatus: (v: string) => void;
  onFeedback: (fb: FeedbackState | null) => void;
  onReload: () => Promise<void>;
}

export default function FornecedoresTab({
  suppliers,
  loading,
  filtroBusca,
  setFiltroBusca,
  filtroStatus,
  setFiltroStatus,
  onFeedback,
  onReload,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [document, setDocument] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [contactName, setContactName] = useState("");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);

  function resetForm() {
    setEditingId(null);
    setName("");
    setDocument("");
    setPhone("");
    setEmail("");
    setContactName("");
    setAddress("");
  }

  function startEdit(s: Supplier) {
    setEditingId(s.id);
    setName(s.name);
    setDocument(formatDocument(s.document));
    setPhone(s.phone);
    setEmail(s.email ?? "");
    setContactName(s.contact_name ?? "");
    setAddress(s.address ?? "");
    onFeedback(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onFeedback(null);
    setSaving(true);

    try {
      const url = editingId ? `/api/suppliers/${editingId}` : "/api/suppliers";
      const res = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          document,
          phone,
          email,
          contact_name: contactName,
          address,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        onFeedback({
          tipo: "erro",
          texto: data?.error ?? "Erro ao salvar fornecedor.",
        });
        return;
      }

      onFeedback({
        tipo: "sucesso",
        texto: editingId
          ? "Fornecedor atualizado com sucesso."
          : "Fornecedor cadastrado com sucesso.",
      });
      resetForm();
      await onReload();
    } catch {
      onFeedback({ tipo: "erro", texto: "Falha de conexão." });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(s: Supplier) {
    onFeedback(null);
    const acao = s.active ? "inativar" : "reativar";
    if (!confirm(`Deseja ${acao} o fornecedor "${s.name}"?`)) return;

    const res = await fetch(`/api/suppliers/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !s.active }),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      onFeedback({
        tipo: "erro",
        texto: data?.error ?? "Não foi possível alterar o status.",
      });
      return;
    }

    onFeedback({
      tipo: "sucesso",
      texto: `Fornecedor ${!s.active ? "reativado" : "inativado"} com sucesso.`,
    });
    await onReload();
  }

  return (
    <>
      <section className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-gray-900">
          {editingId ? "Editar Fornecedor" : "Novo Fornecedor"}
        </h2>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-4 md:grid-cols-3"
        >
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Razão Social / Nome <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: AgroInsumos Sergipe Ltda"
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              CPF ou CNPJ <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={document}
              onChange={(e) => setDocument(e.target.value)}
              placeholder="00.000.000/0001-00"
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Telefone / WhatsApp <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(79) 99999-0000"
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              E-mail
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="vendas@fornecedor.com.br"
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Pessoa de Contato
            </label>
            <input
              type="text"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Nome do representante"
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Endereço / Cidade
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Rodovia BR-101, Aracaju/SE"
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>

          <div className="flex items-center gap-3 md:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer rounded-xl bg-primary px-6 py-2.5 text-sm font-medium text-white hover:bg-darker-primary disabled:opacity-50"
            >
              {saving
                ? "Salvando..."
                : editingId
                  ? "Atualizar Fornecedor"
                  : "Cadastrar Fornecedor"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="cursor-pointer rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-gray-100 px-6 py-4 sm:flex-row sm:items-center">
          <h2 className="text-lg font-semibold text-gray-900">
            Fornecedores Cadastrados
          </h2>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={filtroBusca}
              onChange={(e) => setFiltroBusca(e.target.value)}
              placeholder="Buscar nome ou CPF/CNPJ..."
              className="rounded-xl border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-primary"
            />
            <select
              value={filtroStatus}
              onChange={(e) => setFiltroStatus(e.target.value)}
              className="rounded-xl border border-gray-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-primary"
            >
              <option value="all">Todos</option>
              <option value="active">Ativos</option>
              <option value="inactive">Inativos</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p className="p-6 text-sm text-gray-500">Carregando...</p>
        ) : suppliers.length === 0 ? (
          <p className="p-6 text-sm text-gray-500">
            Nenhum fornecedor encontrado.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8F9FA] text-xs uppercase text-gray-600">
                <tr>
                  <th className="px-6 py-3">Fornecedor</th>
                  <th className="px-6 py-3">CPF / CNPJ</th>
                  <th className="px-6 py-3">Contato</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {suppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-gray-50/60">
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">{s.name}</div>
                      {s.address && (
                        <div className="text-xs text-gray-500">{s.address}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-gray-700">
                      {formatDocument(s.document)}
                    </td>
                    <td className="px-6 py-4 text-gray-700">
                      <div>{s.phone}</div>
                      {s.email && (
                        <div className="text-xs text-gray-500">{s.email}</div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          s.active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-neutral-200 text-neutral-700"
                        }`}
                      >
                        {s.active ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td className="space-x-3 px-6 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => startEdit(s)}
                        className="cursor-pointer font-medium text-primary hover:underline"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(s)}
                        className={`cursor-pointer font-medium hover:underline ${
                          s.active ? "text-red-600" : "text-emerald-700"
                        }`}
                      >
                        {s.active ? "Inativar" : "Reativar"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}