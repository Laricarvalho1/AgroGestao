import { formatDateBR } from "./formatters";

export const URL_PROPRIEDADES = "/api/properties";
export const URL_SAFRAS = "/api/harvests";
export const URL_CULTURAS = "/api/crops";
export const URL_TALHOES = "/api/plots";
export const URL_COLHEITAS = "/api/harvest-records";

export type Propriedade = { id: string; name: string };
export type Cultura = { id: string; name: string };
export type Talhao = { id: string; property_id: string; name: string };

// GET /api/harvests
export type Safra = {
  id: string;
  plot_id: string;
  crop_id: string;
  start_date: string;
  end_date: string | null;
  status: string;
};

// GET /api/harvest-records (numeric volta como texto)
export type RegistroColheita = {
  id: string;
  harvest_id: string;
  volume_harvested: string | number;
  unit: string;
  weighing_ticket: string;
  storage_destination: string;
  harvest_date: string;
};

// grupo = propriedade da opção (usado para filtrar safras pela propriedade escolhida)
export type Opcao = { id: string; rotulo: string; grupo?: string };

export function opcoesPropriedades(lista: Propriedade[]): Opcao[] {
  return lista.map((p) => ({ id: p.id, rotulo: p.name }));
}

const STATUS_SAFRA: Record<string, string> = {
  PLANNING: "Em planejamento",
  PLANNED: "Planejada",
  IN_PROGRESS: "Em andamento",
  ACTIVE: "Em andamento",
  COMPLETED: "Concluída",
  CANCELED: "Cancelada",
  CANCELLED: "Cancelada",
};

// Rótulo: Cultura · Talhão · início dd/mm/aaaa · situação
export function opcoesSafras(safras: Safra[], culturas: Cultura[], talhoes: Talhao[]): Opcao[] {
  return safras.map((s) => {
    const cultura = culturas.find((c) => c.id === s.crop_id)?.name ?? "Cultura";
    const talhao = talhoes.find((t) => t.id === s.plot_id);
    return {
      id: s.id,
      grupo: talhao?.property_id,
      rotulo: [cultura, talhao?.name ?? "Talhão", `início ${formatDateBR(s.start_date)}`, STATUS_SAFRA[s.status] ?? s.status].join(" · "),
    };
  });
}

export function rotuloDe(opcoes: Opcao[], id: string): string | undefined {
  return opcoes.find((o) => o.id === id)?.rotulo;
}
