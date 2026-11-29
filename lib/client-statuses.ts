/**
 * Status do cliente — classificação que o VENDEDOR faz do cliente.
 *
 * Os status PRONTOS (os 12 do sistema antigo) continuam fixos aqui no código.
 * Os status PERSONALIZADOS ficam no cadastro `client_status_types`
 * (Administração › Situações do cliente) e são carregados do banco.
 *
 * O campo gravado (Lead.salesStatus) é TEXTO: ou o código de um status pronto
 * (ex.: "NEGOCIANDO") ou a descrição de uma situação personalizada.
 */

export type ClientStatusVariant =
  | "default"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "secondary"
  | "neutral";

export type ClientStatusItem = {
  value: string;
  label: string;
  variant: ClientStatusVariant;
};

/** Status do cliente que já existiam no sistema (fixos). */
export const STATUS_CLIENTE_PADRAO: ClientStatusItem[] = [
  { value: "NEGOCIANDO", label: "Negociando", variant: "warning" },
  { value: "MATRICULADO", label: "Matriculado", variant: "success" },
  { value: "RETORNAR", label: "Retornar", variant: "info" },
  { value: "BLOQUEIOU", label: "Bloqueou", variant: "danger" },
  { value: "FECHOU_CONCORRENTE", label: "Fechou c/ conco", variant: "danger" },
  { value: "FIN_SEM_RENDA", label: "Financeiro s/ renda", variant: "neutral" },
  { value: "CIDADE_110KM", label: "Cidade 110 km", variant: "neutral" },
  { value: "OUTRA_UNIDADE", label: "Outra unidade", variant: "neutral" },
  { value: "ADM_RESOLVER", label: "ADM resolver", variant: "secondary" },
  { value: "DUPLICADO", label: "Duplicado", variant: "neutral" },
  { value: "OPORTUNIDADE_VENDAS", label: "Oportunidade vendas", variant: "default" },
  { value: "VISITA", label: "Visita na escola", variant: "info" },
];

/** Códigos dos status prontos (para validar o que o vendedor escolheu). */
export const STATUS_CLIENTE_PADRAO_VALORES = STATUS_CLIENTE_PADRAO.map((s) => s.value);

/** Rótulo do status do cliente (pronto ou personalizado). */
export function rotuloStatusCliente(valor?: string | null): string {
  if (!valor) return "—";
  return STATUS_CLIENTE_PADRAO.find((s) => s.value === valor)?.label ?? valor;
}

/** Cor do badge do status do cliente. */
export function varianteStatusCliente(valor?: string | null): ClientStatusVariant {
  return STATUS_CLIENTE_PADRAO.find((s) => s.value === valor)?.variant ?? "default";
}

/** O valor é um dos status prontos do sistema? */
export function ehStatusClientePadrao(valor: string): boolean {
  return STATUS_CLIENTE_PADRAO_VALORES.includes(valor);
}
