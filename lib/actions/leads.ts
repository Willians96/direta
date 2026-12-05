"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { LeadStatus } from "@prisma/client";
import { statusClienteValido } from "@/lib/registries-db";
import {
  createLeadSchema,
  updateSalesStatusSchema,
  assignLeadSchema,
  updateLeadContactSchema,
  updateLeadSchema,
  type CreateLeadInput,
} from "@/lib/validators/lead";

/**
 * Sprint 14 — Ações de Lead (ajustes da cliente).
 */

async function requireActor() {
  const session = await auth();
  if (!session?.user) throw new Error("Não autenticado");
  return session.user as {
    id: string;
    role: "ADMIN" | "CAPTACAO" | "VENDAS" | "RECEPCAO";
    name: string;
  };
}

/** Quem pode cadastrar lead: ADMIN, CAPTACAO e VENDAS. */
export async function createLeadAction(raw: CreateLeadInput) {
  const actor = await requireActor();
  if (actor.role === "RECEPCAO") {
    throw new Error("Recepção não cadastra leads");
  }

  const data = createLeadSchema.parse(raw);

  // Status do cliente: um dos prontos ou uma situação personalizada ativa.
  const statusEscolhido = data.salesStatus || "NEGOCIANDO";
  if (!(await statusClienteValido(statusEscolhido, data.courseId || null))) {
    throw new Error(
      "Status do cliente inválido. Cadastre a situação em Administração › Situações do cliente."
    );
  }

  // Fonte (forma de conhecimento): quando vem do cadastro de Fontes, o
  // registro guarda o vínculo (sourceId) e o nome da forma (source).
  const fonte = data.sourceId
    ? await prisma.leadSource.findUnique({
        where: { id: data.sourceId },
        select: { id: true, description: true },
      })
    : null;
  const fonteDescricao = fonte?.description ?? (data.source || null);

  const lead = await prisma.lead.create({
    data: {
      fullName: data.fullName,
      phone: data.phone,
      email: data.email || null,
      cpf: data.cpf || null,
      courseId: data.courseId || null,
      campaignId: data.campaignId || null,
      assignedToId: data.assignedToId || null,
      source: fonteDescricao,
      sourceId: fonte?.id ?? null,
      priority: data.priority || "Média",
      salesStatus: statusEscolhido,
      notes: data.notes || null,
      createdById: actor.id,
    },
  });

  await prisma.enrollmentAudit.create({
    data: {
      leadId: lead.id,
      action: "LEAD_CREATED",
      actorId: actor.id,
      targetType: "Lead",
      targetId: lead.id,
      details: `Lead criado — fonte: ${fonteDescricao || "não informada"}; Status do cliente: ${data.salesStatus}`,
    },
  });

  revalidatePath("/captacao/leads");
  revalidatePath("/vendas/leads");
  revalidatePath("/captacao");
  revalidatePath("/admin");

  return { ok: true, id: lead.id };
}

/** Atualiza o "Status do cliente" (classificação do vendedor). */
export async function updateSalesStatusAction(raw: {
  leadId: string;
  salesStatus: string;
}) {
  const actor = await requireActor();
  const data = updateSalesStatusSchema.parse(raw);

  const lead = await prisma.lead.findUnique({
    where: { id: data.leadId },
    select: { id: true, assignedToId: true, fullName: true, courseId: true },
  });
  if (!lead) throw new Error("Lead não encontrado");
  if (actor.role === "VENDAS" && lead.assignedToId !== actor.id) {
    throw new Error("Sem permissão para alterar este lead");
  }

  // Status pronto ou situação personalizada ativa (validada no servidor).
  if (!(await statusClienteValido(data.salesStatus, lead.courseId))) {
    throw new Error(
      "Status do cliente inválido. Cadastre a situação em Administração › Situações do cliente."
    );
  }

  await prisma.lead.update({
    where: { id: data.leadId },
    data: { salesStatus: data.salesStatus },
  });

  await prisma.enrollmentAudit.create({
    data: {
      leadId: data.leadId,
      action: "LEAD_STATUS_CHANGED",
      actorId: actor.id,
      targetType: "Lead",
      targetId: data.leadId,
      details: `Status do cliente alterado para ${data.salesStatus}`,
    },
  });

  revalidatePath(`/vendas/leads/${data.leadId}`);
  revalidatePath(`/captacao/leads/${data.leadId}`);
  revalidatePath("/vendas/leads");
  revalidatePath("/captacao/leads");
  revalidatePath("/vendas");
  revalidatePath("/vendas/alertas");
  revalidatePath("/admin");

  return { ok: true };
}

