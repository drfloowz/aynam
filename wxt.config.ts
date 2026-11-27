import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: 'Aynam',
    description:
      'Alışveriş sitelerinde kıyafetleri canlı olarak üstünüzde görün. Tamamen yerel çalışır.',
    permissions: ['storage', 'activeTab', 'scripting'],
    // Tüm sitelere erişim yalnızca kullanıcı onaylarsa (ilk açılışta) verilir.
    optional_host_permissions: ['<all_urls>'],
    web_accessible_resources: [
      {
        // Deneme penceresi sayfaya extension-origin iframe olarak gömülür;
        // böylece kamera izni siteye değil Aynam'a ait olur.
        resources: ['tryon.html'],
        matches: ['<all_urls>'],
      },
    ],
    action: { default_title: 'Aynam' },
    // MediaPipe WASM için gerekli; uzaktan kod yok, eval yok.
    content_security_policy: {
      extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'",
    },
  },
});
