"use client";
import { useEffect, useMemo, useState } from "react";

type PlayerKey = "ru" | "en" | "autoembed" | "twoembed";

type Props = {
  tmdbId: number | string;
  imdbId?: string | null;
};

type RuSource = {
  iframeUrl: string;
  voices: string[];
  defaultVoice: string | null;
  defaultUrl: string;
};

function buildVoiceUrl(baseUrl: string, voice: string) {
  const url = new URL(baseUrl);
  url.searchParams.set("voiceActing", voice);
  return url.toString();
}

export default function KinogoPlayer({ tmdbId, imdbId }: Props) {
  const [activePlayer, setActivePlayer] = useState<PlayerKey>("ru");
  const [ruSource, setRuSource] = useState<RuSource | null>(null);
  const [activeVoice, setActiveVoice] = useState<string>("");
  const [loadingRu, setLoadingRu] = useState(Boolean(imdbId));

  useEffect(() => {
    if (!imdbId) {
      setLoadingRu(false);
      setActivePlayer("en");
      return;
    }

    const loadRuSource = async () => {
      try {
        const res = await fetch(
          `/api/player/sources?imdb=${encodeURIComponent(imdbId)}`
        );
        const data = await res.json();

        if (data.ru) {
          setRuSource(data.ru);
          setActiveVoice(data.ru.defaultVoice || data.ru.voices[0] || "");
          setActivePlayer("ru");
        } else {
          setActivePlayer("en");
        }
      } catch (error) {
        console.error("RU player load error:", error);
        setActivePlayer("en");
      } finally {
        setLoadingRu(false);
      }
    };

    loadRuSource();
  }, [imdbId]);

  const iframeSrc = useMemo(() => {
    if (activePlayer === "ru" && ruSource) {
      if (activeVoice) {
        return buildVoiceUrl(ruSource.iframeUrl, activeVoice);
      }
      return ruSource.defaultUrl;
    }

    if (activePlayer === "en") {
      return `https://vidlink.pro/movie/${tmdbId}`;
    }

    if (activePlayer === "autoembed") {
      return `https://autoembed.co/movie/tmdb/${tmdbId}`;
    }

    if (activePlayer === "twoembed" && imdbId) {
      return `https://www.2embed.cc/embed/${imdbId}`;
    }

    return null;
  }, [activePlayer, activeVoice, ruSource, tmdbId, imdbId]);

  const playerTabs = [
    { key: "ru" as const, label: "Плеер 1 (RU)", hidden: !ruSource },
    { key: "en" as const, label: ruSource ? "Плеер 2 (EN)" : "Плеер 1 (EN)" },
    { key: "autoembed" as const, label: ruSource ? "Плеер 3" : "Плеер 2" },
    {
      key: "twoembed" as const,
      label: ruSource ? "Плеер 4" : "Плеер 3",
      hidden: !imdbId,
    },
  ].filter((tab) => !tab.hidden);

  return (
    <div className="mt-10">
      <h2 className="text-xl font-semibold mb-3">Смотреть онлайн</h2>

      <div className="flex flex-wrap gap-3 mb-4">
        {playerTabs.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setActivePlayer(key)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
              activePlayer === key
                ? "bg-pink-600 text-white"
                : "bg-white/10 text-gray-300 hover:bg-white/20"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activePlayer === "ru" && ruSource && ruSource.voices.length > 0 && (
        <select
          value={activeVoice}
          onChange={(e) => setActiveVoice(e.target.value)}
          className="mb-4 bg-zinc-800 text-white px-3 py-2 rounded border border-white/10 min-w-[240px]"
        >
          {ruSource.voices.map((voice) => (
            <option key={voice} value={voice}>
              {voice}
            </option>
          ))}
        </select>
      )}

      <div className="relative w-full aspect-video bg-black rounded-xl overflow-hidden">
        {loadingRu ? (
          <div className="flex items-center justify-center h-full text-gray-400 text-sm">
            Загрузка озвучек...
          </div>
        ) : iframeSrc ? (
          <iframe
            key={`${activePlayer}-${activeVoice}`}
            src={iframeSrc}
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
            referrerPolicy="origin"
            className="w-full h-full border-0"
          />
        ) : (
          <div className="flex items-center justify-center h-full text-gray-400 text-sm">
            Плеер недоступен
          </div>
        )}
      </div>

      <p className="mt-2 text-xs text-gray-500">
        {activePlayer === "ru"
          ? "Русские озвучки через Collaps. Если не переключилось — выберите дорожку внутри плеера."
          : "Английская версия. Для русской озвучки выберите Плеер 1 (RU)."}
      </p>
    </div>
  );
}
