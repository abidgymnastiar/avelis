"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";

export async function login(_previousState: string, formData: FormData) {
  try {
    await signIn("credentials", {
      username: formData.get("username"),
      password: formData.get("password"),
      redirectTo: "/dashboard",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      if (error.type === "CredentialsSignin") {
        return "Nama pengguna atau kata sandi salah.";
      }

      return "Gagal masuk. Silakan coba lagi.";
    }

    throw error;
  }

  return "";
}

export async function logout() {
  await signOut({ redirectTo: "/login" });
}
