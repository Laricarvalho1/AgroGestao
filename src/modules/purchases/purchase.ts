import { z } from "zod";

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function isValidCPF(raw: string): boolean {
  const cpf = onlyDigits(raw);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(cpf[i]) * (10 - i);
  let digit = (sum * 10) % 11;
  if (digit === 10) digit = 0;
  if (digit !== Number(cpf[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) sum += Number(cpf[i]) * (11 - i);
  digit = (sum * 10) % 11;
  if (digit === 10) digit = 0;
  return digit === Number(cpf[10]);
}

export function isValidCNPJ(raw: string): boolean {
  const cnpj = onlyDigits(raw);
  if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) return false;

  const calc = (base: string, weights: number[]) => {
    const sum = base
      .split("")
      .reduce((acc, num, idx) => acc + Number(num) * weights[idx], 0);
    const rem = sum % 11;
    return rem < 2 ? 0 : 11 - rem;
  };

  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const d1 = calc(cnpj.slice(0, 12), w1);
  if (d1 !== Number(cnpj[12])) return false;
  const d2 = calc(cnpj.slice(0, 13), w2);
  return d2 === Number(cnpj[13]);
}

export function isValidCpfOrCnpj(raw: string): boolean {
  const digits = onlyDigits(raw);
  if (digits.length === 11) return isValidCPF(digits);
  if (digits.length === 14) return isValidCNPJ(digits);
  return false;
}

export function formatDocument(doc: string): string {
  const d = onlyDigits(doc);
  if (d.length === 11) {
    return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  }
  if (d.length === 14) {
    return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  }
  return doc;
}

export const supplierSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Razão social / nome do fornecedor é obrigatório (mín. 2 caracteres)")
    .max(150),
  document: z
    .string()
    .trim()
    .min(11, "CPF ou CNPJ é obrigatório")
    .refine(isValidCpfOrCnpj, "CPF ou CNPJ inválido")
    .transform(onlyDigits),
  phone: z
    .string()
    .trim()
    .min(8, "Telefone de contato é obrigatório (mín. 8 caracteres)")
    .max(30),
  email: z
    .string()
    .trim()
    .email("E-mail inválido")
    .max(150)
    .optional()
    .or(z.literal(""))
    .transform((v) => (v ? v.toLowerCase() : null)),
  contact_name: z
    .string()
    .trim()
    .max(120)
    .optional()
    .or(z.literal(""))
    .transform((v) => v || null),
  address: z
    .string()
    .trim()
    .max(255)
    .optional()
    .or(z.literal(""))
    .transform((v) => v || null),
});

export type SupplierInput = z.infer<typeof supplierSchema>;

export const purchaseOrderItemSchema = z.object({
  supply_id: z.uuid("Selecione um insumo válido"),
  quantity: z
    .number({ error: "Quantidade inválida" })
    .positive("A quantidade de cada item deve ser maior que zero"),
  unit_price: z
    .number({ error: "Preço unitário inválido" })
    .positive("O preço unitário de cada item deve ser maior que zero"),
  lot_number: z
    .string()
    .trim()
    .max(50)
    .optional()
    .or(z.literal(""))
    .transform((v) => v || null),
  expiry_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data de validade inválida")
    .optional()
    .or(z.literal(""))
    .transform((v) => v || null),
});

export const purchaseOrderSchema = z
  .object({
    supplier_id: z.uuid("Selecione um fornecedor válido"),
    order_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Data da compra inválida"),
    expected_delivery_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Previsão de entrega inválida")
      .optional()
      .or(z.literal(""))
      .transform((v) => v || null),
    additional_cost: z
      .number()
      .min(0, "Os adicionais/frete não podem ser negativos")
      .default(0),
    discount_amount: z
      .number()
      .min(0, "O desconto não pode ser negativo")
      .default(0),
    notes: z
      .string()
      .trim()
      .max(1000)
      .optional()
      .or(z.literal(""))
      .transform((v) => v || null),
    items: z
      .array(purchaseOrderItemSchema)
      .min(1, "Adicione pelo menos um insumo à ordem de compra"),
  })
  .superRefine((data, ctx) => {
    const calc = calculatePurchaseTotals(
      data.items,
      data.additional_cost,
      data.discount_amount,
    );
    if (calc.totalAmount <= 0) {
      ctx.addIssue({
        code: "custom",
        message: "O valor total da compra deve ser maior que zero",
        path: ["discount_amount"],
      });
    }
  });

export type PurchaseOrderInput = z.infer<typeof purchaseOrderSchema>;

export const receivePurchaseOrderSchema = z.object({
  received_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data de recebimento inválida")
    .optional(),
  items: z
    .array(
      z.object({
        item_id: z.uuid(),
        lot_number: z
          .string()
          .trim()
          .max(50)
          .optional()
          .or(z.literal(""))
          .transform((v) => v || null),
        expiry_date: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, "Validade inválida")
          .optional()
          .or(z.literal(""))
          .transform((v) => v || null),
      }),
    )
    .optional(),
});

export const cancelPurchaseOrderSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Informe o motivo do cancelamento (mín. 3 caracteres)")
    .max(500),
});

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculatePurchaseTotals<T extends { quantity: number; unit_price: number }>(
  items: ReadonlyArray<T>,
  additionalCost = 0,
  discountAmount = 0,
) {
  const computedItems = items.map((item) => ({
    ...item,
    total_price: round2(item.quantity * item.unit_price),
  }));

  const itemsSubtotal = round2(
    computedItems.reduce((acc, item) => acc + item.total_price, 0),
  );
  const totalAmount = round2(itemsSubtotal + additionalCost - discountAmount);

  return {
    items: computedItems,
    itemsSubtotal,
    additionalCost: round2(additionalCost),
    discountAmount: round2(discountAmount),
    totalAmount,
  };
}