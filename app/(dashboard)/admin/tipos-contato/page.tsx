import { redirect } from "next/navigation";
import { PhoneCall } from "lucide-react";

export const dynamic = "force-dynamic";

import { RegistryAdminPage } from "@/components/shared/registry/registry-admin-page";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import {
  createContactTypeAction,
  deleteContactTypeAction,
  toggleContactTypeAction,
  updateContactTypeAction,
} from "@/lib/actions/tipos-contato";

/**
 * Administração › Tipos de contato — cadastro pedido pela cliente ("tudo que
 * aparece no painel precisa ter um campo de alteração"). Antes os canais de
 * contato do follow-up eram fixos no código.
 */
export default async function TiposContatoPage({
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

  const tipos = await prisma.contactType.findMany({
    orderBy: [{ position: "asc" }, { description: "asc" }],
  });

  const filtrados = q
    ? tipos.filter((t) => t.description.toLowerCase().includes(q.toLowerCase()))
    : tipos;

  const total = tipos.length;
  const ativos = tipos.filter((t) => t.active).length;
  const inativos = total - ativos;

  // Quantos follow-ups usam cada tipo.
  const usos = await Promise.all(
    tipos.map(async (t) => {
      const usos = await prisma.followup.count({ where: { type: t.description } });
      return { id: t.id, total: usos };
    })
  );
  const usoPorId = Object.fromEntries(usos.map((u) => [u.id, u.total]));

  return (
    <RegistryAdminPage
      titulo="Tipos de contato"
      descricao="Canais de contato do follow-up — os ativos aparecem no registro de contato do vendedor"
      descricaoLista="Tipos inativos somem do registro de follow-up, mas o histórico já registrado continua como está."
      icon={PhoneCall}
      buscaPath="/admin/tipos-contato"
      q={q}
      itens={filtrados.map((t) => ({
        id: t.id,
        description: t.description,
        active: t.active,
      }))}
      usoPorId={usoPorId}
      total={total}
      ativas={ativos}
      inativas={inativos}
      fieldLabel="Descrição"
      placeholder="Ex: Telegram"
      triggerLabel="Novo tipo de contato"
      createTitle="Novo tipo de contato"
      editTitle="Editar tipo de contato"
      dialogDescription="Os tipos ativos aparecem no registro de follow-up ( Registrar Follow-up )."
      tipo="tipo de contato"
      aoInativar="deixará de aparecer no registro de follow-up. Os follow-ups já registrados continuam como estão."
      createAction={createContactTypeAction}
      updateAction={updateContactTypeAction}
      toggleAction={toggleContactTypeAction}
      deleteAction={deleteContactTypeAction}
    />
  );
}
