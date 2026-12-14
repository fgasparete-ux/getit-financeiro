import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import obfuscator from "rollup-plugin-obfuscator";

// Código do site publicado de forma compactada e embaralhada (sem mapas de código-fonte).
export default defineConfig({
  plugins: [
    react(),
    {
      ...obfuscator({
        include: ["**/*.jsx", "**/*.js"],
        exclude: ["**/node_modules/**"],
        options: {
          compact: true, simplify: true, identifierNamesGenerator: "hexadecimal",
          stringArray: true, stringArrayThreshold: 1, stringArrayEncoding: ["base64"], stringArrayRotate: true, stringArrayShuffle: true,
          renameGlobals: false, selfDefending: false, controlFlowFlattening: false, deadCodeInjection: false, transformObjectKeys: false, unicodeEscapeSequence: false,
        },
      }),
      enforce: "post",
      apply: "build",
    },
  ],
  build: { sourcemap: false },
});
