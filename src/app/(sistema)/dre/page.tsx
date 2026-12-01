"use client";

import { useEffect, useState } from "react";
import {
  FiBarChart2,
  FiChevronDown,
  FiChevronRight,
  FiDollarSign,
  FiFilter,
  FiLayers,
  FiTrendingDown,
  FiTrendingUp,
} from "react-icons/fi";
import { formatCurrencyBRL, formatDateBR } from "@/lib/formatters";

interface PropertyOption {
  id: string;
  name: string;
  total_area_hectares: string;
}

interface HarvestOption {
  id: string;
  start_date: string;
  status: string;
}

interface DRECategory {
  category: string;
  total: number;
  percentage: number;
  entries_count: number;
  entries: {
    id: string;
    property_id: string;
    harvest_id: string | null;
    amount: number;
    entry_date: string;
  }[];
}

interface DREReport {
  summary: {
    total_income: number;
    total_expense: number;
    net_profit: number;
    profit_margin_percentage: number;
    total_hectares: number;
    cost_per_hectare: number;
    profit_per_hectare: number;
    total_records: number;
  };
  expenses_by_category: DRECategory[];
  plots_distribution?: {
    id: string;
    name: string;
    area_hectares: numbers;
  }[];
  income_entries: {
    id: string;
    property_id: string;
    harvest_id: string | null;
    category: string;
    amount: number;
    entry_date: string;
  }[];
}