/**
 * Atualiza o cadastro do lead depois de cadastrado — botão "Editar" da tela
 * do lead (documento "CADASTRO LEAD" e "CRIAR BOTOES DE ALTERAÇÃO", 29/11).
 *
 * ADMIN e CAPTAÇÃO alteram qualquer lead; VENDAS só os seus.
 */
export async function updateLeadAction(
  leadId: string,
  formData: FormData
): Promise<{ ok: boolean; error?: string; message?: string }> {
  try {
    const actor = await requireActor();
    if (actor.role === "RECEPCAO") {
      return { ok: false, error: "Recepção não altera cadastro de lead." };
    }

    const raw = {
      fullName: (formData.get("fullName") as string) || "",
      phone: (formData.get("phone") as string) || "",
      email: (formData.get("email") as string) || "",
      cpf: (formData.get("cpf") as string) || "",
      status: (formData.get("status") as string) || "NOVO",
      salesStatus: (formData.get("salesStatus") as string) || "",
      priority: (formData.get("priority") as string) || "Média",
      courseId: (formData.get("courseId") as string) || "",
      campaignId: (formData.get("campaignId") as string) || "",
      assignedToId: (formData.get("assignedToId") as string) || "",
      sourceId: (formData.get("sourceId") as string) || "",
      notes: (formData.get("notes") as string) || "",
    };

    const parsed = updateLeadSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Dados inválidos.",
      };
    }
    const data = parsed.data;

    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      select: { id: true, assignedToId: true, courseId: true },
    });
    if (!lead) return { ok: false, error: "Lead não encontrado." };
    if (actor.role === "VENDAS" && lead.assignedToId !== actor.id) {
      return { ok: false, error: "Sem permissão para alterar este lead." };
    }

    // Status do cliente: um dos prontos ou uma situação personalizada ativa
    // (validada contra o curso escolhido).
    const statusEscolhido = data.salesStatus || "NEGOCIANDO";
    if (!(await statusClienteValido(statusEscolhido, data.courseId || null))) {
      return {
        ok: false,
        error:
          "Status do cliente inválido. Cadastre a situação em Administração › Situações do cliente.",
      };
    }

    // Fonte (forma de conhecimento): vínculo + nome da forma.
    const fonte = data.sourceId
      ? await prisma.leadSource.findUnique({
          where: { id: data.sourceId },
          select: { id: true, description: true },
        })
      : null;

    // Confere os vínculos (ids vindos de outros cadastros) para devolver
    // uma mensagem clara em vez de erro de chave estrangeira.
    const [curso, campanha, vendedor] = await Promise.all([
      data.courseId
        ? prisma.course.findUnique({
            where: { id: data.courseId },
            select: { id: true },
          })
        : null,
      data.campaignId
        ? prisma.campaign.findUnique({
            where: { id: data.campaignId },
            select: { id: true },
          })
        : null,
      data.assignedToId
        ? prisma.user.findFirst({
            where: { id: data.assignedToId, role: "VENDAS" },
            select: { id: true },
          })
        : null,
    ]);
    if (data.courseId && !curso) {
      return { ok: false, error: "Curso de interesse não encontrado." };
    }
    if (data.campaignId && !campanha) {
      return { ok: false, error: "Campanha não encontrada." };
    }
    if (data.assignedToId && !vendedor) {
      return { ok: false, error: "Vendedor não encontrado." };
    }
    if (data.sourceId && !fonte) {
      return { ok: false, error: "Fonte não encontrada." };
    }

    // Vendedor não altera a atribuição do lead (só ADMIN/CAPTAÇÃO redistribuem).
    const assignedToId =
      actor.role === "VENDAS" ? lead.assignedToId : data.assignedToId || null;

    await prisma.lead.update({
      where: { id: leadId },
      data: {
        fullName: data.fullName,
        phone: data.phone,
        email: data.email || null,
        cpf: data.cpf || null,
        status: data.status as LeadStatus,
        salesStatus: statusEscolhido,
        priority: data.priority || "Média",
        courseId: data.courseId || null,
        campaignId: data.campaignId || null,
        assignedToId,
        source: fonte?.description ?? null,
        sourceId: fonte?.id ?? null,
        notes: data.notes || null,
      },
    });

    await prisma.enrollmentAudit.create({
      data: {
        leadId,
        action: "LEAD_UPDATED",
        actorId: actor.id,
        targetType: "Lead",
        targetId: leadId,
        details: `Cadastro do lead alterado: ${data.fullName}`,
      },
    });

    revalidatePath(`/vendas/leads/${leadId}`);
    revalidatePath(`/captacao/leads/${leadId}`);
    revalidatePath("/vendas/leads");
    revalidatePath("/captacao/leads");
    revalidatePath("/captacao");
    revalidatePath("/vendas");

    return { ok: true, message: "Lead atualizado com sucesso!" };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? "Erro ao atualizar o lead." };
  }
}

