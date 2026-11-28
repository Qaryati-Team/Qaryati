import Joi from 'joi';

export function validateEnvironment(environment: Record<string, unknown>) {
  const schema = Joi.object({
    NODE_ENV: Joi.string()
      .valid('development', 'test', 'production')
      .default('development'),
    PORT: Joi.number().integer().min(1).max(65535).default(3000),
    DB_HOST: Joi.string().trim().required(),
    DB_PORT: Joi.number().integer().min(1).max(65535).default(5432),
    DB_USER: Joi.string().trim().required(),
    DB_PASSWORD: Joi.string().required(),
    DB_NAME: Joi.string().trim().required(),
    VILLAGE_NOMINATIM_ENABLED: Joi.boolean().default(false),
    VILLAGE_NOMINATIM_BASE_URL: Joi.string()
      .trim()
      .uri({ scheme: ['https'] }),
  }).unknown(true);

  const result = schema.validate(environment, { abortEarly: false });
  if (result.error) {
    const fields = result.error.details.map((detail) => detail.path.join('.'));
    throw new Error(`Invalid environment variables: ${fields.join(', ')}`);
  }
  return result.value as Record<string, unknown>;
}
