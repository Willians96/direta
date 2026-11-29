/**
 * Constantes das telas de Integrações.
 *
 * Fica em um arquivo separado de `lib/integrations.ts` porque aquele módulo
 * importa o Prisma (só roda no servidor) e as telas de Integrações são
 * componentes client.
 */

/**
 * Exemplo mostrado nos campos de credencial (Administração › Integrações).
 *
 * É **só ilustrativo** — mostra o formato do que deve ser colado (vem do painel
 * da Meta ou do provedor de IA). O valor real nunca é esse.
 *
 * Antes circulava um exemplo pessoal ("Tigrao@9265") que voltava preenchido no
 * navegador de quem já tinha digitado qualquer coisa no campo — e parecia um
 * valor gravado. O exemplo oficial do projeto é este.
 */
export const EXEMPLO_SEGREDO = "Direta@0099";
