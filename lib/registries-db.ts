import { prisma } from "@/lib/prisma";
import {
  ordenarFormasPagamento,
  ordenarSituacoesTurma,
  rotuloPagamento,
  rotuloSituacaoTurma,
} from "@/lib/registries";
import { ehStatusClientePadrao, rotuloStatusCliente } from "@/lib/client-statuses";

/**
 * Opções dos cadastros para alimentar os selects das telas.
 * Só entram as formas/situações ATIVAS — as inativas somem dos cadastros,
 * mas o histórico já gravado continua válido.
 */

export type RegistryOption = { value: string; label: string };

/** Formas de pagamento ativas (Administração › Formas de pagamento). */
export async function getFormasPagamentoAtivas(): Promise<RegistryOption[]> {
  const formas = await prisma.paymentMethodType.findMany({
    where: { active: true },
    select: { description: true },
  });

  const ordenadas = ordenarFormasPagamento(formas.map((f) => f.description));
  return ordenadas.map((value) => ({ value, label: rotuloPagamento(value) }));
}

/** Situações de turma ativas (Administração › Situações de turma). */
export async function getSituacoesTurmaAtivas(): Promise<RegistryOption[]> {
  const situacoes = await prisma.classStatusType.findMany({
    where: { active: true },
    select: { description: true },
  });

  const ordenadas = ordenarSituacoesTurma(situacoes.map((s) => s.description));
  return ordenadas.map((value) => ({ value, label: rotuloSituacaoTurma(value) }));
}

/** Todas as situações de turma (ativas e inativas) — para o filtro da lista. */
export async function getSituacoesTurmaTodas(): Promise<RegistryOption[]> {
  const situacoes = await prisma.classStatusType.findMany({
    select: { description: true },
  });

  const ordenadas = ordenarSituacoesTurma(situacoes.map((s) => s.description));
  return ordenadas.map((value) => ({ value, label: rotuloSituacaoTurma(value) }));
}

/** Todas as formas de pagamento (ativas e inativas) — para exibir rótulos. */
export async function getFormasPagamento(): Promise<RegistryOption[]> {
  const formas = await prisma.paymentMethodType.findMany({
    select: { description: true },
  });
  const ordenadas = ordenarFormasPagamento(formas.map((f) => f.description));
  return ordenadas.map((value) => ({ value, label: rotuloPagamento(value) }));
}

// ============================================
// PRIORIDADES DO LEAD
// ============================================

/** Prioridades ativas (Administração › Prioridades). */
export async function getPrioridadesAtivas(): Promise<RegistryOption[]> {
  const prioridades = await prisma.leadPriorityType.findMany({
    where: { active: true },
    select: { description: true },
    orderBy: [{ position: "asc" }, { description: "asc" }],
  });
  return prioridades.map((p) => ({ value: p.description, label: p.description }));
}

/** Todas as prioridades (ativas e inativas). */
export async function getPrioridadesTodas(): Promise<RegistryOption[]> {
  const prioridades = await prisma.leadPriorityType.findMany({
    select: { description: true },
    orderBy: [{ position: "asc" }, { description: "asc" }],
  });
  return prioridades.map((p) => ({ value: p.description, label: p.description }));
}

// ============================================
// TIPOS DE CONTATO (follow-up)
// ============================================

/** Tipos de contato ativos (Administração › Tipos de contato). */
export async function getTiposContatoAtivas(): Promise<RegistryOption[]> {
  const tipos = await prisma.contactType.findMany({
    where: { active: true },
    select: { description: true },
    orderBy: [{ position: "asc" }, { description: "asc" }],
  });
  return tipos.map((t) => ({ value: t.description, label: t.description }));
}

/** Todos os tipos de contato (ativos e inativos). */
export async function getTiposContatoTodos(): Promise<RegistryOption[]> {
  const tipos = await prisma.contactType.findMany({
    select: { description: true },
    orderBy: [{ position: "asc" }, { description: "asc" }],
  });
  return tipos.map((t) => ({ value: t.description, label: t.description }));
}

/**
 * Prioridade do lead conforme o score da análise do WhatsApp.
 * Usa o cadastro de prioridades (1ª = maior, 2ª = média, 3ª = menor),
 * com as três padrão como reserva.
 */
export async function prioridadePorScore(score: number): Promise<string> {
  const prioridades = await getPrioridadesAtivas();
  const padroes = ["Alta", "Média", "Baixa"];
  const alta = prioridades[0]?.value ?? padroes[0];
  const media = prioridades[1]?.value ?? padroes[1];
  const baixa = prioridades[2]?.value ?? padroes[2];
  if (score >= 70) return alta;
  if (score >= 40) return media;
  return baixa;
}

// ============================================
// SITUAÇÕES DO CLIENTE (personalizadas)
// ============================================

export type ClientStatusOption = {
  value: string;
  label: string;
  /** Curso em que a situação vale (null = vale para todos). */
  courseId: string | null;
  courseName: string | null;
};

/** Situações personalizadas ativas do cliente (Administração › Situações do cliente). */
export async function getSituacoesClienteAtivas(): Promise<ClientStatusOption[]> {
  const situacoes = await prisma.clientStatusType.findMany({
    where: { active: true },
    select: { description: true, courseId: true, course: { select: { name: true } } },
    orderBy: { description: "asc" },
  });

  return situacoes.map((s) => ({
    value: s.description,
    label: rotuloStatusCliente(s.description),
    courseId: s.courseId,
    courseName: s.course?.name ?? null,
  }));
}

/** Todas as situações personalizadas (ativas e inativas). */
export async function getSituacoesClienteTodas(): Promise<ClientStatusOption[]> {
  const situacoes = await prisma.clientStatusType.findMany({
    select: { description: true, courseId: true, course: { select: { name: true } } },
    orderBy: [{ active: "desc" }, { description: "asc" }],
  });

  return situacoes.map((s) => ({
    value: s.description,
    label: rotuloStatusCliente(s.description),
    courseId: s.courseId,
    courseName: s.course?.name ?? null,
  }));
}

/**
 * O status do cliente escolhido é válido?
 *  - um dos status prontos do sistema; ou
 *  - uma situação personalizada ATIVA (e, se ela é de um curso específico,
 *    o lead precisa ser desse curso).
 */
export async function statusClienteValido(
  valor: string,
  courseId?: string | null
): Promise<boolean> {
  if (ehStatusClientePadrao(valor)) return true;

  const situacao = await prisma.clientStatusType.findUnique({
    where: { description: valor },
    select: { active: true, courseId: true },
  });
  if (!situacao || !situacao.active) return false;

  // Situação de um curso específico: só vale para leads desse curso.
  if (situacao.courseId && situacao.courseId !== (courseId ?? null)) return false;

  return true;
}
