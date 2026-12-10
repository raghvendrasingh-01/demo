// vite.config.js
import { defineConfig } from "file:///home/raghvendra-singh/Downloads/raghvendrasingh-01.github.io/node_modules/vite/dist/node/index.js";
import react from "file:///home/raghvendra-singh/Downloads/raghvendrasingh-01.github.io/node_modules/@vitejs/plugin-react/dist/index.mjs";
var vite_config_default = defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1e3,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules"))
            return void 0;
          if (id.includes("/three/") || id.includes("\\three\\") || id.includes("@react-three/fiber") || id.includes("@react-three/drei")) {
            return "three-vendor";
          }
          if (id.includes("framer-motion")) {
            return "motion-vendor";
          }
          return void 0;
        }
      }
    }
  }
});
export {
  vite_config_default as default
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsidml0ZS5jb25maWcuanMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCIvaG9tZS9yYWdodmVuZHJhLXNpbmdoL0Rvd25sb2Fkcy9yYWdodmVuZHJhc2luZ2gtMDEuZ2l0aHViLmlvXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCIvaG9tZS9yYWdodmVuZHJhLXNpbmdoL0Rvd25sb2Fkcy9yYWdodmVuZHJhc2luZ2gtMDEuZ2l0aHViLmlvL3ZpdGUuY29uZmlnLmpzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9ob21lL3JhZ2h2ZW5kcmEtc2luZ2gvRG93bmxvYWRzL3JhZ2h2ZW5kcmFzaW5naC0wMS5naXRodWIuaW8vdml0ZS5jb25maWcuanNcIjtpbXBvcnQgeyBkZWZpbmVDb25maWcgfSBmcm9tIFwidml0ZVwiO1xuaW1wb3J0IHJlYWN0IGZyb20gXCJAdml0ZWpzL3BsdWdpbi1yZWFjdFwiO1xuXG5leHBvcnQgZGVmYXVsdCBkZWZpbmVDb25maWcoe1xuICBwbHVnaW5zOiBbcmVhY3QoKV0sXG4gIGJ1aWxkOiB7XG4gICAgY2h1bmtTaXplV2FybmluZ0xpbWl0OiAxMDAwLFxuICAgIHJvbGx1cE9wdGlvbnM6IHtcbiAgICAgIG91dHB1dDoge1xuICAgICAgICBtYW51YWxDaHVua3MoaWQpIHtcbiAgICAgICAgICBpZiAoIWlkLmluY2x1ZGVzKFwibm9kZV9tb2R1bGVzXCIpKSByZXR1cm4gdW5kZWZpbmVkO1xuICAgICAgICAgIGlmIChcbiAgICAgICAgICAgIGlkLmluY2x1ZGVzKFwiL3RocmVlL1wiKSB8fFxuICAgICAgICAgICAgaWQuaW5jbHVkZXMoXCJcXFxcdGhyZWVcXFxcXCIpIHx8XG4gICAgICAgICAgICBpZC5pbmNsdWRlcyhcIkByZWFjdC10aHJlZS9maWJlclwiKSB8fFxuICAgICAgICAgICAgaWQuaW5jbHVkZXMoXCJAcmVhY3QtdGhyZWUvZHJlaVwiKVxuICAgICAgICAgICkge1xuICAgICAgICAgICAgcmV0dXJuIFwidGhyZWUtdmVuZG9yXCI7XG4gICAgICAgICAgfVxuICAgICAgICAgIGlmIChpZC5pbmNsdWRlcyhcImZyYW1lci1tb3Rpb25cIikpIHtcbiAgICAgICAgICAgIHJldHVybiBcIm1vdGlvbi12ZW5kb3JcIjtcbiAgICAgICAgICB9XG4gICAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgICAgfSxcbiAgICAgIH0sXG4gICAgfSxcbiAgfSxcbn0pO1xuIl0sCiAgIm1hcHBpbmdzIjogIjtBQUF5VyxTQUFTLG9CQUFvQjtBQUN0WSxPQUFPLFdBQVc7QUFFbEIsSUFBTyxzQkFBUSxhQUFhO0FBQUEsRUFDMUIsU0FBUyxDQUFDLE1BQU0sQ0FBQztBQUFBLEVBQ2pCLE9BQU87QUFBQSxJQUNMLHVCQUF1QjtBQUFBLElBQ3ZCLGVBQWU7QUFBQSxNQUNiLFFBQVE7QUFBQSxRQUNOLGFBQWEsSUFBSTtBQUNmLGNBQUksQ0FBQyxHQUFHLFNBQVMsY0FBYztBQUFHLG1CQUFPO0FBQ3pDLGNBQ0UsR0FBRyxTQUFTLFNBQVMsS0FDckIsR0FBRyxTQUFTLFdBQVcsS0FDdkIsR0FBRyxTQUFTLG9CQUFvQixLQUNoQyxHQUFHLFNBQVMsbUJBQW1CLEdBQy9CO0FBQ0EsbUJBQU87QUFBQSxVQUNUO0FBQ0EsY0FBSSxHQUFHLFNBQVMsZUFBZSxHQUFHO0FBQ2hDLG1CQUFPO0FBQUEsVUFDVDtBQUNBLGlCQUFPO0FBQUEsUUFDVDtBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBQUEsRUFDRjtBQUNGLENBQUM7IiwKICAibmFtZXMiOiBbXQp9Cg==
