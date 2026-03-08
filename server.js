require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve frontend files from /public
app.use(express.static(path.join(__dirname, "public")));

const TMDB_BASE_URL = "https://api.themoviedb.org/3";

// ---------- Helpers ----------

function parseList(value) {
  if (!value) return [];

  if (Array.isArray(value)) {
    return value
      .flatMap(v => String(v).split(","))
      .map(v => v.trim())
      .filter(Boolean);
  }

  return String(value)
    .split(",")
    .map(v => v.trim())
    .filter(Boolean);
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildDecadeRange(decade) {
  const startYear = Number(decade);

  if (Number.isNaN(startYear)) return null;

  return {
    gte: `${startYear}-01-01`,
    lte: `${startYear + 9}-12-31`
  };
}

async function tmdbFetch(apiPath, params = {}) {
  const url = new URL(`${TMDB_BASE_URL}${apiPath}`);

  if (!process.env.TMDB_KEY) {
    throw new Error("TMDB_KEY is missing from .env");
  }

  url.searchParams.set("api_key", process.env.TMDB_KEY);

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }

  console.log("TMDb request:", url.toString());

  const response = await fetch(url);

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`TMDb error ${response.status}: ${text}`);
  }

  return response.json();
}

// ---------- API Route ----------

app.get("/movie", async (req, res) => {
  try {
    const genres = parseList(req.query.genres);
    const languages = parseList(req.query.languages);
    const decades = parseList(req.query.decades);

    const genreQuery = genres.length ? genres.join("|") : null;

    const languageOptions = languages.length ? languages : [null];
    const decadeOptions = decades.length ? decades : [null];

    const combinations = [];
    for (const language of languageOptions) {
      for (const decade of decadeOptions) {
        combinations.push({ language, decade });
      }
    }

    const shuffledCombos = shuffleArray(combinations);

    let chosenMovie = null;
    let chosenDetails = null;

    for (const combo of shuffledCombos) {
      const decadeRange = combo.decade ? buildDecadeRange(combo.decade) : null;

      const discoverParams = {
        include_adult: "false",
        include_video: "false",
        sort_by: "popularity.desc"
      };

      if (genreQuery) {
        discoverParams.with_genres = genreQuery;
      }

      if (combo.language) {
        discoverParams.with_original_language = combo.language;
      }

      if (decadeRange) {
        discoverParams["primary_release_date.gte"] = decadeRange.gte;
        discoverParams["primary_release_date.lte"] = decadeRange.lte;
      }

      const firstPageData = await tmdbFetch("/discover/movie", discoverParams);

      if (
        !firstPageData.results ||
        firstPageData.results.length === 0 ||
        firstPageData.total_pages === 0
      ) {
        continue;
      }

      const maxPage = Math.min(firstPageData.total_pages, 500);
      const randomPage = Math.floor(Math.random() * maxPage) + 1;

      const pageData =
        randomPage === 1
          ? firstPageData
          : await tmdbFetch("/discover/movie", {
              ...discoverParams,
              page: randomPage
            });

      if (!pageData.results || pageData.results.length === 0) {
        continue;
      }

      const randomMovie =
        pageData.results[Math.floor(Math.random() * pageData.results.length)];

      const details = await tmdbFetch(`/movie/${randomMovie.id}`);

      chosenMovie = randomMovie;
      chosenDetails = details;
      break;
    }

    if (!chosenMovie || !chosenDetails) {
      return res.status(404).json({
        error: "No movies found for the selected filters."
      });
    }

    const responseMovie = {
      id: chosenDetails.id,
      title: chosenDetails.title,
      overview: chosenDetails.overview,
      release_date: chosenDetails.release_date,
      runtime: chosenDetails.runtime,
      vote_average: chosenDetails.vote_average,
      vote_count: chosenDetails.vote_count,
      genres: chosenDetails.genres || [],
      original_language: chosenDetails.original_language,
      poster_path: chosenDetails.poster_path,
      backdrop_path: chosenDetails.backdrop_path,
      poster_url: chosenDetails.poster_path
        ? `https://image.tmdb.org/t/p/w500${chosenDetails.poster_path}`
        : null,
      backdrop_url: chosenDetails.backdrop_path
        ? `https://image.tmdb.org/t/p/w780${chosenDetails.backdrop_path}`
        : null
    };

    res.json(responseMovie);
  } catch (error) {
    console.error("Server error:", error.message);

    res.status(500).json({
      error: error.message || "Failed to fetch movie recommendation."
    });
  }
});

// ---------- Test Route ----------

app.get("/health", (req, res) => {
  res.json({ message: "Movie Picker backend is running." });
});

// ---------- Start Server ----------

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});