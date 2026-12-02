"use client";

import { useState } from "react";
import { formatCurrencyBRL } from "@/lib/formatters";
import {
  calculatePurchaseTotals,
  formatDocument,
} from "@/modules/purchases/purchase";
import {
  formatarDataSimples,
  type FeedbackState,
  type PurchaseOrderRow,
  type Supplier,
  type SupplyOption,
} from "./tipos";

interface FormItemDraft {
  supply_id: string;
  quantity: string;
  unit_price: string;
  lot_number: string;
  expiry_date: string;
}

const STATUS_LABEL: Record<
  PurchaseOrderRow["status"],
  { texto: string; classe: string }
> = {
  PENDING: { texto: "Pendente", classe: "bg-amber-100 text-amber-800" },
  APPROVED: { texto: "Aprovada", classe: "bg-blue-100 text-blue-800" },
  RECEIVED: { texto: "Recebida", classe: "bg-emerald-100 text-emerald-800" },
  CANCELLED: { texto: "Cancelada", classe: "bg-red-100 text-red-700" },
};

interface Props {
  orders: PurchaseOrderRow[];
  suppliers: Supplier[];
  supplies: SupplyOption[];
  loading: boolean;
  filtroStatus: string;
  setFiltroStatus: (v: string) => void;
  filtroBusca: string;
  setFiltroBusca: (v: string) => void;
  onFeedback: (fb: FeedbackState | null) => void;
  onReload: () => Promise<void>;
}

