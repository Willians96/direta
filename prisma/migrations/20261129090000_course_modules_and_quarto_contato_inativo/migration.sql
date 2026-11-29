-- AlterEnum
-- Novo status de CONTATO: "4º CTT inativo" (lead que chegou ao 4º contato e
-- ficou inativo). É a coluna "4CTT. INATIVO" do Fechamento por curso, pedida
-- pela cliente no documento "6 - STATUS POR CURSO DASHBOARD".
ALTER TYPE "LeadStatus" ADD VALUE 'QUARTO_CONTATO_INATIVO';

-- AlterEnum
-- Auditoria: ação de edição do cadastro do lead (botão "Editar").
ALTER TYPE "AuditAction" ADD VALUE 'LEAD_UPDATED';

-- CreateTable
-- Módulos do curso (documento "CADASTRO CURSOS - PACOTE"): cada módulo tem
-- nome e carga horária, com a sequência em que aparecem no curso.
CREATE TABLE "course_modules" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "hours" INTEGER NOT NULL DEFAULT 0,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_modules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "course_modules_courseId_idx" ON "course_modules"("courseId");

-- AddForeignKey
ALTER TABLE "course_modules" ADD CONSTRAINT "course_modules_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
