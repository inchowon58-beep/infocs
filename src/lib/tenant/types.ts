export interface ErpTenant {
  id: string;
  name: string;
  dataTable: string;
  masterUsername: string;
  masterPassword: string;
  active: boolean;
  createdAt: string;
}

export interface ErpPlatformSettings {
  masterUsername: string;
  masterPassword: string;
}

export type LoginOutcome =
  | {
      kind: "platform_master";
      user: import("../types").SessionUser;
    }
  | {
      kind: "tenant_user";
      user: import("../types").SessionUser;
      tenant: ErpTenant;
    }
  | {
      kind: "needs_tenant";
      user: import("../types").SessionUser;
    };