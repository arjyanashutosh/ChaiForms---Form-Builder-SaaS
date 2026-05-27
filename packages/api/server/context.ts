import { getServerSession } from "next-auth";
import { authOptions } from "@repo/auth";

export async function createContext(opts?: { req?: any; res?: any }) {
  let session = null;
  try {
    session = await getServerSession(authOptions);
  } catch (e) {
    // Session fetching ignored if outside Next.js process (e.g. Express Scalar Docs)
  }

  return {
    session,
  };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
