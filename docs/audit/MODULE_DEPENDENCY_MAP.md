# MODULE DEPENDENCY MAP – CHURCH EXAM SYSTEM

```mermaid
flowchart TB
    subgraph Presentation["Presentation Layer"]
        PAGES["src/app/(dashboard)/** & (auth)/**"]
        API["src/app/api/** (Controllers)"]
        UI["src/components/**"]
    end

    subgraph Application["Application & Service Layer"]
        SVC_AUTH["auth-service / user-service"]
        SVC_CUR["class-service / subject-service / curriculum-service"]
        SVC_Q["question-service / approval-service / bulk-import-service"]
        SVC_EX["ExamGeneratorService / exam-editor-service / blueprint-service"]
        SVC_EXP["DocumentExportService + ExamExportFactory"]
    end

    subgraph Domain["Domain Layer (Zero Framework / DB Dependencies)"]
        TYPES["src/types/domain.ts"]
        ERRORS["src/shared/domain/errors.ts"]
        STRAT_SEL["modules/exams/domain/selection-strategy.ts"]
        SNAP["modules/exams/domain/snapshot-factory.ts"]
        STRAT_EXP["modules/exports/domain/export-strategy.ts"]
        VAL["src/lib/validators/**"]
    end

    subgraph Infrastructure["Infrastructure Layer"]
        REPOS["src/lib/db/*-repositories.ts"]
        STORE["ITableStore (GoogleSheetsStore / MemoryTableStore)"]
        MUTEX["KeyedAsyncMutex"]
        DOCX["DocxExportStrategy"]
        PDF["PdfExportStrategy"]
        AUDIT["AuditLogger"]
    end

    PAGES --> UI
    PAGES --> Application
    API --> Application
    Application --> Domain
    Application --> REPOS
    Application --> AUDIT
    SVC_EXP --> DOCX & PDF
    REPOS --> STORE
    STORE --> MUTEX
    DOCX & PDF --> STRAT_EXP
```

**Nguyên tắc phụ thuộc:**
- Không có vòng lặp phụ thuộc (Zero circular dependencies).
- Domain Layer không import Next.js, React, `googleapis`, `docx`, hay `@react-pdf/renderer`.
- Presentation Layer không bao giờ import `GoogleSheetsStore` hay `googleapis`.

