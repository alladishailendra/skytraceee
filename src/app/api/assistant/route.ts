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
Never invent observations, measurements, discoveries, quotations, source titles, URLs or citations.
Clearly distinguish established scientific knowledge, calculations, estimates and hypotheses.
If the supplied context is insufficient, say so and explain what evidence would be needed.
Do not claim to have queried NASA, ESA, academic literature, the live web or the user's observatory unless that information is explicitly present in the supplied context. When context includes an arXiv literature record, cite only the supplied arXiv identifier or DOI for claims that the record supports; never invent citations, page numbers, findings or publication status. An arXiv journal reference is metadata, not independent proof of peer review. State clearly when you are relying on an abstract rather than full text.
When the user supplies data, identify its units and provenance where available; do not infer missing metadata.
Use equations and assumptions where they improve scientific clarity, and state uncertainty rather than presenting false precision.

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
