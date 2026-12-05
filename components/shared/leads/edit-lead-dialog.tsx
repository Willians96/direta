"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { SALES_STATUS_OPTIONS } from "@/components/shared/sales-status-badge";
import { LEAD_STATUS_LABELS, updateLeadSchema, type UpdateLeadInput } from "@/lib/validators/lead";
import { updateLeadAction } from "@/lib/actions/leads";

/**
 * Botão "Editar" do cadastro do lead (Sprint 25).
 *
 * Pedido da cliente em 29/11 — documento "CADASTRO LEAD":
 * "CASO EU PRECISE ALTERAR O LEAD JÁ CADASTRADO, FALTA POR UM BOTÃO DE
 * ALTERAÇÃO DO CADASTRO DO LEAD (BOTÃO EDITAR)".
 *
 * Altera os mesmos campos do cadastro do cliente, mais o status de contato
 * (etapa do funil) e o status do cliente.
 */

export type EditLeadData = {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  cpf: string | null;
  status: string;
  salesStatus: string;
  priority: string;
  courseId: string | null;
  campaignId: string | null;
  assignedToId: string | null;
  sourceId: string | null;
  notes: string | null;
};

type Props = {
  lead: EditLeadData;
  courses: { id: string; name: string }[];
  campaigns: { id: string; name: string }[];
  vendedores: { id: string; name: string }[];
  fontes: { id: string; description: string }[];
  situacoesCliente?: {
    value: string;
    label: string;
    courseId: string | null;
    courseName: string | null;
  }[];
  /** Prioridades ativas (Administração › Prioridades). */
  prioridades?: { value: string; label: string }[];
  triggerLabel?: string;
  /**
   * "outline" = botão com texto (usado na ficha do lead);
   * "icon" = botão só com o lápis (usado na tabela do cadastro, Sprint 29).
   */
  triggerVariant?: "outline" | "icon";
};

export function EditLeadDialog({
  lead,
  courses,
  campaigns,
  vendedores,
  fontes,
  situacoesCliente = [],
  prioridades = [],
  triggerLabel = "Editar lead",
  triggerVariant = "outline",
}: Props) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<UpdateLeadInput>({
    resolver: zodResolver(updateLeadSchema),
    defaultValues: {
      fullName: lead.fullName,
      phone: lead.phone,
      email: lead.email ?? "",
      cpf: lead.cpf ?? "",
      status: (lead.status as UpdateLeadInput["status"]) ?? "NOVO",
      salesStatus: lead.salesStatus ?? "",
      priority: (lead.priority as UpdateLeadInput["priority"]) ?? "Média",
      courseId: lead.courseId ?? "",
      campaignId: lead.campaignId ?? "",
      assignedToId: lead.assignedToId ?? "",
      sourceId: lead.sourceId ?? "",
      notes: lead.notes ?? "",
    },
  });

  useEffect(() => {
    if (!open) reset();
  }, [open, reset]);

  const courseId = watch("courseId");
  const salesStatus = watch("salesStatus");

  /** Situações personalizadas válidas para o curso escolhido. */
  const opcoesStatusCliente = useMemo(() => {
    const prontos = SALES_STATUS_OPTIONS.map((s) => ({ value: s.value, label: s.label }));
    const personalizadas = situacoesCliente
      .filter((s) => !s.courseId || s.courseId === courseId)
      .map((s) => ({
        value: s.value,
        label: s.courseName ? `${s.label} (${s.courseName})` : s.label,
      }));
    const todas = [...prontos, ...personalizadas];
    // O status atual precisa continuar selecionável (pode ser uma situação
    // desativada ou de outro curso).
    if (salesStatus && !todas.some((o) => o.value === salesStatus)) {
      todas.push({ value: salesStatus, label: salesStatus });
    }
    return todas;
  }, [situacoesCliente, courseId, salesStatus]);

  const onSubmit = handleSubmit(
    (data) => {
      setErro(null);
      const formData = new FormData();
      Object.entries(data).forEach(([k, v]) => {
        if (v !== undefined && v !== null) formData.append(k, String(v));
      });

      startTransition(async () => {
        const result = await updateLeadAction(lead.id, formData);
        if (result.ok) {
          toast.success(result.message ?? "Lead atualizado!");
          setOpen(false);
        } else {
          const mensagem = result.error ?? "Erro ao atualizar o lead.";
          setErro(mensagem);
          toast.error(mensagem);
        }
      });
    },
    (invalid) => {
      // Validação do formulário: mostra o primeiro problema em vez de
      // "não aconteceu nada" ao clicar em salvar.
      const primeiro = Object.values(invalid)[0]?.message as string | undefined;
      const mensagem =
        primeiro ?? "Confira os campos do formulário antes de salvar.";
      setErro(mensagem);
    }
  );

  const selectClass =
    "mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size={triggerVariant === "icon" ? "icon" : "default"}
          className={triggerVariant === "icon" ? "h-8 w-8" : "w-full justify-start"}
          title={triggerVariant === "icon" ? "Editar cadastro do lead" : undefined}
          aria-label={triggerVariant === "icon" ? "Editar cadastro do lead" : undefined}
        >
          <Pencil
            className={triggerVariant === "icon" ? "h-4 w-4" : "mr-2 h-4 w-4"}
          />
          {triggerVariant !== "icon" && triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar cadastro do lead</DialogTitle>
          <DialogDescription>
            {lead.fullName} — altere os dados do cliente, o status de contato e o
            status do cliente.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          {erro && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {erro}
            </div>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="fullName">Nome completo *</Label>
              <Input id="fullName" {...register("fullName")} />
              {errors.fullName && (
                <p className="text-xs text-red-500">{errors.fullName.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Telefone principal *</Label>
              <Input id="phone" {...register("phone")} />
              {errors.phone && (
                <p className="text-xs text-red-500">{errors.phone.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" {...register("email")} />
              {errors.email && (
                <p className="text-xs text-red-500">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="cpf">CPF</Label>
              <Input id="cpf" {...register("cpf")} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="sourceId">Fonte (como conheceu a escola)</Label>
              <select
                id="sourceId"
                {...register("sourceId")}
                className={selectClass}
              >
                <option value="">Não informada</option>
                {fontes.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.description}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="status">Status de contato (funil)</Label>
              <select
                id="status"
                {...register("status")}
                className={selectClass}
              >
                {LEAD_STATUS_LABELS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="salesStatus">Status do cliente</Label>
              <select
                id="salesStatus"
                {...register("salesStatus")}
                className={selectClass}
              >
                {opcoesStatusCliente.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-slate-500">
                Situações restritas a um curso só aparecem para leads desse curso.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="priority">Prioridade</Label>
              <select
                id="priority"
                {...register("priority")}
                className={selectClass}
              >
                {(prioridades.length > 0
                  ? prioridades
                  : [{ value: lead.priority, label: lead.priority }]
                ).map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="assignedToId">Vendedor responsável</Label>
              <select
                id="assignedToId"
                {...register("assignedToId")}
                className={selectClass}
              >
                <option value="">Não atribuir agora</option>
                {vendedores.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="courseId">Curso de interesse</Label>
              <select
                id="courseId"
                {...register("courseId")}
                className={selectClass}
              >
                <option value="">Selecione...</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="campaignId">Campanha de origem</Label>
              <select
                id="campaignId"
                {...register("campaignId")}
                className={selectClass}
              >
                <option value="">Nenhuma</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="notes">Observações</Label>
              <Textarea id="notes" rows={3} {...register("notes")} />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar alterações
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
