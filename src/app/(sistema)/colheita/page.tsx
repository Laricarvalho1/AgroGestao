"use client";

import { useEffect, useState } from "react";
import {
  FiAlertTriangle,
  FiCalendar,
  FiCheckCircle,
  FiClipboard,
  FiFileText,
  FiHash,
  FiInfo,
  FiLock,
  FiMapPin,
  FiPackage,
  FiX,
  FiXCircle,
} from "react-icons/fi";
import { formatDateBR } from "@/lib/formatters";

interface HarvestOption {
  id: string;
  plot_id: string;
  crop_id: string;
  start_date: string;
  end_date: string | null;
  expected_yield: string | null;
  status: string;
}

interface ReceiptData {
  id: string;
  harvest_id: string;
  volume_harvested: string;
  unit: string;
  weighing_ticket: string;
  storage_destination: string;
  harvest_date: string;
  accumulated_volume?: number;
  yield_per_hectare?: number;
}

type StatusValidacao = "pendente" | "valido" | "invalido";

function CardValidacao({
  titulo,
  mensagem,
  status,
}: {
  titulo: string;
  mensagem: string;
  status: StatusValidacao;
}) {
  const estilos = {
    pendente: "bg-[#f3f2f0] border-transparent text-[#667362]",
    valido: "bg-green-50 border-green-200 text-green-800",
    invalido: "bg-red-50 border-red-200 text-red-900",
  };

  const Icone =
    status === "valido"
      ? FiCheckCircle
      : status === "invalido"
        ? FiXCircle
        : FiInfo;

  return (
    <li className={`flex gap-2 rounded-lg border p-3 ${estilos[status]}`}>
      <Icone className="mt-1 shrink-0" />
      <div>
        <p className="font-semibold">{titulo}</p>
        <p className="mt-1 text-xs">{mensagem}</p>
      </div>
    </li>
  );
}

