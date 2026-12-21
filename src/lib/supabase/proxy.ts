import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error("SKYTRACE: Supabase environment variables are missing.");
    return new NextResponse("Authentication service is not configured.", {
      status: 503,
    });
  }

  const refreshedCookies: Array<{
    name: string;
    value: string;
    options?: Parameters<typeof response.cookies.set>[2];
  }> = [];

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookieOptions: {
      maxAge: undefined,
    },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        response = NextResponse.next({ request });

        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
          refreshedCookies.push({ name, value, options });
        });
      },
    },
  });

  const { data: claims, error } = await supabase.auth.getClaims();

  const pathname = request.nextUrl.pathname;
  const isAuthRoute =
    pathname === "/auth" || pathname.startsWith("/auth/");

  if (!claims || error) {
    if (isAuthRoute) return response;

    const redirectUrl = request.nextUrl.clone();
    const requestedPath = `${pathname}${request.nextUrl.search}`;

    redirectUrl.pathname = "/auth";
    redirectUrl.search = "";
    redirectUrl.searchParams.set("next", requestedPath);

    const redirectResponse = NextResponse.redirect(redirectUrl);

    refreshedCookies.forEach(({ name, value, options }) => {
      redirectResponse.cookies.set(name, value, options);
    });

    return redirectResponse;
  }

  return response;
}
