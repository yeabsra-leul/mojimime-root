import { DEPLOY } from "./config";

const ts = () => new Date().toISOString();
export const log = {
  info: (...a: unknown[]) => console.log(ts(), "INFO ", ...a),
  warn: (...a: unknown[]) => console.warn(ts(), "WARN ", ...a),
  debug: (...a: unknown[]) => { if (DEPLOY.logLevel === "debug") console.log(ts(), "DEBUG", ...a); },
};
