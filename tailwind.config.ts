import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.ts"],
  theme: {
    extend: {
      // Georgia/Cambria thiếu dấu tiếng Việt chồng (ồ, ể...), nên bỏ khỏi danh sách font có chân.
      fontFamily: { serif: ["ui-serif", "\"Times New Roman\"", "\"Noto Serif\"", "\"Liberation Serif\"", "serif"] },
    },
  },
  plugins: [],
};
export default config;
