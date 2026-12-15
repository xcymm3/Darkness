import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  resolve: { alias: { "react-native": "react-native-web" } },
  plugins: [{
    name: "darkness-exclude-developer-tools",
    apply: "build",
    generateBundle(_, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== "chunk") continue;
        for (const id of Object.keys(chunk.modules)) {
          if (id.replaceAll("\\", "/").includes("/src/developer/")) {
            this.error("Developer module included in production: " + id);
          }
        }
      }
    },
  }],
});
