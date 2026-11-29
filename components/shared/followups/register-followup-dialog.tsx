"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Phone, MessageSquare, Mail, Calendar, User, MapPin, MoreHorizontal } from "lucide-react";
import { SALES_STATUS_OPTIONS } from "@/components/shared/sales-status-badge";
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
import { registerFollowupAction } from "@/lib/actions/followups";

const schema = z.object({
  type: z.string().min(1, "Escolha o canal de contato").max(60),
  // O select traz "" quando o vendedor deixa "Não alterar". Sem aceitar a
  // string vazia a validação do formulário falhava e o follow-up não era
  // gravado (nada acontecia ao clicar em "Registrar").
  salesStatus: z.string().max(60).optional().or(z.literal("")),
  notes: z.string().max(2000).optional(),
  occurredAt: z.string().optional(),
  nextAction: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

/** Ícones dos canais de contato conhecidos (o cadastro pode ter outros). */
const ICONES_TIPO: Record<string, React.ComponentType<{ className?: string }>> = {
  "ligação": Phone,
  ligacao: Phone,
  whatsapp: MessageSquare,
  "e-mail": Mail,
  email: Mail,
  "reunião": Calendar,
  reuniao: Calendar,
  visita: MapPin,
  outro: MoreHorizontal,
};

/** Canais padrão — usados quando a tela não recebeu o cadastro. */
const TIPOS_PADRAO = [
  { value: "Ligação", label: "Ligação" },
  { value: "WhatsApp", label: "WhatsApp" },
  { value: "E-mail", label: "E-mail" },
  { value: "Reunião", label: "Reunião" },
  { value: "Visita", label: "Visita" },
  { value: "Outro", label: "Outro" },
];

export function RegisterFollowupDialog({
  leadId,
  leadName,
  triggerLabel = "Registrar Follow-up",
  triggerVariant = "default",
  situacoesCliente = [],
  tiposContato = [],
}: {
  leadId: string;
  leadName?: string;
  triggerLabel?: string;
  triggerVariant?: "default" | "outline" | "ghost";
  /** Situações personalizadas do cliente (Administração › Situações do cliente). */
  situacoesCliente?: { value: string; label: string }[];
  /** Tipos de contato ativos (Administração › Tipos de contato). */
  tiposContato?: { value: string; label: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const canais = tiposContato.length > 0 ? tiposContato : TIPOS_PADRAO;

  const now = new Date();
  const nowIso = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: canais[0]?.value ?? "Ligação",
      salesStatus: undefined,
      notes: "",
      occurredAt: nowIso,
      nextAction: "",
    },
  });

  const onSubmit = (data: FormData) => {
    setError(null);
    startTransition(async () => {
      try {
        await registerFollowupAction({
          leadId,
          type: data.type,
          salesStatus: data.salesStatus || undefined,
          notes: data.notes || undefined,
          occurredAt: data.occurredAt ? new Date(data.occurredAt).toISOString() : undefined,
          nextAction: data.nextAction ? new Date(data.nextAction).toISOString() : undefined,
        });
        setOpen(false);
        form.reset();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erro ao registrar");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={triggerVariant} size={triggerLabel ? "default" : "icon"} title={triggerLabel || "Registrar Follow-up"}>
          <Phone className={triggerLabel ? "mr-2 h-4 w-4" : "h-4 w-4"} />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Registrar Follow-up</DialogTitle>
          <DialogDescription>
            {leadName ? `Lead: ${leadName}` : "Anotação de contato proativo"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {/* Tipo */}
          <div>
            <Label>Canal de contato</Label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {canais.map((opt) => {
                const Icon =
                  ICONES_TIPO[opt.label.toLowerCase().trim()] ?? MoreHorizontal;
                const selected = form.watch("type") === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => form.setValue("type", opt.value)}
                    className={`flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors ${
                      selected
                        ? "border-direta-orange bg-direta-orange/10 text-direta-orange"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Status do cliente — classificação do vendedor */}
          <div>
            <Label htmlFor="salesStatus">Status do cliente</Label>
            <select
              id="salesStatus"
              {...form.register("salesStatus")}
              className="mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="">Não alterar</option>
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
            <p className="mt-1 text-[10px] text-slate-500">
              O status escolhido passa a ser o exibido no histórico e no lead.
            </p>
          </div>

          {/* Data/hora do contato */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="occurredAt">Data contato</Label>
              <Input
                id="occurredAt"
                type="datetime-local"
                {...form.register("occurredAt")}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="nextAction">Próximo contato</Label>
              <Input
                id="nextAction"
                type="datetime-local"
                {...form.register("nextAction")}
                className="mt-1"
              />
              <p className="mt-1 text-[10px] text-slate-500">Opcional — gera alerta</p>
            </div>
          </div>

          {/* Notas */}
          <div>
            <Label htmlFor="notes">Observações</Label>
            <Textarea
              id="notes"
              placeholder="O que foi conversado, próximos passos..."
              rows={3}
              {...form.register("notes")}
              className="mt-1"
            />
          </div>

          {error && (
            <div className="rounded-md bg-red-50 p-2 text-sm text-red-700">{error}</div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Salvando..." : "Registrar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
