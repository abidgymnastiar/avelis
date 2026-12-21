import { auth } from "@/auth";
import { NextResponse } from "next/server";

export const proxy = auth((request) => {
  const isLoginPage = request.nextUrl.pathname === "/login";
  const isSignedIn = Boolean(request.auth?.user);

  if (isLoginPage && isSignedIn) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (!isLoginPage && !isSignedIn) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/",
    "/login",
    "/dashboard/:path*",
    "/master-data/:path*",
    "/attendance-management/:path*",
    "/payroll-management/:path*",
    "/other/:path*",
  ],
};
