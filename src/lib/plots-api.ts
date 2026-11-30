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
