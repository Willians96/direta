import { redirect } from "next/navigation";
import { ClipboardList } from "lucide-react";

export const dynamic = "force-dynamic";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, X } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { ClientStatusFormDialog } from "@/components/shared/registry/client-status-form-dialog";
import { RegistryRowActions } from "@/components/shared/registry/registry-row-actions";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import {
  createClientStatusAction,
  deleteClientStatusAction,
  toggleClientStatusAction,
  updateClientStatusAction,
} from "@/lib/actions/client-statuses";

/**
 * Administração › Situações do cliente — o "Cadastro de Situações Personalizadas"
 * que a cliente pediu.
 *
 * Uma situação criada aqui:
 *  - aparece para o vendedor escolher no "Status do cliente";
 *  - vira uma coluna no "Fechamento por curso" (painel de Captação).
 */
export default async function SituacoesClientePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; curso?: string }>;
}) {
  const session = await auth();
  const role = (session?.user as any)?.role as string | undefined;
  if (!session?.user) redirect("/login");
  if (role !== "ADMIN") redirect("/");

  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const cursoFiltro = params.curso ?? "";

  const [situacoes, cursos] = await Promise.all([
    prisma.clientStatusType.findMany({
      orderBy: [{ active: "desc" }, { description: "asc" }],
      include: { course: { select: { name: true } } },
    }),
    prisma.course.findMany({
      where: { status: "ATIVO" },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const filtradas = q
    ? situacoes.filter((s) => s.description.toLowerCase().includes(q.toLowerCase()))
    : situacoes;

  // Filtro "Utilizada em" (como na tela antiga da cliente):
  //  ""           → todas as situações
  //  "__todos__"  → só as que valem para todos os cursos
  //  "<courseId>" → só as restritas a aquele curso
  const filtradasPorCurso =
    cursoFiltro === "__todos__"
      ? filtradas.filter((s) => !s.courseId)
      : cursoFiltro === ""
      ? filtradas
      : filtradas.filter((s) => s.courseId === cursoFiltro);

  const total = situacoes.length;
  const ativas = situacoes.filter((s) => s.active).length;
  const inativas = total - ativas;

  // Quantos registros usam cada situação (lead + follow-up).
  const usos = await Promise.all(
    situacoes.map(async (s) => {
      const [leads, followups] = await Promise.all([
        prisma.lead.count({ where: { salesStatus: s.description } }),
        prisma.followup.count({ where: { salesStatus: s.description } }),
      ]);
      return { id: s.id, total: leads + followups };
    })
  );
  const usoPorId = new Map(usos.map((u) => [u.id, u.total]));

  return (
    <div>
      <PageHeader
        title="Situações do Cliente"
        description="Situações personalizadas do cliente — as ativas viram coluna no Fechamento por curso"
        icon={ClipboardList}
        action={
          <ClientStatusFormDialog
            cursos={cursos}
            createAction={createClientStatusAction}
            updateAction={updateClientStatusAction}
          />
        }
      />

      <div className="space-y-6 p-4 md:p-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">Total</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{total}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">Ativas</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-emerald-600">{ativas}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">Inativas</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-slate-400">{inativas}</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Situações cadastradas</CardTitle>
            <CardDescription>
              Situações inativas somem da lista de escolha do vendedor, mas os leads que
              já estão com elas continuam com a situação preenchida.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                name="q"
                defaultValue={q}
                placeholder="Buscar situação do cliente..."
                className="w-full sm:max-w-xs"
              />
              <select
                name="curso"
                defaultValue={cursoFiltro}
                aria-label="Utilizada em"
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm sm:w-auto"
              >
                <option value="">Utilizada em: todas</option>
                <option value="__todos__">Utilizada em: todos os cursos</option>
                {cursos.map((c) => (
                  <option key={c.id} value={c.id}>
                    Utilizada em: {c.name}
                  </option>
                ))}
              </select>
              <Button type="submit" size="sm" variant="outline">
                <Search className="mr-2 h-4 w-4" />
                Buscar
              </Button>
              {(q || cursoFiltro) && (
                <Button type="button" size="sm" variant="ghost" asChild>
                  <a href="/admin/situacoes-cliente">
                    <X className="mr-1 h-4 w-4" />
                    Limpar
                  </a>
                </Button>
              )}
            </form>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Utilizada em</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead className="text-right">Em uso</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtradasPorCurso.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-slate-500">
                      {q
                        ? "Nenhuma situação do cliente encontrada."
                        : "Nenhuma situação do cliente cadastrada."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filtradasPorCurso.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.description}</TableCell>
                      <TableCell className="text-sm text-slate-600">
                        {s.course?.name ?? "Todos os cursos"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={s.active ? "success" : "neutral"}>
                          {s.active ? "Ativo" : "Inativo"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right text-slate-600">
                        {usoPorId.get(s.id) ?? 0}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <ClientStatusFormDialog
                            cursos={cursos}
                            item={{
                              id: s.id,
                              description: s.description,
                              courseId: s.courseId,
                              active: s.active,
                            }}
                            createAction={createClientStatusAction}
                            updateAction={updateClientStatusAction}
                          />
                          <RegistryRowActions
                            id={s.id}
                            descricao={s.description}
                            ativa={s.active}
                            tipo="situação do cliente"
                            usos={usoPorId.get(s.id) ?? 0}
                            aoInativar="deixará de aparecer para o vendedor. Os leads que já estão com ela continuam com a situação preenchida."
                            toggleAction={toggleClientStatusAction}
                            deleteAction={deleteClientStatusAction}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
