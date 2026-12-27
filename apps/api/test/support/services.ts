/** Os mesmos endereços do docker-compose.yml. O CI pode trocar por variáveis de ambiente. */
export const services = {
  database: process.env['TEST_DATABASE_URL'] ?? 'postgres://marques:marques@localhost:5432/marques',
  redis: process.env['TEST_REDIS_URL'] ?? 'redis://localhost:6379',
  smtp: process.env['TEST_SMTP_URL'] ?? 'smtp://localhost:1025',
  mailpit: process.env['TEST_MAILPIT_URL'] ?? 'http://localhost:8025',
};

export const TEMPLATE_DATABASE = 'marques_test_template';

export const databaseUrl = (name: string) => {
  const url = new URL(services.database);
  url.pathname = `/${name}`;
  return url.toString();
};
