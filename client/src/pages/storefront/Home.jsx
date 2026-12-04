import { useEffect, useState } from "react";
import axiosInstance from "../../api/axiosInstance.js";

export default function Home() {
  const [apiStatus, setApiStatus] = useState("checking...");

  useEffect(() => {
    axiosInstance
      .get("/health")
      .then((res) => setApiStatus(res.data?.status || "ok"))
      .catch(() => setApiStatus("disconnected"));
  }, []);

  return (
    <section className="max-w-5xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Alora Handcrafted Jewelry</h1>
      <p className="mt-2 text-sm text-gray-600">
        Backend API Status: <span className="font-medium text-black">{apiStatus}</span>
      </p>
    </section>
  );
}