import { ConfigService } from '@nestjs/config';

/**
 * A string setting, or `fallback` when it is missing *or empty*.
 *
 * `config.get(key, fallback)` only falls back when the key is absent. A line
 * like `GOOGLE_CLIENT_ID=` (copied from .env.example) sets it to '', which then
 * crashes libraries that require a non-empty value.
 */
export function configOr(config: ConfigService, key: string, fallback: string): string {
  return config.get<string>(key) || fallback;
}
