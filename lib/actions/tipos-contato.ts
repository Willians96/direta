"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

/**
 * Tipos de contato do follow-up — cadastro pedido pela cliente ("tudo que
 * aparece no painel precisa ter um campo de alteração"). Antes os canais eram
 * fixos no código (Ligação, WhatsApp, E-mail, Reunião, Visita, Outro).
 *
 * Os tipos ativos alimentam o registro de follow-up do vendedor.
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

const tipoSchema = z.object({
  description: z
    .string()
    .min(2, "Informe a descrição do tipo de contato")
    .max(80, "Máximo de 80 caracteres"),
  active: z.boolean(),
});

function revalidateTipos() {
  revalidatePath("/admin/tipos-contato");
  revalidatePath(`/vendas/leads/[id]`);
  revalidatePath("/captacao/leads");
  revalidatePath("/vendas");
  revalidatePath("/captacao");
}

/** Cria um novo tipo de contato (vai para o fim da lista). */
export async function createContactTypeAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requireAdmin();

    const parsed = tipoSchema.safeParse({
      description: (formData.get("description") as string)?.trim() ?? "",
      active: formData.get("active") === "on" || formData.get("active") === "true",
    });

    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
    }

    const duplicado = await prisma.contactType.findUnique({
      where: { description: parsed.data.description },
      select: { id: true },
    });
    if (duplicado) {
      return { ok: false, error: "Já existe um tipo de contato com essa descrição." };
    }

    const ultimo = await prisma.contactType.findFirst({
      orderBy: { position: "desc" },
      select: { position: true },
    });

    await prisma.contactType.create({
      data: {
        description: parsed.data.description,
        active: parsed.data.active,
        position: (ultimo?.position ?? 0) + 1,
      },
    });

    revalidateTipos();
    return { ok: true, message: "Tipo de contato cadastrado." };
  } catch (e: any) {
    return { ok: false, error: e.message ?? "Erro ao cadastrar o tipo de contato." };
  }
}

/** Edita a descrição e a situação de um tipo de contato. */
export async function updateContactTypeAction(
  id: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requireAdmin();

    const parsed = tipoSchema.safeParse({
      description: (formData.get("description") as string)?.trim() ?? "",
      active: formData.get("active") === "on" || formData.get("active") === "true",
    });

    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
    }

    const atual = await prisma.contactType.findUnique({
      where: { id },
      select: { id: true, description: true },
    });
    if (!atual) return { ok: false, error: "Tipo de contato não encontrado." };

    const duplicado = await prisma.contactType.findUnique({
      where: { description: parsed.data.description },
      select: { id: true },
    });
    if (duplicado && duplicado.id !== id) {
      return { ok: false, error: "Já existe um tipo de contato com essa descrição." };
    }

    await prisma.contactType.update({
      where: { id },
      data: {
        description: parsed.data.description,
        active: parsed.data.active,
      },
    });

    // Os follow-ups guardam o texto do tipo: sincroniza o novo nome.
    if (atual.description !== parsed.data.description) {
      await prisma.followup.updateMany({
        where: { type: atual.description },
        data: { type: parsed.data.description },
      });
    }

    revalidateTipos();
    return { ok: true, message: "Tipo de contato atualizado." };
  } catch (e: any) {
    return { ok: false, error: e.message ?? "Erro ao atualizar o tipo de contato." };
  }
}

/** Alterna a situação (Ativo / Inativo). */
export async function toggleContactTypeAction(
  id: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requireAdmin();

    const atual = await prisma.contactType.findUnique({
      where: { id },
      select: { id: true, active: true, description: true },
    });
    if (!atual) return { ok: false, error: "Tipo de contato não encontrado." };

    const novoSituacao = formData.get("active") === "true" ? true : !atual.active;

    await prisma.contactType.update({
      where: { id },
      data: { active: novoSituacao },
    });

    revalidateTipos();
    return {
      ok: true,
      message: `${atual.description} agora está ${novoSituacao ? "ativo" : "inativo"}.`,
    };
  } catch (e: any) {
    return { ok: false, error: e.message ?? "Erro ao alterar a situação." };
  }
}

/** Exclui o tipo de contato (só se não estiver em uso). */
export async function deleteContactTypeAction(
  id: string,
  _prev: ActionState,
  _formData: FormData
): Promise<ActionState> {
  try {
    await requireAdmin();

    const tipo = await prisma.contactType.findUnique({
      where: { id },
      select: { id: true, description: true },
    });
    if (!tipo) return { ok: false, error: "Tipo de contato não encontrado." };

    const usos = await prisma.followup.count({
      where: { type: tipo.description },
    });
    if (usos > 0) {
      return {
        ok: false,
        error: `Este tipo de contato está em uso em ${usos} follow-up(s). Altere a situação para Inativo em vez de excluir.`,
      };
    }

    await prisma.contactType.delete({ where: { id } });

    revalidateTipos();
    return { ok: true, message: "Tipo de contato excluído." };
  } catch (e: any) {
    return { ok: false, error: e.message ?? "Erro ao excluir o tipo de contato." };
  }
}
