-- Situação "Finalizada" para a turma (pedido da cliente em 05/12).
--
-- A cliente pointed a tela de Turmas: "AQUI FALTOU UMA PARTE QUE MOSTRA A SITUAÇÃO
-- DA TURMA FINALIZADA", mostrando o sistema antigo, onde o filtro de Situação
-- tinha a opção "Finalizada".
--
-- O cadastro de Situações de turma tinha a opção "ENCERRADA" (mesma ideia, nome
-- diferente). O cadastro é administrável e a renomeação sincroniza as turmas
-- (ver lib/actions/class-statuses.ts), mas aqui fazemos direto para manter o
-- histórico do cadastro e o nome pedido pela cliente.

-- 1) Renomeia a opção do cadastro.
UPDATE "class_status_types"
SET "description" = 'Finalizada',
    "updatedAt" = NOW()
WHERE "description" = 'ENCERRADA';

-- 2) Sincroniza as turmas que já estavam com a situação antiga.
--    (A turma guarda o TEXTO da situação, não um código.)
UPDATE "classes"
SET "status" = 'Finalizada',
    "updatedAt" = NOW()
WHERE "status" = 'ENCERRADA';
