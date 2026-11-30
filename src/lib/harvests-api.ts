import { CreateHarvestDTO, Harvest, HarvestStatus } from "@/modules/harvests/harvest.entity";
import { apiRequest } from "@/lib/http";

type CropResponse = { id: string; name: string };
type HarvestResponse = {
  id: string;
  plot_id: string;
  crop_id: string;
  start_date: string;
  end_date: string | null;
  expected_yield: string | number | null;
  status: HarvestStatus;
}

export async function listCrops(): Promise<CropResponse[]> {
  return apiRequest<CropResponse[]>("/api/crops");
}

export async function listHarvests(): Promise<Harvest[]> {
  const [harvests, crops] = await Promise.all([
    apiRequest<HarvestResponse[]>("/api/harvests"),
    listCrops(),
  ]);
  const cropNames = new Map(crops.map((crop) => [crop.id, crop.name]));
  return harvests.map((harvest) => ({
    id: harvest.id,
    plot_id: harvest.plot_id,
    crop: cropNames.get(harvest.crop_id) ?? "Cultura",
    start_date: harvest.start_date.slice(0, 10),
    end_date: harvest.end_date?.slice(0, 10) ?? "",
    estimated_yield: Number(harvest.expected_yield ?? 0),
    status: harvest.status,
  }));
}

export async function createHarvest(dados: CreateHarvestDTO): Promise<Harvest> {
  const crops = await listCrops();
  const existingCrop = crops.find(
    (crop) => crop.name.toLocaleLowerCase("pt-BR") === dados.crop.toLocaleLowerCase("pt-BR"),
  );
  const crop =
    existingCrop ??
    (await apiRequest<CropResponse>("/api/crops", {
      method: "POST",
      body: JSON.stringify({ name: dados.crop }),
    }));

  const created = await apiRequest<HarvestResponse>("/api/harvests", {
    method: "POST",
    body: JSON.stringify({
      plot_id: dados.plot_id,
      crop_id: crop.id,
      start_date: dados.start_date,
      end_date: dados.end_date,
      expected_yield: dados.estimated_yield,
    }),
  });
  return {
    id: created.id,
    plot_id: created.plot_id,
    crop: crop.name,
    start_date: created.start_date.slice(0, 10),
    end_date: created.end_date?.slice(0, 10) ?? "",
    estimated_yield: Number(created.expected_yield ?? 0),
    status: created.status,
  };
}

const TRANSICOES = {
  iniciar: "IN_PROGRESS",
  encerrar: "COMPLETED",
  cancelar: "CANCELED",
  reabrir: "IN_PROGRESS",
} as const;

export type AcaoSafra = keyof typeof TRANSICOES;

export async function changeHarvestStatus(id: string, acao: AcaoSafra): Promise<void> {
  await apiRequest<HarvestResponse>(`/api/harvests/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ status: TRANSICOES[acao] }),
  });
}
