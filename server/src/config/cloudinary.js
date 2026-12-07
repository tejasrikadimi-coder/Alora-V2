import { v2 as cloudinary } from "cloudinary";

function getCloudinaryCredentials() {
  return {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME?.trim(),
    api_key: process.env.CLOUDINARY_API_KEY?.trim(),
    api_secret: process.env.CLOUDINARY_API_SECRET?.trim(),
  };
}

export function isCloudinaryConfigured() {
  const credentials = getCloudinaryCredentials();
  const configured = Object.values(credentials).every(Boolean);
  if (configured) {
    cloudinary.config(credentials);
  }
  return configured;
}

export function extractCloudinaryPublicId(imageUrl) {
  if (!imageUrl || !imageUrl.includes("res.cloudinary.com") || !imageUrl.includes("/upload/")) {
    return null;
  }

  const afterUpload = imageUrl.split("/upload/")[1];
  if (!afterUpload) return null;

  // Remove optional version segment (e.g., v1733580000/) and file extension
  const withoutVersion = afterUpload.replace(/^v\d+\//, "");
  return withoutVersion.replace(/\.[^/.]+$/, "");
}

export function uploadImageBuffer(buffer, folder = "alora/products") {
  if (!isCloudinaryConfigured()) {
    return Promise.reject(new Error("Cloudinary is not configured on the server."));
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        transformation: [{ width: 1200, crop: "limit" }, { quality: "auto", fetch_format: "auto" }],
      },
      (error, result) => {
        if (error) {
          return reject(new Error(error.message || "Cloudinary upload failed."));
        }
        return resolve(result);
      }
    );

    stream.end(buffer);
  });
}

export async function deleteImageByUrl(imageUrl) {
  if (!isCloudinaryConfigured()) return;
  const publicId = extractCloudinaryPublicId(imageUrl);
  if (!publicId) return;

  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
  } catch (error) {
    console.error("Cloudinary cleanup failed:", error.message);
  }
}

export default cloudinary;