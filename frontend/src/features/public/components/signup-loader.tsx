"use client";
import dynamic from "next/dynamic";
import { SkeletonRows } from "@/components/ui/states";

// Currency names differ between the server and the browser, so only the browser draws this form.
export const SignupLoader = dynamic(() => import("./signup-form").then((module) => module.SignupForm), { ssr: false, loading: () => <SkeletonRows /> });
