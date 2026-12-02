export interface Supplier {
  id: string;
  name: string;
  document: string;
  phone: string;
  email: string | null;
  contact_name: string | null;
  address: string | null;
  active: boolean;
}

export interface SupplyOption {
  id: string;
  name: string;
  unit: string;
  category: string;
  active: boolean;
}

export interface PurchaseOrderItemRow {
  id: string;
  supply_id: string;
  supply_name: string;
  supply_unit: string;
  supply_category: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  lot_number: string | null;
  expiry_date: string | null;
}

export interface PurchaseOrderRow {
  id: string;
  order_number: string;
  supplier_id: string;
  supplier_name: string;
  supplier_document: string;
  status: "PENDING" | "APPROVED" | "RECEIVED" | "CANCELLED";
  order_date: string;
  expected_delivery_date: string | null;
  items_subtotal: number;
  additional_cost: number;
  discount_amount: number;
  total_amount: number;
  notes: string | null;
  cancellation_reason: string | null;
  approved_at: string | null;
  received_at: string | null;
  cancelled_at: string | null;
  items: PurchaseOrderItemRow[];
}

export interface FeedbackState {
  tipo: "erro" | "sucesso";
  texto: string;
}

export function formatarDataSimples(dateStr: string): string {
  const onlyDate = dateStr.split("T")[0];
  const parts = onlyDate.split("-");
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}