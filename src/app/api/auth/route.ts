import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  getServerSession,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

export async function GET() {
  const user = await getServerSession();
  return NextResponse.json({ user });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
      demo?: boolean;
    };

    let userPayload: { email: string; name: string; role: string } | null = null;

    if (body.demo) {
      userPayload = {
        email: "reviewer@californiaburrito.in",
        name: "Assessment Reviewer",
        role: "Executive Analyst",
      };
    } else if (
      body.email === "admin@burgertown.in" &&
      body.password === "burrito2026"
    ) {
      userPayload = {
        email: "admin@burgertown.in",
        name: "Burger Town Ops Lead",
        role: "Administrator",
      };
    }

    if (!userPayload) {
      return NextResponse.json(
        { error: "Invalid credentials. Use Demo Access or admin@burgertown.in / burrito2026." },
        { status: 401 }
      );
    }

    const token = createSessionToken(userPayload);
    const res = NextResponse.json({ user: userPayload });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
