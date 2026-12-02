import { baseConfig } from "./packages/config/eslint/base.mjs";
import { webConfig } from "./packages/config/eslint/web.mjs";

export default [...baseConfig, ...webConfig];
