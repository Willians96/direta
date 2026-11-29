-- ============================================
-- PRIORIDADES DO LEAD (cadastro)
-- A lista era fixa no código (Alta / Média / Baixa). Agora a cliente pode
-- cadastrar novas prioridades em Administração › Prioridades.
-- ============================================

CREATE TABLE "lead_priority_types" (
    "id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lead_priority_types_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "lead_priority_types_description_key" ON "lead_priority_types"("description");

INSERT INTO "lead_priority_types" ("id", "description", "active", "position", "createdAt", "updatedAt")
VALUES
  ('prio_alta', 'Alta', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('prio_media', 'Média', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('prio_baixa', 'Baixa', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Os leads já gravados passam a guardar o texto do cadastro.
-- (A coluna vira TEXT antes: enquanto for enum, não aceita o texto novo.)
ALTER TABLE "leads" ALTER COLUMN "priority" DROP DEFAULT;
ALTER TABLE "leads" ALTER COLUMN "priority" TYPE TEXT;

UPDATE "leads" SET "priority" = CASE "priority"
  WHEN 'ALTA' THEN 'Alta'
  WHEN 'MEDIA' THEN 'Média'
  WHEN 'BAIXA' THEN 'Baixa'
  ELSE 'Média'
END;

ALTER TABLE "leads" ALTER COLUMN "priority" SET DEFAULT 'Média';

DROP TYPE "LeadPriority";

-- ============================================
-- TIPOS DE CONTATO (follow-up)
-- Os canais de contato eram fixos no código. Agora a cliente cadastra novos
-- tipos em Administração › Tipos de contato.
-- ============================================

CREATE TABLE "contact_types" (
    "id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contact_types_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "contact_types_description_key" ON "contact_types"("description");

INSERT INTO "contact_types" ("id", "description", "active", "position", "createdAt", "updatedAt")
VALUES
  ('ct_ligacao', 'Ligação', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ct_whatsapp', 'WhatsApp', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ct_email', 'E-mail', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ct_reuniao', 'Reunião', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ct_visita', 'Visita', true, 5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ct_outro', 'Outro', true, 6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Os follow-ups já gravados passam a guardar o texto do cadastro.
ALTER TABLE "followups" ALTER COLUMN "type" TYPE TEXT;

UPDATE "followups" SET "type" = CASE "type"
  WHEN 'LIGACAO' THEN 'Ligação'
  WHEN 'WHATSAPP' THEN 'WhatsApp'
  WHEN 'EMAIL' THEN 'E-mail'
  WHEN 'REUNIAO' THEN 'Reunião'
  WHEN 'VISITA' THEN 'Visita'
  WHEN 'OUTRO' THEN 'Outro'
  ELSE 'Outro'
END;

DROP TYPE "FollowupType";
