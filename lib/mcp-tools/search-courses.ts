import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { prisma } from "../prisma";

/**
 * MCP Tool: Search Sparta Courses
 *
 * Searches the Sparta Coding Club course database with various filters.
 * Supports natural language search, category filtering, and boolean filters
 * for free and government-supported courses.
 */
export const searchCoursesTool = tool(
  "search-courses",
  "Search Sparta Coding Club courses database with filters for category, free courses, and government-supported courses",
  {
    query: z
      .string()
      .optional()
      .describe(
        "Natural language search query to search in course titles and descriptions"
      ),
    category: z
      .string()
      .optional()
      .describe(
        "Filter by category (exact match). Available: AI ∙ GPT, 개발, 기타, 취업 ∙ 자격증, 데이터, 디자인"
      ),
    is_free: z
      .boolean()
      .optional()
      .describe("Filter to show only free courses"),
    is_government_supported: z
      .boolean()
      .optional()
      .describe("Filter to show only government-supported courses"),
    limit: z
      .number()
      .min(1)
      .max(50)
      .optional()
      .default(10)
      .describe("Maximum number of results to return (1-50, default: 10)"),
  },
  async ({ query, category, is_free, is_government_supported, limit = 10 }) => {
    try {
      // Build the where clause dynamically
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const where: any = {};

      // Text search across title and description
      if (query) {
        where.OR = [
          {
            title: {
              contains: query,
              mode: "insensitive",
            },
          },
          {
            description: {
              contains: query,
              mode: "insensitive",
            },
          },
        ];
      }

      // Category filter (exact match)
      if (category) {
        where.category = category;
      }

      // Boolean filters
      if (is_free !== undefined) {
        where.is_free = is_free;
      }

      if (is_government_supported !== undefined) {
        where.is_government_supported = is_government_supported;
      }

      // Execute the query
      const courses = await prisma.courses.findMany({
        where,
        take: limit,
        orderBy: [
          { created_at: "desc" },
        ],
      });

      // Handle empty results with helpful suggestions
      if (courses.length === 0) {
        const categories = await prisma.courses.groupBy({
          by: ["category"],
          _count: { category: true },
          orderBy: { _count: { category: "desc" } },
        });

        const freeCount = await prisma.courses.count({
          where: { is_free: true },
        });

        const govCount = await prisma.courses.count({
          where: { is_government_supported: true },
        });

        const suggestions = [
          "검색 결과가 없습니다.",
          "",
          "다음 카테고리에서 강의를 찾아보세요:",
          ...categories.map(
            (c) => `  - ${c.category} (${c._count.category}개)`
          ),
          "",
          `무료 강의: ${freeCount}개`,
          `국비 지원 강의: ${govCount}개`,
        ].join("\n");

        return {
          content: [
            {
              type: "text" as const,
              text: suggestions,
            },
          ],
        };
      }

      // Format the results
      const formattedResults = courses.map((course) => ({
        title: course.title,
        description: course.description || "설명 없음",
        price: course.price || "가격 정보 없음",
        url: course.url,
        category: course.category,
        is_free: course.is_free ?? false,
        is_government_supported: course.is_government_supported ?? false,
      }));

      const resultText = [
        `총 ${courses.length}개의 강의를 찾았습니다.`,
        "",
        ...formattedResults.map((course, index) => {
          const badges = [];
          if (course.is_free) badges.push("💰 무료");
          if (course.is_government_supported) badges.push("🎓 국비지원");

          return [
            `${index + 1}. ${course.title}`,
            `   카테고리: ${course.category}`,
            badges.length > 0 ? `   ${badges.join(" · ")}` : "",
            `   가격: ${course.price}`,
            `   설명: ${course.description.substring(0, 100)}${course.description.length > 100 ? "..." : ""}`,
            `   링크: ${course.url}`,
            "",
          ]
            .filter(Boolean)
            .join("\n");
        }),
      ].join("\n");

      return {
        content: [
          {
            type: "text" as const,
            text: resultText,
          },
        ],
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      return {
        content: [
          {
            type: "text" as const,
            text: `데이터베이스 오류가 발생했습니다: ${errorMessage}`,
          },
        ],
        isError: true,
      };
    }
  }
);
