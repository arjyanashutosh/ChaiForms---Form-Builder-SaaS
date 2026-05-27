import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { serverRouter, createContext } from "@repo/api/server";
import { NextRequest } from "next/server";

const handler = (req: NextRequest) =>
  fetchRequestHandler({
    endpoint: "/api/trpc",
    req,
    router: serverRouter,
    createContext: () => createContext({ req }),
  });

export { handler as GET, handler as POST };
export const dynamic = "force-dynamic";
