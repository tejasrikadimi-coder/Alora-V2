import { v2 as cloudinary } from "cloudinary";

let configured = false;

export function ensureCloudinaryConfigured() {
  const credentials = {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME?.trim(),
    api_key: process.env.CLOUDINARY_API_KEY?.trim(),
    api_secret: process.env.CLOUDINARY_API_SECRET?.trim(),
  };

  if (!Object.values(credentials).every(Boolean)) {
    return false;
  }

  if (!configured) {
    cloudinary.config(credentials);
    configured = true;
  }

  return true;
}

export function extractCloudinaryPublicId(imageUrl) {
  if (!imageUrl || !imageUrl.includes("res.cloudinary.com") || !imageUrl.includes("/upload/")) {
    return null;
  }

  const afterUpload = imageUrl.split("/upload/")[1];
  if (!afterUpload) return null;

  const segments = afterUpload.split("/").filter(Boolean);

  // Drop leading transformation segments (e.g., "w_1200,c_limit" or "q_auto")
  while (
    segments.length > 1 &&
    (segments[0].includes(",") || /^[a-z]{1,3}_/.test(segments[0]))
  ) {
    segments.shift();
  }

  // Drop optional version segment (e.g., "v1733580000")
  if (segments.length > 1 && /^v\d+$/.test(segments[0])) {
    segments.shift();
  }

  const publicIdWithExt = segments.join("/");
  return publicIdWithExt ? publicIdWithExt.replace(/\.[^/.]+$/, "") : null;
}

export function uploadImageBuffer(buffer, folder = "alora/products") {
  ensureCloudinaryConfigured();

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        transformation: [{ width: 1200, crop: "limit" }, { quality: "auto", fetch_format: "auto" }],
      },
      (error, result) => {
        if (error) return reject(new Error(error.message || "Cloudinary upload failed."));
        return resolve(result);
      }
    );

    stream.end(buffer);
  });
}

export async function deleteImageByUrl(imageUrl) {
  if (!ensureCloudinaryConfigured()) return;
  const publicId = extractCloudinaryPublicId(imageUrl);
  if (!publicId) return;

  try {
    const result = await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
    if (result?.result && result.result !== "ok" && result.result !== "not found") {
      console.warn(`Cloudinary cleanup returned "${result.result}" for ${publicId}`);
    }
  } catch (error) {
    console.error("Cloudinary cleanup failed:", error.message);
  }
}

export default cloudinary;