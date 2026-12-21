import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    // Keep SKYTRACE protected by Supabase authentication.
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in to use SKYTRACE AI." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const message =
      typeof body.message === "string"
        ? body.message
        : typeof body.question === "string"
          ? body.question
          : typeof body.prompt === "string"
            ? body.prompt
            : "";

    const context =
      typeof body.context === "string" ? body.context.slice(0, 12000) : "";

    if (!message.trim()) {
      return NextResponse.json(
        { error: "Please enter a question." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is missing from the server environment." },
        { status: 503 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const result = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-3.8-flash",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `You are SKYTRACE AI, an astronomy research assistant.

Help users with astronomy, astrophysics, observation planning,
telescope and camera systems, scientific image analysis,
astronomical datasets, machine learning and research.

Be technically accurate and explain scientific concepts clearly.
Never invent observations, measurements, discoveries or citations.
Clearly distinguish verified information from estimates and hypotheses.
If the supplied context is insufficient, say so.

SKYTRACE CONTEXT:
${context || "No additional observatory context was provided."}

USER QUESTION:
${message.trim().slice(0, 6000)}`,
            },
          ],
        },
      ],
      config: {
        maxOutputTokens: 2048,
        temperature: 0.4,
      },
    });

    const answer = result.text?.trim();

    if (!answer) {
      return NextResponse.json(
        { error: "Gemini returned an empty response." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      answer,
      response: answer,
      reply: answer,
      provider: "Google Gemini",
      model: process.env.GEMINI_MODEL || "gemini-3.8-flash",
    });
  } catch (error) {
    console.error("SKYTRACE Gemini API error:", error);

    return NextResponse.json(
      {
        error:
          "Gemini request failed. Check your API key, model availability and Google AI Studio usage limits.",
      },
      { status: 502 }
    );
  }
}