export default function OrdensCompraTab({
  orders,
  suppliers,
  supplies,
  loading,
  filtroStatus,
  setFiltroStatus,
  filtroBusca,
  setFiltroBusca,
  onFeedback,
  onReload,
}: Props) {
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [supplierId, setSupplierId] = useState("");
  const [orderDate, setOrderDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState("");
  const [additionalCost, setAdditionalCost] = useState("0");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [notes, setNotes] = useState("");
  const [draftItems, setDraftItems] = useState<FormItemDraft[]>([
    {
      supply_id: "",
      quantity: "1",
      unit_price: "",
      lot_number: "",
      expiry_date: "",
    },
  ]);
  const [savingOrder, setSavingOrder] = useState(false);

  const [receivingOrder, setReceivingOrder] = useState<PurchaseOrderRow | null>(
    null,
  );
  const [receivedDate, setReceivedDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [receiveLots, setReceiveLots] = useState<
    Record<string, { lot_number: string; expiry_date: string }>
  >({});
  const [confirmingReceive, setConfirmingReceive] = useState(false);

  const [cancellingOrder, setCancellingOrder] =
    useState<PurchaseOrderRow | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [confirmingCancel, setConfirmingCancel] = useState(false);

  const activeSuppliers = suppliers.filter((s) => s.active);
  const activeSupplies = supplies.filter((s) => s.active);

  function resetOrderForm() {
    setEditingOrderId(null);
    setSupplierId("");
    setOrderDate(new Date().toISOString().split("T")[0]);
    setExpectedDeliveryDate("");
    setAdditionalCost("0");
    setDiscountAmount("0");
    setNotes("");
    setDraftItems([
      {
        supply_id: "",
        quantity: "1",
        unit_price: "",
        lot_number: "",
        expiry_date: "",
      },
    ]);
  }

  function startEditOrder(order: PurchaseOrderRow) {
    if (order.status !== "PENDING") {
      onFeedback({
        tipo: "erro",
        texto: "Somente ordens de compra Pendentes podem ser editadas.",
      });
      return;
    }

    setEditingOrderId(order.id);
    setSupplierId(order.supplier_id);
    setOrderDate(order.order_date);
    setExpectedDeliveryDate(order.expected_delivery_date ?? "");
    setAdditionalCost(String(order.additional_cost));
    setDiscountAmount(String(order.discount_amount));
    setNotes(order.notes ?? "");
    setDraftItems(
      order.items.map((i) => ({
        supply_id: i.supply_id,
        quantity: String(i.quantity),
        unit_price: String(i.unit_price),
        lot_number: i.lot_number ?? "",
        expiry_date: i.expiry_date ?? "",
      })),
    );
    onFeedback(null);
  }

  function addDraftItem() {
    setDraftItems((prev) => [
      ...prev,
      {
        supply_id: "",
        quantity: "1",
        unit_price: "",
        lot_number: "",
        expiry_date: "",
      },
    ]);
  }

  function removeDraftItem(index: number) {
    setDraftItems((prev) =>
      prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev,
    );
  }

  function updateDraftItem(
    index: number,
    field: keyof FormItemDraft,
    value: string,
  ) {
    setDraftItems((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    );
  }

  const parsedDraftItems = draftItems.map((i) => ({
    supply_id: i.supply_id,
    quantity: Number(i.quantity) || 0,
    unit_price: Number(i.unit_price) || 0,
    lot_number: i.lot_number,
    expiry_date: i.expiry_date,
  }));

  const liveTotals = calculatePurchaseTotals(
    parsedDraftItems,
    Number(additionalCost) || 0,
    Number(discountAmount) || 0,
  );

  async function handleSaveOrder(e: React.FormEvent) {
    e.preventDefault();
    onFeedback(null);
    setSavingOrder(true);

    try {
      const url = editingOrderId
        ? `/api/purchase-orders/${editingOrderId}`
        : "/api/purchase-orders";
      const res = await fetch(url, {
        method: editingOrderId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplier_id: supplierId,
          order_date: orderDate,
          expected_delivery_date: expectedDeliveryDate,
          additional_cost: Number(additionalCost) || 0,
          discount_amount: Number(discountAmount) || 0,
          notes,
          items: parsedDraftItems,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        onFeedback({
          tipo: "erro",
          texto: data?.error ?? "Verifique os dados da ordem de compra.",
        });
        return;
      }

      onFeedback({
        tipo: "sucesso",
        texto: editingOrderId
          ? "Ordem de compra atualizada com sucesso."
          : `Ordem de compra ${data.order_number} registrada com sucesso.`,
      });
      resetOrderForm();
      await onReload();
    } catch {
      onFeedback({ tipo: "erro", texto: "Falha de conexão." });
    } finally {
      setSavingOrder(false);
    }
  }

  async function handleApproveOrder(order: PurchaseOrderRow) {
    onFeedback(null);
    if (
      !confirm(
        `Aprovar a ordem ${order.order_number}? Após a aprovação, os itens não poderão mais ser editados.`,
      )
    ) {
      return;
    }

    const res = await fetch(`/api/purchase-orders/${order.id}/approve`, {
      method: "POST",
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      onFeedback({
        tipo: "erro",
        texto: data?.error ?? "Não foi possível aprovar a ordem.",
      });
      return;
    }

    onFeedback({
      tipo: "sucesso",
      texto: `Ordem ${order.order_number} aprovada.`,
    });
    await onReload();
  }

  function openReceiveModal(order: PurchaseOrderRow) {
    setReceivingOrder(order);
    setReceivedDate(new Date().toISOString().split("T")[0]);
    const initialLots: Record<string, { lot_number: string; expiry_date: string }> =
      {};
    for (const item of order.items) {
      initialLots[item.id] = {
        lot_number: item.lot_number ?? "",
        expiry_date: item.expiry_date ?? "",
      };
    }
    setReceiveLots(initialLots);
    onFeedback(null);
  }

  async function handleConfirmReceive(e: React.FormEvent) {
    e.preventDefault();
    if (!receivingOrder) return;
    setConfirmingReceive(true);
    onFeedback(null);

    try {
      const res = await fetch(
        `/api/purchase-orders/${receivingOrder.id}/receive`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            received_date: receivedDate,
            items: receivingOrder.items.map((item) => ({
              item_id: item.id,
              lot_number: receiveLots[item.id]?.lot_number ?? "",
              expiry_date: receiveLots[item.id]?.expiry_date ?? "",
            })),
          }),
        },
      );

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        onFeedback({
          tipo: "erro",
          texto: data?.error ?? "Erro ao confirmar recebimento.",
        });
        return;
      }

      onFeedback({
        tipo: "sucesso",
        texto: `Recebimento da ordem ${receivingOrder.order_number} confirmado e saldo do estoque atualizado!`,
      });
      setReceivingOrder(null);
      await onReload();
    } catch {
      onFeedback({ tipo: "erro", texto: "Falha de conexão." });
    } finally {
      setConfirmingReceive(false);
    }
  }

  async function handleConfirmCancel(e: React.FormEvent) {
    e.preventDefault();
    if (!cancellingOrder) return;
    setConfirmingCancel(true);
    onFeedback(null);

    try {
      const res = await fetch(
        `/api/purchase-orders/${cancellingOrder.id}/cancel`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: cancelReason }),
        },
      );

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        onFeedback({
          tipo: "erro",
          texto: data?.error ?? "Erro ao cancelar ordem de compra.",
        });
        return;
      }

      onFeedback({
        tipo: "sucesso",
        texto: `Ordem ${cancellingOrder.order_number} cancelada.`,
      });
      setCancellingOrder(null);
      setCancelReason("");
      await onReload();
    } catch {
      onFeedback({ tipo: "erro", texto: "Falha de conexão." });
    } finally {
      setConfirmingCancel(false);
    }
  }

  return (
    <>
      <section className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-gray-900">
          {editingOrderId
            ? "Editar Ordem de Compra (Pendente)"
            : "Nova Ordem de Compra"}
        </h2>

        <form onSubmit={handleSaveOrder} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Fornecedor <span className="text-red-600">*</span>
              </label>
              <select
                required
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-primary"
              >
                <option value="" disabled>
                  Selecione um fornecedor ativo...
                </option>
                {activeSuppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({formatDocument(s.document)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Data da Compra <span className="text-red-600">*</span>
              </label>
              <input
                type="date"
                required
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Previsão de Entrega
              </label>
              <input
                type="date"
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-gray-200 bg-neutral-50/70 p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-gray-800">
                Itens da Ordem de Compra
              </span>
              <button
                type="button"
                onClick={addDraftItem}
                className="cursor-pointer rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
              >
                + Adicionar Insumo
              </button>
            </div>

            {draftItems.map((item, idx) => {
              const selectedSupply = supplies.find(
                (s) => s.id === item.supply_id,
              );
              const subtotalItem =
                (Number(item.quantity) || 0) * (Number(item.unit_price) || 0);

              return (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-gray-200 bg-white p-3 md:grid-cols-12"
                >
                  <div className="md:col-span-4">
                    <label className="mb-1 block text-xs font-medium text-gray-600">
                      Insumo *
                    </label>
                    <select
                      required
                      value={item.supply_id}
                      onChange={(e) =>
                        updateDraftItem(idx, "supply_id", e.target.value)
                      }
                      className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-primary"
                    >
                      <option value="" disabled>
                        Selecione o insumo...
                      </option>
                      {activeSupplies.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.unit})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-gray-600">
                      Qtd {selectedSupply ? `(${selectedSupply.unit})` : ""} *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={item.quantity}
                      onChange={(e) =>
                        updateDraftItem(idx, "quantity", e.target.value)
                      }
                      className="w-full rounded-lg border border-gray-300 px-2.5 py-2 text-sm outline-none focus:border-primary"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-gray-600">
                      Valor Unit. (R$) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={item.unit_price}
                      onChange={(e) =>
                        updateDraftItem(idx, "unit_price", e.target.value)
                      }
                      placeholder="0,00"
                      className="w-full rounded-lg border border-gray-300 px-2.5 py-2 text-sm outline-none focus:border-primary"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-gray-600">
                      Subtotal
                    </label>
                    <div className="rounded-lg bg-neutral-100 px-2.5 py-2 text-sm font-semibold text-gray-800">
                      {formatCurrencyBRL(subtotalItem)}
                    </div>
                  </div>

                  <div className="flex items-end justify-end md:col-span-2">
                    <button
                      type="button"
                      onClick={() => removeDraftItem(idx)}
                      disabled={draftItems.length === 1}
                      className="cursor-pointer rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-40"
                    >
                      Remover
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Frete / Adicionais (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={additionalCost}
                onChange={(e) => setAdditionalCost(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Desconto (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Observações
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Condições de entrega, nota fiscal ou observações..."
                className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-emerald-50/70 px-4 py-3 text-sm">
            <div className="flex flex-wrap gap-6 text-gray-700">
              <span>
                Itens:{" "}
                <strong>{formatCurrencyBRL(liveTotals.itemsSubtotal)}</strong>
              </span>
              <span>
                Adicionais:{" "}
                <strong>+{formatCurrencyBRL(liveTotals.additionalCost)}</strong>
              </span>
              <span>
                Desconto:{" "}
                <strong>-{formatCurrencyBRL(liveTotals.discountAmount)}</strong>
              </span>
            </div>
            <div className="text-base font-bold text-primary">
              Total da Compra: {formatCurrencyBRL(liveTotals.totalAmount)}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={savingOrder}
              className="cursor-pointer rounded-xl bg-primary px-6 py-2.5 text-sm font-medium text-white hover:bg-darker-primary disabled:opacity-50"
            >
              {savingOrder
                ? "Salvando..."
                : editingOrderId
                  ? "Atualizar Ordem"
                  : "Emitir Ordem de Compra"}
            </button>
            {editingOrderId && (
              <button
                type="button"
                onClick={resetOrderForm}
                className="cursor-pointer rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancelar Edição
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-gray-100 px-6 py-4 sm:flex-row sm:items-center">
          <h2 className="text-lg font-semibold text-gray-900">
            Histórico de Ordens de Compra
          </h2>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={filtroBusca}
              onChange={(e) => setFiltroBusca(e.target.value)}
              placeholder="Buscar nº ordem ou fornecedor..."
              className="rounded-xl border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-primary"
            />
            <select
              value={filtroStatus}
              onChange={(e) => setFiltroStatus(e.target.value)}
              className="rounded-xl border border-gray-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-primary"
            >
              <option value="ALL">Todos os status</option>
              <option value="PENDING">Pendentes</option>
              <option value="APPROVED">Aprovadas</option>
              <option value="RECEIVED">Recebidas</option>
              <option value="CANCELLED">Canceladas</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p className="p-6 text-sm text-gray-500">Carregando ordens...</p>
        ) : orders.length === 0 ? (
          <p className="p-6 text-sm text-gray-500">
            Nenhuma ordem de compra registrada até o momento.
          </p>
        ) : (
          <div className="divide-y divide-gray-100">
            {orders.map((order) => {
              const badge = STATUS_LABEL[order.status];
              return (
                <div key={order.id} className="space-y-3 p-6">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-gray-900">
                          {order.order_number}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.classe}`}
                        >
                          {badge.texto}
                        </span>
                        <span className="text-xs text-gray-500">
                          Data: {formatarDataSimples(order.order_date)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-gray-700">
                        Fornecedor: <strong>{order.supplier_name}</strong> (
                        {formatDocument(order.supplier_document)})
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      <div className="text-lg font-bold text-gray-900">
                        {formatCurrencyBRL(order.total_amount)}
                      </div>
                      <div className="text-xs text-gray-500">
                        Itens: {formatCurrencyBRL(order.items_subtotal)} | Adic.:
                        +{formatCurrencyBRL(order.additional_cost)} | Desc.: -
                        {formatCurrencyBRL(order.discount_amount)}
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-gray-100 bg-neutral-50/60">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-gray-200 text-gray-600">
                        <tr>
                          <th className="px-4 py-2">Insumo</th>
                          <th className="px-4 py-2">Quantidade</th>
                          <th className="px-4 py-2">Valor Unitário</th>
                          <th className="px-4 py-2">Lote / Validade</th>
                          <th className="px-4 py-2 text-right">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {order.items.map((item) => (
                          <tr key={item.id}>
                            <td className="px-4 py-2 font-medium text-gray-800">
                              {item.supply_name}
                            </td>
                            <td className="px-4 py-2 text-gray-700">
                              {item.quantity} {item.supply_unit}
                            </td>
                            <td className="px-4 py-2 text-gray-700">
                              {formatCurrencyBRL(item.unit_price)}
                            </td>
                            <td className="px-4 py-2 text-gray-600">
                              {item.lot_number
                                ? `Lote ${item.lot_number}${item.expiry_date ? ` (val. ${formatarDataSimples(item.expiry_date)})` : ""}`
                                : "—"}
                            </td>
                            <td className="px-4 py-2 text-right font-semibold text-gray-800">
                              {formatCurrencyBRL(item.total_price)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {order.cancellation_reason && (
                    <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                      <strong>Motivo do cancelamento:</strong>{" "}
                      {order.cancellation_reason}
                    </p>
                  )}

                  <div className="flex flex-wrap justify-end gap-2">
                    {order.status === "PENDING" && (
                      <>
                        <button
                          type="button"
                          onClick={() => startEditOrder(order)}
                          className="cursor-pointer rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                        >
                          Editar Ordem
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApproveOrder(order)}
                          className="cursor-pointer rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                        >
                          Aprovar Compra
                        </button>
                      </>
                    )}

                    {order.status === "APPROVED" && (
                      <button
                        type="button"
                        onClick={() => openReceiveModal(order)}
                        className="cursor-pointer rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
                      >
                        Confirmar Recebimento
                      </button>
                    )}

                    {(order.status === "PENDING" ||
                      order.status === "APPROVED") && (
                      <button
                        type="button"
                        onClick={() => {
                          setCancellingOrder(order);
                          setCancelReason("");
                        }}
                        className="cursor-pointer rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                      >
                        Cancelar Ordem
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {receivingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleConfirmReceive}
            className="w-full max-w-2xl space-y-4 rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-bold text-gray-900">
              Confirmar Recebimento — {receivingOrder.order_number}
            </h3>
            <p className="text-sm text-gray-600">
              Ao confirmar o recebimento físico, os saldos serão incrementados
              automaticamente no estoque e o custo médio será recalculado.
            </p>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Data do Recebimento *
              </label>
              <input
                type="date"
                required
                value={receivedDate}
                onChange={(e) => setReceivedDate(e.target.value)}
                className="rounded-xl border border-gray-300 px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </div>

            <div className="max-h-72 space-y-3 overflow-y-auto">
              {receivingOrder.items.map((item) => {
                const isDefensivo = item.supply_category === "CROP_PROTECTION";
                return (
                  <div
                    key={item.id}
                    className="grid grid-cols-1 gap-3 rounded-xl border border-gray-200 p-3 sm:grid-cols-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-gray-900">
                        {item.supply_name}
                      </div>
                      <div className="text-xs text-gray-600">
                        Quantidade: {item.quantity} {item.supply_unit}
                      </div>
                      {isDefensivo && (
                        <span className="mt-1 inline-block rounded bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                          Defensivo: lote e validade obrigatórios
                        </span>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-600">
                        Número do Lote {isDefensivo ? "*" : "(opcional)"}
                      </label>
                      <input
                        type="text"
                        required={isDefensivo}
                        value={receiveLots[item.id]?.lot_number ?? ""}
                        onChange={(e) =>
                          setReceiveLots((prev) => ({
                            ...prev,
                            [item.id]: {
                              lot_number: e.target.value,
                              expiry_date: prev[item.id]?.expiry_date ?? "",
                            },
                          }))
                        }
                        placeholder="Ex.: LOTE-2026-01"
                        className="w-full rounded-lg border border-gray-300 px-2.5 py-2 text-sm outline-none focus:border-primary"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-600">
                        Validade {isDefensivo ? "*" : "(opcional)"}
                      </label>
                      <input
                        type="date"
                        required={isDefensivo}
                        value={receiveLots[item.id]?.expiry_date ?? ""}
                        onChange={(e) =>
                          setReceiveLots((prev) => ({
                            ...prev,
                            [item.id]: {
                              lot_number: prev[item.id]?.lot_number ?? "",
                              expiry_date: e.target.value,
                            },
                          }))
                        }
                        className="w-full rounded-lg border border-gray-300 px-2.5 py-2 text-sm outline-none focus:border-primary"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setReceivingOrder(null)}
                className="cursor-pointer rounded-xl border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Fechar
              </button>
              <button
                type="submit"
                disabled={confirmingReceive}
                className="cursor-pointer rounded-xl bg-emerald-700 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {confirmingReceive
                  ? "Processando..."
                  : "Confirmar Entrada no Estoque"}
              </button>
            </div>
          </form>
        </div>
      )}

      {cancellingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleConfirmCancel}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-bold text-gray-900">
              Cancelar Ordem — {cancellingOrder.order_number}
            </h3>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Motivo do cancelamento *
              </label>
              <textarea
                required
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Descreva o motivo do cancelamento..."
                className="w-full rounded-xl border border-gray-300 p-3 text-sm outline-none focus:border-primary"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setCancellingOrder(null)}
                className="cursor-pointer rounded-xl border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Voltar
              </button>
              <button
                type="submit"
                disabled={confirmingCancel}
                className="cursor-pointer rounded-xl bg-red-600 px-5 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {confirmingCancel ? "Cancelando..." : "Confirmar Cancelamento"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}