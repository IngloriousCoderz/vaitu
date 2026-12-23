import { sessionUser } from "@inglorious/supabase"

import { NOT_FOUND } from "../constants/index.js"
import { randomId } from "../text/index.js"
import { supabase } from "./client.js"

const EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
}

export const JOB_IMAGES_BUCKET = "job-images"
export const AVATARS_BUCKET = "avatars"

const BUCKETS = [JOB_IMAGES_BUCKET, AVATARS_BUCKET]

export function imageExtension(type) {
  return EXTENSIONS[type] ?? null
}

export async function uploadJobImage(file) {
  return uploadImage(file, JOB_IMAGES_BUCKET)
}

export async function uploadAvatar(file) {
  return uploadImage(file, AVATARS_BUCKET)
}

export async function deleteJobImage(path) {
  return deleteImage(path, JOB_IMAGES_BUCKET)
}

export async function deleteAvatar(path) {
  return deleteImage(path, AVATARS_BUCKET)
}

export async function deleteImage(path, bucket) {
  if (!path || !bucket) return
  const { error } = await supabase.storage.from(bucket).remove([path])
  if (error) throw error
}

export function imageRefFromUrl(url) {
  if (typeof url !== "string") return null
  for (const bucket of BUCKETS) {
    const marker = `/${bucket}/`
    const index = url.indexOf(marker)
    if (index === NOT_FOUND) continue
    const [rawPath] = url.slice(index + marker.length).split(/[?#]/)
    if (!rawPath) return null
    return { bucket, path: decodeURIComponent(rawPath) }
  }
  return null
}

async function uploadImage(file, bucket) {
  const extension = imageExtension(file.type)
  if (!extension) throw new Error("Unsupported image")
  const user = await sessionUser(supabase)
  if (!user) throw new Error("errors.notLoggedIn")
  const path = `${user.id}/${randomId()}.${extension}`
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type,
  })
  if (error) throw error
  return {
    bucket,
    path,
    url: supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl,
  }
}
