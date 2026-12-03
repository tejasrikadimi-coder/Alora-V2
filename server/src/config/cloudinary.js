import { v2 as cloudinary } from "cloudinary";

const credentials = {
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
};

if (Object.values(credentials).every(Boolean)) {
  cloudinary.config(credentials);
}

export default cloudinary;