/**
 * Atribui (ou reatribui) um lead a um vendedor. */
export async function assignLeadAction(raw: { assignedToId: string }) {
  const actor = await requireActor();
  if (actor.role !== "ADMIN" && actor.role !== "CAPTACAO") {
    throw new Error("Apenas ADMIN e CAPTAÇÃO atribuem leads");
  }
  const data = assignLeadSchema.parse(raw);

  await prisma.enrollmentAudit.create({
    data: {
      action: "LEAD_ASSIGNED",
      actorId: actor.id,
      targetType: "User",
      targetId: data.assignedToId,
      details: "Lead atribuído a vendedor",
    },
  });

  revalidatePath("/captacao/leads");
  revalidatePath("/vendas/leads");
  revalidatePath("/captacao");
  revalidatePath("/admin");

  return { ok: true };
}

/** Atualiza fonte e prioridade do lead. */
export async function updateLeadContactAction(raw: {
  leadId: string;
  source?: string;
  priority?: string;
}) {
  const actor = await requireActor();
  const data = updateLeadContactSchema.parse(raw);

  const lead = await prisma.lead.findUnique({
    where: { id: data.leadId },
    select: { id: true, assignedToId: true },
  });
  if (!lead) throw new Error("Lead não encontrado");
  if (actor.role === "VENDAS" && lead.assignedToId !== actor.id) {
    throw new Error("Sem permissão para alterar este lead");
  }

  await prisma.lead.update({
    where: { id: data.leadId },
    data: {
      source: data.source || null,
      priority: data.priority || "Média",
    },
  });

  revalidatePath(`/vendas/leads/${data.leadId}`);
  revalidatePath(`/captacao/leads/${data.leadId}`);
  revalidatePath("/captacao/leads");
  revalidatePath("/vendas/leads");

  return { ok: true };
}

/**
 * Atribui um lead a um vendedor via Server Action com redirect.
 * Usado pelo formulário de cadastro de lead.
 */
export async function createLeadAndRedirect(formData: FormData) {
  const raw = {
    fullName: (formData.get("fullName") as string) || "",
    phone: (formData.get("phone") as string) || "",
    email: (formData.get("email") as string) || "",
    cpf: (formData.get("cpf") as string) || "",
    courseId: (formData.get("courseId") as string) || "",
    campaignId: (formData.get("campaignId") as string) || "",
    assignedToId: (formData.get("assignedToId") as string) || "",
    sourceId: (formData.get("sourceId") as string) || "",
    source: (formData.get("source") as string) || "",
    priority: (formData.get("priority") as string) || "Média",
    salesStatus: (formData.get("salesStatus") as string) || "NEGOCIANDO",
    notes: (formData.get("notes") as string) || "",
  };

  try {
    const result = await createLeadAction(raw as CreateLeadInput);
    // Onde o cadastro leva depois de salvar (Sprint 29):
    //   - ADMIN: abre a ficha do lead (lá fica o botão "Editar lead");
    //   - CAPTAÇÃO: volta para a lista do cadastro — a área /vendas é restrita
    //     a ADMIN/VENDAS, então a Captação seria expulsa da tela e ficaria sem
    //     ver (nem poder alterar) o lead que acabou de cadastrar.
    const actor = await auth();
    const role = (actor?.user as any)?.role as string | undefined;
    if (role === "ADMIN") {
      redirect(`/vendas/leads/${result.id}`);
    }
    redirect(`/captacao/leads?cadastrado=${result.id}`);
  } catch (e: any) {
    // Erro de validação (ex.: situação restrita a outro curso) volta ao
    // formulário com a mensagem, em vez de derrubar a tela.
    if (typeof e?.digest === "string" && e.digest.startsWith("NEXT_REDIRECT")) {
      throw e;
    }
    redirect(`/captacao/leads/novo?erro=${encodeURIComponent(e?.message ?? "Erro ao cadastrar o lead")}`);
  }
}
