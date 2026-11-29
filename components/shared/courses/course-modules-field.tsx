"use client";

import { Plus, X, ListOrdered } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Campo "Módulos do curso" (Sprint 25).
 *
 * Pedido da cliente em 29/11 — documento "CADASTRO CURSOS - PACOTE":
 * "ACRESCENTAR O CAMPO DE INSERIR OS MÓDULOS DO CURSO QUE SERÁ CADASTRADO".
 *
 * Na tela antiga (Cadastro de Pacotes) o módulo vem de um catálogo com a
 * carga horária; aqui os módulos já usados em outros cursos aparecem como
 * sugestão, mas é possível escrever um módulo novo.
 */

export type CourseModuleInput = {
  name: string;
  hours: number;
};

export function CourseModulesField({
  value,
  onChange,
  catalogo = [],
  disabled = false,
}: {
  value: CourseModuleInput[];
  onChange: (v: CourseModuleInput[]) => void;
  /** Nomes de módulos já usados em outros cursos (sugestões). */
  catalogo?: string[];
  disabled?: boolean;
}) {
  const suggestions = Array.from(new Set(catalogo)).sort((a, b) => a.localeCompare(b, "pt-BR"));
  const listId = "modulos-do-curso";

  const update = (i: number, patch: Partial<CourseModuleInput>) => {
    onChange(value.map((m, idx) => (idx === i ? { ...m, ...patch } : m)));
  };

  const remove = (i: number) => {
    onChange(value.filter((_, idx) => idx !== i));
  };

  const add = () => {
    onChange([...value, { name: "", hours: 0 }]);
  };

  return (
    <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
      <Label className="flex items-center gap-1.5">
        <ListOrdered className="h-4 w-4" />
        Módulos do curso
      </Label>

      {value.length > 0 && (
        <div className="space-y-2">
          <div className="hidden grid-cols-[2rem_1fr_7rem_2rem] gap-2 px-1 text-[10px] font-medium uppercase tracking-wide text-slate-500 sm:grid">
            <span>Seq.</span>
            <span>Módulo</span>
            <span>Carga horária</span>
            <span />
          </div>
          {value.map((m, i) => (
            <div
              key={i}
              className="grid grid-cols-[2rem_1fr_7rem_2rem] items-center gap-2"
            >
              <span className="text-center text-xs text-slate-500">{i + 1}</span>
              <Input
                value={m.name}
                disabled={disabled}
                placeholder="Ex: Leitura e interpretação de desenho técnico"
                list={listId}
                onChange={(e) => update(i, { name: e.target.value })}
              />
              <Input
                value={Number.isFinite(m.hours) ? String(m.hours) : ""}
                disabled={disabled}
                type="number"
                min={0}
                placeholder="0"
                onChange={(e) => update(i, { hours: Number(e.target.value) || 0 })}
              />
              <button
                type="button"
                disabled={disabled}
                onClick={() => remove(i)}
                className="flex h-9 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                title="Remover módulo"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={add}
      >
        <Plus className="mr-1.5 h-3.5 w-3.5" />
        Adicionar módulo
      </Button>

      <datalist id={listId}>
        {suggestions.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      <p className="text-xs text-slate-500">
        A carga horária dos módulos é a carga horária do conteúdo de cada
        módulo. Módulos já usados em outros cursos aparecem como sugestão no
        campo &quot;Módulo&quot;.
      </p>
    </div>
  );
}
