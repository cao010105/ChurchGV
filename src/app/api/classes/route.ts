import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { assertPermission } from "@/lib/rbac/authorization";
import { createClass, listClassesForActor } from "@/lib/services/class-service";
import { syncHiepThongLevelToClass } from "@/lib/services/curriculum-service";
import { departmentClassService } from "@/modules/classes/application/department-class-service";

export async function GET(req: Request) {
  try {
    const actor = await getCurrentActor();
    const active = assertPermission(actor, "classes", "VIEW");
    const { searchParams } = new URL(req.url);

    const type = searchParams.get("type");
    const departmentId = searchParams.get("departmentId");

    // 1. Hierarchical query: fetch active departments (Ngành)
    if (type === "departments") {
      const departments = await departmentClassService.listActiveDepartments(active);
      return NextResponse.json({ departments });
    }

    // 2. Hierarchical query: fetch active classes belonging to a specific department
    if (departmentId !== null) {
      const classes = await departmentClassService.listActiveClassesByDepartment(
        active,
        departmentId
      );
      return NextResponse.json({ classes });
    }

    // 3. Default full list (for /classes management tree)
    const classes = await listClassesForActor(active);
    return NextResponse.json({ classes });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = (await req.json()) as {
      curriculum_level?: number | string;
      curriculum_subject_id?: string;
      [key: string]: unknown;
    };
    const created = await createClass(actor, body);

    let syncedCurriculum: {
      levelName: string;
      lessonsCreated: number;
      topicsCreated: number;
      totalInLevel: number;
    } | null = null;

    const levelNum = Number(body.curriculum_level);
    if (
      created.node_type === "CLASS" &&
      Number.isInteger(levelNum) &&
      levelNum >= 1 &&
      levelNum <= 12
    ) {
      syncedCurriculum = await syncHiepThongLevelToClass(actor, {
        department_id: created.parent_id,
        class_id: created.id,
        subject_id: body.curriculum_subject_id || "sub_giao_ly",
        level: levelNum,
      });
    }

    return NextResponse.json(
      { class: created, syncedCurriculum },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
