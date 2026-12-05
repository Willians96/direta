"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * Filtro de situação da lista de turmas (Administração › Turmas).
 *
 * Pedido da cliente em 05/12: no sistema antigo a tela de Turmas tinha um
 * filtro "Situação" (Todos / No Agendado / Em Andamento / Finalizada) e
 * faltava essa parte aqui.
 *
 * As opções vêm do cadastro de Situações de turma — se a cliente cadastrar ou
 * renomear uma situação, o filtro acompanha.
 */

const TODAS = "__todas__";

export function ClassStatusFilter({
  situacoes,
  atual,
}: {
  situacoes: { value: string; label: string }[];
  /** Situação selecionada (vazio = todas). */
  atual: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function trocar(valor: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (!valor || valor === TODAS) {
      params.delete("situacao");
    } else {
      params.set("situacao", valor);
    }
    const query = params.toString();
    router.push(`/admin/turmas${query ? `?${query}` : ""}`);
  }

  return (
    <Select value={atual || TODAS} onValueChange={trocar}>
      <SelectTrigger className="w-[240px]" aria-label="Filtrar por situação">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={TODAS}>Todas as situações</SelectItem>
        {situacoes.map((s) => (
          <SelectItem key={s.value} value={s.value}>
            {s.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
