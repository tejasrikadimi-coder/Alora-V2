import { Link } from "react-router-dom";

export default function Login() {
  return <section className="mx-auto max-w-md px-6 py-16"><h1 className="text-3xl font-semibold">Sign in</h1><p className="mt-4">Account sign-in will be connected when authentication endpoints are implemented.</p><Link className="mt-4 inline-block underline" to="/register">Create an account</Link></section>;
}
