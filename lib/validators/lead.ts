import { z } from "zod";

/**
 * Validadores de Lead — Sprint 14 (ajustes da cliente).
 * - 3 telefones de contato
 * - "Fonte" (como o cliente conheceu a escola)
 * - status do cliente (classificação do vendedor)
 */

export const createLeadSchema = z.object({
  fullName: z.string().min(3, "Nome completo obrigatório").max(120),
  phone: z.string().min(8, "Telefone principal obrigatório").max(20),
  email: z.string().email("E-mail inválido").optional().or(z.literal("")),
  cpf: z.string().max(20).optional().or(z.literal("")),
  courseId: z.string().cuid().optional().or(z.literal("")),
  campaignId: z.string().cuid().optional().or(z.literal("")),
  assignedToId: z.string().cuid().optional().or(z.literal("")),
  source: z.string().max(80).optional().or(z.literal("")),
  // As Formas de Conhecimento (Fontes) têm ids próprios ("fonte_facebook",
  // "fonte_whatsapp", ...) — não são cuids. Exigir cuid aqui quebrava o
  // cadastro do cliente com "Invalid input" quando uma Fonte era escolhida.
  sourceId: z.string().max(80).optional().or(z.literal("")),
  // Prioridade: texto do cadastro (Administração › Prioridades).
  priority: z.string().max(40).optional().or(z.literal("")),
  salesStatus: z.string().max(60).optional().or(z.literal("")),
  notes: z.string().max(2000).optional().or(z.literal("")),
});

export type CreateLeadInput = z.infer<typeof createLeadSchema>;

/**
 * Status de CONTATO (etapa do funil) — Sprint 25.
 * "4º CTT inativo" entrou em 29/11 para alimentar a coluna "4CTT. INATIVO"
 * do Fechamento por curso.
 */
export const LEAD_STATUS_VALUES = [
  "NOVO",
  "QUALIFICADO",
  "PROPOSTA_ENVIADA",
  "EM_NEGOCIACAO",
  "AGUARDANDO_ANALISE",
  "DEVOLVIDA_AJUSTE",
  "APROVADA",
  "PERDIDA",
  "QUARTO_CONTATO",
  "BLOQUEIOU",
  "CONCORRENTE",
  "FIN_SEM_RENDA",
  "INATIVO",
  "QUARTO_CONTATO_INATIVO",
] as const;

/** Rótulos dos status de contato, na ordem em que aparecem nos filtros. */
export const LEAD_STATUS_LABELS: { value: (typeof LEAD_STATUS_VALUES)[number]; label: string }[] = [
  { value: "NOVO", label: "Novo" },
  { value: "QUALIFICADO", label: "Qualificado" },
  { value: "PROPOSTA_ENVIADA", label: "Proposta enviada" },
  { value: "EM_NEGOCIACAO", label: "Em negociação" },
  { value: "AGUARDANDO_ANALISE", label: "Em análise" },
  { value: "DEVOLVIDA_AJUSTE", label: "Devolvida para ajuste" },
  { value: "APROVADA", label: "Aprovada (matrícula)" },
  { value: "PERDIDA", label: "Perdida" },
  { value: "QUARTO_CONTATO", label: "4º contato" },
  { value: "QUARTO_CONTATO_INATIVO", label: "4º contato inativo" },
  { value: "BLOQUEIOU", label: "Bloqueou contato" },
  { value: "CONCORRENTE", label: "Foi para concorrente" },
  { value: "FIN_SEM_RENDA", label: "Sem renda" },
  { value: "INATIVO", label: "Inativo" },
];

export const updateLeadStatusSchema = z.object({
  status: z.enum(LEAD_STATUS_VALUES),
  lostReason: z.string().optional(),
});

/**
 * Edição do cadastro do lead (botão "Editar" na tela do lead) —
 * pedido da cliente em 29/11 ("CADASTRO LEAD" e "CRIAR BOTOES DE ALTERAÇÃO").
 */
export const updateLeadSchema = z.object({
  fullName: z.string().min(3, "Nome completo obrigatório").max(120),
  phone: z.string().min(8, "Telefone principal obrigatório").max(20),
  email: z.string().email("E-mail inválido").optional().or(z.literal("")),
  cpf: z.string().max(20).optional().or(z.literal("")),
  status: z.enum(LEAD_STATUS_VALUES),
  salesStatus: z.string().max(60).optional().or(z.literal("")),
  priority: z.string().max(40).optional().or(z.literal("")),
  courseId: z.string().cuid().optional().or(z.literal("")),
  campaignId: z.string().cuid().optional().or(z.literal("")),
  assignedToId: z.string().cuid().optional().or(z.literal("")),
  // Id da Fonte pode ser "fonte_facebook", "fonte_whatsapp", ... (não é cuid).
  sourceId: z.string().max(80).optional().or(z.literal("")),
  notes: z.string().max(2000).optional().or(z.literal("")),
});

export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;

export const assignLeadSchema = z.object({
  assignedToId: z.string().cuid("Selecione um vendedor"),
});

export const updateSalesStatusSchema = z.object({
  leadId: z.string().cuid(),
  // Status pronto ou situação personalizada — validado no servidor.
  salesStatus: z.string().min(1, "Escolha o status do cliente").max(60),
});

export const updateLeadContactSchema = z.object({
  leadId: z.string().cuid(),
  source: z.string().max(80).optional().or(z.literal("")),
  priority: z.string().max(40).optional().or(z.literal("")),
});
