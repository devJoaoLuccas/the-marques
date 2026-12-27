/**
 * O navegador informa o endereço de entrega. Só valem os serviços conhecidos, para ninguém
 * usar o servidor como ponte até a rede interna. Um item que começa com ponto vale para os
 * subdomínios.
 */
export function isAllowedPushEndpoint(endpoint: string, allowedHosts: readonly string[]): boolean {
  if (!URL.canParse(endpoint)) return false;
  const { protocol, hostname, port, username } = new URL(endpoint);
  if (protocol !== 'https:' || port !== '' || username !== '') return false;
  return allowedHosts.some((allowed) =>
    allowed.startsWith('.') ? hostname.endsWith(allowed) : hostname === allowed,
  );
}
