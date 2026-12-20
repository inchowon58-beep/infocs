"use client";

import {
  DEFAULT_TENANT_MODULES,
  TENANT_MODULE_OPTIONS,
  type TenantModules,
} from "@/lib/tenant/modules";

export function TenantModulesFieldset({
  value,
  onChange,
  disabled,
}: {
  value: TenantModules;
  onChange: (next: TenantModules) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset
      className="rounded-lg border border-slate-200 bg-slate-50/80 p-3"
      disabled={disabled}
    >
      <legend className="px-1 text-sm font-medium text-slate-800">
        사용 메뉴
      </legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {TENANT_MODULE_OPTIONS.map((opt) => (
          <label
            key={opt.key}
            className="flex cursor-pointer items-start gap-2 rounded-md border border-transparent bg-white px-2 py-2 text-sm hover:border-slate-200"
          >
            <input
              type="checkbox"
              className="mt-0.5"
              checked={value[opt.key]}
              onChange={(e) =>
                onChange({ ...value, [opt.key]: e.target.checked })
              }
            />
            <span>
              <span className="font-medium text-slate-900">{opt.label}</span>
              <span className="block text-xs text-slate-500">
                {opt.description}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function modulesSummaryLabel(modules: TenantModules): string {
  return TENANT_MODULE_OPTIONS.filter((o) => modules[o.key])
    .map((o) => o.label)
    .join(", ");
}

export { DEFAULT_TENANT_MODULES };