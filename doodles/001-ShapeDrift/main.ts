import { startDrawing } from "./drawing";
import { CHOSEN_LOOK } from "./look";

startDrawing(document.querySelector<HTMLElement>("#paper")!, CHOSEN_LOOK);
