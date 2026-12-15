import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { assertPermission } from "@/lib/rbac/authorization";
import { createClass, listClassesForActor } from "@/lib/services/class-service";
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
    const body = await req.json();
    const created = await createClass(actor, body);
    return NextResponse.json({ class: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
