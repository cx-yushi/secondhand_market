import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  {
    ignores: [".next/**", "node_modules/**", "next-env.d.ts"],
  },
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    rules: {
      // 本项目的数据加载统一写在 useEffect 里（MVP 不引入数据层库），
      // React 19 的新规则更严格，这里降级为警告，避免阻断 lint。
      "react-hooks/set-state-in-effect": "warn",
    },
  },
];

export default eslintConfig;
