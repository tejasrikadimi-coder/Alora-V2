import { notImplemented } from "./controllerHelpers.js";

export const register = notImplemented("Registration");
export const login = notImplemented("Login");
export const getCurrentUser = (req, res) => res.json({ user: req.user });
export const logout = (_req, res) => res.clearCookie("token").status(204).end();
