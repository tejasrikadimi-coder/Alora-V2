import { Link } from "react-router-dom";

export default function Register() {
  return <section className="mx-auto max-w-md px-6 py-16"><h1 className="text-3xl font-semibold">Create account</h1><p className="mt-4">Registration will be connected when authentication endpoints are implemented.</p><Link className="mt-4 inline-block underline" to="/login">Already have an account?</Link></section>;
}
