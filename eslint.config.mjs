import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = [
  ...nextCoreWebVitals,
  {
    files: ["src/app/studio/**/*.{ts,tsx}", "src/app/workflows/**/*.{ts,tsx}", "src/components/studio/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXAttribute[name.name='target'][value.value='_blank']",
          message: "Zero-new-tab policy: target=\"_blank\" is banned in /studio and /workflows.",
        },
        {
          selector: "CallExpression[callee.object.name='window'][callee.property.name='open']",
          message: "Zero-new-tab policy: window.open() is banned in /studio and /workflows.",
        },
      ],
    },
  },
];

export default eslintConfig;
