import {
  OnlySocialConnector,
  getRequiredEnv,
  readEnvFile,
} from "../dist/index.js";

const env = await readEnvFile();
const connector = new OnlySocialConnector({
  accessToken: getRequiredEnv(env, "ONLYSOCIAL_ACCESS_TOKEN"),
  workspaceUuid: getRequiredEnv(env, "ONLYSOCIAL_WORKSPACE_UUID"),
});

const accounts = await connector.listAccounts();
console.dir(accounts, { depth: null });
