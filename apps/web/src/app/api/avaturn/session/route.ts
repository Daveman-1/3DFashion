import { NextResponse } from "next/server";

/**
 * POST /api/avaturn/session
 *
 * Returns a ready-to-embed Avaturn Studio session URL:
 * - Production mode: When AVATURN_API_KEY and AVATURN_PROJECT_ID are configured in .env.local,
 *   creates an authenticated per-customer Avaturn session on the server.
 * - Instant Demo mode: Falls back cleanly to your configured subdomain or https://demo.avaturn.dev
 *   so realistic selfie-to-3D avatar creation works immediately out of the box.
 */
export async function POST() {
  const apiKey = process.env.AVATURN_API_KEY?.trim();
  const projectId = process.env.AVATURN_PROJECT_ID?.trim();
  const customSubdomain = process.env.NEXT_PUBLIC_AVATURN_SUBDOMAIN?.trim();

  if (apiKey && projectId) {
    try {
      const userRes = await fetch("https://api.avaturn.me/api/v1/users/new", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
      });

      if (!userRes.ok) {
        throw new Error(`Avaturn user creation failed (${userRes.status})`);
      }
      const userData = (await userRes.json()) as { id: string };

      const sessionRes = await fetch(
        "https://api.avaturn.me/api/v1/sessions/new",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            user_id: userData.id,
            project_id: projectId,
            type: "create_new",
          }),
        }
      );

      if (!sessionRes.ok) {
        throw new Error(`Avaturn session creation failed (${sessionRes.status})`);
      }

      const sessionData = (await sessionRes.json()) as {
        id: string;
        url: string;
      };

      return NextResponse.json({
        url: sessionData.url,
        sessionId: sessionData.id,
        mode: "production",
      });
    } catch (err) {
      console.error("Avaturn production API error, falling back to demo:", err);
    }
  }

  const demoUrl = customSubdomain
    ? customSubdomain.startsWith("http")
      ? customSubdomain
      : `https://${customSubdomain}.avaturn.dev`
    : "https://demo.avaturn.dev";

  return NextResponse.json({
    url: demoUrl,
    sessionId: null,
    mode: "demo",
  });
}
