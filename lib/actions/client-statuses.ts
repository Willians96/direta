"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { ehStatusClientePadrao, STATUS_CLIENTE_PADRAO } from "@/lib/client-statuses";

/**
 * Situações personalizadas do cliente — o "Cadastro de Situações Personalizadas"
 * que a cliente pediu ("aqui precisa ter uma função para criar situação
 * personalizada que vai aparecer no fechamento por curso").
 *
 * Uma situação criada aqui:
 *  - passa a ser escolhida pelo vendedor no "Status do cliente";
 *  - vira uma coluna no "Fechamento por curso" (painel de Captação);
 *  - pode ser restrita a um curso ("Utilizada em").
 */

export type ActionState = {
  ok: boolean;
  error?: string;
  message?: string;
};

async function requireAdmin() {
  const session = await auth();
  const role = (session?.user as any)?.role;
  if (!session?.user) throw new Error("Não autenticado");
  if (role !== "ADMIN") {
    throw new Error("Acesso negado: apenas administradores.");
  }
  return session.user as { id: string; role: string };
}

const situacaoSchema = z.object({
  description: z
    .string()
    .min(2, "Informe a descrição da situação")
    .max(60, "Máximo de 60 caracteres"),
  courseId: z.string().optional().or(z.literal("")),
  active: z.boolean(),
});

function revalidateSituacoes() {
  revalidatePath("/admin/situacoes-cliente");
  revalidatePath("/captacao");
  revalidatePath("/captacao/leads");
  revalidatePath("/captacao/leads/novo");
  revalidatePath("/vendas/leads");
  revalidatePath("/vendas/leads/[id]");
  revalidatePath("/vendas");
  revalidatePath("/vendas/alertas");
}

/** A descrição não pode colidir com um status pronto do sistema. */
function colideComStatusPronto(description: string): boolean {
  if (ehStatusClientePadrao(description)) return true;
  const rotulo = STATUS_CLIENTE_PADRAO.find(
    (s) => s.label.toLowerCase() === description.toLowerCase()
  );
  return !!rotulo;
}

/** Cria uma nova situação personalizada do cliente. */
export async function createClientStatusAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requireAdmin();

    const parsed = situacaoSchema.safeParse({
      description: (formData.get("description") as string)?.trim() ?? "",
      courseId: (formData.get("courseId") as string) || "",
      active: formData.get("active") === "on" || formData.get("active") === "true",
    });

    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
    }

    if (colideComStatusPronto(parsed.data.description)) {
      return {
        ok: false,
        error: "Esta descrição já é um status do cliente. Escolha outro nome.",
      };
    }

    const duplicada = await prisma.clientStatusType.findUnique({
      where: { description: parsed.data.description },
      select: { id: true },
    });
    if (duplicada) {
      return { ok: false, error: "Já existe uma situação do cliente com essa descrição." };
    }

    if (parsed.data.courseId) {
      const curso = await prisma.course.findUnique({
        where: { id: parsed.data.courseId },
        select: { id: true },
      });
      if (!curso) return { ok: false, error: "Curso não encontrado." };
    }

    await prisma.clientStatusType.create({
      data: {
        description: parsed.data.description,
        courseId: parsed.data.courseId || null,
        active: parsed.data.active,
      },
    });

    revalidateSituacoes();
    return { ok: true, message: "Situação do cliente cadastrada." };
  } catch (e: any) {
    return { ok: false, error: e.message ?? "Erro ao cadastrar a situação do cliente." };
  }
}

/** Edita a descrição, o curso e a situação. */
export async function updateClientStatusAction(
  id: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requireAdmin();

    const parsed = situacaoSchema.safeParse({
      description: (formData.get("description") as string)?.trim() ?? "",
      courseId: (formData.get("courseId") as string) || "",
      active: formData.get("active") === "on" || formData.get("active") === "true",
    });

    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
    }

    if (colideComStatusPronto(parsed.data.description)) {
      return {
        ok: false,
        error: "Esta descrição já é um status do cliente. Escolha outro nome.",
      };
    }

    const atual = await prisma.clientStatusType.findUnique({
      where: { id },
      select: { id: true, description: true },
    });
    if (!atual) return { ok: false, error: "Situação do cliente não encontrada." };

    const duplicada = await prisma.clientStatusType.findUnique({
      where: { description: parsed.data.description },
      select: { id: true },
    });
    if (duplicada && duplicada.id !== id) {
      return { ok: false, error: "Já existe uma situação do cliente com essa descrição." };
    }

    if (parsed.data.courseId) {
      const curso = await prisma.course.findUnique({
        where: { id: parsed.data.courseId },
        select: { id: true },
      });
      if (!curso) return { ok: false, error: "Curso não encontrado." };
    }

    await prisma.clientStatusType.update({
      where: { id },
      data: {
        description: parsed.data.description,
        courseId: parsed.data.courseId || null,
        active: parsed.data.active,
      },
    });

    // Leads e follow-ups guardam o texto da situação: sincroniza o novo nome.
    if (atual.description !== parsed.data.description) {
      await prisma.lead.updateMany({
        where: { salesStatus: atual.description },
        data: { salesStatus: parsed.data.description },
      });
      await prisma.followup.updateMany({
        where: { salesStatus: atual.description },
        data: { salesStatus: parsed.data.description },
      });
    }

    revalidateSituacoes();
    return { ok: true, message: "Situação do cliente atualizada." };
  } catch (e: any) {
    return { ok: false, error: e.message ?? "Erro ao atualizar a situação do cliente." };
  }
}

/** Alterna a situação (Ativo / Inativo). */
export async function toggleClientStatusAction(
  id: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requireAdmin();

    const atual = await prisma.clientStatusType.findUnique({
      where: { id },
      select: { id: true, active: true, description: true },
    });
    if (!atual) return { ok: false, error: "Situação do cliente não encontrada." };

    const novoSituacao = formData.get("active") === "true" ? true : !atual.active;

    await prisma.clientStatusType.update({
      where: { id },
      data: { active: novoSituacao },
    });

    revalidateSituacoes();
    return {
      ok: true,
      message: `${atual.description} agora está ${novoSituacao ? "ativa" : "inativa"}.`,
    };
  } catch (e: any) {
    return { ok: false, error: e.message ?? "Erro ao alterar a situação." };
  }
}

/** Exclui a situação do cliente (só se não estiver em uso). */
export async function deleteClientStatusAction(
  id: string,
  _prev: ActionState,
  _formData: FormData
): Promise<ActionState> {
  try {
    await requireAdmin();

    const situacao = await prisma.clientStatusType.findUnique({
      where: { id },
      select: { id: true, description: true },
    });
    if (!situacao) return { ok: false, error: "Situação do cliente não encontrada." };

    const [emLeads, emFollowups] = await Promise.all([
      prisma.lead.count({ where: { salesStatus: situacao.description } }),
      prisma.followup.count({ where: { salesStatus: situacao.description } }),
    ]);

    const usos = emLeads + emFollowups;
    if (usos > 0) {
      return {
        ok: false,
        error: `Esta situação está em uso em ${usos} registro(s). Altere a situação para Inativo em vez de excluir.`,
      };
    }

    await prisma.clientStatusType.delete({ where: { id } });

    revalidateSituacoes();
    return { ok: true, message: "Situação do cliente excluída." };
  } catch (e: any) {
    return { ok: false, error: e.message ?? "Erro ao excluir a situação do cliente." };
  }
}
