"use client";

import React, { useState } from "react";
import type { RoleCode, UserStatus } from "@/types/domain";
import type { UserWithAccess } from "@/lib/services/user-service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";
import { GuidePanel } from "@/components/shared/guide-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";
import {
  DEFAULT_PAGE_SIZE,
  Pagination,
  paginateItems,
} from "@/components/ui/pagination";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { UserPlus, Lock, Unlock } from "lucide-react";
import { formatRoleLabel, formatStatusLabel } from "@/lib/ui/labels";

const ALL_ROLES: Array<{ code: RoleCode; label: string }> = [
  { code: "SUPER_ADMIN", label: "Super Admin" },
  { code: "EDUCATION_ADMIN", label: "Admin giáo dục" },
  { code: "PRIEST_APPROVER", label: "Cha – Phê duyệt cấp cao" },
  { code: "SENIOR_LEADER_APPROVER", label: "Huynh trưởng cấp cao" },
  { code: "TEACHER_LEADER", label: "Giáo viên / Huynh trưởng" },
  { code: "VIEWER", label: "Viewer" },
];

interface UsersManagerProps {
  initialUsers: UserWithAccess[];
  canCreate: boolean;
  canEdit: boolean;
  isSuperAdmin: boolean;
}

export function UsersManager({
  initialUsers,
  canCreate,
  canEdit,
  isSuperAdmin,
}: UsersManagerProps) {
  const [users, setUsers] = useState<UserWithAccess[]>(initialUsers);
  const [page, setPage] = useState(1);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<RoleCode>("TEACHER_LEADER");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const { notifySuccess, notifyError } = useGlobalNotification();

  async function refresh() {
    const res = await fetch("/api/admin/users");
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          full_name: fullName,
          roles: [role],
          status: "ACTIVE",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error ?? "Không thể thêm tài khoản.";
        setError(msg);
        notifyError({ title: "Không thể thêm tài khoản", message: msg });
      } else {
        setEmail("");
        setFullName("");
        setSuccess(`Đã thêm tài khoản ${data.user.email}.`);
        notifySuccess({
          title: "Thêm tài khoản thành công!",
          message: `Tài khoản ${data.user.email} đã được cấp quyền vào hệ thống.`,
          details: [
            { label: "Họ và tên", value: data.user.full_name },
            { label: "Email Google", value: data.user.email },
          ],
          statusText: "Người dùng có thể đăng nhập bằng Google ngay bây giờ.",
        });
        await refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  async function updateUser(
    userId: string,
    payload: { status?: UserStatus; roles?: RoleCode[] }
  ) {
    setError(null);
    setSuccess(null);
    const res = await fetch(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      const msg = data.error ?? "Cập nhật thất bại.";
      setError(msg);
      notifyError({ title: "Cập nhật tài khoản thất bại", message: msg });
    } else {
      setSuccess("Đã cập nhật tài khoản thành công.");
      notifySuccess({
        title: "Cập nhật tài khoản thành công!",
        message: "Vai trò / trạng thái tài khoản đã được lưu và áp dụng ngay.",
        autoCloseMs: 3000,
      });
      await refresh();
    }
  }

  const pagedUsers = paginateItems(users, page, DEFAULT_PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Quản trị Tài khoản &amp; Phân quyền RBAC
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Cấp vai trò, khóa/mở khóa tài khoản và theo dõi thời điểm đăng nhập
          gần nhất. Tài khoản Google mới tự đăng nhập không bao giờ nhận quyền
          Admin.
        </p>
      </div>

      <GuidePanel {...PAGE_GUIDES.admin} />

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {success}
        </div>
      )}

      {canCreate && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-4 w-4" />
              Thêm tài khoản mới
            </CardTitle>
            <CardDescription>
              Thêm trước email Google và gán vai trò phù hợp (Cha, Admin giáo
              dục, Huynh trưởng cấp cao...).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleCreate}
              className="grid gap-4 md:grid-cols-4"
            >
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Email Google
                </label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="giaolyvien@gmail.com"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Họ và tên
                </label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyễn Văn A"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Vai trò
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as RoleCode)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  {ALL_ROLES.filter(
                    (r) => isSuperAdmin || r.code !== "SUPER_ADMIN"
                  ).map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <Button type="submit" disabled={loading} className="w-full">
                  {loading ? "Đang thêm..." : "Thêm tài khoản"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Danh sách Tài khoản ({users.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-4">Người dùng</th>
                  <th className="py-2.5 pr-4">Vai trò</th>
                  <th className="py-2.5 pr-4">Trạng thái</th>
                  <th className="py-2.5 pr-4">Đăng nhập gần nhất</th>
                  {canEdit && <th className="py-2.5 text-right">Thao tác</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedUsers.items.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-4">
                      <div className="font-medium text-slate-900">
                        {u.full_name}
                      </div>
                      <div className="text-xs text-slate-500">{u.email}</div>
                    </td>
                    <td className="py-3 pr-4">
                      {canEdit ? (
                        <select
                          value={u.roles[0] ?? "VIEWER"}
                          onChange={(e) =>
                            updateUser(u.id, {
                              roles: [e.target.value as RoleCode],
                            })
                          }
                          className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs"
                        >
                          {ALL_ROLES.filter(
                            (r) => isSuperAdmin || r.code !== "SUPER_ADMIN"
                          ).map((r) => (
                            <option key={r.code} value={r.code}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {u.roles.map((r) => (
                            <Badge key={r} variant="navy">
                              {formatRoleLabel(r)}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <Badge
                        variant={
                          u.status === "ACTIVE"
                            ? "success"
                            : u.status === "PENDING"
                              ? "warning"
                              : "danger"
                        }
                      >
                        {formatStatusLabel(u.status)}
                      </Badge>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-500">
                      {u.last_login_at
                        ? new Date(u.last_login_at).toLocaleString("vi-VN")
                        : "Chưa đăng nhập"}
                    </td>
                    {canEdit && (
                      <td className="py-3 text-right">
                        {u.status === "ACTIVE" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              updateUser(u.id, { status: "SUSPENDED" })
                            }
                          >
                            <Lock className="h-3.5 w-3.5" />
                            Khóa
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              updateUser(u.id, { status: "ACTIVE" })
                            }
                          >
                            <Unlock className="h-3.5 w-3.5" />
                            Mở khóa
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={pagedUsers.page}
            pageSize={DEFAULT_PAGE_SIZE}
            total={pagedUsers.total}
            onPageChange={setPage}
          />
        </CardContent>
      </Card>
    </div>
  );
}

