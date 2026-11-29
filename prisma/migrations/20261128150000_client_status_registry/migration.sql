-- Cadastro de "Situações Personalizadas" do cliente (status do cliente).
--
-- A cliente pediu a função que existia no sistema antigo: criar uma situação
-- personalizada e vê-la aparecer como coluna no "Fechamento por curso".
--
-- O enum fixo "SalesStatus" (status do cliente) vira TEXT: os status prontos
-- continuam gravados com o mesmo texto e os personalizados passam a ter espaço
-- no mesmo campo.

-- ============================================
-- 1) TABELA DO CADASTRO
-- ============================================

CREATE TABLE "client_status_types" (
    "id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "courseId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "client_status_types_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "client_status_types_description_key" ON "client_status_types"("description");
CREATE INDEX "client_status_types_courseId_idx" ON "client_status_types"("courseId");

ALTER TABLE "client_status_types" ADD CONSTRAINT "client_status_types_courseId_fkey"
  FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================
-- 2) O ENUM VIRA TEXTO
-- ============================================

-- Lead.salesStatus: classificação do vendedor (NOT NULL, default NEGOCIANDO)
ALTER TABLE "leads" ALTER COLUMN "salesStatus" DROP DEFAULT;
ALTER TABLE "leads" ALTER COLUMN "salesStatus" TYPE TEXT USING "salesStatus"::text;
ALTER TABLE "leads" ALTER COLUMN "salesStatus" SET DEFAULT 'NEGOCIANDO';

-- Lead.aiStatus: status sugerido pela análise da IA (opcional)
ALTER TABLE "leads" ALTER COLUMN "aiStatus" TYPE TEXT USING "aiStatus"::text;

-- Followup.salesStatus: status que o vendedor colocou no follow-up (opcional)
ALTER TABLE "followups" ALTER COLUMN "salesStatus" TYPE TEXT USING "salesStatus"::text;

DROP TYPE "SalesStatus";
