// Flat config, report-only stage: every rule is "warn" so existing code
// does not fail CI. Tighten per-domain as modules are extracted (Issue #8).
const browserGlobals = {
  window: "readonly", document: "readonly", localStorage: "readonly",
  sessionStorage: "readonly", navigator: "readonly", location: "readonly",
  history: "readonly", fetch: "readonly", console: "readonly",
  setTimeout: "readonly", clearTimeout: "readonly",
  setInterval: "readonly", clearInterval: "readonly",
  requestAnimationFrame: "readonly", URL: "readonly",
  URLSearchParams: "readonly", Blob: "readonly", FileReader: "readonly",
  Image: "readonly", Audio: "readonly", CustomEvent: "readonly",
  Event: "readonly", HTMLElement: "readonly", getComputedStyle: "readonly",
  alert: "readonly", confirm: "readonly", prompt: "readonly",
};
const nodeGlobals = {
  module: "readonly", require: "readonly", process: "readonly",
  console: "readonly", Buffer: "readonly", __dirname: "readonly",
  setTimeout: "readonly", clearTimeout: "readonly",
  setInterval: "readonly", clearInterval: "readonly", fetch: "readonly",
};

export default [
  {
    ignores: [
      "questions_data.js", // generated question bank (~1MB, one line)
      "qr.js",             // vendored
      "node_modules/**",
      "worker/.wrangler/**",
    ],
  },
  {
    files: ["*.js"],
    languageOptions: { ecmaVersion: 2022, sourceType: "script", globals: browserGlobals },
    rules: {
      "no-undef": "warn",
      "no-unused-vars": ["warn", { args: "none" }],
      "eqeqeq": ["warn", "smart"],
      "no-var": "warn",
      "prefer-const": "warn",
    },
  },
  {
    files: ["worker/**/*.js", "tests/**/*.cjs", "*.cjs"],
    languageOptions: { ecmaVersion: 2022, sourceType: "commonjs", globals: nodeGlobals },
    rules: {
      "no-undef": "warn",
      "no-unused-vars": ["warn", { args: "none" }],
      "eqeqeq": ["warn", "smart"],
    },
  },
];
