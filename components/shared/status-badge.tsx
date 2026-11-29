import { Badge } from "@/components/ui/badge";
import type { LeadStatus } from "@prisma/client";
import { rotuloPrioridade, variantePrioridade } from "@/lib/registries";

const STATUS_CONFIG: Record<
  LeadStatus,
  { label: string; variant: "default" | "success" | "warning" | "danger" | "info" | "secondary" | "neutral" }
> = {
  NOVO: { label: "Novo", variant: "info" },
  QUALIFICADO: { label: "Qualificado", variant: "neutral" },
  PROPOSTA_ENVIADA: { label: "Proposta enviada", variant: "warning" },
  EM_NEGOCIACAO: { label: "Em negociação", variant: "warning" },
  AGUARDANDO_ANALISE: { label: "Em análise", variant: "info" },
  DEVOLVIDA_AJUSTE: { label: "Devolvida", variant: "danger" },
  APROVADA: { label: "Aprovada", variant: "success" },
  PERDIDA: { label: "Perdida", variant: "neutral" },
  // Sprint 11 — status expandidos
  QUARTO_CONTATO: { label: "4º contato", variant: "warning" },
  BLOQUEIOU: { label: "Bloqueou", variant: "danger" },
  CONCORRENTE: { label: "Concorrente", variant: "danger" },
  FIN_SEM_RENDA: { label: "S/ renda", variant: "neutral" },
  INATIVO: { label: "Inativo", variant: "neutral" },
  // Sprint 25 — 4º contato inativo (coluna "4CTT. INATIVO")
  QUARTO_CONTATO_INATIVO: { label: "4º contato inativo", variant: "neutral" },
};

export function StatusBadge({ status }: { status: LeadStatus }) {
  const config = STATUS_CONFIG[status];
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

/** Prioridade do lead — o valor gravado é o texto do cadastro de Prioridades. */
export function PriorityBadge({ priority }: { priority: string }) {
  return (
    <Badge variant={variantePrioridade(priority)}>
      {rotuloPrioridade(priority)}
    </Badge>
  );
}
