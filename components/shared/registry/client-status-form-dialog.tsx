"use client";

import { useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2, Plus, Pencil } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { RegistryActionState } from "./registry-form-dialog";

const registroSchema = z.object({
  description: z.string().min(2, "Informe a descrição").max(60),
  courseId: z.string(),
  active: z.boolean(),
});

type RegistroFormData = z.infer<typeof registroSchema>;

interface ClientStatusFormDialogProps {
  /** Cursos em que a situação pode valer ("Utilizada em"). */
  cursos: { id: string; name: string }[];
  /** Item editado (undefined = criação). */
  item?: {
    id: string;
    description: string;
    courseId: string | null;
    active: boolean;
  };
  createAction: (
    prev: RegistryActionState,
    formData: FormData
  ) => Promise<RegistryActionState>;
  updateAction: (
    id: string,
    prev: RegistryActionState,
    formData: FormData
  ) => Promise<RegistryActionState>;
}

/**
 * Dialog do cadastro de "Situação do cliente" (personalizada).
 * Além da Descrição e da Situação, tem o campo "Utilizada em" — o curso em
 * que a situação vale (ou "Todos os cursos").
 */
export function ClientStatusFormDialog({
  cursos,
  item,
  createAction,
  updateAction,
}: ClientStatusFormDialogProps) {
  const isEdit = !!item;
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<RegistroFormData>({
    resolver: zodResolver(registroSchema),
    defaultValues: {
      description: item?.description ?? "",
      courseId: item?.courseId ?? "",
      active: item?.active ?? true,
    },
  });

  const active = watch("active");
  const courseId = watch("courseId");

  useEffect(() => {
    if (!open) {
      reset({
        description: item?.description ?? "",
        courseId: item?.courseId ?? "",
        active: item?.active ?? true,
      });
    }
  }, [open, reset, item]);

  const onSubmit = handleSubmit((data) => {
    const formData = new FormData();
    formData.append("description", data.description);
    formData.append("courseId", data.courseId);
    formData.append("active", String(data.active));

    startTransition(async () => {
      const result = isEdit
        ? await updateAction(item!.id, {} as RegistryActionState, formData)
        : await createAction({} as RegistryActionState, formData);

      if (result.ok) {
        toast.success(result.message ?? "Salvo!");
        setOpen(false);
      } else {
        toast.error(result.error ?? "Erro ao salvar");
      }
    });
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {isEdit ? (
          <Button variant="ghost" size="sm" title="Editar">
            <Pencil className="h-3 w-3" />
          </Button>
        ) : (
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Nova situação do cliente
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Editar situação do cliente" : "Nova situação do cliente"}
          </DialogTitle>
          <DialogDescription>
            Situações ativas aparecem para o vendedor escolher no “Status do cliente” e
            viram uma coluna no “Fechamento por curso”.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="description">Descrição *</Label>
            <Input
              id="description"
              placeholder="Ex: Aguardando documento"
              autoFocus
              {...register("description")}
            />
            {errors.description && (
              <p className="text-xs text-red-500">{errors.description.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Utilizada em</Label>
            <Select value={courseId || "_all"} onValueChange={(v) => setValue("courseId", v === "_all" ? "" : v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_all">Todos os cursos</SelectItem>
                {cursos.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-slate-500">
              Deixe em “Todos os cursos” para a situação valer em qualquer um. Se escolher
              um curso, ela só aparece para os leads desse curso.
            </p>
          </div>

          <div className="space-y-2">
            <Label>Situação</Label>
            <div className="flex gap-4 rounded-md border border-slate-200 p-3">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="situacao"
                  checked={active}
                  onChange={() => setValue("active", true)}
                  className="h-4 w-4"
                />
                Ativo
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="situacao"
                  checked={!active}
                  onChange={() => setValue("active", false)}
                  className="h-4 w-4"
                />
                Inativo
              </label>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEdit ? "Salvar alterações" : "Cadastrar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
