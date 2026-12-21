import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare, truncates } from "bcryptjs";
import { prisma } from "@/lib/prisma";

export const { handlers, auth, signIn, signOut } = NextAuth({
  pages: { signIn: "/login" },
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      credentials: {
        username: { label: "Nama pengguna", type: "text" },
        password: { label: "Kata sandi", type: "password" },
      },
      async authorize(credentials) {
        const { username, password } = credentials;

        if (
          typeof username !== "string" ||
          !username.trim() ||
          typeof password !== "string" ||
          !password ||
          truncates(password)
        ) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { username: username.trim() },
        });

        if (!user || !(await compare(password, user.passwordHash))) {
          return null;
        }

        return { id: user.id, name: user.username };
      },
    }),
  ],
});
