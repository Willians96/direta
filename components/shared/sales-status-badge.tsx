import { Badge } from "@/components/ui/badge";
import {
  STATUS_CLIENTE_PADRAO,
  rotuloStatusCliente,
  varianteStatusCliente,
} from "@/lib/client-statuses";

/**
 * status do cliente — classificação que o VENDEDOR faz do cliente.
 * Substitui visualmente o "DEVOLVIDA" nas listagens.
 *
 * Aceita tanto os status prontos quanto as situações personalizadas
 * cadastradas em Administração › Situações do cliente.
 */

/** Opções dos status prontos (as personalizadas vêm do banco). */
export const SALES_STATUS_OPTIONS = STATUS_CLIENTE_PADRAO.map((s) => ({
  value: s.value,
  label: s.label,
}));

export function getSalesStatusLabel(status: string) {
  return rotuloStatusCliente(status);
}

export function SalesStatusBadge({ status }: { status: string }) {
  return <Badge variant={varianteStatusCliente(status)}>{rotuloStatusCliente(status)}</Badge>;
}
