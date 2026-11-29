"use client";

import { useEffect, useState } from "react";
import { requisitar } from "@/lib/http";
import type { RegistroColheita } from "@/lib/referencias";
import { URL_COLHEITAS } from "@/lib/referencias";
import { isUUID } from "@/lib/uuid";
import type { Contrato, SaldoSafra } from "./tipos";

const KG_POR_SACA = 60; // RD-003

function converter(valor: number, de: string, para: string) {
  if (de === para) return valor;
  return de === "sc" ? (valor * KG_POR_SACA) / 1000 : (valor * 1000) / KG_POR_SACA;
}

const arredondar = (n: number) => Math.round(n * 1000) / 1000;

// Saldo = total colhido - contratos CONFIRMADOS da safra (RF-087), na unidade do primeiro apontamento.
// "versao" força nova consulta (ex.: depois de confirmar um contrato).
export function calcularSaldo(registros: RegistroColheita[], contratos: Contrato[]): SaldoSafra {
  const ordenados = [...registros].sort((a, b) => a.harvest_date.localeCompare(b.harvest_date));
  const unit = ordenados[0]?.unit ?? "sc";
  const colhido = registros.reduce((soma, r) => soma + converter(Number(r.volume_harvested), r.unit, unit), 0);
  const vendido = contratos
    .filter((c) => c.status === "CONFIRMED")
    .reduce((soma, c) => soma + converter(c.quantity, c.unit, unit), 0);

  return {
    unit,
    total_harvested: arredondar(colhido),
    total_sold: arredondar(vendido),
    available: arredondar(colhido - vendido),
  };
}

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
