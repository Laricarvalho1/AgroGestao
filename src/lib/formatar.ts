// Moeda e data em pt-BR ficam em lib/formatters.ts (formatCurrencyBRL, formatDateBR)

const precoUnitario = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

export function formatarPrecoUnitario(valor: number): string {
  return precoUnitario.format(valor);
}

export function formatarNumero(valor: number, casasMaximas = 2): string {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: casasMaximas }).format(valor);
}

export function hoje(): string {
  return new Date().toLocaleDateString("sv-SE"); // aaaa-mm-dd no fuso do usuário
}

export function idCurto(id: string): string {
  return id.slice(-6).toUpperCase();
}

// "1.234,56" -> "1234.56" | "12,5" -> "12.5" | "12.5" -> "12.5"
function normalizarNumero(texto: string): string {
  const limpo = texto.trim().replace(/\s/g, "");
  return limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
}

export function lerNumero(texto: string): number {
  const normal = normalizarNumero(texto);
  return /^\d+(\.\d+)?$/.test(normal) ? Number(normal) : Number.NaN;
}

export function casasDecimais(texto: string): number {
  const normal = normalizarNumero(texto);
  const posicao = normal.indexOf(".");
  return posicao === -1 ? 0 : normal.length - posicao - 1;
}

export function numeroParaCampo(valor: number): string {
  return String(valor).replace(".", ",");
}
