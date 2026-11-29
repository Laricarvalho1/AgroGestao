"use client";

// Busca uma lista na API. Use recarregar() depois de criar, editar ou excluir.

import { useCallback, useEffect, useState } from "react";
import { mensagemDoErro, requisitar } from "./http";

export function useLista<T>(url: string) {
  const [dados, setDados] = useState<T[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let cancelado = false;

    requisitar<T[]>(url)
      .then((lista) => {
        if (cancelado) return;
        setDados(Array.isArray(lista) ? lista : []);
        setErro("");
      })
      .catch((e) => {
        if (!cancelado) setErro(mensagemDoErro(e));
      })
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });

    return () => {
      cancelado = true;
    };
  }, [url, versao]);

  const recarregar = useCallback(() => setVersao((v) => v + 1), []);

  return { dados, carregando, erro, recarregar };
}
