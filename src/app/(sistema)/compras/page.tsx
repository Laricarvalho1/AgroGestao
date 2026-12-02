"use client";

import { useCallback, useEffect, useState } from "react";
import SemAcesso from "@/components/ui/SemAcesso";
import { useProfile } from "@/components/ProfileProvider";
import FornecedoresTab from "./FornecedoresTab";
import OrdensCompraTab from "./OrdensCompraTab";
import type {
  FeedbackState,
  PurchaseOrderRow,
  Supplier,
  SupplyOption,
} from "./tipos";

export default function ComprasPage() {
  const perfil = useProfile();
  const [aba, setAba] = useState<"compras" | "fornecedores">("compras");

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplies, setSupplies] = useState<SupplyOption[]>([]);
  const [orders, setOrders] = useState<PurchaseOrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const [filtroStatusCompra, setFiltroStatusCompra] = useState("ALL");
  const [filtroBuscaCompra, setFiltroBuscaCompra] = useState("");
  const [filtroBuscaFornecedor, setFiltroBuscaFornecedor] = useState("");
  const [filtroStatusFornecedor, setFiltroStatusFornecedor] = useState("all");

  const carregarDados = useCallback(async () => {
    setLoading(true);
    try {
      const [supRes, ordRes, insRes] = await Promise.all([
        fetch(
          `/api/suppliers?status=${encodeURIComponent(filtroStatusFornecedor)}&search=${encodeURIComponent(filtroBuscaFornecedor)}`,
        ),
        fetch(
          `/api/purchase-orders?status=${encodeURIComponent(filtroStatusCompra)}&search=${encodeURIComponent(filtroBuscaCompra)}`,
        ),
        fetch("/api/supplies"),
      ]);

      if (supRes.ok) setSuppliers(await supRes.json());
      if (ordRes.ok) setOrders(await ordRes.json());
      if (insRes.ok) {
        const insData = await insRes.json();
        setSupplies(
          Array.isArray(insData)
            ? insData
            : (insData?.items ?? insData?.data ?? []),
        );
      }
    } catch {
      setFeedback({
        tipo: "erro",
        texto: "Não foi possível carregar os dados de compras e fornecedores.",
      });
    } finally {
      setLoading(false);
    }
  }, [
    filtroStatusFornecedor,
    filtroBuscaFornecedor,
    filtroStatusCompra,
    filtroBuscaCompra,
  ]);

  useEffect(() => {
    if (perfil === "administrador") {
      carregarDados();
    }
  }, [perfil, carregarDados]);

  if (perfil !== "administrador") {
    return <SemAcesso tela="Fornecedores e Compras" />;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Fornecedores e Compras
          </h1>
          <p className="text-sm text-gray-600">
            Cadastro de fornecedores, emissão de ordens de compra e entrada no
            estoque físico
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-gray-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setAba("compras")}
            className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-medium transition ${
              aba === "compras"
                ? "bg-primary text-white"
                : "text-gray-700 hover:bg-gray-50"
            }`}
          >
            Ordens de Compra ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setAba("fornecedores")}
            className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-medium transition ${
              aba === "fornecedores"
                ? "bg-primary text-white"
                : "text-gray-700 hover:bg-gray-50"
            }`}
          >
            Fornecedores ({suppliers.length})
          </button>
        </div>
      </header>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.tipo === "erro"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {feedback.texto}
        </div>
      )}

      {aba === "fornecedores" ? (
        <FornecedoresTab
          suppliers={suppliers}
          loading={loading}
          filtroBusca={filtroBuscaFornecedor}
          setFiltroBusca={setFiltroBuscaFornecedor}
          filtroStatus={filtroStatusFornecedor}
          setFiltroStatus={setFiltroStatusFornecedor}
          onFeedback={setFeedback}
          onReload={carregarDados}
        />
      ) : (
        <OrdensCompraTab
          orders={orders}
          suppliers={suppliers}
          supplies={supplies}
          loading={loading}
          filtroStatus={filtroStatusCompra}
          setFiltroStatus={setFiltroStatusCompra}
          filtroBusca={filtroBuscaCompra}
          setFiltroBusca={setFiltroBuscaCompra}
          onFeedback={setFeedback}
          onReload={carregarDados}
        />
      )}
    </div>
  );
}