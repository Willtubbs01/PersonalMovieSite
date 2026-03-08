const button = document.getElementById("getMovieBtn");
const resultBox = document.getElementById("movieResult");

const moviePoster = document.getElementById("moviePoster");
const movieTitle = document.getElementById("movieTitle");
const movieInfo = document.getElementById("movieInfo");
const movieOverview = document.getElementById("movieOverview");

function getCheckedValues(name) {
  return Array.from(document.querySelectorAll(`input[name="${name}"]:checked`))
    .map(input => input.value);
}

button.addEventListener("click", async () => {
  const genres = getCheckedValues("genre");
  const languages = getCheckedValues("language");
  const decades = getCheckedValues("decade");

  const params = new URLSearchParams();

  if (genres.length > 0) {
    params.append("genres", genres.join(","));
  }

  if (languages.length > 0) {
    params.append("languages", languages.join(","));
  }

  if (decades.length > 0) {
    params.append("decades", decades.join(","));
  }

  try {
    button.disabled = true;
    button.textContent = "Loading...";

    const response = await fetch(`/movie?${params.toString()}`);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to get movie");
    }

    movieTitle.textContent = data.title || "Unknown Title";

    const year = data.release_date ? data.release_date.substring(0, 4) : "Unknown Year";
    const rating = data.vote_average ? `${data.vote_average.toFixed(1)}/10` : "No Rating";
    const runtime = data.runtime ? `${data.runtime} min` : "Unknown Runtime";

    movieInfo.textContent = `${year} • ${rating} • ${runtime}`;

    movieOverview.textContent = data.overview || "No overview available.";

    if (data.poster_url) {
      moviePoster.src = data.poster_url;
      moviePoster.style.display = "block";
    } else {
      moviePoster.src = "";
      moviePoster.style.display = "none";
    }

    resultBox.style.display = "block";
  } catch (error) {
    movieTitle.textContent = "Error";
    movieInfo.textContent = "";
    movieOverview.textContent = error.message;
    moviePoster.style.display = "none";
    resultBox.style.display = "block";
  } finally {
    button.disabled = false;
    button.textContent = "Get Movie Recommendation";
  }
});