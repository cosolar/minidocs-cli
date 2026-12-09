import { createConsoleApiClient, createCoreApiClient } from "@halo-dev/api-client";
import axios, { type AxiosInstance } from "axios";

import type { MiniDocsProfile } from "../shared/profile.js";
import { ConfigStore } from "./config-store.js";
import { CliError } from "./errors.js";
import { printExecutionTarget } from "./output.js";
import { normalizeBaseUrl } from "./url.js";

export interface MiniDocsClients {
  axios: AxiosInstance;
  console: ReturnType<typeof createConsoleApiClient>;
  core: ReturnType<typeof createCoreApiClient>;
}

export interface ProfileSelectionOptions {
  profile?: string;
  json?: boolean;
}

export function buildAuthHeader(profile: MiniDocsProfile): string {
  if (profile.auth.type === "basic") {
    const token = Buffer.from(`${profile.auth.username}:${profile.auth.password}`, "utf8").toString(
      "base64",
    );
    return `Basic ${token}`;
  }

  return `Bearer ${profile.auth.token}`;
}

function createAxiosClient(profile: MiniDocsProfile): AxiosInstance {
  const instance = axios.create({
    baseURL: normalizeBaseUrl(profile.baseUrl),
    timeout: 30_000,
    maxBodyLength: Infinity,
    headers: {
      Accept: "application/json",
      Authorization: buildAuthHeader(profile),
    },
  });

  instance.interceptors.response.use(
    (response) => {
      const contentType = response.headers["content-type"];
      if (typeof contentType === "string" && contentType.toLowerCase().includes("text/html")) {
        throw new CliError(
          `Received an HTML page instead of JSON from ${response.config.url ?? "(unknown url)"}. ` +
            "This usually means the request was not authenticated and was redirected to the login page. " +
            "Halo console APIs require a Bearer Personal Access Token, run `minidocs halo auth login` with --auth-type bearer --token <PAT>.",
        );
      }
      return response;
    },
    (error) => {
      throw error;
    },
  );

  return instance;
}

export class RuntimeContext {
  readonly configStore: ConfigStore;

  constructor(configStore = new ConfigStore()) {
    this.configStore = configStore;
  }

  async getResolvedProfile(options?: ProfileSelectionOptions): Promise<MiniDocsProfile> {
    return this.configStore.getActiveResolvedProfile(options?.profile);
  }

  getClientsForResolvedProfile(profile: MiniDocsProfile): MiniDocsClients {
    const axiosInstance = createAxiosClient(profile);
    return {
      axios: axiosInstance,
      console: createConsoleApiClient(axiosInstance),
      core: createCoreApiClient(axiosInstance),
    };
  }

  async getClientsForOptions(
    options?: ProfileSelectionOptions,
  ): Promise<{ profile: MiniDocsProfile; clients: MiniDocsClients }> {
    const profile = await this.getResolvedProfile(options);
    printExecutionTarget(
      {
        profileName: profile.name,
        baseUrl: profile.baseUrl,
      },
      options?.json,
    );
    return {
      profile,
      clients: this.getClientsForResolvedProfile(profile),
    };
  }
}
