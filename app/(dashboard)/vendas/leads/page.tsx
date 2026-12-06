import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

import { UserPlus, Filter, Plus, ArrowUpDown, X, Phone, Mail } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/page-header";
import { SalesStatusBadge } from "@/components/shared/sales-status-badge";
import { PriorityBadge, StatusBadge } from "@/components/shared/status-badge";
import { formatPhone, formatDate } from "@/lib/utils";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LeadStatus } from "@prisma/client";
import { SALES_STATUS_OPTIONS } from "@/components/shared/sales-status-badge";
import { getSituacoesClienteAtivas, getPrioridadesAtivas } from "@/lib/registries-db";

// Status do funil (etapa do processo). Pedido da cliente: o painel do
// vendedor tem que permitir filtrar por esta dimensão, além do status do
// cliente (classificação do vendedor).
const FUNIL_STATUS_OPTIONS: { value: LeadStatus; label: string }[] = [
  { value: "NOVO", label: "Novo" },
  { value: "QUALIFICADO", label: "Qualificado" },
  { value: "PROPOSTA_ENVIADA", label: "Proposta enviada" },
  { value: "EM_NEGOCIACAO", label: "Em negociação" },
  { value: "AGUARDANDO_ANALISE", label: "Em análise" },
  { value: "DEVOLVIDA_AJUSTE", label: "Devolvida para ajuste" },
  { value: "APROVADA", label: "Aprovada (matrícula)" },
  { value: "PERDIDA", label: "Perdida" },
  { value: "QUARTO_CONTATO", label: "4º contato" },
  { value: "BLOQUEIOU", label: "Bloqueou contato" },
  { value: "CONCORRENTE", label: "Foi para concorrente" },
  { value: "FIN_SEM_RENDA", label: "Sem renda" },
  { value: "INATIVO", label: "Inativo" },
  { value: "QUARTO_CONTATO_INATIVO", label: "4º contato inativo" },
];

