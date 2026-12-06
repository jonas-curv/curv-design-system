import { defineConfig } from "tsup";

// The changelog kit, built after the main config (see package.json "build") so the desktop and mobile
// outputs stay byte-identical. Two standalone files: dist/changelog.js (types and server-safe helpers)
// re-exports dist/changelog-client.js (the components), which keeps its "use client" directive. The
// components bundle the design-system parts they use; React and the package's dependencies stay external.
export default defineConfig({
  entry: ["src/changelog.ts", "src/changelog-client.ts"],
  splitting: false,
  format: ["esm"],
  dts: true,
  clean: false,
  external: ["react", "react-dom"],
  esbuildPlugins: [
    {
      name: "changelog-client-stays-a-file",
      setup(build) {
        build.onResolve({ filter: /^\.\/changelog-client\.js$/ }, () => ({ path: "./changelog-client.js", external: true }));
      },
    },
  ],
});
