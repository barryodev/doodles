import { showFrameRate } from "../shared/frame-rate";
import { startDrawing } from "./drawing";
import { CHOSEN_LOOK, type Look } from "./look";

// Adding ?birds=500 to the address changes the flock's size and shows the frame rate, for speed tests.
const choices = new URLSearchParams(location.search);
const look: Look = { ...CHOSEN_LOOK };
if (choices.has("birds")) {
  look.birdCount = Number(choices.get("birds"));
  showFrameRate();
}

const seed = Math.floor(Math.random() * 2 ** 32);
startDrawing(document.querySelector<HTMLElement>("#window")!, look, seed);