export default function ColheitaPage() {
  const campo =
    "w-full min-w-0 rounded-lg border border-[#c0c8bc] bg-[#f8f7f6] px-3 py-3 text-base font-normal text-[#222722] outline-none focus:border-primary focus:ring-2 focus:ring-green-100 md:text-sm";

  const [harvests, setHarvests] = useState<HarvestOption[]>([]);
  const [loadingHarvests, setLoadingHarvests] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const [form, setForm] = useState({
    harvest_id: "",
    volume_harvested: "",
    unit: "sc",
    weighing_ticket: "",
    storage_destination: "",
    harvest_date: new Date().toISOString().split("T")[0],
  });

  useEffect(() => {
    async function loadHarvests() {
      try {
        const res = await fetch("/api/harvests");
        if (res.ok) {
          const data = await res.json();
          setHarvests(data);
        }
      } catch {
        setApiError("Não foi possível carregar as safras.");
      } finally {
        setLoadingHarvests(false);
      }
    }
    loadHarvests();
  }, []);

  const safraSelecionada = harvests.find((h) => h.id === form.harvest_id);
  const safraEncerrada =
    safraSelecionada !== undefined &&
    safraSelecionada.status !== "Em Andamento" &&
    safraSelecionada.status !== "Ativa" &&
    safraSelecionada.status !== "ACTIVE" &&
    safraSelecionada.status !== "IN_PROGRESS";

  const labelStatusSafra = (status?: string) => {
    if (!status) return "—";
    if (status === "IN_PROGRESS" || status === "ACTIVE") return "Em Andamento";
    if (status === "COMPLETED" || status === "CLOSED") return "Encerrada";
    return status;
  };

  const volumeNum = Number(form.volume_harvested);
  const volumeInvalido =
    form.volume_harvested !== "" && (Number.isNaN(volumeNum) || volumeNum <= 0);

  const formularioIncompleto =
    !form.harvest_id ||
    !form.volume_harvested ||
    !form.unit ||
    !form.weighing_ticket.trim() ||
    !form.storage_destination.trim() ||
    !form.harvest_date;

  const possuiDadosInvalidos = safraEncerrada || volumeInvalido;
  const formInvalido = possuiDadosInvalidos || formularioIncompleto;

  // conformidade (4 etapas)
  const checkSafra = Boolean(safraSelecionada && !safraEncerrada);
  const checkVolume = Boolean(form.volume_harvested !== "" && !volumeInvalido);
  const checkTicket = Boolean(form.weighing_ticket.trim().length > 0);
  const checkDestinoData = Boolean(
    form.storage_destination.trim().length > 0 && form.harvest_date,
  );

  const validosCount = [
    checkSafra,
    checkVolume,
    checkTicket,
    checkDestinoData,
  ].filter(Boolean).length;
  const porcentagemConformidade = Math.round((validosCount / 4) * 100);

  function limparFormulario() {
    setForm({
      harvest_id: "",
      volume_harvested: "",
      unit: "sc",
      weighing_ticket: "",
      storage_destination: "",
      harvest_date: new Date().toISOString().split("T")[0],
    });
    setApiError(null);
  }

  async function registrarColheita(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (formInvalido) return;

    setSubmitting(true);
    setApiError(null);

    try {
      const response = await fetch("/api/harvest-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          harvest_id: form.harvest_id,
          volume_harvested: Number(form.volume_harvested),
          unit: form.unit,
          weighing_ticket: form.weighing_ticket.trim(),
          storage_destination: form.storage_destination.trim(),
          harvest_date: form.harvest_date,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setApiError(
          data?.error ?? "Erro ao registrar apontamento de colheita.",
        );
        return;
      }
      //alterei aqui para ajustar função registrarColheita
      const r = data.receipt ?? data;
      setReceipt({
        id: r.ticket_id ?? r.id,
        harvest_id: r.harvest_id,
        volume_harvested: String(r.volume_harvested),
        unit: r.unit,
        weighing_ticket: r.weighing_ticket,
        storage_destination: r.storage_destination,
        harvest_date: r.harvest_date,
        accumulated_volume: r.accumulated_volume,
        yield_per_hectare: r.yield_per_hectare,
      });
      // vai até aq o ajuste
      //setReceipt(data);
      limparFormulario();
    } catch {
      setApiError("Erro de conexão ao registrar apontamento de colheita.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-w-0 text-[#222522]">
      <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-5">
        <header className="pb-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-bold tracking-tight text-[#171917] sm:text-3xl">
                Apontamento de Colheita e Pesagem
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-[#536052]">
                Registro de cargas colhidas, validação de ticket de balança e
                emissão de recibo eletrônico de armazenamento.
              </p>
            </div>
          </div>
        </header>

        {/* Alertas de Validação e Erros da API */}
        <section className="flex flex-col gap-3">
          {apiError && (
            <div className="flex items-start gap-3 rounded-r-lg border border-red-200 border-l-4 border-l-red-600 bg-[#fdeceb] p-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-red-700 text-white">
                <FiAlertTriangle />
              </span>
              <div className="flex-1 text-red-900">
                <span className="rounded-full bg-red-700 px-2 py-1 text-[10px] font-bold text-white">
                  ERRO DE REGISTRO
                </span>
                <h2 className="mt-2 text-sm font-bold">
                  Não foi possível concluir o apontamento
                </h2>
                <p className="mt-1 text-sm leading-relaxed">{apiError}</p>
              </div>
            </div>
          )}

          {safraEncerrada && (
            <div className="flex items-start gap-3 rounded-r-lg border border-red-200 border-l-4 border-l-red-600 bg-[#fdeceb] p-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-red-700 text-white">
                <FiLock />
              </span>
              <div className="flex-1 text-red-900">
                <span className="rounded-full bg-red-700 px-2 py-1 text-[10px] font-bold text-white">
                  SAFRA ENCERRADA
                </span>
                <h2 className="mt-2 text-sm font-bold">
                  Safra indisponível para colheita
                </h2>
                <p className="mt-1 text-sm leading-relaxed">
                  Apenas safras com status &quot;Em Andamento&quot; permitem
                  novos apontamentos de colheita.
                </p>
              </div>
            </div>
          )}

          {volumeInvalido && (
            <div className="flex items-start gap-3 rounded-r-lg border border-orange-200 border-l-4 border-l-orange-700 bg-[#fce9e0] p-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-orange-800 text-white">
                <FiAlertTriangle />
              </span>
              <div className="flex-1 text-orange-950">
                <span className="rounded-full bg-orange-800 px-2 py-1 text-[10px] font-bold text-white">
                  VOLUME INVÁLIDO
                </span>
                <h2 className="mt-2 text-sm font-bold">
                  Volume colhido inválido
                </h2>
                <p className="mt-1 text-sm leading-relaxed">
                  O volume líquido colhido deve ser estritamente maior que zero.
                </p>
              </div>
            </div>
          )}
        </section>

        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2.1fr)_minmax(260px,1fr)]">
          {/* Formulário Principal */}
          <form
            id="form-colheita"
            onSubmit={registrarColheita}
            className="flex min-w-0 flex-col gap-5"
          >
            {/* Bloco 1- Safra */}
            <section className="rounded-xl border border-[#bdc7b9] bg-white p-4 shadow-sm sm:p-5">
              <div className="mb-4 flex items-start gap-3 border-b border-[#dce4da] pb-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-green-100 font-bold text-primary">
                  1
                </span>
                <div className="flex-1">
                  <h2 className="font-bold">Identificação da Safra Ativa</h2>
                  <p className="mt-1 text-xs text-[#667362]">
                    Selecione o ciclo produtivo em andamento para apropriação da
                    colheita.
                  </p>
                </div>
                <span className="hidden shrink-0 rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-primary sm:inline">
                  Obrigatório
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2">
                  Safra vigente *
                  <select
                    name="harvest_id"
                    value={form.harvest_id}
                    onChange={(e) =>
                      setForm({ ...form, harvest_id: e.target.value })
                    }
                    className={campo}
                    required
                    disabled={loadingHarvests}
                  >
                    <option value="" disabled>
                      {loadingHarvests
                        ? "Carregando safras..."
                        : "Selecione a safra..."}
                    </option>
                    {harvests.map((h) => (
                      <option key={h.id} value={h.id}>
                        Safra {h.id.slice(0, 8)} — Início:{" "}
                        {formatDateBR(h.start_date)} (
                        {labelStatusSafra(h.status)})
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#dce4da] bg-[#f4f3f1] p-3 text-sm sm:col-span-2">
                  <div>
                    <p className="text-[10px] uppercase text-[#667362]">
                      Produtividade esperada
                    </p>
                    <p className="font-bold">
                      {safraSelecionada?.expected_yield
                        ? `${safraSelecionada.expected_yield} sc/ha`
                        : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-[#667362]">
                      Status da safra
                    </p>
                    <p
                      className={`font-bold ${safraEncerrada ? "text-red-700" : "text-primary"}`}
                    >
                      {labelStatusSafra(safraSelecionada?.status)}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Bloco 2- Pesagem e Armazenamento */}
            <section className="rounded-xl border border-[#bdc7b9] border-t-4 border-t-primary bg-white p-4 shadow-sm sm:p-5">
              <div className="mb-4 flex items-start gap-3 border-b border-[#dce4da] pb-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-green-100 font-bold text-primary">
                  2
                </span>
                <div className="flex-1">
                  <h2 className="font-bold">Pesagem, Ticket e Destino</h2>
                  <p className="mt-1 text-xs text-[#667362]">
                    Dados do romaneio de balança e local de armazenagem.
                  </p>
                </div>
                <span className="hidden shrink-0 items-center gap-1 rounded-full bg-[#efeeeb] px-2.5 py-1 text-[10px] font-semibold text-[#536052] sm:flex">
                  <FiPackage /> Romaneio
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm font-semibold">
                  Volume líquido colhido *
                  <input
                    name="volume_harvested"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    placeholder="Ex.: 450.50"
                    value={form.volume_harvested}
                    onChange={(e) =>
                      setForm({ ...form, volume_harvested: e.target.value })
                    }
                    className={campo}
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm font-semibold">
                  Unidade de medida *
                  <select
                    name="unit"
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className={campo}
                    required
                  >
                    <option value="sc">Sacas (sc - 60kg)</option>
                    <option value="t">Toneladas (t)</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5 text-sm font-semibold">
                  <span className="flex items-center gap-1.5">
                    <FiHash /> Número do Ticket de Pesagem *
                  </span>
                  <input
                    name="weighing_ticket"
                    type="text"
                    required
                    placeholder="Ex.: TCK-2026-0098"
                    value={form.weighing_ticket}
                    onChange={(e) =>
                      setForm({ ...form, weighing_ticket: e.target.value })
                    }
                    className={campo}
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm font-semibold">
                  <span className="flex items-center gap-1.5">
                    <FiCalendar /> Data da Colheita *
                  </span>
                  <input
                    name="harvest_date"
                    type="date"
                    required
                    value={form.harvest_date}
                    onChange={(e) =>
                      setForm({ ...form, harvest_date: e.target.value })
                    }
                    className={campo}
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2">
                  <span className="flex items-center gap-1.5">
                    <FiMapPin /> Destino de Armazenamento *
                  </span>
                  <input
                    name="storage_destination"
                    type="text"
                    required
                    placeholder="Ex.: Silo Graneleiro 02 - Cooperativa Central"
                    value={form.storage_destination}
                    onChange={(e) =>
                      setForm({ ...form, storage_destination: e.target.value })
                    }
                    className={campo}
                  />
                </label>
              </div>
            </section>
          </form>

          {/* Painel Lateral de Validação */}
          <aside className="flex min-w-0 flex-col gap-4">
            <section className="rounded-xl border border-[#bdc7b9] bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2 border-b border-[#bdc7b9] pb-3">
                <h2 className="flex items-center gap-2 font-bold">
                  <FiCheckCircle className="shrink-0 text-primary" /> Validação
                  da Colheita
                </h2>
                <span
                  className={`rounded px-2 py-1 text-[10px] font-bold uppercase ${
                    formularioIncompleto
                      ? "bg-yellow-100 text-yellow-700"
                      : possuiDadosInvalidos
                        ? "bg-red-100 text-red-700"
                        : "bg-green-100 text-green-700"
                  }`}
                >
                  Status:{" "}
                  {formularioIncompleto
                    ? "Pendente"
                    : possuiDadosInvalidos
                      ? "Inválido"
                      : "Válido"}
                </span>
              </div>

              <ul className="mt-3 space-y-2 text-sm">
                <CardValidacao
                  titulo="Safra Ativa"
                  status={
                    !safraSelecionada
                      ? "pendente"
                      : safraEncerrada
                        ? "invalido"
                        : "valido"
                  }
                  mensagem={
                    !safraSelecionada
                      ? "Selecione uma safra."
                      : safraEncerrada
                        ? "Safra encerrada."
                        : "Safra apta para recebimento."
                  }
                />

                <CardValidacao
                  titulo="Volume Líquido"
                  status={
                    form.volume_harvested === ""
                      ? "pendente"
                      : volumeInvalido
                        ? "invalido"
                        : "valido"
                  }
                  mensagem={
                    form.volume_harvested === ""
                      ? "Aguardando pesagem."
                      : volumeInvalido
                        ? "Volume deve ser maior que 0."
                        : `${form.volume_harvested} ${form.unit} validados.`
                  }
                />

                <CardValidacao
                  titulo="Ticket de Balança"
                  status={checkTicket ? "valido" : "pendente"}
                  mensagem={
                    checkTicket
                      ? `Ticket ${form.weighing_ticket} informado.`
                      : "Informe o código único do ticket."
                  }
                />

                <CardValidacao
                  titulo="Destino e Data"
                  status={checkDestinoData ? "valido" : "pendente"}
                  mensagem={
                    checkDestinoData
                      ? "Silo/Armazém e data preenchidos."
                      : "Informe o destino de armazenamento."
                  }
                />
              </ul>

              <div className="mt-4 border-t border-[#bdc7b9] pt-3">
                <div className="mb-2 flex flex-wrap justify-between gap-1 text-[10px] font-semibold uppercase text-[#667362]">
                  <span>Conformidade do registro</span>
                  <span>{porcentagemConformidade}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#e9e8e5]">
                  <div
                    className="h-full rounded-full bg-green-600 transition-all"
                    style={{ width: `${porcentagemConformidade}%` }}
                  />
                </div>
              </div>
            </section>
          </aside>

          {/* Barra de Ações */}
          <div className="flex flex-col gap-3 rounded-xl border border-[#bdc7b9] bg-white p-4 shadow-sm sm:flex-row sm:items-center xl:col-start-1">
            <p className="flex flex-1 items-center gap-2 text-xs text-[#667362]">
              <FiLock className="shrink-0 text-primary" /> Ao confirmar, o
              recibo eletrônico de colheita será gerado imediatamente.
            </p>
            <button
              type="button"
              onClick={limparFormulario}
              className="cursor-pointer rounded-lg bg-[#efeeeb] px-5 py-3 text-base font-semibold hover:bg-gray-200 md:text-sm"
            >
              Limpar
            </button>
            <button
              disabled={formInvalido || submitting}
              form="form-colheita"
              type="submit"
              className="flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-base font-semibold text-white hover:bg-darker-primary disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
            >
              <FiClipboard className="shrink-0" />
              {submitting ? "Registrando..." : "Registrar Apontamento"}
            </button>
          </div>
        </div>
      </div>

      {/* Modal de Recibo Eletrônico */}
      {receipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#bdc7b9] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-[#dce4da] pb-3">
              <div className="flex items-center gap-2 text-primary">
                <FiFileText className="text-xl" />
                <h3 className="text-lg font-bold">
                  Recibo Eletrônico de Colheita
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="cursor-pointer rounded-lg p-1 text-gray-500 hover:bg-gray-100"
              >
                <FiX />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 rounded-xl bg-[#f8f7f6] p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-[#667362]">Protocolo ID:</span>
                <span className="font-mono font-semibold">
                  {receipt.id.slice(0, 13)}...
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667362]">Ticket de Pesagem:</span>
                <span className="font-bold text-primary">
                  {receipt.weighing_ticket}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667362]">Volume Registrado:</span>
                <span className="font-bold">
                  {receipt.volume_harvested} {receipt.unit}
                </span>
              </div>
              {receipt.accumulated_volume !== undefined && (
                <div className="flex justify-between">
                  <span className="text-[#667362]">Acumulado na Safra:</span>
                  <span className="font-semibold">
                    {receipt.accumulated_volume} {receipt.unit}
                  </span>
                </div>
              )}{" "}
              {/*add aqui pra mostrar o volume acumulado e a produtividade */}
              {receipt.yield_per_hectare !== undefined && (
                <div className="flex justify-between">
                  <span className="text-[#667362]">Produtividade Atual:</span>
                  <span className="font-bold text-primary">
                    {receipt.yield_per_hectare} {receipt.unit}/ha
                  </span>
                </div>
              )}{" "}
              {/*vai ate aqui */}
              <div className="flex justify-between">
                <span className="text-[#667362]">Destino:</span>
                <span className="font-semibold">
                  {receipt.storage_destination}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667362]">Data:</span>
                <span className="font-semibold">
                  {formatDateBR(receipt.harvest_date)}
                </span>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="cursor-pointer rounded-lg border border-[#bdc7b9] px-4 py-2 text-sm font-semibold text-[#222522] hover:bg-gray-50"
              >
                Imprimir
              </button>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-darker-primary"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
