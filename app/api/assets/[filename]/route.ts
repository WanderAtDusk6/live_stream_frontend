import { readUploadedAsset } from "@/lib/studio-server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await context.params
    const asset = await readUploadedAsset(filename)
    if (!asset) {
      return new Response("Not found", { status: 404 })
    }
    const body = Buffer.from(asset.bytes)
    return new Response(body, {
      headers: {
        "Content-Type": asset.mime,
        "Content-Length": String(body.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch (error) {
    console.error("Failed to serve uploaded asset:", error)
    return new Response("Failed to read asset", { status: 500 })
  }
}
