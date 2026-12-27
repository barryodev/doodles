import { startDrawing } from "./drawing";
import { CHOSEN_LOOK } from "./look";

startDrawing(document.querySelector<HTMLElement>("#window")!, CHOSEN_LOOK);