export default async function VendasLeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; salesStatus?: string; priority?: string; status?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const userId = (session.user as any).id as string;
  const role = (session.user as any).role as string;

  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const salesStatusFilter = params.salesStatus as string | undefined;
  const priorityFilter = params.priority || undefined;
  const statusFilter = FUNIL_STATUS_OPTIONS.some((o) => o.value === params.status)
    ? (params.status as LeadStatus)
    : undefined;

  const where: any = {
    // Admin vê todos; vendedor vê apenas os seus
    ...(role === "VENDAS" ? { assignedToId: userId } : {}),
  };
  if (q) {
    where.OR = [
      { fullName: { contains: q, mode: "insensitive" } },
      { phone: { contains: q.replace(/\D/g, "") } },
      { email: { contains: q, mode: "insensitive" } },
    ];
  }
  if (salesStatusFilter) where.salesStatus = salesStatusFilter;
  if (priorityFilter) where.priority = priorityFilter;
  if (statusFilter) where.status = statusFilter;

  const prioridades = await getPrioridadesAtivas();
  // A prioridade mais urgente é a 1ª do cadastro (o card "Alta" usa essa).
  const prioridadeAlta = prioridades[0]?.value ?? "Alta";

  const [leads, totalPorStatus, totalInativos, totalAlta, situacoesCliente] =
    await Promise.all([
      prisma.lead.findMany({
      where,
      include: {
        course: { select: { id: true, name: true } },
        followups: {
          orderBy: { occurredAt: "desc" },
          take: 1,
          select: { occurredAt: true },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 200,
    }),
    prisma.lead.groupBy({
      by: ["salesStatus"],
      where: role === "VENDAS" ? { assignedToId: userId } : {},
      _count: { _all: true },
    }),
    // Contador de leads inativos (etapa do funil), como no painel antigo.
    prisma.lead.count({
      where: {
        ...(role === "VENDAS" ? { assignedToId: userId } : {}),
        status: "INATIVO",
      },
    }),
    // Contador de leads de prioridade alta (o card precisa contar os de
    // prioridade Alta, e não o total de leads).
    prisma.lead.count({
      where: {
        ...(role === "VENDAS" ? { assignedToId: userId } : {}),
        priority: prioridadeAlta,
      },
    }),
    getSituacoesClienteAtivas(),
  ]);

  const statusCount = (s: string) =>
    totalPorStatus.find((g) => g.salesStatus === s)?._count._all ?? 0;

  // Conversão: matriculados ÷ total de leads (pedido da cliente em 05/12 —
  // "um aba onde mostra a conversão de total leads x matriculados").
  const totalLeads = totalPorStatus.reduce((acc, g) => acc + g._count._all, 0);
  const totalMatriculados = statusCount("MATRICULADO");
  const conversao =
    totalLeads > 0 ? Math.round((totalMatriculados / totalLeads) * 100) : 0;

  // Ordena pela ordem do cadastro de prioridades (a 1ª é a mais urgente).
  const ordemPrioridade = new Map(prioridades.map((p, i) => [p.value, i]));
  const leadsOrdenados = [...leads].sort((a, b) => {
    const pa = ordemPrioridade.get(a.priority) ?? 99;
    const pb = ordemPrioridade.get(b.priority) ?? 99;
    if (pa !== pb) return pa - pb;
    return b.updatedAt.getTime() - a.updatedAt.getTime();
  });

  const hasFilters = !!(q || salesStatusFilter || priorityFilter || statusFilter);

  return (
    <div>
      <PageHeader
        title="Leads Atribuídos"
        description="Todos os leads do seu funil"
        icon={UserPlus}
        action={
          <Button asChild>
            <Link href="/captacao/leads/novo">
              <Plus className="mr-2 h-4 w-4" />
              Novo lead
            </Link>
          </Button>
        }
      />

      <div className="space-y-4 p-4 md:p-6">
        {/* Mini KPIs por Status do cliente.
            O card "Oportunidade" não aparece para o vendedor (pedido da cliente
            em 05/12 — "LEADS ATRIBUIDOS ACESSO VENDEDOR"): para o vendedor a
            faixa fica com 7 cards, para o ADMIN com 8. */}
        <div
          className={`grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 ${
            role === "VENDAS" ? "xl:grid-cols-7" : "xl:grid-cols-8"
          }`}
        >
          <Link
            href="/vendas/leads"
            className="rounded-md border bg-white p-3 text-center transition-colors hover:border-direta-orange"
          >
            <div className="text-xs uppercase text-slate-500">Todos</div>
            <div className="text-xl font-bold text-slate-700">{totalLeads}</div>
          </Link>
          <Link
            href="/vendas/leads?salesStatus=NEGOCIANDO"
            className="rounded-md border bg-white p-3 text-center transition-colors hover:border-direta-orange"
          >
            <div className="text-xs uppercase text-slate-500">Negociando</div>
            <div className="text-xl font-bold text-amber-600">{statusCount("NEGOCIANDO")}</div>
          </Link>
          <Link
            href="/vendas/leads?salesStatus=RETORNAR"
            className="rounded-md border bg-white p-3 text-center transition-colors hover:border-direta-orange"
          >
            <div className="text-xs uppercase text-slate-500">Retornar</div>
            <div className="text-xl font-bold text-sky-600">{statusCount("RETORNAR")}</div>
          </Link>
          {role !== "VENDAS" && (
            <Link
              href="/vendas/leads?salesStatus=OPORTUNIDADE_VENDAS"
              className="rounded-md border bg-white p-3 text-center transition-colors hover:border-direta-orange"
            >
              <div className="text-xs uppercase text-slate-500">Oportunidade</div>
              <div className="text-xl font-bold text-direta-orange">
                {statusCount("OPORTUNIDADE_VENDAS")}
              </div>
            </Link>
          )}
          <Link
            href="/vendas/leads?salesStatus=MATRICULADO"
            className="rounded-md border bg-white p-3 text-center transition-colors hover:border-emerald-400"
          >
            <div className="text-xs uppercase text-slate-500">Matriculado</div>
            <div className="text-xl font-bold text-emerald-600">{statusCount("MATRICULADO")}</div>
          </Link>
          <Link
            href="/vendas/leads?status=INATIVO"
            className="rounded-md border bg-white p-3 text-center transition-colors hover:border-slate-400"
          >
            <div className="text-xs uppercase text-slate-500">Inativos</div>
            <div className="text-xl font-bold text-slate-500">{totalInativos}</div>
          </Link>
          <Link
            href={`/vendas/leads?priority=${encodeURIComponent(prioridadeAlta)}`}
            className="rounded-md border bg-white p-3 text-center transition-colors hover:border-red-400"
          >
            <div className="text-xs uppercase text-slate-500">🔥 Alta</div>
            <div className="text-xl font-bold text-red-600">{totalAlta}</div>
          </Link>
          {/* Conversão: total de leads x matriculados (7/30 = 23%) */}
          <Link
            href="/vendas/leads?salesStatus=MATRICULADO"
            className="rounded-md border bg-white p-3 text-center transition-colors hover:border-emerald-400"
            title={`${totalMatriculados} matriculados de ${totalLeads} leads = ${conversao}% de conversão`}
          >
            <div className="text-xs uppercase text-slate-500">Conversão</div>
            <div className="text-xl font-bold text-emerald-600">{conversao}%</div>
            <div className="text-[10px] text-slate-500">
              {totalMatriculados} de {totalLeads} leads
            </div>
          </Link>
        </div>

        {/* Filtros */}
        <Card>
          <CardContent className="p-4">
            <form className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Input
                name="q"
                defaultValue={q}
                placeholder="Buscar por nome, telefone, e-mail..."
                className="w-full sm:max-w-sm"
              />
              <select
                name="status"
                defaultValue={statusFilter ?? ""}
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm sm:w-auto"
              >
                <option value="">Todos os status do funil</option>
                {FUNIL_STATUS_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              <select
                name="salesStatus"
                defaultValue={salesStatusFilter ?? ""}
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm sm:w-auto"
              >
                <option value="">Todos os Status do cliente</option>
                {SALES_STATUS_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
                {situacoesCliente.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              <select
                name="priority"
                defaultValue={priorityFilter ?? ""}
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm sm:w-auto"
              >
                <option value="">Todas as prioridades</option>
                {prioridades.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
              <Button type="submit" size="sm">
                <Filter className="mr-2 h-4 w-4" />
                Filtrar
              </Button>
              {hasFilters && (
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/vendas/leads">
                    <X className="mr-1 h-4 w-4" />
                    Limpar
                  </Link>
                </Button>
              )}
            </form>
          </CardContent>
        </Card>

        {/* Tabela */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{leads.length} leads</CardTitle>
            <CardDescription>
              Status do cliente é a classificação feita por você; Funil é a etapa do
              processo em que o lead está
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {leads.length === 0 ? (
              <div className="rounded-md border border-dashed p-12 text-center text-sm text-slate-500">
                {hasFilters
                  ? "Nenhum lead corresponde aos filtros aplicados"
                  : "Nenhum lead atribuído a você ainda"}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-sm">
                  <thead>
                    <tr className="border-b bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                      <th className="px-3 py-3 md:px-6">Nome</th>
                      <th className="px-3 py-3 md:px-6">Status do cliente</th>
                      <th className="px-3 py-3 md:px-6">Funil</th>
                      <th className="px-3 py-3 md:px-6">Prioridade</th>
                      <th className="px-3 py-3 md:px-6">Telefones</th>
                      <th className="px-3 py-3 md:px-6">Curso</th>
                      <th className="px-3 py-3 md:px-6">Último contato</th>
                      <th className="px-3 py-3 md:px-6"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {leadsOrdenados.map((lead) => (
                      <tr key={lead.id} className="hover:bg-slate-50">
                        <td className="px-3 py-3 md:px-6">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 text-xs font-semibold text-white">
                              {lead.fullName.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                            </div>
                            <div>
                              <div className="font-medium text-slate-900">{lead.fullName}</div>
                              {lead.source && (
                                <div className="text-[10px] text-slate-400">
                                  Fonte: {lead.source}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 md:px-6">
                          <SalesStatusBadge status={lead.salesStatus} />
                        </td>
                        <td className="px-3 py-3 md:px-6">
                          <StatusBadge status={lead.status} />
                        </td>
                        <td className="px-3 py-3 md:px-6">
                          <PriorityBadge priority={lead.priority} />
                        </td>
                        <td className="px-3 py-3 md:px-6">
                          <div className="flex items-center gap-1 text-xs text-slate-600">
                            <Phone className="h-3 w-3" />
                            {formatPhone(lead.phone)}
                          </div>
                          {lead.phone2 && (
                            <div className="mt-0.5 text-[10px] text-slate-400">
                              {formatPhone(lead.phone2)}
                            </div>
                          )}
                          {lead.phone3 && (
                            <div className="mt-0.5 text-[10px] text-slate-400">
                              {formatPhone(lead.phone3)}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 md:px-6 text-slate-600">{lead.course?.name ?? "—"}</td>
                        <td className="px-3 py-3 md:px-6 text-slate-500">
                          {lead.followups[0]
                            ? formatDate(lead.followups[0].occurredAt)
                            : "—"}
                        </td>
                        <td className="px-3 py-3 md:px-6 text-right">
                          <Button variant="ghost" size="sm" asChild>
                            <Link href={`/vendas/leads/${lead.id}`}>Abrir</Link>
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
