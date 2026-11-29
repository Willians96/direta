"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

/**
 * Prioridades do lead — cadastro pedido pela cliente ("tudo que aparece no
 * painel precisa ter um campo de alteração"). Antes a lista era fixa no
 * código (Alta / Média / Baixa).
 *
 * As prioridades ativas alimentam o cadastro de lead, o filtro de prioridade
 * das listagens e a ficha do lead.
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

const prioridadeSchema = z.object({
  description: z
    .string()
    .min(2, "Informe a descrição da prioridade")
    .max(80, "Máximo de 80 caracteres"),
  active: z.boolean(),
});

function revalidatePrioridades() {
  revalidatePath("/admin/prioridades");
  revalidatePath("/captacao/leads");
  revalidatePath("/captacao/leads/novo");
  revalidatePath("/vendas/leads");
  revalidatePath(`/vendas/leads/[id]`);
  revalidatePath("/captacao");
}

/** Cria uma nova prioridade (vai para o fim da lista). */
export async function createPriorityAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requireAdmin();

    const parsed = prioridadeSchema.safeParse({
      description: (formData.get("description") as string)?.trim() ?? "",
      active: formData.get("active") === "on" || formData.get("active") === "true",
    });

    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
    }

    const duplicada = await prisma.leadPriorityType.findUnique({
      where: { description: parsed.data.description },
      select: { id: true },
    });
    if (duplicada) {
      return { ok: false, error: "Já existe uma prioridade com essa descrição." };
    }

    const ultima = await prisma.leadPriorityType.findFirst({
      orderBy: { position: "desc" },
      select: { position: true },
    });

    await prisma.leadPriorityType.create({
      data: {
        description: parsed.data.description,
        active: parsed.data.active,
        position: (ultima?.position ?? 0) + 1,
      },
    });

    revalidatePrioridades();
    return { ok: true, message: "Prioridade cadastrada." };
  } catch (e: any) {
    return { ok: false, error: e.message ?? "Erro ao cadastrar a prioridade." };
  }
}

/** Edita a descrição e a situação de uma prioridade. */
export async function updatePriorityAction(
  id: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requireAdmin();

    const parsed = prioridadeSchema.safeParse({
      description: (formData.get("description") as string)?.trim() ?? "",
      active: formData.get("active") === "on" || formData.get("active") === "true",
    });

    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
    }

    const atual = await prisma.leadPriorityType.findUnique({
      where: { id },
      select: { id: true, description: true },
    });
    if (!atual) return { ok: false, error: "Prioridade não encontrada." };

    const duplicada = await prisma.leadPriorityType.findUnique({
      where: { description: parsed.data.description },
      select: { id: true },
    });
    if (duplicada && duplicada.id !== id) {
      return { ok: false, error: "Já existe uma prioridade com essa descrição." };
    }

    await prisma.leadPriorityType.update({
      where: { id },
      data: {
        description: parsed.data.description,
        active: parsed.data.active,
      },
    });

    // Os leads guardam o texto da prioridade: sincroniza o novo nome.
    if (atual.description !== parsed.data.description) {
      await prisma.lead.updateMany({
        where: { priority: atual.description },
        data: { priority: parsed.data.description },
      });
    }

    revalidatePrioridades();
    return { ok: true, message: "Prioridade atualizada." };
  } catch (e: any) {
    return { ok: false, error: e.message ?? "Erro ao atualizar a prioridade." };
  }
}

/** Alterna a situação (Ativo / Inativo). */
export async function togglePriorityAction(
  id: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requireAdmin();

    const atual = await prisma.leadPriorityType.findUnique({
      where: { id },
      select: { id: true, active: true, description: true },
    });
    if (!atual) return { ok: false, error: "Prioridade não encontrada." };

    const novoSituacao = formData.get("active") === "true" ? true : !atual.active;

    await prisma.leadPriorityType.update({
      where: { id },
      data: { active: novoSituacao },
    });

    revalidatePrioridades();
    return {
      ok: true,
      message: `${atual.description} agora está ${novoSituacao ? "ativa" : "inativa"}.`,
    };
  } catch (e: any) {
    return { ok: false, error: e.message ?? "Erro ao alterar a situação." };
  }
}

/** Exclui a prioridade (só se não estiver em uso). */
export async function deletePriorityAction(
  id: string,
  _prev: ActionState,
  _formData: FormData
): Promise<ActionState> {
  try {
    await requireAdmin();

    const prioridade = await prisma.leadPriorityType.findUnique({
      where: { id },
      select: { id: true, description: true },
    });
    if (!prioridade) return { ok: false, error: "Prioridade não encontrada." };

    const usos = await prisma.lead.count({
      where: { priority: prioridade.description },
    });
    if (usos > 0) {
      return {
        ok: false,
        error: `Esta prioridade está em uso em ${usos} lead(s). Altere a situação para Inativo em vez de excluir.`,
      };
    }

    await prisma.leadPriorityType.delete({ where: { id } });

    revalidatePrioridades();
    return { ok: true, message: "Prioridade excluída." };
  } catch (e: any) {
    return { ok: false, error: e.message ?? "Erro ao excluir a prioridade." };
  }
}
