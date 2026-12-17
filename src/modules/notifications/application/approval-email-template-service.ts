/**
 * Escapes HTML special characters to strictly prevent HTML/XSS injection inside emails.
 */
export function escapeHtml(raw: string): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Strips raw HTML tags and truncates safely for email previews.
 */
export function safePreviewText(raw: string, maxLen = 280): string {
  const plain = String(raw ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= maxLen) return plain;
  return `${plain.slice(0, maxLen - 1)}…`;
}

/**
 * Ensures links in emails always use the official HTTPS application origin.
 * Never embeds auth tokens or public one-click approval endpoints.
 */
export function buildOfficialAppUrl(path: string, appBaseUrl?: string): string {
  const rawBase = (
    appBaseUrl ||
    process.env.APP_BASE_URL ||
    process.env.NEXTAUTH_URL ||
    "https://church-gv.vercel.app"
  )
    .trim()
    .replace(/\/+$/, "");

  const safeBase = rawBase.startsWith("https://")
    ? rawBase
    : rawBase.startsWith("http://localhost")
      ? rawBase
      : `https://${rawBase.replace(/^https?:\/\//, "")}`;

  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${safeBase}${cleanPath}`;
}

export interface SeniorLeaderEmailPayload {
  submissionId: string;
  questionCode: string;
  questionContent: string;
  departmentName: string;
  className: string;
  subjectName: string;
  topicName: string;
  submitterName: string;
  submittedAt: string;
  questionTypeLabel: string;
  appBaseUrl?: string;
}

export interface PriestEscalationEmailPayload {
  submissionId: string;
  questionCode: string;
  questionContent: string;
  options: Array<{ key: string; content: string; isCorrect: boolean }>;
  suggestedAnswer: string;
  departmentName: string;
  className: string;
  subjectName: string;
  topicName: string;
  creatorName: string;
  escalatorName: string;
  escalatedAt: string;
  escalationReason: string;
  step1HistorySummary: string;
  appBaseUrl?: string;
}

function wrapResponsiveHtml(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#182230;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f6fb;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background-color:#1e3a5f;padding:20px 24px;color:#ffffff;">
              <div style="font-size:12px;letter-spacing:0.06em;text-transform:uppercase;opacity:0.85;">CHURCH GV • Hệ thống Ngân hàng Câu hỏi</div>
              <div style="font-size:18px;font-weight:700;margin-top:4px;">${escapeHtml(title)}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;font-size:14px;line-height:1.6;color:#182230;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;border-top:1px solid #e5e7eb;padding:16px 24px;font-size:12px;color:#64748b;">
              Email thông báo tự động từ hệ thống <strong>CHURCH GV</strong>. Vui lòng đăng nhập bằng tài khoản Google được cấp quyền để xử lý phê duyệt. Không trả lời trực tiếp email này.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export class ApprovalEmailTemplateService {
  static renderSeniorLeaderPendingEmail(payload: SeniorLeaderEmailPayload): {
    subject: string;
    html: string;
    text: string;
  } {
    const subject = "[CHURCH GV] Có câu hỏi mới cần phê duyệt";
    const preview = safePreviewText(payload.questionContent, 260);
    const approvalUrl = buildOfficialAppUrl(
      `/approvals?submissionId=${encodeURIComponent(payload.submissionId)}`,
      payload.appBaseUrl
    );

    const bodyHtml = `
      <p style="margin:0 0 14px;">Kính chào Huynh trưởng,</p>
      <p style="margin:0 0 16px;">Có một câu hỏi mới vừa được gửi lên hàng chờ phê duyệt trong phạm vi phụ trách của bạn:</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e5e7eb;border-radius:8px;background-color:#f8fafc;margin-bottom:18px;">
        <tr><td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;"><strong>Mã câu hỏi:</strong> ${escapeHtml(payload.questionCode)}</td></tr>
        <tr><td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;"><strong>Loại câu hỏi:</strong> ${escapeHtml(payload.questionTypeLabel)}</td></tr>
        <tr><td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;"><strong>Phạm vi:</strong> ${escapeHtml(payload.departmentName)} &bull; ${escapeHtml(payload.className)} &bull; ${escapeHtml(payload.subjectName)}${payload.topicName ? ` &bull; ${escapeHtml(payload.topicName)}` : ""}</td></tr>
        <tr><td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;"><strong>Người gửi:</strong> ${escapeHtml(payload.submitterName)} (${escapeHtml(payload.submittedAt)})</td></tr>
        <tr><td style="padding:12px 14px;"><strong>Nội dung câu hỏi (rút gọn):</strong><div style="margin-top:6px;color:#334155;">${escapeHtml(preview)}</div></td></tr>
      </table>
      <p style="margin:0 0 20px;text-align:center;">
        <a href="${escapeHtml(approvalUrl)}" style="display:inline-block;background-color:#3157c8;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:8px;">Mở trang Phê duyệt câu hỏi</a>
      </p>
      <p style="margin:0;font-size:12px;color:#64748b;">Nếu nút không hoạt động, vui lòng mở đường dẫn sau sau khi đăng nhập:<br/>${escapeHtml(approvalUrl)}</p>
    `;

    const text = [
      subject,
      "",
      "Kính chào Huynh trưởng,",
      "Có một câu hỏi mới vừa được gửi lên hàng chờ phê duyệt trong phạm vi phụ trách của bạn:",
      `- Mã câu hỏi: ${payload.questionCode}`,
      `- Loại câu hỏi: ${payload.questionTypeLabel}`,
      `- Ngành / Lớp / Môn / Chủ đề: ${payload.departmentName} | ${payload.className} | ${payload.subjectName} | ${payload.topicName || "Chưa gắn chủ đề"}`,
      `- Người gửi: ${payload.submitterName}`,
      `- Thời gian gửi: ${payload.submittedAt}`,
      `- Nội dung câu hỏi: ${preview}`,
      "",
      `Mở trang phê duyệt (yêu cầu đăng nhập): ${approvalUrl}`,
    ].join("\n");

    return {
      subject,
      html: wrapResponsiveHtml("Có câu hỏi mới cần phê duyệt", bodyHtml),
      text,
    };
  }

  static renderPriestEscalationEmail(payload: PriestEscalationEmailPayload): {
    subject: string;
    html: string;
    text: string;
  } {
    const subject =
      "[CHURCH GV] Yêu cầu phê duyệt cấp cao – Câu hỏi cần Cha xem xét";
    const safeContent = safePreviewText(payload.questionContent, 1200);
    const approvalUrl = buildOfficialAppUrl(
      `/approvals/escalated?submissionId=${encodeURIComponent(payload.submissionId)}`,
      payload.appBaseUrl
    );

    const optionsHtml =
      payload.options.length > 0
        ? `<ul style="margin:8px 0 0;padding-left:18px;">${payload.options
            .map(
              (o) =>
                `<li style="margin-bottom:4px;"><strong>${escapeHtml(o.key)}.</strong> ${escapeHtml(safePreviewText(o.content, 300))}${o.isCorrect ? ' <span style="color:#15803d;font-weight:700;">(Đáp án đề xuất)</span>' : ""}</li>`
            )
            .join("")}</ul>`
        : "";

    const bodyHtml = `
      <p style="margin:0 0 14px;">Kính thưa Cha,</p>
      <p style="margin:0 0 16px;">Huynh trưởng <strong>${escapeHtml(payload.escalatorName)}</strong> vừa chuyển lên Cha một yêu cầu phê duyệt cấp cao cần thẩm định:</p>
      <div style="border-left:4px solid #d97706;background-color:#fffbeb;padding:12px 14px;border-radius:6px;margin-bottom:16px;">
        <div style="font-size:12px;font-weight:700;color:#92400e;text-transform:uppercase;">Lý do chuyển cấp</div>
        <div style="margin-top:4px;color:#78350f;">${escapeHtml(payload.escalationReason)}</div>
      </div>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e5e7eb;border-radius:8px;background-color:#f8fafc;margin-bottom:18px;">
        <tr><td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;"><strong>Mã câu hỏi:</strong> ${escapeHtml(payload.questionCode)}</td></tr>
        <tr><td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;"><strong>Phạm vi:</strong> ${escapeHtml(payload.departmentName)} &bull; ${escapeHtml(payload.className)} &bull; ${escapeHtml(payload.subjectName)}${payload.topicName ? ` &bull; ${escapeHtml(payload.topicName)}` : ""}</td></tr>
        <tr><td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;"><strong>Người tạo câu hỏi:</strong> ${escapeHtml(payload.creatorName)}</td></tr>
        <tr><td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;"><strong>Người chuyển cấp:</strong> ${escapeHtml(payload.escalatorName)} (${escapeHtml(payload.escalatedAt)})</td></tr>
        <tr><td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;"><strong>Lịch sử xử lý cấp 1:</strong> ${escapeHtml(payload.step1HistorySummary)}</td></tr>
        <tr><td style="padding:12px 14px;">
          <strong>Nội dung câu hỏi:</strong>
          <div style="margin-top:6px;color:#1e293b;">${escapeHtml(safeContent)}</div>
          ${optionsHtml}
          ${payload.suggestedAnswer ? `<div style="margin-top:8px;color:#15803d;"><strong>Đáp án đề xuất:</strong> ${escapeHtml(payload.suggestedAnswer)}</div>` : ""}
        </td></tr>
      </table>
      <p style="margin:0 0 20px;text-align:center;">
        <a href="${escapeHtml(approvalUrl)}" style="display:inline-block;background-color:#1e3a5f;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:8px;">Mở trang Phê duyệt Cấp cao</a>
      </p>
      <p style="margin:0;font-size:12px;color:#64748b;">Cha vui lòng đăng nhập tài khoản được phân quyền để xem chi tiết và quyết định phê duyệt:<br/>${escapeHtml(approvalUrl)}</p>
    `;

    const optionsText =
      payload.options.length > 0
        ? payload.options
            .map(
              (o) =>
                `  ${o.key}. ${safePreviewText(o.content, 300)}${o.isCorrect ? " [Đáp án đề xuất]" : ""}`
            )
            .join("\n")
        : "";

    const text = [
      subject,
      "",
      "Kính thưa Cha,",
      `Huynh trưởng ${payload.escalatorName} vừa chuyển lên Cha một câu hỏi cần phê duyệt cấp cao.`,
      `- Mã câu hỏi: ${payload.questionCode}`,
      `- Phạm vi: ${payload.departmentName} | ${payload.className} | ${payload.subjectName} | ${payload.topicName || "Chưa gắn chủ đề"}`,
      `- Người tạo câu hỏi: ${payload.creatorName}`,
      `- Người chuyển cấp: ${payload.escalatorName}`,
      `- Thời gian chuyển cấp: ${payload.escalatedAt}`,
      `- Lý do chuyển cấp: ${payload.escalationReason}`,
      `- Lịch sử xử lý cấp 1: ${payload.step1HistorySummary}`,
      `- Nội dung câu hỏi: ${safeContent}`,
      ...(optionsText ? ["- Các phương án trả lời:", optionsText] : []),
      ...(payload.suggestedAnswer
        ? [`- Đáp án đề xuất: ${payload.suggestedAnswer}`]
        : []),
      "",
      `Mở trang phê duyệt cấp cao (yêu cầu đăng nhập): ${approvalUrl}`,
    ].join("\n");

    return {
      subject,
      html: wrapResponsiveHtml(
        "Yêu cầu phê duyệt cấp cao – Cần Cha xem xét",
        bodyHtml
      ),
      text,
    };
  }

  static renderConnectionTestEmail(testerEmail: string): {
    subject: string;
    html: string;
    text: string;
  } {
    const subject = "[CHURCH GV] Kiểm tra kết nối gửi Email thông báo";
    const bodyHtml = `
      <p style="margin:0 0 12px;">Xin chào Quản trị viên,</p>
      <p style="margin:0 0 12px;">Đây là email kiểm tra kết nối từ hệ thống <strong>CHURCH GV</strong> (gửi theo yêu cầu của <strong>${escapeHtml(testerEmail)}</strong>).</p>
      <p style="margin:0;color:#15803d;font-weight:600;">Kết nối nhà cung cấp Email đã hoạt động bình thường!</p>
    `;
    const text = `Xin chào Quản trị viên,\nĐây là email kiểm tra kết nối từ hệ thống CHURCH GV (gửi theo yêu cầu của ${testerEmail}). Kết nối đã hoạt động bình thường!`;
    return {
      subject,
      html: wrapResponsiveHtml("Kiểm tra kết nối Email", bodyHtml),
      text,
    };
  }

  static renderTeacherApprovalResultEmail(payload: {
    submitterName: string;
    batchCode: string;
    submittedAt: string;
    processedAt: string;
    totals: {
      processed: number;
      approved: number;
      rejected: number;
      revisionRequired: number;
      pending: number;
    };
    byClass: Array<{
      departmentName: string;
      className: string;
      subjectName: string;
      approved: number;
      rejected: number;
      revisionRequired: number;
    }>;
    approvedItems: Array<{
      code: string;
      preview: string;
      scopeLabel: string;
      versionNumber: number;
    }>;
    rejectedItems: Array<{
      code: string;
      content: string;
      scopeLabel: string;
      reason: string;
      reviewerName: string;
      processedAt: string;
    }>;
    revisionItems: Array<{
      code: string;
      content: string;
      scopeLabel: string;
      reason: string;
      guidance: string;
    }>;
    appBaseUrl?: string;
  }): { subject: string; html: string; text: string } {
    const subject = `[CHURCH GV] Kết quả phê duyệt câu hỏi – ${payload.submitterName}`;
    const myQuestionsUrl = buildOfficialAppUrl(
      "/my-questions",
      payload.appBaseUrl
    );

    const byClassRowsHtml = payload.byClass
      .map(
        (c) => `<tr>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;">${escapeHtml(c.departmentName)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;">${escapeHtml(c.className)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;">${escapeHtml(c.subjectName)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:center;color:#15803d;font-weight:600;">${c.approved}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:center;color:#dc2626;font-weight:600;">${c.rejected}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:center;color:#d97706;font-weight:600;">${c.revisionRequired}</td>
        </tr>`
      )
      .join("");

    const approvedSectionHtml =
      payload.approvedItems.length > 0
        ? `<h3 style="margin:18px 0 8px;font-size:15px;color:#15803d;">Danh sách câu được phê duyệt (${payload.approvedItems.length})</h3>
           <ul style="margin:0;padding-left:18px;">
             ${payload.approvedItems
               .map(
                 (item) => `<li style="margin-bottom:8px;">
                   <strong>${escapeHtml(item.code)}</strong> (Phiên bản v${item.versionNumber}) — <em>${escapeHtml(item.scopeLabel)}</em><br/>
                   <span style="color:#334155;">${escapeHtml(safePreviewText(item.preview, 220))}</span>
                 </li>`
               )
               .join("")}
           </ul>`
        : "";

    const rejectedSectionHtml =
      payload.rejectedItems.length > 0
        ? `<h3 style="margin:18px 0 8px;font-size:15px;color:#dc2626;">Danh sách câu bị từ chối (${payload.rejectedItems.length})</h3>
           ${payload.rejectedItems
             .map(
               (item) => `<div style="border:1px solid #fecaca;background-color:#fef2f2;border-radius:8px;padding:12px;margin-bottom:10px;">
                 <div><strong>${escapeHtml(item.code)}</strong> — <em>${escapeHtml(item.scopeLabel)}</em></div>
                 <div style="margin-top:4px;color:#1e293b;">${escapeHtml(safePreviewText(item.content, 500))}</div>
                 <div style="margin-top:6px;color:#991b1b;"><strong>Lý do từ chối:</strong> ${escapeHtml(item.reason)}</div>
                 <div style="margin-top:4px;font-size:12px;color:#64748b;">Người xử lý: ${escapeHtml(item.reviewerName)} • Thời gian: ${escapeHtml(item.processedAt)}</div>
               </div>`
             )
             .join("")}`
        : "";

    const revisionSectionHtml =
      payload.revisionItems.length > 0
        ? `<h3 style="margin:18px 0 8px;font-size:15px;color:#d97706;">Danh sách câu cần chỉnh sửa (${payload.revisionItems.length})</h3>
           ${payload.revisionItems
             .map(
               (item) => `<div style="border:1px solid #fde68a;background-color:#fffbeb;border-radius:8px;padding:12px;margin-bottom:10px;">
                 <div><strong>${escapeHtml(item.code)}</strong> — <em>${escapeHtml(item.scopeLabel)}</em></div>
                 <div style="margin-top:4px;color:#1e293b;">${escapeHtml(safePreviewText(item.content, 500))}</div>
                 <div style="margin-top:6px;color:#92400e;"><strong>Nội dung yêu cầu chỉnh sửa:</strong> ${escapeHtml(item.reason)}</div>
                 <div style="margin-top:4px;font-size:12px;color:#78350f;"><strong>Hướng dẫn:</strong> ${escapeHtml(item.guidance)}</div>
               </div>`
             )
             .join("")}`
        : "";

    const bodyHtml = `
      <p style="margin:0 0 12px;">Kính chào <strong>${escapeHtml(payload.submitterName)}</strong>,</p>
      <p style="margin:0 0 16px;">Hệ thống gửi đến bạn kết quả phê duyệt câu hỏi cho đợt gửi duyệt <strong>${escapeHtml(payload.batchCode)}</strong>:</p>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e5e7eb;border-radius:8px;background-color:#f8fafc;margin-bottom:16px;">
        <tr><td style="padding:8px 14px;border-bottom:1px solid #e5e7eb;"><strong>Mã đợt gửi duyệt:</strong> ${escapeHtml(payload.batchCode)}</td></tr>
        <tr><td style="padding:8px 14px;border-bottom:1px solid #e5e7eb;"><strong>Ngày gửi:</strong> ${escapeHtml(payload.submittedAt)} &bull; <strong>Ngày xử lý:</strong> ${escapeHtml(payload.processedAt)}</td></tr>
        <tr><td style="padding:10px 14px;">
          <strong>Tổng quan:</strong> Đã xử lý <strong>${payload.totals.processed}</strong> câu —
          <span style="color:#15803d;">Được duyệt: <strong>${payload.totals.approved}</strong></span> &bull;
          <span style="color:#dc2626;">Từ chối: <strong>${payload.totals.rejected}</strong></span> &bull;
          <span style="color:#d97706;">Cần chỉnh sửa: <strong>${payload.totals.revisionRequired}</strong></span>
          ${payload.totals.pending > 0 ? ` &bull; <span style="color:#475569;">Còn chờ xử lý: <strong>${payload.totals.pending}</strong></span>` : ""}
        </td></tr>
      </table>

      <h3 style="margin:16px 0 8px;font-size:15px;color:#182230;">Tổng hợp theo Ngành / Lớp / Môn học</h3>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e5e7eb;border-radius:8px;font-size:13px;margin-bottom:16px;">
        <thead>
          <tr style="background-color:#f1f5f9;">
            <th style="padding:8px 10px;text-align:left;border-bottom:1px solid #e5e7eb;">Ngành</th>
            <th style="padding:8px 10px;text-align:left;border-bottom:1px solid #e5e7eb;">Lớp</th>
            <th style="padding:8px 10px;text-align:left;border-bottom:1px solid #e5e7eb;">Môn học</th>
            <th style="padding:8px 10px;text-align:center;border-bottom:1px solid #e5e7eb;">Duyệt</th>
            <th style="padding:8px 10px;text-align:center;border-bottom:1px solid #e5e7eb;">Từ chối</th>
            <th style="padding:8px 10px;text-align:center;border-bottom:1px solid #e5e7eb;">Cần sửa</th>
          </tr>
        </thead>
        <tbody>${byClassRowsHtml}</tbody>
      </table>

      ${approvedSectionHtml}
      ${rejectedSectionHtml}
      ${revisionSectionHtml}

      <p style="margin:22px 0 16px;text-align:center;">
        <a href="${escapeHtml(myQuestionsUrl)}" style="display:inline-block;background-color:#3157c8;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:8px;">Mở mục Câu hỏi của tôi</a>
      </p>
      <p style="margin:0;font-size:12px;color:#64748b;">Vui lòng đăng nhập bằng tài khoản Google của bạn để xem chi tiết hoặc chỉnh sửa câu hỏi:<br/>${escapeHtml(myQuestionsUrl)}</p>
    `;

    const textLines: string[] = [
      subject,
      "",
      `Kính chào ${payload.submitterName},`,
      `Mã đợt gửi duyệt: ${payload.batchCode}`,
      `Ngày gửi: ${payload.submittedAt} | Ngày xử lý: ${payload.processedAt}`,
      `Tổng số câu đã xử lý: ${payload.totals.processed} | Được duyệt: ${payload.totals.approved} | Từ chối: ${payload.totals.rejected} | Cần chỉnh sửa: ${payload.totals.revisionRequired}${payload.totals.pending > 0 ? ` | Còn chờ xử lý: ${payload.totals.pending}` : ""}`,
      "",
      "TỔNG HỢP THEO LỚP:",
      ...payload.byClass.map(
        (c) =>
          `- ${c.departmentName} / ${c.className} / ${c.subjectName}: Duyệt ${c.approved}, Từ chối ${c.rejected}, Cần sửa ${c.revisionRequired}`
      ),
    ];

    if (payload.approvedItems.length > 0) {
      textLines.push("", "CÂU ĐƯỢC DUYỆT:");
      for (const item of payload.approvedItems) {
        textLines.push(
          `- ${item.code} (v${item.versionNumber}) [${item.scopeLabel}]: ${safePreviewText(item.preview, 220)}`
        );
      }
    }
    if (payload.rejectedItems.length > 0) {
      textLines.push("", "CÂU BỊ TỪ CHỐI:");
      for (const item of payload.rejectedItems) {
        textLines.push(
          `- ${item.code} [${item.scopeLabel}]: ${safePreviewText(item.content, 400)} | Lý do từ chối: ${item.reason} | Người xử lý: ${item.reviewerName} (${item.processedAt})`
        );
      }
    }
    if (payload.revisionItems.length > 0) {
      textLines.push("", "CÂU CẦN CHỈNH SỬA:");
      for (const item of payload.revisionItems) {
        textLines.push(
          `- ${item.code} [${item.scopeLabel}]: ${safePreviewText(item.content, 400)} | Yêu cầu sửa: ${item.reason} | Hướng dẫn: ${item.guidance}`
        );
      }
    }
    textLines.push("", `Xem chi tiết (yêu cầu đăng nhập): ${myQuestionsUrl}`);

    return {
      subject,
      html: wrapResponsiveHtml("Kết quả phê duyệt câu hỏi", bodyHtml),
      text: textLines.join("\n"),
    };
  }
}

