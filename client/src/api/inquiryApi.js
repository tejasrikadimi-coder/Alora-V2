import axiosInstance from "./axiosInstance.js";

export function submitInquiry(payload, imageFile = null) {
  if (imageFile) {
    const formData = new FormData();
    Object.entries(payload).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== "") {
        formData.append(key, String(value).trim());
      }
    });
    formData.append("image", imageFile);

    return axiosInstance.post("/inquiries", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  }

  const cleanBody = {};
  Object.entries(payload).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      cleanBody[key] = String(value).trim();
    }
  });

  return axiosInstance.post("/inquiries", cleanBody);
}