export default function DREPage() {
  const campo =
    "w-full min-w-0 rounded-lg border border-[#c0c8bc] bg-[#f8f7f6] px-3 py-2.5 text-sm text-[#222722] outline-none focus:border-primary focus:ring-2 focus:ring-green-100";

  const [properties, setProperties] = useState<PropertyOption[]>([]);
  const [harvests, setHarvests] = useState<HarvestOption[]>([]);
  const [report, setReport] = useState<DREReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const [propertyId, setPropertyId] = useState("");
  const [harvestId, setHarvestId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  async function fetchDRE(filters = { propertyId, harvestId, startDate, endDate }) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (filters.propertyId) params.set("property_id", filters.propertyId);
      if (filters.harvestId) params.set("harvest_id", filters.harvestId);
      if (filters.startDate) params.set("start_date", filters.startDate);
      if (filters.endDate) params.set("end_date", filters.endDate);

      const queryString = params.toString();
      const url = queryString
        ? `/api/financial/dre?${queryString}`
        : "/api/financial/dre";

      const response = await fetch(url);
      if (!response.ok) {
        const errData = await response.json().catch(() => null);
        setError(errData?.error ?? "Erro ao carregar DRE Operacional.");
        return;
      }

      const data: DREReport = await response.json();
      setReport(data);
      setUpdatedAt(new Date());
    } catch {
      setError("Erro de conexão ao consultar o DRE Operacional.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    async function loadFiltersAndDRE() {
      try {
        const [propRes, harvRes] = await Promise.all([
          fetch("/api/properties"),
          fetch("/api/harvests"),
        ]);
        if (propRes.ok) setProperties(await propRes.json());
        if (harvRes.ok) setHarvests(await harvRes.json());
      } catch {
        // Ignora falha nos filtros auxiliares
      }
      await fetchDRE();
    }
    loadFiltersAndDRE();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleFilterSubmit(e: React.FormEvent) {
    e.preventDefault();
    fetchDRE();
  }

  function handleClearFilters() {
    setPropertyId("");
    setHarvestId("");
    setStartDate("");
    setEndDate("");
    setExpandedCategory(null);
    fetchDRE({ propertyId: "", harvestId: "", startDate: "", endDate: "" });
  }

  const netProfit = report?.summary.net_profit ?? 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6 text-[#222522]">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Demonstrativo de Resultado do Exercício (DRE)
          </h1>
          <p className="text-sm text-gray-600">
            Consolidação de receitas, custos operacionais por categoria e
            margem por hectare.
          </p>
          <p className="mt-1 text-sm text-gray-500" aria-live="polite">
            {updatedAt
              ? `Última atualização bem-sucedida: ${updatedAt.toLocaleString("pt-BR")}`
              : "Aguardando a primeira atualização dos dados."}
          </p>
        </div>

      </header>

      {/* filtros */}
      <section className="rounded-2xl border border-[#bdc7b9] bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2 text-sm font-bold text-gray-800">
          <FiFilter className="text-primary" />
          <h2>Filtros de Apuração</h2>
        </div>

        <form
          onSubmit={handleFilterSubmit}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Propriedade
            </label>
            <select
              value={propertyId}
              onChange={(e) => setPropertyId(e.target.value)}
              className={campo}
            >
              <option value="">Todas as propriedades</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.total_area_hectares} ha)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Safra
            </label>
            <select
              value={harvestId}
              onChange={(e) => setHarvestId(e.target.value)}
              className={campo}
            >
              <option value="">Todas as safras</option>
              {harvests.map((h) => (
                <option key={h.id} value={h.id}>
                  Safra {h.id.slice(0, 8)} ({h.status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Data Inicial
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={campo}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Data Final
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={campo}
            />
          </div>

          <div className="flex items-end gap-2">
            <button
              type="submit"
              className="w-full cursor-pointer rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-darker-primary transition"
            >
              Apurar
            </button>
            <button
              type="button"
              onClick={handleClearFilters}
              className="cursor-pointer rounded-lg border border-gray-300 px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
            >
              Limpar
            </button>
          </div>
        </form>
      </section>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800">
          {error}
        </div>
      )}
      {!loading && report?.summary.total_records === 0 && (
        <p className="rounded-xl border border-[#bdc7b9] bg-white p-4 text-sm text-gray-700">
          Nenhum lançamento financeiro encontrado para os filtros selecionados.
        </p>
      )}

      {/* cards de indicadores principais */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase text-gray-500">
              Receita Operacional Bruta
            </span>
            <FiTrendingUp className="text-primary" />
          </div>
          <p className="mt-2 text-2xl font-bold text-primary">
            {formatCurrencyBRL(report?.summary.total_income ?? 0)}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Entradas confirmadas no período
          </p>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase text-gray-500">
              Custos e Despesas Totais
            </span>
            <FiTrendingDown className="text-secondary" />
          </div>
          <p className="mt-2 text-2xl font-bold text-secondary">
            {formatCurrencyBRL(report?.summary.total_expense ?? 0)}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Custo/ha:{" "}
            <strong>
              {formatCurrencyBRL(report?.summary.cost_per_hectare ?? 0)}
            </strong>
          </p>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase text-gray-500">
              Resultado Líquido (Lucro/Prejuízo)
            </span>
            <FiDollarSign className="text-gray-700" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              netProfit >= 0 ? "text-green-700" : "text-red-600"
            }`}
          >
            {formatCurrencyBRL(netProfit)}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Margem líquida:{" "}
            <strong>{report?.summary.profit_margin_percentage ?? 0}%</strong>
          </p>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase text-gray-500">
              Resultado por Hectare
            </span>
            <FiLayers className="text-primary" />
          </div>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {formatCurrencyBRL(report?.summary.profit_per_hectare ?? 0)}/ha
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Área base: <strong>{report?.summary.total_hectares ?? 0} ha</strong>
          </p>
        </div>
      </section>

    {/* gráfico de hectares por talhão */}
      <section className="rounded-2xl border border-[#bdc7b9] bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-900">
              <FiBarChart2 className="text-primary" />
              Distribuição de Hectares por Talhão
            </h2>
            <p className="text-xs text-gray-500">
              Proporção de área cultivável (ha) utilizada como base para o
              rateio de custos e margem operacional.
            </p>
          </div>
          <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-primary">
            Total: {report?.summary.total_hectares ?? 0} ha
          </span>
        </div>

        {!report?.plots_distribution || report.plots_distribution.length === 0 ? (
          <p className="text-sm text-gray-500">
            Nenhum talhão ou área cadastrada para os filtros selecionados.
          </p>
        ) : (
          <div className="space-y-3">
            {(() => {
              const maxArea = Math.max(
                ...report.plots_distribution.map((p) => p.area_hectares),
                1
              );
              return report.plots_distribution.map((plot) => {
                const widthPct = Math.max(
                  Math.round((plot.area_hectares / maxArea) * 100),
                  4
                );
                return (
                  <div key={plot.id} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold text-gray-700">
                      <span>{plot.name}</span>
                      <span>{plot.area_hectares.toFixed(2)} ha</span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-[#efeeeb]">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        )}
      </section>

      {/* tabela demonstrativa estruturada com drill-down por categoria */}
      <section className="overflow-hidden rounded-2xl border border-[#bdc7b9] bg-white shadow-sm">
        <div className="border-b border-gray-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-900">
            Detalhamento de Custos e Despesas por Categoria
          </h2>
          <p className="text-xs text-gray-500">
            Clique em uma categoria para expandir os lançamentos individuais que
            compõem o saldo.
          </p>
        </div>

        {loading ? (
          <p className="p-6 text-sm text-gray-500">
            Consolidando demonstrativo financeiro...
          </p>
        ) : !report || report.expenses_by_category.length === 0 ? (
          <p className="p-6 text-sm text-gray-500">
            Nenhuma despesa registrada para os filtros selecionados.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8F9FA] text-xs uppercase text-gray-600">
                <tr>
                  <th className="px-6 py-3">Categoria Operacional</th>
                  <th className="px-6 py-3">Lançamentos</th>
                  <th className="px-6 py-3">Participação (%)</th>
                  <th className="px-6 py-3 text-right">Total Consolidado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {report.expenses_by_category.map((cat) => {
                  const isOpen = expandedCategory === cat.category;
                  return (
                    <>
                      <tr
                        key={cat.category}
                        onClick={() =>
                          setExpandedCategory(isOpen ? null : cat.category)
                        }
                        className="cursor-pointer hover:bg-gray-50/80 transition"
                      >
                        <td className="flex items-center gap-2 px-6 py-4 font-semibold text-gray-900">
                          {isOpen ? (
                            <FiChevronDown className="text-primary" />
                          ) : (
                            <FiChevronRight className="text-gray-400" />
                          )}
                          {cat.category}
                        </td>
                        <td className="px-6 py-4 text-gray-600">
                          {cat.entries_count}{" "}
                          {cat.entries_count === 1 ? "registro" : "registros"}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-24 rounded-full bg-gray-200">
                              <div
                                className="h-full rounded-full bg-secondary"
                                style={{ width: `${cat.percentage}%` }}
                              />
                            </div>
                            <span className="text-xs font-medium text-gray-700">
                              {cat.percentage}%
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right font-bold text-secondary">
                          {formatCurrencyBRL(cat.total)}
                        </td>
                      </tr>

                      {isOpen && (
                        <tr className="bg-[#f8f7f6]">
                          <td colSpan={4} className="px-8 py-4">
                            <div className="rounded-xl border border-[#dce4da] bg-white p-3">
                              <p className="mb-2 text-xs font-bold uppercase text-[#667362]">
                                Lançamentos da categoria: {cat.category}
                              </p>
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="border-b border-gray-100 text-gray-500">
                                    <th className="py-2 text-left">Data</th>
                                    <th className="py-2 text-left">
                                      ID do Lançamento
                                    </th>
                                    <th className="py-2 text-left">Safra</th>
                                    <th className="py-2 text-right">Valor</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                  {cat.entries.map((entry) => (
                                    <tr key={entry.id}>
                                      <td className="py-2 text-gray-700">
                                        {formatDateBR(entry.entry_date)}
                                      </td>
                                      <td className="py-2 font-mono text-gray-600">
                                        {entry.id.slice(0, 12)}...
                                      </td>
                                      <td className="py-2 text-gray-600">
                                        {entry.harvest_id
                                          ? entry.harvest_id.slice(0, 8)
                                          : "Rateio Geral"}
                                      </td>
                                      <td className="py-2 text-right font-semibold text-gray-900">
                                        {formatCurrencyBRL(entry.amount)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}