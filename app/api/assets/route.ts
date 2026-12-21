import { NextResponse } from "next/server"
import { MAX_UPLOAD_BYTES } from "@/lib/studio"
import {
  extensionForMime,
  listAssets,
  saveUploadedAsset,
} from "@/lib/studio-server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET() {
  try {
    const assets = await listAssets()
    return NextResponse.json({ assets })
  } catch (error) {
    console.error("Failed to list image assets:", error)
    return NextResponse.json(
      { error: "读取素材库失败，请稍后重试。" },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData()
    const file = formData.get("file")
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "请选择要上传的图片文件。" }, { status: 400 })
    }
    if (file.size === 0) {
      return NextResponse.json({ error: "图片文件是空的，请重新选择。" }, { status: 400 })
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "图片不能超过 8 MB，请压缩后再上传。" },
        { status: 413 }
      )
    }

    const mime = file.type.toLowerCase()
    if (!extensionForMime(mime)) {
      return NextResponse.json(
        { error: "仅支持 PNG、JPG、WebP、GIF、AVIF 图片。" },
        { status: 415 }
      )
    }

    const bytes = new Uint8Array(await file.arrayBuffer())
    const asset = await saveUploadedAsset(file.name, mime, bytes)
    return NextResponse.json({ asset }, { status: 201 })
  } catch (error) {
    console.error("Failed to upload image asset:", error)
    return NextResponse.json(
      { error: "上传失败，素材尚未保存。请检查文件后重试。" },
      { status: 500 }
    )
  }
}
