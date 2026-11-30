export type HarvestStatus = "PLANNING" | "IN_PROGRESS" | "COMPLETED" | "CANCELED";

export type Harvest = {
  id: string;
  plot_id: string;
  crop: string;
  start_date: string;
  end_date: string;
  estimated_yield: number;
  status: HarvestStatus;
};

export type CreateHarvestDTO = Omit<Harvest, "id" | "status">;

export const NOME_STATUS: Record<HarvestStatus, string> = {
  PLANNING: "Em Planejamento",
  IN_PROGRESS: "Em Andamento",
  COMPLETED: "Concluída",
  CANCELED: "Cancelada",
};

export const CULTURAS = [
  { nome: "Soja", unidade: "sc/ha" },
  { nome: "Milho", unidade: "sc/ha" },
  { nome: "Algodão", unidade: "t/ha" },
];
