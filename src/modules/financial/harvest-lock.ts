const BLOCKED_HARVEST_STATUSES = new Set([
  "concluida",
  "concluido",
  "completed",
  "arquivada",
  "arquivado",
  "archived",
]);

export function normalizeHarvestStatus(status: string): string {
  return status
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function isHarvestClosedOrArchived(
  status: string | null | undefined,
): boolean {
  if (!status) return false;
  return BLOCKED_HARVEST_STATUSES.has(normalizeHarvestStatus(status));
}

export const HARVEST_FINANCIAL_LOCK_MESSAGE =
  "Operação bloqueada: não é permitido inserir, editar ou excluir lançamentos financeiros em safras Concluídas ou Arquivadas.";