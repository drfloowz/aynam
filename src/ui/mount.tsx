import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';

/** Extension sayfalarında (options, tryon) React kökünü bağlar. */
export function mount(node: ReactNode): void {
  const el = document.getElementById('root');
  if (!el) throw new Error('#root bulunamadı');
  createRoot(el).render(<StrictMode>{node}</StrictMode>);
}
