export type Plot = {
  id: string;
  property_id: string;
  name: string;
  area_hectares: number;
};

export type CreatePlotDTO = Omit<Plot, "id">;
