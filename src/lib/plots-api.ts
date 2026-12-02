import { CreatePlotDTO, Plot } from "@/modules/plots/plot.entity";
import { apiRequest } from "@/lib/http";

type PlotResponse = Omit<Plot, "area_hectares"> & {
  area_hectares: string | number;
};

export async function listPlots(): Promise<Plot[]> {
  const plots = await apiRequest<PlotResponse[]>("/api/plots");
  return plots.map((plot) => ({
    ...plot,
    area_hectares: Number(plot.area_hectares),
  }));
}

export async function createPlot(dados: CreatePlotDTO): Promise<Plot> {
  const plot = await apiRequest<PlotResponse>("/api/plots", {
    method: "POST",
    body: JSON.stringify(dados),
  });
  return {
    ...plot,
    area_hectares: Number(plot.area_hectares),
  };
}

// Busca um talhão pelo id (para preencher a tela de edição)
export async function getPlot(id: string): Promise<Plot> {
  const plot = await apiRequest<PlotResponse>(`/api/plots/${id}`);
  return {
    ...plot,
    area_hectares: Number(plot.area_hectares),
  };
}

// Salva as alterações de um talhão (RF-052B)
export async function updatePlot(
  id: string,
  dados: { name: string; area_hectares: number },
): Promise<Plot> {
  const plot = await apiRequest<PlotResponse>(`/api/plots/${id}`, {
    method: "PATCH",
    body: JSON.stringify(dados),
  });
  return {
    ...plot,
    area_hectares: Number(plot.area_hectares),
  };
}
