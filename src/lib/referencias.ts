import { formatDateBR } from "./formatters";

// GET /api/properties -> [{ id, name }] (endpoint a criar; sem ele os formulários pedem o UUID)
export const URL_PROPRIEDADES = "/api/properties";
export const URL_COLHEITAS = "/api/harvest-records";

export type Propriedade = { id: string; name: string };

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

export type Opcao = { id: string; rotulo: string };

export function opcoesPropriedades(lista: Propriedade[]): Opcao[] {
  return lista.map((p) => ({ id: p.id, rotulo: p.name }));
}

// Ainda não há GET /api/harvests: as safras vêm dos apontamentos de colheita (só dá para vender o que foi colhido)
export function opcoesSafras(registros: RegistroColheita[]): Opcao[] {
  const porSafra = new Map<string, { total: number; ultima: string }>();
  for (const r of registros) {
    const atual = porSafra.get(r.harvest_id);
    porSafra.set(r.harvest_id, {
      total: (atual?.total ?? 0) + 1,
      ultima: atual && atual.ultima > r.harvest_date ? atual.ultima : r.harvest_date,
    });
  }
  return [...porSafra.entries()].map(([id, { total, ultima }]) => ({
    id,
    rotulo: `Safra #${id.slice(-6).toUpperCase()} · ${total} ${total === 1 ? "apontamento" : "apontamentos"} · última colheita ${formatDateBR(ultima)}`,
  }));
}

export function rotuloDe(opcoes: Opcao[], id: string): string | undefined {
  return opcoes.find((o) => o.id === id)?.rotulo;
}
