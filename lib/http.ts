import { NextResponse } from "next/server";

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Admin-Token",
};

export function jsonOk(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: CORS_HEADERS });
}

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status, headers: CORS_HEADERS });
}

export function corsOptions() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export function checkAdminAuth(req: Request): NextResponse | null {
  const token = process.env.CHATWIDGET_ADMIN_TOKEN?.trim();
  if (!token) return null; // Open in local dev unless CHATWIDGET_ADMIN_TOKEN is set

  const header =
    req.headers.get("x-admin-token") ||
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    "";

  if (header !== token) {
    return jsonError("Unauthorized: missing or invalid admin token.", 401);
  }
  return null;
}
