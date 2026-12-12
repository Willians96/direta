-- Sprint 31 — redefinição de senha de colaborador pelo administrador.
-- Novo valor no enum de auditoria (a senha nunca é gravada no log).
ALTER TYPE "AuditAction" ADD VALUE 'USER_PASSWORD_RESET';
