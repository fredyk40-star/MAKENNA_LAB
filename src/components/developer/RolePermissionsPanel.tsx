"use client";

import { useCallback, useEffect, useState } from "react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { AdaptiveSelect } from "@/components/developer/SearchableSelect";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { ShieldCheck } from "lucide-react";

type Role = { id: string; code: string; name: string };
type Permission = { id: string; code: string; name: string };

export function RolePermissionsPanel() {
  const { post, ready, csrfError } = useAuthFetch();
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [roleId, setRoleId] = useState("");
  const [granted, setGranted] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [busyCode, setBusyCode] = useState("");
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const loadGranted = useCallback(async (id: string) => {
    const response = await fetch(`/api/developer/roles/${encodeURIComponent(id)}/permissions`, {
      credentials: "include",
      cache: "no-store",
    });
    const data = (await response.json()) as { ok?: boolean; permissions?: string[] };
    if (!response.ok || data.ok === false) {
      throw new Error("Unable to load role permissions.");
    }
    setGranted(new Set(data.permissions ?? []));
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [roleResponse, permissionResponse] = await Promise.all([
          fetch("/api/developer/roles?pageSize=100", { credentials: "include", cache: "no-store" }),
          fetch("/api/developer/permissions?pageSize=100", { credentials: "include", cache: "no-store" }),
        ]);
        const roleData = (await roleResponse.json()) as { items?: Role[] };
        const permissionData = (await permissionResponse.json()) as { items?: Permission[] };
        if (!active) return;
        setRoles(roleData.items ?? []);
        setPermissions(permissionData.items ?? []);
        const first = roleData.items?.[0]?.id ?? "";
        setRoleId(first);
        if (first) await loadGranted(first);
      } catch (error) {
        if (active) {
          setMessage({
            tone: "error",
            text: error instanceof Error ? error.message : "Unable to load roles and permissions.",
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [loadGranted]);

  async function selectRole(id: string) {
    setRoleId(id);
    setMessage(null);
    try {
      await loadGranted(id);
    } catch (error) {
      setMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "Unable to load role permissions.",
      });
    }
  }

  async function toggle(code: string) {
    if (!roleId || !ready || busyCode) return;
    const grant = !granted.has(code);
    setBusyCode(code);
    setMessage(null);
    try {
      const result = await post(`/api/developer/roles/${encodeURIComponent(roleId)}/permissions`, {
        permissionCode: code,
        grant,
      });
      if (!result.ok) {
        setMessage({ tone: "error", text: result.error?.message ?? "Unable to update permission." });
        return;
      }
      setGranted((current) => {
        const next = new Set(current);
        if (grant) next.add(code);
        else next.delete(code);
        return next;
      });
      setMessage({ tone: "success", text: grant ? "Permission granted." : "Permission revoked." });
    } finally {
      setBusyCode("");
    }
  }

  return (
    <section className="rounded-3xl border border-emerald-400/20 bg-emerald-400/5 p-5 backdrop-blur-xl">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-200">
          <ShieldCheck className="size-4" aria-hidden />
        </span>
        <div>
          <h2 className="text-base font-semibold text-foreground">Grant permissions to a role</h2>
          <p className="text-sm text-foreground/55">Changes are validated and audited on the server.</p>
        </div>
      </div>

      {message && <div className="mt-4"><Alert tone={message.tone}>{message.text}</Alert></div>}
      <DeveloperCsrfNotice csrfError={csrfError} />

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <label className="text-sm text-foreground/60" htmlFor="role-select">Role</label>
        <AdaptiveSelect
          id="role-select"
          label="Role"
          value={roleId}
          onChange={(value) => void selectRole(value)}
          options={roles.map((role) => ({ id: role.id, label: `${role.name} (${role.code})` }))}
          placeholder="Select a role…"
          className="w-full min-w-0 rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground sm:w-auto"
        />
      </div>

      <div className="mt-5">
        {loading ? (
          <div className="h-32 animate-pulse rounded-2xl bg-foreground/5" />
        ) : permissions.length === 0 ? (
          <DeveloperEmptyState title="No permissions seeded" description="Run the database seeder to create the permission catalogue." />
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {permissions.map((permission) => {
              const enabled = granted.has(permission.code);
              return (
                <label
                  key={permission.id}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-foreground/10 bg-white/[0.03] p-3 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={enabled}
                    disabled={!roleId || !ready || busyCode === permission.code}
                    onChange={() => void toggle(permission.code)}
                    className="mt-0.5 size-4 accent-emerald-400"
                  />
                  <span className="min-w-0">
                    <span className="block font-medium text-foreground/85">{permission.name}</span>
                    <span className="block break-all text-xs text-foreground/40">{permission.code}</span>
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
