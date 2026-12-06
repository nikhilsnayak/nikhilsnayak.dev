import createMDX from '@next/mdx';
import type { NextConfig } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: '/blogs/:slug*',
        destination: '/blog/:slug*',
      },
    ];
  },
  logging: {
    fetches: {
      fullUrl: true,
    },
    // Forward all browser console output to the dev server terminal.
    browserToTerminal: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  turbopack: {
    rules: {
      '*.css': {
        condition: { not: 'foreign' },
        loaders: ['@tailwindcss/turbopack'],
      },
    },
  },
  poweredByHeader: false,
  productionBrowserSourceMaps: true,
  reactCompiler: true,
  typedRoutes: true,
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    agentUpgrade: 'experimental-future',
    // The validation worker cannot resolve client modules behind dynamic server imports.
    devValidationWorker: false,
    inlineCss: true,
    cachedNavigations: true,
    dynamicOnHover: true,
    prepareNavigation: true,
    transitionIndicator: true,
    blockingSSR: true,
    externalBrowserRuntime: true,
    useOffline: true,
    requestInsights: true,
    strictRouteTypes: true,
    typedEnv: true,
    imgOptSafeMode: true,
    turbopackRustReactCompiler: true,
    turbopackImportTypeBytes: true,
    turbopackCrossModuleConstants: true,
    turbopackCjsTreeShaking: true,
    turbopackCjsScopeHoisting: true,
    turbopackServerSideNestedAsyncChunking: true,
    turbopackLazyDynamicImports: true,
    turbopackLazyDynamicImportsSSR: true,
    serverComponentsHmrCancellation: true,
    coldCacheBadge: true,
  },
};

const withMDX = createMDX({
  options: {
    remarkPlugins: ['remark-frontmatter', 'remark-mdx-frontmatter'],
    rehypePlugins: ['rehype-mdx-code-props'],
  },
});

export default function config(phase: string): NextConfig {
  if (phase === PHASE_PRODUCTION_BUILD) {
    // These panic the dev server ("No binding usage info"), so only build uses them.
    Object.assign(nextConfig.experimental!, {
      turbopackRemoveUnusedImports: true,
      turbopackRemoveUnusedExports: true,
      turbopackMangleExportNames: true,
    });
  }
  return withMDX(nextConfig);
}
