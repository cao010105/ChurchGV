"use client";

import React, { useState } from "react";
import type { ActivityLogRecord } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DEFAULT_PAGE_SIZE,
  Pagination,
  paginateItems,
} from "@/components/ui/pagination";
import {
  formatAuditAction,
  formatAuditDetails,
  formatAuditEntity,
} from "@/lib/audit/format-audit";

export function AuditLogsTable({ logs }: { logs: ActivityLogRecord[] }) {
  const [page, setPage] = useState(1);
  const paged = paginateItems(logs, page, DEFAULT_PAGE_SIZE);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Lịch sử hoạt động gần nhất ({logs.length})</CardTitle>
      </CardHeader>
      <CardContent>
        {logs.length === 0 ? (
          <p className="py-8 text-center text-sm text-[var(--color-text-secondary)]">
            Chưa có bản ghi nhật ký nào.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-xs uppercase text-[var(--color-text-secondary)]">
                    <th className="py-2.5 pr-4">Thời gian</th>
                    <th className="py-2.5 pr-4">Người thực hiện</th>
                    <th className="py-2.5 pr-4">Hành động</th>
                    <th className="py-2.5 pr-4">Đối tượng</th>
                    <th className="py-2.5">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]/70">
                  {paged.items.map((log) => {
                    const detailText = formatAuditDetails(log);
                    return (
                      <tr key={log.id}>
                        <td className="whitespace-nowrap py-2.5 pr-4 text-xs text-[var(--color-text-secondary)]">
                          {new Date(log.created_at).toLocaleString("vi-VN")}
                        </td>
                        <td className="py-2.5 pr-4 text-xs font-medium text-[var(--color-text-primary)]">
                          {log.user_email}
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-4">
                          <Badge variant="navy">{formatAuditAction(log.action)}</Badge>
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-4 text-xs text-[var(--color-text-secondary)]">
                          {formatAuditEntity(log.entity_type)}
                        </td>
                        <td
                          className="max-w-md py-2.5 text-xs leading-relaxed text-[var(--color-text-primary)]"
                          title={detailText}
                        >
                          {detailText}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <Pagination
              page={paged.page}
              pageSize={DEFAULT_PAGE_SIZE}
              total={paged.total}
              onPageChange={setPage}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}

