import { showFrameRate } from "../shared/frame-rate";
import { startDrawing } from "./drawing";
import { CHOSEN_LOOK } from "./look";

// Adding ?birds=200 to the address shows a crowd and its frame rate, to test how many birds a phone can draw.
const birdCount = Number(new URLSearchParams(location.search).get("birds") ?? 1);
if (birdCount > 1) {
  showFrameRate();
}

const seed = Math.floor(Math.random() * 2 ** 32);
startDrawing(document.querySelector<HTMLElement>("#window")!, CHOSEN_LOOK, birdCount, seed);
