import type { SiteAdapter } from '../types';
import { trendyol } from './trendyol';

/** Site-özel adapter'lar. Eşleşen yoksa genel dedektör tek başına çalışır. */
export const ADAPTERS: SiteAdapter[] = [trendyol];

export function adapterFor(hostname: string): SiteAdapter | undefined {
  const host = hostname.replace(/^www\./, '');
  return ADAPTERS.find((a) => a.matches(host));
}
