import { CreatePropertyDTO, Property } from "@/modules/properties/property.entity";
import { apiRequest } from "@/lib/http";

type PropertyResponse = Omit<Property, "total_area_hectares"> & {
  total_area_hectares: string | number;
};

export async function listProperties(): Promise<Property[]> {
  const properties = await apiRequest<PropertyResponse[]>("/api/properties");
  return properties.map((property) => ({
    ...property,
    total_area_hectares: Number(property.total_area_hectares),
  }));
}

export async function createProperty(dados: CreatePropertyDTO): Promise<Property> {
  const property = await apiRequest<PropertyResponse>("/api/properties", {
    method: "POST",
    body: JSON.stringify(dados),
  });
  return {
    ...property,
    total_area_hectares: Number(property.total_area_hectares),
  };
}
