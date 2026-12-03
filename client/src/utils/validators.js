export const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim());
export const isNonEmpty = (value) => String(value ?? "").trim().length > 0;
export const isValidIndianPhone = (value) => /^[6-9]\d{9}$/.test(String(value).replace(/\D/g, ""));
