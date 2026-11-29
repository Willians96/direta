import { redirect } from "next/navigation";
import { Flag } from "lucide-react";

export const dynamic = "force-dynamic";

import { RegistryAdminPage } from "@/components/shared/registry/registry-admin-page";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import {
  createPriorityAction,
  deletePriorityAction,
  togglePriorityAction,
  updatePriorityAction,
} from "@/lib/actions/prioridades";

/**
 * Administração › Prioridades — cadastro pedido pela cliente ("tudo que
 * aparece no painel precisa ter um campo de alteração"). Antes a prioridade
 * do lead era uma lista fixa no código (Alta / Média / Baixa).
 */
export default async function PrioridadesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await auth();
  const role = (session?.user as any)?.role as string | undefined;
  if (!session?.user) redirect("/login");
  if (role !== "ADMIN") redirect("/");

  const params = await searchParams;
  const q = (params.q ?? "").trim();

  const prioridades = await prisma.leadPriorityType.findMany({
    orderBy: [{ position: "asc" }, { description: "asc" }],
  });

  const filtradas = q
    ? prioridades.filter((p) => p.description.toLowerCase().includes(q.toLowerCase()))
    : prioridades;

  const total = prioridades.length;
  const ativas = prioridades.filter((p) => p.active).length;
  const inativas = total - ativas;

  // Quantos leads usam cada prioridade.
  const usos = await Promise.all(
    prioridades.map(async (p) => {
      const usos = await prisma.lead.count({ where: { priority: p.description } });
      return { id: p.id, total: usos };
    })
  );
  const usoPorId = Object.fromEntries(usos.map((u) => [u.id, u.total]));

  return (
    <RegistryAdminPage
      titulo="Prioridades"
      descricao="Prioridade do lead — as ativas aparecem no cadastro do cliente, nos filtros e na ficha do lead"
      descricaoLista="Prioridades inativas somem do cadastro do cliente, mas os leads que já as usam continuam com o valor gravado."
      icon={Flag}
      buscaPath="/admin/prioridades"
      q={q}
      itens={filtradas.map((p) => ({
        id: p.id,
        description: p.description,
        active: p.active,
      }))}
      usoPorId={usoPorId}
      total={total}
      ativas={ativas}
      inativas={inativas}
      fieldLabel="Descrição"
      placeholder="Ex: Urgente"
      triggerLabel="Nova prioridade"
      createTitle="Nova prioridade"
      editTitle="Editar prioridade"
      dialogDescription="As prioridades ativas aparecem no cadastro do cliente e nos filtros das listagens."
      tipo="prioridade"
      aoInativar="deixará de aparecer no cadastro do cliente e nos filtros. Os leads que já a usam continuam como estão."
      createAction={createPriorityAction}
      updateAction={updatePriorityAction}
      toggleAction={togglePriorityAction}
      deleteAction={deletePriorityAction}
    />
  );
}
