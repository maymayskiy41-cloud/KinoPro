import { NextRequest, NextResponse } from "next/server";

const COLLAPS_API = "https://api.bhcesh.me";

type CollapsListResult = {
  id: number;
  iframe_url?: string;
  name?: string;
};

type CollapsDetails = {
  iframe_url?: string;
  voiceActing?: string[];
};

function normalizeImdb(imdbId: string) {
  return imdbId.replace(/^tt/i, "");
}

function pickDefaultVoice(voices: string[]) {
  const russian = voices.find(
    (voice) =>
      /рус|дуб|позитив|tycoon|lostfilm|newstudio|ultradox|дубляж|укр|украин/i.test(
        voice
      ) && !/^eng/i.test(voice)
  );

  return russian || voices.find((voice) => !/^eng/i.test(voice)) || voices[0];
}

function buildVoiceUrl(baseUrl: string, voice: string) {
  const url = new URL(baseUrl);
  url.searchParams.set("voiceActing", voice);
  return url.toString();
}

export async function GET(request: NextRequest) {
  const imdb = request.nextUrl.searchParams.get("imdb");

  if (!imdb) {
    return NextResponse.json({ error: "Missing imdb parameter" }, { status: 400 });
  }

  const token = process.env.COLLAPS_API_TOKEN;

  if (!token) {
    return NextResponse.json({
      ru: null,
      error: "COLLAPS_API_TOKEN is not configured",
    });
  }

  try {
    const imdbId = normalizeImdb(imdb);
    const listUrl = `${COLLAPS_API}/list?token=${token}&imdb_id=${imdbId}`;
    const listRes = await fetch(listUrl, {
      headers: { "User-Agent": "KinoPro/1.0" },
      next: { revalidate: 3600 },
    });

    if (!listRes.ok) {
      return NextResponse.json({ ru: null, error: "Collaps list failed" });
    }

    const listData = await listRes.json();
    const item = (listData.results?.[0] ?? null) as CollapsListResult | null;

    if (!item?.iframe_url) {
      return NextResponse.json({ ru: null });
    }

    const detailsUrl = `${COLLAPS_API}/franchise/details?token=${token}&id=${item.id}`;
    const detailsRes = await fetch(detailsUrl, {
      headers: { "User-Agent": "KinoPro/1.0" },
      next: { revalidate: 3600 },
    });

    let voices: string[] = [];

    if (detailsRes.ok) {
      const details = (await detailsRes.json()) as CollapsDetails;
      voices = details.voiceActing ?? [];
    }

    const defaultVoice = voices.length ? pickDefaultVoice(voices) : null;

    return NextResponse.json({
      ru: {
        provider: "collaps",
        title: item.name ?? "Русская озвучка",
        iframeUrl: item.iframe_url,
        voices,
        defaultVoice,
        defaultUrl: defaultVoice
          ? buildVoiceUrl(item.iframe_url, defaultVoice)
          : item.iframe_url,
      },
    });
  } catch (error) {
    console.error("Player sources error:", error);
    return NextResponse.json({ ru: null, error: "Failed to load sources" });
  }
}
