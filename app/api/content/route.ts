import { NextResponse } from "next/server"
import {
  SCREEN_SHARE_CONFIG,
  studioDocumentSchema,
} from "@/lib/studio"
import { archiveStudioHistory } from "@/lib/studio-history"
import { readStudioDocument, writeStudioDocument } from "@/lib/studio-server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET() {
  try {
    const config = await readStudioDocument()
    return NextResponse.json({ ...config, screenShare: SCREEN_SHARE_CONFIG })
  } catch (error) {
    console.error("Failed to read studio content:", error)
    return NextResponse.json(
      { error: "读取公告失败，请检查 data/studio.json 或刷新重试。" },
      { status: 500 }
    )
  }
}

export async function PUT(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "请求内容不是有效的 JSON。" }, { status: 400 })
  }

  const parsed = studioDocumentSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "公告内容校验失败，请检查后重试。",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    )
  }

  try {
    const saved = await writeStudioDocument(parsed.data)
    await archiveStudioHistory(saved).catch((error) => {
      console.error("Failed to archive studio history:", error)
    })
    return NextResponse.json({ ...saved, screenShare: SCREEN_SHARE_CONFIG })
  } catch (error) {
    console.error("Failed to save studio content:", error)
    return NextResponse.json(
      { error: "保存失败，未写入新内容。请稍后重试。" },
      { status: 500 }
    )
  }
}
