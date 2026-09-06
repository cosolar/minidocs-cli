export type AuthType = "basic" | "bearer";

export interface BasicCredentials {
  type: "basic";
  username: string;
  password: string;
}

export interface BearerCredentials {
  type: "bearer";
  token: string;
}

export type MiniDocsCredentials = BasicCredentials | BearerCredentials;

export interface StoredMiniDocsAuth {
  type: AuthType;
}

export interface StoredMiniDocsProfile {
  name: string;
  baseUrl: string;
  auth: StoredMiniDocsAuth;
  createdAt: string;
  updatedAt: string;
}

export interface MiniDocsProfile extends Omit<StoredMiniDocsProfile, "auth"> {
  auth: MiniDocsCredentials;
}

export interface MiniDocsConfig {
  activeProfile?: string;
  profiles: Record<string, StoredMiniDocsProfile>;
}

export function toStoredMiniDocsProfile(profile: MiniDocsProfile): StoredMiniDocsProfile {
  return {
    name: profile.name,
    baseUrl: profile.baseUrl,
    auth: {
      type: profile.auth.type,
    },
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}
