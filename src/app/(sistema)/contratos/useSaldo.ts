"use client";

import { useEffect, useState } from "react";
import { requisitar } from "@/lib/http";
import type { RegistroColheita } from "@/lib/referencias";
import { URL_COLHEITAS } from "@/lib/referencias";
import { isUUID } from "@/lib/uuid";
import type { Contrato, SaldoSafra } from "./tipos";

const arredondar = (n: number) => Math.round(n * 1000) / 1000;

// Saldo = colhido - contratos CONFIRMADOS (RF-087), sem converter sc <-> t (RD-004).
// Usa a unidade do primeiro apontamento; o que estiver em outra unidade não é somado.
export function calcularSaldo(registros: RegistroColheita[], contratos: Contrato[]): SaldoSafra {
  const ordenados = [...registros].sort((a, b) => a.harvest_date.localeCompare(b.harvest_date));
  const unit = ordenados[0]?.unit ?? "sc";
  const confirmados = contratos.filter((c) => c.status === "CONFIRMED");
  const colhido = registros.filter((r) => r.unit === unit).reduce((soma, r) => soma + Number(r.volume_harvested), 0);
  const vendido = confirmados.filter((c) => c.unit === unit).reduce((soma, c) => soma + c.quantity, 0);

  return {
    unit,
    total_harvested: arredondar(colhido),
    total_sold: arredondar(vendido),
    available: arredondar(colhido - vendido),
    outras_unidades: registros.some((r) => r.unit !== unit) || confirmados.some((c) => c.unit !== unit),
  };
}

// "versao" força nova consulta (ex.: depois de confirmar um contrato).
export function useSaldo(harvestId: string, versao = 0) {
  const [consulta, setConsulta] = useState<{ harvestId: string; saldo: SaldoSafra | null } | null>(null);

  useEffect(() => {
    if (!isUUID(harvestId)) return;

    let cancelado = false;
    Promise.all([
      requisitar<RegistroColheita[]>(`${URL_COLHEITAS}?harvest_id=${harvestId}`),
      requisitar<Contrato[]>("/api/sales-contracts"),
    ])
      .then(([registros, contratos]) => {
        const daSafra = contratos.filter((c) => c.harvest_id === harvestId);
        if (!cancelado) setConsulta({ harvestId, saldo: calcularSaldo(registros, daSafra) });
      })
      .catch(() => !cancelado && setConsulta({ harvestId, saldo: null }));

    return () => {
      cancelado = true;
    };
  }, [harvestId, versao]);

  const escolheu = isUUID(harvestId);
  return {
    escolheu,
    consultando: escolheu && consulta?.harvestId !== harvestId,
    saldo: consulta?.harvestId === harvestId ? consulta.saldo : null,
  };
}
