import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Search, X, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { RegistryFormDialog, type RegistryActionState } from "./registry-form-dialog";
import { RegistryRowActions } from "./registry-row-actions";

/**
 * Tela genérica dos cadastros simples (Descrição + Situação Ativo/Inativo +
 * contagem de uso + busca). Usada por Formas de pagamento, Situações de turma,
 * Prioridades e Tipos de contato.
 */

export type RegistryAdminItem = {
  id: string;
  description: string;
  active: boolean;
};

type RegistryAction = (
  prev: RegistryActionState,
  formData: FormData
) => Promise<RegistryActionState>;

type RegistryActionComId = (
  id: string,
  prev: RegistryActionState,
  formData: FormData
) => Promise<RegistryActionState>;

export function RegistryAdminPage({
  titulo,
  descricao,
  descricaoLista,
  icon,
  buscaPath,
  q,
  itens,
  usoPorId,
  total,
  ativas,
  inativas,
  fieldLabel,
  placeholder,
  triggerLabel,
  createTitle,
  editTitle,
  dialogDescription,
  tipo,
  aoInativar,
  createAction,
  updateAction,
  toggleAction,
  deleteAction,
}: {
  titulo: string;
  descricao: string;
  descricaoLista: string;
  icon: LucideIcon;
  buscaPath: string;
  q: string;
  itens: RegistryAdminItem[];
  usoPorId: Record<string, number>;
  total: number;
  ativas: number;
  inativas: number;
  fieldLabel: string;
  placeholder: string;
  triggerLabel: string;
  createTitle: string;
  editTitle: string;
  dialogDescription: string;
  /** Texto do item nas mensagens (ex.: "prioridade"). */
  tipo: string;
  /** Frase que explica o que acontece ao inativar. */
  aoInativar: string;
  createAction: RegistryAction;
  updateAction: RegistryActionComId;
  toggleAction: RegistryActionComId;
  deleteAction: RegistryActionComId;
}) {
  const dialogProps = {
    createTitle,
    editTitle,
    description: dialogDescription,
    triggerLabel,
    fieldLabel,
    placeholder,
    createAction,
    updateAction,
  };

  return (
    <div>
      <PageHeader
        title={titulo}
        description={descricao}
        icon={icon}
        action={<RegistryFormDialog {...dialogProps} />}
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
            <CardTitle>{titulo} cadastradas</CardTitle>
            <CardDescription>{descricaoLista}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                name="q"
                defaultValue={q}
                placeholder={`Buscar ${tipo}...`}
                className="w-full sm:max-w-xs"
              />
              <Button type="submit" size="sm" variant="outline">
                <Search className="mr-2 h-4 w-4" />
                Buscar
              </Button>
              {q && (
                <Button type="button" size="sm" variant="ghost" asChild>
                  <a href={buscaPath}>
                    <X className="mr-1 h-4 w-4" />
                    Limpar
                  </a>
                </Button>
              )}
            </form>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{fieldLabel}</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead className="text-right">Em uso</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {itens.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-slate-500">
                      {q
                        ? `Nenhum ${tipo} encontrado.`
                        : `Nenhum ${tipo} cadastrado.`}
                    </TableCell>
                  </TableRow>
                ) : (
                  itens.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.description}</TableCell>
                      <TableCell>
                        <Badge variant={item.active ? "success" : "neutral"}>
                          {item.active ? "Ativo" : "Inativo"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right text-slate-600">
                        {usoPorId[item.id] ?? 0}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <RegistryFormDialog
                            {...dialogProps}
                            item={{
                              id: item.id,
                              description: item.description,
                              active: item.active,
                            }}
                          />
                          <RegistryRowActions
                            id={item.id}
                            descricao={item.description}
                            ativa={item.active}
                            tipo={tipo}
                            usos={usoPorId[item.id] ?? 0}
                            aoInativar={aoInativar}
                            toggleAction={toggleAction}
                            deleteAction={deleteAction}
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
