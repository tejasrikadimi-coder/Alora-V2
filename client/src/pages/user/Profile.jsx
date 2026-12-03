import { useAuth } from "../../context/AuthContext.jsx";

export default function Profile() {
  const { user } = useAuth();
  return <section className="mx-auto max-w-3xl px-6 py-16"><h1 className="text-3xl font-semibold">Profile</h1><p className="mt-4">{user ? `Signed in as ${user.email}` : "Sign in to view your profile."}</p></section>;
}
