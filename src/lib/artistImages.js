import appleArtistImages from "../data/appleArtistImages.json";

// The artist's profile picture from Apple Music (list made by scripts/fetch-apple-artist-images.mjs).
// Returns undefined when the artist isn't there, so callers can fall back to their own picture.
export function appleProfileImage(artist, size = 400) {
  const template = appleArtistImages[artist]?.image;
  return template?.replace("{w}x{h}{c}.{f}", `${size}x${size}cc.jpg`);
}
