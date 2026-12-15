# COLOR TOKENS – CHURCH EXAM SYSTEM

## 1. Bảng Màu Nền tảng (Light Mode vs Dark Mode)

| Token | Light Mode | Dark Mode | Mục đích sử dụng |
|---|---|---|---|
| `--color-primary` | `#3157C8` | `#5B7FF0` | Hành động chính, active nav, focus ring |
| `--color-primary-hover` | `#2446A8` | `#486CE0` | Trạng thái hover nút Primary |
| `--color-primary-soft` | `#EAF0FF` | `rgba(91,127,240,0.16)` | Nền active sidebar, badge chính, icon container |
| `--color-background` | `#F7F8FC` | `#0B1120` | Nền trang tổng thể |
| `--color-surface` | `#FFFFFF` | `#111827` | Nền Card, Sidebar, Topbar, Modal |
| `--color-border` | `#E5E7EB` | `#1F2937` | Viền Card, Input, Table |
| `--color-text-primary` | `#182230` | `#F1F5F9` | Tiêu đề, văn bản chính |
| `--color-text-secondary` | `#667085` | `#94A3B8` | Mô tả phụ, caption, nhãn |

## 2. Màu Trạng thái Nghiệp vụ Nhất quán
| Trạng thái | Badge Variant | Màu ngữ nghĩa |
|---|---|---|
| `APPROVED` / `ACTIVE` | `success` | Green (`#15803D` / `#4ADE80`) |
| `PENDING` | `warning` | Amber (`#D97706` / `#FBBF24`) |
| `REVISION_REQUIRED` | `orange` | Orange (`#EA580C` / `#FB923C`) |
| `REJECTED` / `SUSPENDED` | `danger` | Red (`#DC2626` / `#F87171`) |
| `DRAFT` | `default` | Neutral Gray |
| `ARCHIVED` | `muted` | Slate |

