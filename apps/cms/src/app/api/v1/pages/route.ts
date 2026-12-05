import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess } from "@/lib/api-response";
import { parsePagination } from "@/lib/pagination";

export async function GET(request: Request) {
  const pagination = parsePagination(new URL(request.url).searchParams);
  if (!pagination.ok) {
    return apiError("INVALID_PAGINATION", pagination.message, 400);
  }
  const { page, pageSize } = pagination;

  const [pages, total] = await Promise.all([
    prisma.page.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.page.count({
      where: { status: "PUBLISHED" },
    }),
  ]);
  return apiSuccess(pages, { page, pageSize, total });
}
