import type { Tom } from "@/components/ui/Selo";
import type { OrdemServico } from "../ordens-servico/tipos";

export type StatusEquipamento = "AVAILABLE" | "UNAVAILABLE";

export type Equipamento = {
  id: string;
  identification: string;
  current_hour_meter: number;
  status: StatusEquipamento;
  brand: string;
  model: string;
  manufacture_year: number;
  category: string;
  maintenance_interval: number;
  property_id: string;
};

export const SITUACAO_EQUIPAMENTO: Record<StatusEquipamento, { texto: string; tom: Tom }> = {
  AVAILABLE: { texto: "Disponível", tom: "verde" },
  UNAVAILABLE: { texto: "Em manutenção", tom: "vermelho" },
};

// Próxima revisão = horímetro da última OS preventiva concluída + intervalo de manutenção
export type ProximaRevisao = { restante: number; usado: number; tom: "verde" | "amarelo" | "vermelho" };

export function proximaRevisao(equipamento: Equipamento, ordens: OrdemServico[]): ProximaRevisao | null {
  const base = ordens
    .filter((o) => o.equipment_id === equipamento.id && o.maintenance_type === "PREVENTIVE" && o.status === "COMPLETED")
    .reduce<number | null>((maior, o) => (maior === null || o.hour_meter > maior ? o.hour_meter : maior), null);
  if (base === null) return null;

  const restante = base + equipamento.maintenance_interval - equipamento.current_hour_meter;
  const usado = Math.min(1, Math.max(0, 1 - restante / equipamento.maintenance_interval));
  const tom = restante < 0 ? "vermelho" : restante <= equipamento.maintenance_interval * 0.1 ? "amarelo" : "verde";
  return { restante, usado, tom };
}
