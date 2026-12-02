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

// Busca uma propriedade pelo id (para preencher a tela de edição)
export async function getProperty(id: string): Promise<Property> {
  const property = await apiRequest<PropertyResponse>(`/api/properties/${id}`);
  return {
    ...property,
    total_area_hectares: Number(property.total_area_hectares),
  };
}

// Salva as alterações de uma propriedade (RF-050)
export async function updateProperty(id: string, dados: CreatePropertyDTO): Promise<Property> {
  const property = await apiRequest<PropertyResponse>(`/api/properties/${id}`, {
    method: "PATCH",
    body: JSON.stringify(dados),
  });
  return {
    ...property,
    total_area_hectares: Number(property.total_area_hectares),
  };
}
